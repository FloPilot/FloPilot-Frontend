"use client";

import Link from "next/link";
import { ArrowLeft, Store } from "lucide-react";
import {
  isOnlineStoreTab,
  useStoreEditorNavSession,
  type StoreEditorNavTab,
  type StoreEditorTab,
} from "@/components/stores/store-editor-nav-context";
import {
  clientStoreModeLabel,
  clientStoreStatusLabel,
} from "@/lib/client-stores";
import { staffNav } from "@/lib/staff-nav-theme";
import { cn } from "@/lib/utils";

function formatNavCount(count: number) {
  return new Intl.NumberFormat("en-US").format(count);
}

function NavButton({
  item,
  active,
  nested,
  onClick,
}: {
  item: StoreEditorNavTab;
  active: boolean;
  nested?: boolean;
  onClick: () => void;
}) {
  const Icon = item.icon;
  const showCount =
    typeof item.count === "number" && Number.isFinite(item.count);
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-lg text-left text-[13px] font-medium transition-colors",
        nested ? "py-1.5 pr-3 pl-10" : "px-3 py-1.5",
        active
          ? staffNav.linkActive
          : nested
            ? staffNav.childLink
            : staffNav.link
      )}
    >
      {!nested ? <Icon className="size-[18px] shrink-0 opacity-90" /> : null}
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {showCount ? (
        <span
          className={cn(
            "ml-auto inline-flex min-w-[1.5rem] shrink-0 items-center justify-center rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums",
            active
              ? "bg-[#ebebeb] text-[#616161]"
              : "bg-[#d4d4d4]/80 text-[#616161]"
          )}
        >
          {formatNavCount(item.count!)}
        </span>
      ) : null}
    </button>
  );
}

export function StoreContextSidebar({
  onNavigate,
  className,
}: {
  onNavigate?: () => void;
  className?: string;
}) {
  const session = useStoreEditorNavSession();

  if (!session) {
    return (
      <aside
        className={cn(
          "flex h-full w-[240px] shrink-0 flex-col",
          staffNav.sidebar,
          className
        )}
      >
        <div className={cn("shrink-0 border-b px-3 py-3", staffNav.sidebarBorder)}>
          <Link
            href="/app/stores"
            onClick={onNavigate}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[12px] font-medium transition-colors",
              staffNav.muted,
              "hover:bg-[#e3e3e3]/80 hover:text-[#303030]"
            )}
          >
            <ArrowLeft className="size-3.5 shrink-0" />
            Client Stores
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-4 text-[12px] text-[#8a8a8a]">
          Loading store…
        </div>
      </aside>
    );
  }

  const subtitle =
    session.company || session.customerName || clientStoreModeLabel(session.mode);

  const primaryTabs = session.tabs.filter((tab) => !tab.group);
  const onlineStoreTabs = session.tabs.filter(
    (tab) => tab.group === "online-store"
  );
  const onlineStoreActive =
    isOnlineStoreTab(session.tab) || session.themeEditorOpen;

  const go = (tab: StoreEditorTab) => {
    session.requestTabChange(tab);
    onNavigate?.();
  };

  const topIds = [
    "overview",
    "orders",
    "products",
    "collections",
  ] as const;

  return (
    <aside
      className={cn(
        "flex h-full w-[240px] shrink-0 flex-col",
        staffNav.sidebar,
        className
      )}
    >
      <div className={cn("shrink-0 border-b px-3 py-3", staffNav.sidebarBorder)}>
        <Link
          href="/app/stores"
          onClick={onNavigate}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[12px] font-medium transition-colors",
            staffNav.muted,
            "hover:bg-[#e3e3e3]/80 hover:text-[#303030]"
          )}
        >
          <ArrowLeft className="size-3.5 shrink-0" />
          Client Stores
        </Link>

        <div className="mt-3 flex items-center gap-3 px-1.5">
          <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#d4d4d4] bg-white shadow-sm">
            {session.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={session.logoUrl}
                alt=""
                className="size-full object-contain p-1"
              />
            ) : (
              <Store className="size-4 text-[#8a8a8a]" strokeWidth={1.75} />
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold leading-tight text-[#303030]">
              {session.name}
            </p>
            <p className="mt-0.5 truncate text-[11px] leading-tight text-[#8a8a8a]">
              {subtitle}
              {" · "}
              {clientStoreStatusLabel(session.status)}
            </p>
          </div>
        </div>
      </div>

      <div className="scroll-pane flex-1 min-h-0 overflow-y-auto overscroll-y-contain px-2 py-3">
        <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.04em] text-[#8a8a8a]">
          Store
        </p>
        <nav className="space-y-0.5">
          {topIds.map((id) => {
            const item = primaryTabs.find((tab) => tab.id === id);
            if (!item) return null;
            return (
              <NavButton
                key={item.id}
                item={item}
                active={!session.themeEditorOpen && session.tab === item.id}
                onClick={() => go(item.id)}
              />
            );
          })}
        </nav>

        <p className="mb-1.5 mt-4 px-3 text-[11px] font-semibold uppercase tracking-[0.04em] text-[#8a8a8a]">
          Sales channels
        </p>
        <nav className="space-y-0.5">
          <button
            type="button"
            onClick={() => go("themes")}
            className={cn(
              "flex w-full items-center gap-3 rounded-lg px-3 py-1.5 text-left text-[13px] font-medium transition-colors",
              onlineStoreActive
                ? "text-[#303030] hover:bg-[#e3e3e3]/80"
                : staffNav.link
            )}
          >
            <Store className="size-[18px] shrink-0 opacity-90" />
            <span className="truncate">Online Store</span>
          </button>
          {onlineStoreActive ? (
            <div className="space-y-0.5 pt-0.5">
              {onlineStoreTabs.map((item) => {
                const active = session.themeEditorOpen
                  ? item.id === "themes"
                  : session.tab === item.id;
                return (
                  <NavButton
                    key={item.id}
                    item={item}
                    nested
                    active={active}
                    onClick={() => go(item.id)}
                  />
                );
              })}
            </div>
          ) : null}
        </nav>

        <nav className="mt-4 space-y-0.5">
          {primaryTabs
            .filter((item) => !topIds.includes(item.id as (typeof topIds)[number]))
            .map((item) => (
              <NavButton
                key={item.id}
                item={item}
                active={!session.themeEditorOpen && session.tab === item.id}
                onClick={() => go(item.id)}
              />
            ))}
        </nav>
      </div>
    </aside>
  );
}
