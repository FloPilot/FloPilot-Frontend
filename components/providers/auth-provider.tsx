"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";
import { getFirebaseAuth, isFirebaseConfigured } from "@/lib/firebase";
import {
  claimCustomerPortal as apiClaimCustomerPortal,
  fetchMe,
  listUserTenants,
  switchPortal as apiSwitchPortal,
  switchTenant as apiSwitchTenant,
  type MeResponse,
} from "@/lib/api";
import { normalizeShopSettings } from "@/lib/shop-settings";
import { resetTenantBrandingOnDocument } from "@/lib/tenant-branding";
import {
  clearTenantBrandingCache,
  persistTenantBrandingCache,
} from "@/lib/tenant-branding-cache";
import {
  clearStaffDisplayName,
  persistStaffDisplayName,
} from "@/lib/staff-display-name";
import { clearViewCache } from "@/lib/view-cache";

type AuthContextValue = {
  user: User | null;
  profile: MeResponse | null;
  loading: boolean;
  configured: boolean;
  switchingShop: boolean;
  getIdToken: (forceRefresh?: boolean) => Promise<string | null>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: (forceTokenRefresh?: boolean) => Promise<MeResponse | null>;
  switchShop: (tenantId: string) => Promise<void>;
  switchPortalShop: (tenantId: string, customerId: string) => Promise<void>;
  claimPortalInvite: (
    inviteToken: string,
    options?: { name?: string }
  ) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function persistStaffBranding(me: MeResponse) {
  if (me.type === "staff" || me.type === "portal") {
    const branding = normalizeShopSettings(me.tenant.settings).branding;
    persistTenantBrandingCache(me.tenant.id, branding);
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [switchingShop, setSwitchingShop] = useState(false);
  const configured = isFirebaseConfigured();
  /** Bumped when refreshProfile runs so stale onAuthStateChanged handlers cannot overwrite. */
  const profileFetchGeneration = useRef(0);
  const userRef = useRef<User | null>(null);
  const profileRef = useRef<MeResponse | null>(null);
  userRef.current = user;
  profileRef.current = profile;

  const applyProfile = useCallback((me: MeResponse, generation: number) => {
    if (generation !== profileFetchGeneration.current) return;

    setProfile((current) => {
      if (
        (current?.type === "staff" || current?.type === "portal") &&
        me.type === "none"
      ) {
        return current;
      }
      profileRef.current = me;
      return me;
    });

    persistStaffBranding(me);
    if (me.type === "staff") {
      persistStaffDisplayName(me.user.name);
    } else if (me.type === "portal") {
      persistStaffDisplayName(me.customer.name);
    }
  }, []);

  const resolveStaffSession = useCallback(
    async (token: string, generation: number) => {
      let me = await fetchMe(token);

      // Always try binding an existing shop membership before treating the
      // user as a new registrant — getMe can report needsRegistration when
      // custom claims are stale even though listUserTenants has shops.
      if (me.type === "none") {
        try {
          let { tenants, portals = [] } = await listUserTenants(token);
          if (tenants.length === 0 && portals.length === 0) {
            await new Promise((resolve) => setTimeout(resolve, 400));
            ({ tenants, portals = [] } = await listUserTenants(token));
          }
          if (tenants.length > 0) {
            await apiSwitchTenant(token, tenants[0].tenantId);
            const activeUser = userRef.current ?? getFirebaseAuth().currentUser;
            const refreshedToken = await activeUser?.getIdToken(true);
            if (refreshedToken) {
              me = await fetchMe(refreshedToken);
            }
          } else if (portals.length > 0) {
            await apiSwitchPortal(token, {
              tenantId: portals[0].tenantId,
              customerId: portals[0].customerId,
            });
            const activeUser = userRef.current ?? getFirebaseAuth().currentUser;
            const refreshedToken = await activeUser?.getIdToken(true);
            if (refreshedToken) {
              me = await fetchMe(refreshedToken);
            }
          }
        } catch {
          // Keep original getMe result if tenant lookup fails.
        }
      }

      applyProfile(me, generation);
      return me;
    },
    [applyProfile]
  );

  const getIdToken = useCallback(
    async (forceRefresh = false) => {
      const activeUser = user ?? getFirebaseAuth().currentUser;
      if (!activeUser) return null;
      return activeUser.getIdToken(forceRefresh);
    },
    [user]
  );

  const refreshProfile = useCallback(
    async (forceTokenRefresh = false) => {
      const activeUser = user ?? getFirebaseAuth().currentUser;
      if (!activeUser) {
        profileFetchGeneration.current += 1;
        setProfile(null);
        return null;
      }

      const generation = ++profileFetchGeneration.current;
      const hasSession =
        profileRef.current?.type === "staff" ||
        profileRef.current?.type === "portal";
      // A profile refresh should not unmount the workspace the user is already in.
      if (!hasSession) setLoading(true);

      try {
        const token = await activeUser.getIdToken(forceTokenRefresh);
        if (!token) return null;
        return await resolveStaffSession(token, generation);
      } catch {
        if (generation === profileFetchGeneration.current) {
          setProfile(null);
        }
        return null;
      } finally {
        if (generation === profileFetchGeneration.current) {
          setLoading(false);
        }
      }
    },
    [user, resolveStaffSession]
  );

  useEffect(() => {
    if (!configured) {
      setLoading(false);
      return;
    }

    const auth = getFirebaseAuth();
    return onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      userRef.current = nextUser;
      if (!nextUser) {
        profileFetchGeneration.current += 1;
        setProfile(null);
        profileRef.current = null;
        setLoading(false);
        return;
      }

      const current = profileRef.current;
      if (
        current &&
        (current.type === "staff" || current.type === "portal")
      ) {
        setLoading(false);
        return;
      }

      const generation = ++profileFetchGeneration.current;
      setLoading(true);

      try {
        const token = await nextUser.getIdToken(true);
        if (token) {
          await resolveStaffSession(token, generation);
        }
      } catch {
        if (generation === profileFetchGeneration.current) {
          setProfile(null);
        }
      } finally {
        if (generation === profileFetchGeneration.current) {
          setLoading(false);
        }
      }
    });
  }, [configured, applyProfile, resolveStaffSession]);

  const signIn = useCallback(async (email: string, password: string) => {
    const auth = getFirebaseAuth();
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    const auth = getFirebaseAuth();
    await createUserWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const signOut = useCallback(async () => {
    const auth = getFirebaseAuth();
    await firebaseSignOut(auth);
    setProfile(null);
    profileRef.current = null;
    clearViewCache();
    clearTenantBrandingCache();
    clearStaffDisplayName();
    resetTenantBrandingOnDocument();
  }, []);

  const switchShop = useCallback(
    async (tenantId: string) => {
      if (profile?.type === "staff" && profile.tenant.id === tenantId) {
        return;
      }

      setSwitchingShop(true);
      try {
        const token = await getIdToken();
        if (!token) throw new Error("Not signed in");

        await apiSwitchTenant(token, tenantId);
        clearTenantBrandingCache();
        resetTenantBrandingOnDocument();
        await refreshProfile(true);
      } finally {
        setSwitchingShop(false);
      }
    },
    [profile, getIdToken, refreshProfile]
  );

  const switchPortalShop = useCallback(
    async (tenantId: string, customerId: string) => {
      if (
        profile?.type === "portal" &&
        profile.tenant.id === tenantId &&
        profile.customer.id === customerId
      ) {
        return;
      }

      setSwitchingShop(true);
      try {
        const token = await getIdToken();
        if (!token) throw new Error("Not signed in");

        await apiSwitchPortal(token, { tenantId, customerId });
        clearTenantBrandingCache();
        resetTenantBrandingOnDocument();
        await refreshProfile(true);
      } finally {
        setSwitchingShop(false);
      }
    },
    [profile, getIdToken, refreshProfile]
  );

  const claimPortalInvite = useCallback(
    async (inviteToken: string, options?: { name?: string }) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");
      await apiClaimCustomerPortal(token, inviteToken, options);
      clearTenantBrandingCache();
      resetTenantBrandingOnDocument();
      await refreshProfile(true);
    },
    [getIdToken, refreshProfile]
  );

  const value = useMemo(
    () => ({
      user,
      profile,
      loading,
      configured,
      switchingShop,
      getIdToken,
      signIn,
      signUp,
      signOut,
      refreshProfile,
      switchShop,
      switchPortalShop,
      claimPortalInvite,
    }),
    [
      user,
      profile,
      loading,
      configured,
      switchingShop,
      getIdToken,
      signIn,
      signUp,
      signOut,
      refreshProfile,
      switchShop,
      switchPortalShop,
      claimPortalInvite,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
