"use client";

import { usePathname } from "next/navigation";
import { StaffSidebar } from "@/components/layout/staff-sidebar";
import { StoreContextSidebar } from "@/components/stores/store-context-sidebar";
import { useStoreEditorNavSession } from "@/components/stores/store-editor-nav-context";
import { staffNav } from "@/lib/staff-nav-theme";
import { cn } from "@/lib/utils";

/** Any store workspace path under /app/stores/[id]… (not the stores list). */
const STORE_CONTEXT_RE = /^\/app\/stores\/[^/]+(\/|$)/;
const THEME_EDITOR_RE = /^\/app\/stores\/[^/]+\/theme\/?$/;
const STORE_PREVIEW_RE = /^\/app\/stores\/[^/]+\/preview\/?$/;

export function useIsStoreEditorRoute() {
  const pathname = usePathname() || "";
  // Theme editor / staff preview use their own chrome; keep the store
  // context rail for store home + nested pages like /orders/[submissionId].
  if (THEME_EDITOR_RE.test(pathname) || STORE_PREVIEW_RE.test(pathname)) {
    return false;
  }
  return STORE_CONTEXT_RE.test(pathname);
}

export function useIsThemeEditorRoute() {
  const pathname = usePathname() || "";
  return THEME_EDITOR_RE.test(pathname);
}

export function useIsStorePreviewRoute() {
  const pathname = usePathname() || "";
  return STORE_PREVIEW_RE.test(pathname);
}

/** Immersive store chrome (theme editor or staff preview) — hide rails. */
export function useIsStoreImmersiveRoute() {
  const pathname = usePathname() || "";
  return THEME_EDITOR_RE.test(pathname) || STORE_PREVIEW_RE.test(pathname);
}

/**
 * Dual-rail left nav: main staff sidebar ↔ client-store context sidebar.
 * On /app/stores/[id] (and nested store pages), the main rail slides away
 * and the store rail fades in. Production orders under /app/orders stay on
 * the main staff nav.
 */
export function StaffSidebarRail() {
  const storeRoute = useIsStoreEditorRoute();
  const immersiveRoute = useIsStoreImmersiveRoute();
  const session = useStoreEditorNavSession();
  const showStoreNav = storeRoute;

  if (immersiveRoute) return null;

  return (
    <div
      className={cn(
        "relative hidden h-full shrink-0 overflow-hidden border-r lg:block",
        staffNav.sidebarBorder,
        "transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
        "w-[240px]"
      )}
      aria-label={showStoreNav ? "Store navigation" : "Workspace navigation"}
    >
      <div
        className={cn(
          "absolute inset-y-0 left-0 flex w-[240px] transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          showStoreNav
            ? "pointer-events-none -translate-x-3 opacity-0"
            : "translate-x-0 opacity-100"
        )}
      >
        <StaffSidebar embedded />
      </div>

      <div
        className={cn(
          "absolute inset-y-0 left-0 flex w-[240px] transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          showStoreNav
            ? "translate-x-0 opacity-100"
            : "pointer-events-none translate-x-3 opacity-0"
        )}
      >
        {/* Keep mounted while on the route so the enter animation can run;
            session may still be loading from StoreEditorView. */}
        {showStoreNav || session ? <StoreContextSidebar /> : null}
      </div>
    </div>
  );
}
