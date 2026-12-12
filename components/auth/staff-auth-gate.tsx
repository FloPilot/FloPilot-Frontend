"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/auth-provider";
import { AppLoadingScreen } from "@/components/ui/app-loading-screen";

const EXIT_MS = 300;

export function StaffAuthGate({ children }: { children: React.ReactNode }) {
  const { user, profile, loading, configured, refreshProfile } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const recoveryAttempted = useRef(false);
  const [entered, setEntered] = useState(false);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (loading) return;

    if (!configured) return;

    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }

    if (profile?.type === "staff") {
      recoveryAttempted.current = false;
      return;
    }

    if (profile?.type === "portal") {
      router.replace("/portal/app");
      return;
    }

    if (!profile || profile.type === "none") {
      // Re-resolve tenants once — stale claims can look like "needs registration".
      if (!recoveryAttempted.current) {
        recoveryAttempted.current = true;
        void refreshProfile(true).then((me) => {
          if (me?.type === "staff") return;
          if (me?.type === "portal") {
            router.replace("/portal/app");
            return;
          }
          if (me?.type === "none" && me.needsRegistration) {
            router.replace("/register-shop");
          }
        });
        return;
      }

      if (profile?.needsRegistration) {
        router.replace("/register-shop");
        return;
      }
    }
  }, [user, profile, loading, configured, router, pathname, refreshProfile]);

  const staffReady =
    configured && !loading && Boolean(user) && profile?.type === "staff";

  useEffect(() => {
    if (!user) {
      setEntered(false);
      setExiting(false);
      return;
    }

    // Once the workspace is open, a token or profile refresh must not tear it
    // down and show the full-screen loader again.
    if (!staffReady || entered) return;

    setExiting(true);
    const timer = window.setTimeout(() => {
      setEntered(true);
    }, EXIT_MS);

    return () => window.clearTimeout(timer);
  }, [staffReady, user, entered]);

  if (!configured) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <div className="max-w-md rounded-2xl border border-border bg-white p-6 text-center shadow-sm">
          <p className="font-medium text-brand-ink">Firebase not configured</p>
          <p className="mt-2 text-sm text-brand-muted">
            Add Firebase keys to <code className="text-xs">frontend/.env.local</code>{" "}
            and redeploy the app.
          </p>
        </div>
      </div>
    );
  }

  if (entered) {
    return children;
  }

  const label =
    profile?.type === "none" && profile.needsRegistration
      ? "Setting up your account…"
      : "Loading your workspace…";

  return (
    <AppLoadingScreen
      fullScreen
      exiting={exiting}
      label={label}
    />
  );
}
