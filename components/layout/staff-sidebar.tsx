"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Settings } from "lucide-react";
import { StaffNavLinks } from "@/components/layout/staff-nav-links";
import { navItems } from "@/components/layout/nav-config";
import { useAuth } from "@/components/providers/auth-provider";
import { staffNav } from "@/lib/staff-nav-theme";
import { cn } from "@/lib/utils";

export function StaffSidebar({
  embedded = false,
}: {
  /** When true, fills a parent rail (no outer width/border/hide rules). */
  embedded?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { signOut } = useAuth();
  const settingsActive = pathname.startsWith("/app/settings");

  return (
    <aside
      className={cn(
        "flex h-full w-[240px] shrink-0 flex-col",
        staffNav.sidebar,
        embedded
          ? null
          : cn("hidden border-r lg:flex", staffNav.sidebarBorder)
      )}
    >
      <div className="scroll-pane flex-1 min-h-0 overflow-y-auto overscroll-y-contain px-2 py-3">
        <StaffNavLinks />
      </div>

      <div className={cn("shrink-0 space-y-0.5 border-t p-2", staffNav.sidebarBorder)}>
        <Link
          href="/app/settings"
          className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors",
            settingsActive ? staffNav.linkActive : staffNav.link
          )}
        >
          <Settings className="size-[18px] shrink-0 opacity-90" />
          Settings
        </Link>
        <button
          type="button"
          onClick={async () => {
            await signOut();
            router.push("/login");
          }}
          className={cn(
            "flex w-full items-center gap-3 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors",
            staffNav.link
          )}
        >
          <LogOut className="size-[18px] shrink-0 opacity-90" />
          Log out
        </button>
      </div>
    </aside>
  );
}

export { navItems as mobileNavItems };
