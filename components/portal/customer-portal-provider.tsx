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
  fetchCustomerPortal,
  type CustomerPortalDashboard,
} from "@/lib/customer-portal-api";
import { peekViewCache, writeViewCache } from "@/lib/view-cache";

type CustomerPortalContextValue = {
  token: string;
  dashboard: CustomerPortalDashboard | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  accent: string;
};

const CustomerPortalContext = createContext<CustomerPortalContextValue | null>(
  null
);

export function CustomerPortalProvider({
  token,
  children,
}: {
  token: string;
  children: ReactNode;
}) {
  const cacheKey = `portal-link:${token}`;
  const seeded = peekViewCache<CustomerPortalDashboard>(cacheKey);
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
      const data = await fetchCustomerPortal(token);
      hasDashboardRef.current = true;
      writeViewCache(cacheKey, data);
      setDashboard(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load your portal."
      );
    } finally {
      setLoading(false);
    }
  }, [token, cacheKey]);

  useEffect(() => {
    const cached = peekViewCache<CustomerPortalDashboard>(cacheKey);
    hasDashboardRef.current = cached != null;
    if (cached) setDashboard(cached);
    void refresh();
  }, [cacheKey, refresh]);

  const accent = dashboard?.shop?.primaryColor || "#2c6ecb";

  const value = useMemo(
    () => ({
      token,
      dashboard,
      loading,
      error,
      refresh,
      accent,
    }),
    [token, dashboard, loading, error, refresh, accent]
  );

  return (
    <CustomerPortalContext.Provider value={value}>
      {children}
    </CustomerPortalContext.Provider>
  );
}

export function useCustomerPortal() {
  const ctx = useContext(CustomerPortalContext);
  if (!ctx) {
    throw new Error("useCustomerPortal must be used within CustomerPortalProvider");
  }
  return ctx;
}

export function useCustomerPortalOptional() {
  return useContext(CustomerPortalContext);
}
