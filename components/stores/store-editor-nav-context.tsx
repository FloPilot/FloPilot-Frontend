"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  FileText,
  Layers,
  LayoutDashboard,
  LayoutTemplate,
  Link2,
  ListOrdered,
  Menu,
  Package,
  Settings2,
  Users,
} from "lucide-react";
import {
  isClientStoreReviewMode,
  isClientStoreSaleMode,
  isClientStoreShowMode,
  type ClientStore,
  type ClientStoreMode,
  type ClientStoreStatus,
} from "@/lib/client-stores";

export type StoreEditorTab =
  | "overview"
  | "settings"
  | "products"
  | "collections"
  | "themes"
  | "pages"
  | "online-settings"
  | "analytics"
  | "share"
  | "employees"
  | "orders"
  /** @deprecated kept for redirects — use theme editor mode instead */
  | "customize"
  | "navigation";

export type StoreEditorNavTab = {
  id: StoreEditorTab;
  label: string;
  icon: LucideIcon;
  /** Optional right-aligned count pill (Orders only). */
  count?: number;
  /** Nest under Online Store in the sidebar. */
  group?: "online-store";
};

export type StoreEditorNavSession = {
  storeId: string;
  name: string;
  company?: string;
  customerName?: string;
  logoUrl?: string;
  mode: ClientStoreMode;
  status: ClientStoreStatus;
  tab: StoreEditorTab;
  tabs: StoreEditorNavTab[];
  themeEditorOpen: boolean;
  shareUrl?: string;
  requestTabChange: (nextTab: StoreEditorTab) => void;
  openThemeEditor: () => void;
  closeThemeEditor: () => void;
};

type StoreEditorNavContextValue = {
  session: StoreEditorNavSession | null;
  setSession: (session: StoreEditorNavSession | null) => void;
};

const StoreEditorNavContext = createContext<StoreEditorNavContextValue | null>(
  null
);

export function StoreEditorNavProvider({ children }: { children: ReactNode }) {
  const [session, setSessionState] = useState<StoreEditorNavSession | null>(
    null
  );

  const setSession = useCallback((next: StoreEditorNavSession | null) => {
    setSessionState(next);
  }, []);

  const value = useMemo(
    () => ({
      session,
      setSession,
    }),
    [session, setSession]
  );

  return (
    <StoreEditorNavContext.Provider value={value}>
      {children}
    </StoreEditorNavContext.Provider>
  );
}

export function useStoreEditorNav() {
  const ctx = useContext(StoreEditorNavContext);
  if (!ctx) {
    throw new Error(
      "useStoreEditorNav must be used within StoreEditorNavProvider"
    );
  }
  return ctx;
}

export function useStoreEditorNavSession() {
  const ctx = useContext(StoreEditorNavContext);
  return ctx?.session ?? null;
}

export function isOnlineStoreTab(tab: StoreEditorTab | null | undefined) {
  return (
    tab === "themes" ||
    tab === "pages" ||
    tab === "online-settings" ||
    tab === "customize" ||
    tab === "navigation"
  );
}

/** Shared store-context sidebar tabs (editor + nested pages like order detail). */
export function buildStoreEditorNavTabs(
  store: Pick<
    ClientStore,
    "mode" | "products" | "theme"
  > & {
    submissionsCount?: number;
  }
): StoreEditorNavTab[] {
  const mode = store.mode || "order";
  const submissionsCount =
    typeof store.submissionsCount === "number" ? store.submissionsCount : null;

  const tabs: StoreEditorNavTab[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
  ];

  if (!isClientStoreShowMode({ mode })) {
    tabs.push({
      id: "orders",
      label: isClientStoreReviewMode({ mode })
        ? "Reviews"
        : mode === "request"
          ? "Requests"
          : "Orders",
      icon: ListOrdered,
      ...(submissionsCount !== null ? { count: submissionsCount } : {}),
    });
  }

  tabs.push(
    {
      id: "products",
      label: "Products",
      icon: Package,
    },
    {
      id: "collections",
      label: "Collections",
      icon: Layers,
    },
    {
      id: "themes",
      label: "Themes",
      icon: LayoutTemplate,
      group: "online-store",
    },
    {
      id: "pages",
      label: "Pages",
      icon: FileText,
      group: "online-store",
    },
    {
      id: "online-settings",
      label: "Preferences",
      icon: Menu,
      group: "online-store",
    },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    { id: "share", label: "Share", icon: Link2 }
  );

  if (isClientStoreSaleMode({ mode })) {
    tabs.push({ id: "employees", label: "Employees", icon: Users });
  }

  tabs.push({ id: "settings", label: "Settings", icon: Settings2 });
  return tabs;
}

