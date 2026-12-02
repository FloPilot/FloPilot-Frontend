"use client";

import { FloPilotWatermark } from "@/components/branding/flopilot-watermark";
import { HelpDocsProvider } from "@/components/help/help-docs-provider";
import { StaffHelpDocsModal } from "@/components/help/staff-help-docs-modal";
import { DepartmentNotesAlert } from "@/components/orders/department-notes-alert";
import { NotificationsProvider } from "@/components/providers/notifications-provider";
import { NewOrderDialogHost } from "@/components/providers/new-order-provider";
import { WorkspaceScopeProvider } from "@/components/providers/workspace-scope-provider";
import { StaffSearchProvider } from "@/components/layout/staff-search-provider";
import {
  StaffSidebarRail,
  useIsStoreImmersiveRoute,
  useIsStorePreviewRoute,
  useIsThemeEditorRoute,
} from "@/components/layout/staff-sidebar-rail";
import { StaffTopBar } from "@/components/layout/staff-top-bar";
import { ThemeEditorChromeProvider } from "@/components/stores/theme-editor-chrome-context";
import { ThemeEditorTopBar } from "@/components/stores/theme-editor-top-bar";
import { WorkspaceScopeBar } from "@/components/layout/workspace-scope-bar";
import { StaffUnsavedChangesProvider } from "@/components/layout/staff-unsaved-changes-provider";
import { StoreEditorNavProvider } from "@/components/stores/store-editor-nav-context";
import { useLockDocumentScroll } from "@/hooks/use-lock-document-scroll";
import { staffNav } from "@/lib/staff-nav-theme";
import { cn } from "@/lib/utils";

export function StaffAppShell({ children }: { children: React.ReactNode }) {
  useLockDocumentScroll();
  const themeEditor = useIsThemeEditorRoute();
  const storePreview = useIsStorePreviewRoute();
  const immersive = useIsStoreImmersiveRoute();

  return (
    <NotificationsProvider>
      <StaffUnsavedChangesProvider>
        <StaffSearchProvider>
          <WorkspaceScopeProvider>
            <StoreEditorNavProvider>
              <HelpDocsProvider>
                <ThemeEditorChromeProvider>
                <div
                  className={cn(
                    "flex h-dvh max-h-dvh min-h-0 flex-col overflow-hidden",
                    staffNav.content
                  )}
                >
                  {themeEditor ? (
                    <ThemeEditorTopBar />
                  ) : storePreview ? null : (
                    <StaffTopBar />
                  )}
                  {immersive ? null : <WorkspaceScopeBar />}
                  <div className="flex min-h-0 flex-1">
                    {immersive ? null : <StaffSidebarRail />}
                    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                      <div
                        className={cn(
                          "scroll-pane flex min-h-0 flex-1 flex-col overflow-x-hidden overscroll-y-contain",
                          immersive ? "overflow-hidden" : "overflow-y-auto"
                        )}
                      >
                        {children}
                      </div>
                      {immersive ? null : <FloPilotWatermark />}
                    </div>
                  </div>
                </div>
                <StaffHelpDocsModal />
                <NewOrderDialogHost />
                <DepartmentNotesAlert />
                </ThemeEditorChromeProvider>
              </HelpDocsProvider>
            </StoreEditorNavProvider>
          </WorkspaceScopeProvider>
        </StaffSearchProvider>
      </StaffUnsavedChangesProvider>
    </NotificationsProvider>
  );
}
