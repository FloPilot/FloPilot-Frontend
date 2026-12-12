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
import { useAuth } from "@/components/providers/auth-provider";
import {
  fetchCustomerPortal,
  type CustomerPortalDashboard,
} from "@/lib/customer-portal-api";
import { peekViewCache, writeViewCache } from "@/lib/view-cache";

type PortalAppContextValue = {
  dashboard: CustomerPortalDashboard | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  accent: string;
};

const PortalAppContext = createContext<PortalAppContextValue | null>(null);

export function PortalAppProvider({ children }: { children: ReactNode }) {
  const { getIdToken, profile } = useAuth();
  const portalTenantId =
    profile?.type === "portal" ? profile.tenant.id : null;
  const portalCustomerId =
    profile?.type === "portal" ? profile.customer.id : null;
  const cacheKey =
    portalTenantId && portalCustomerId
      ? `portal-app:${portalTenantId}:${portalCustomerId}`
      : null;
  const seeded = cacheKey
    ? peekViewCache<CustomerPortalDashboard>(cacheKey)
    : null;
  const [dashboard, setDashboard] = useState<CustomerPortalDashboard | null>(
    seeded
  );
  const [loading, setLoading] = useState(!seeded);
  const [error, setError] = useState<string | null>(null);
  const hasDashboardRef = useRef(seeded != null);

  const refresh = useCallback(async () => {
    setError(null);
    if (!hasDashboardRef.current) setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");
      const data = await fetchCustomerPortal(token, { mode: "auth" });
      hasDashboardRef.current = true;
      if (cacheKey) writeViewCache(cacheKey, data);
      setDashboard(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load your portal."
      );
    } finally {
      setLoading(false);
    }
  }, [getIdToken, cacheKey]);

  useEffect(() => {
    if (!portalTenantId || !portalCustomerId || !cacheKey) return;
    const cached = peekViewCache<CustomerPortalDashboard>(cacheKey);
    hasDashboardRef.current = cached != null;
    if (cached) {
      setDashboard(cached);
      setLoading(false);
    }
    void refresh();
  }, [portalTenantId, portalCustomerId, cacheKey, refresh]);

  const accent = dashboard?.shop?.primaryColor || "#2c6ecb";

  const value = useMemo(
    () => ({
      dashboard,
      loading,
      error,
      refresh,
      accent,
    }),
    [dashboard, loading, error, refresh, accent]
  );

  return (
    <PortalAppContext.Provider value={value}>{children}</PortalAppContext.Provider>
  );
}

export function usePortalApp() {
  const ctx = useContext(PortalAppContext);
  if (!ctx) {
    throw new Error("usePortalApp must be used within PortalAppProvider");
  }
  return ctx;
}

export function usePortalAppOptional() {
  return useContext(PortalAppContext);
}
