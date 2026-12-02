"use client";

import {
  Check,
  ChevronDown,
  Eye,
  Home,
  Loader2,
  Monitor,
  Settings,
  Smartphone,
} from "lucide-react";
import { useStaffUnsavedChanges } from "@/components/layout/staff-unsaved-changes-provider";
import { useThemeEditorChrome } from "@/components/stores/theme-editor-chrome-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  dashboardSelectContentClass,
  dashboardSelectItemClass,
} from "@/lib/dashboard-styles";
import { cn } from "@/lib/utils";

export function ThemeEditorTopBar() {
  const chrome = useThemeEditorChrome();
  const { dirty, saving, attention, shaking, save, discard } =
    useStaffUnsavedChanges();
  const activePage =
    chrome?.pages.find((page) => page.id === chrome.activePageId) ||
    chrome?.pages[0];

  return (
    <header className="relative z-40 grid h-[52px] shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-[#e3e3e3] bg-white px-3 sm:px-4">
      <div className="flex items-center gap-0.5">
        <button
          type="button"
          aria-label="Leave theme editor"
          title="Leave theme editor"
          onClick={() => chrome?.onExit()}
          disabled={!chrome}
          className="inline-flex size-8 items-center justify-center rounded-lg text-[#303030] hover:bg-[#f1f1f1] disabled:opacity-40"
        >
          <LeaveEditorIcon />
        </button>
        <button
          type="button"
          aria-label="Theme settings"
          title="Theme settings"
          aria-pressed={Boolean(chrome?.settingsOpen)}
          onClick={() => {
            if (!chrome) return;
            chrome.onSettingsOpenChange(!chrome.settingsOpen);
          }}
          disabled={!chrome}
          className={cn(
            "inline-flex size-8 items-center justify-center rounded-lg disabled:opacity-40",
            chrome?.settingsOpen
              ? "bg-[#f1f1f1] text-[#303030]"
              : "text-[#303030] hover:bg-[#f1f1f1]"
          )}
        >
          <Settings className="size-4" />
        </button>
      </div>

      <div className="flex min-w-0 items-center justify-center gap-2">
        <span className="max-w-[140px] truncate text-[13px] font-medium text-[#303030] sm:max-w-[220px]">
          {chrome?.storeName || "Theme editor"}
        </span>
        {chrome ? (
          <span
            className={cn(
              "shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold",
              chrome.statusLabel === "Active"
                ? "bg-[#cdfee1] text-[#0c5132]"
                : "bg-[#f1f1f1] text-[#616161]"
            )}
          >
            {chrome.statusLabel}
          </span>
        ) : null}
        {chrome && chrome.pages.length > 0 ? (
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Page"
              className="inline-flex h-8 max-w-[180px] items-center gap-1.5 rounded-lg border border-[#e3e3e3] bg-white px-2 text-[13px] font-medium text-[#303030] outline-none transition-colors hover:bg-[#fafafa] focus-visible:border-[#c9cccf] data-popup-open:bg-[#fafafa]"
            >
              <Home className="size-3.5 shrink-0 text-[#616161]" />
              <span className="min-w-0 truncate">{activePage?.title || "Page"}</span>
              <ChevronDown className="size-3.5 shrink-0 text-[#8a8a8a]" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="center"
              className={cn(dashboardSelectContentClass, "min-w-[200px]")}
            >
              {chrome.pages.map((page) => {
                const selected = page.id === activePage?.id;
                return (
                  <DropdownMenuItem
                    key={page.id}
                    className={cn(
                      dashboardSelectItemClass,
                      "justify-between gap-3"
                    )}
                    onClick={() => chrome.onPageChange(page.id)}
                  >
                    <span className="truncate">{page.title}</span>
                    {selected ? (
                      <Check className="size-3.5 text-[#303030]" />
                    ) : (
                      <span className="size-3.5" />
                    )}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>

      <div className="flex items-center justify-end gap-2">
        {chrome?.previewPath ? (
          <a
            href={chrome.previewPath}
            target="_blank"
            rel="noreferrer"
            className="hidden h-8 items-center gap-1.5 rounded-lg border border-[#e3e3e3] bg-white px-2.5 text-[13px] font-medium text-[#303030] hover:bg-[#fafafa] sm:inline-flex"
          >
            <Eye className="size-3.5 text-[#616161]" />
            Try shopping
          </a>
        ) : null}
        <div className="flex rounded-lg border border-[#e3e3e3] p-0.5">
          <button
            type="button"
            aria-label="Desktop preview"
            aria-pressed={chrome?.previewWidth !== "mobile"}
            disabled={!chrome}
            onClick={() => chrome?.onPreviewWidthChange("desktop")}
            className={cn(
              "inline-flex size-7 items-center justify-center rounded-md",
              chrome?.previewWidth !== "mobile"
                ? "bg-[#f1f1f1] text-[#303030]"
                : "text-[#8a8a8a] hover:text-[#303030]"
            )}
          >
            <Monitor className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label="Mobile preview"
            aria-pressed={chrome?.previewWidth === "mobile"}
            disabled={!chrome}
            onClick={() => chrome?.onPreviewWidthChange("mobile")}
            className={cn(
              "inline-flex size-7 items-center justify-center rounded-md",
              chrome?.previewWidth === "mobile"
                ? "bg-[#f1f1f1] text-[#303030]"
                : "text-[#8a8a8a] hover:text-[#303030]"
            )}
          >
            <Smartphone className="size-3.5" />
          </button>
        </div>
        <div
          className={cn(
            "flex items-center gap-1.5 rounded-lg",
            shaking && dirty && "animate-[unsaved-shake_0.5s_ease-in-out]",
            attention && dirty && "bg-brand-primary p-1"
          )}
        >
          {dirty ? (
            <button
              type="button"
              disabled={saving}
              onClick={discard}
              className={cn(
                "inline-flex h-8 items-center rounded-lg px-2.5 text-[13px] font-medium",
                attention
                  ? "text-white hover:bg-white/15"
                  : "text-[#616161] hover:bg-[#f1f1f1] hover:text-[#303030]"
              )}
            >
              Discard
            </button>
          ) : null}
          <button
            type="button"
            disabled={!dirty || saving}
            onClick={() => void save()}
            className={cn(
              "inline-flex h-8 min-w-[72px] items-center justify-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold transition-colors",
              !dirty && "cursor-default bg-[#f1f1f1] text-[#b5b5b5]",
              dirty && !attention && "bg-[#303030] text-white hover:bg-[#1a1a1a]",
              attention && dirty && "bg-white text-brand-primary hover:bg-white"
            )}
          >
            {saving ? <Loader2 className="size-3.5 animate-spin" /> : null}
            {saving ? "Saving" : "Save"}
          </button>
        </div>
      </div>
    </header>
  );
}

function LeaveEditorIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="size-4"
      fill="none"
      aria-hidden
    >
      <path
        d="M11.25 4.75h3.1c.76 0 1.4.64 1.4 1.4v7.7c0 .76-.64 1.4-1.4 1.4h-3.1"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M8.75 10H3.75M3.75 10 6.25 7.5M3.75 10 6.25 12.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
