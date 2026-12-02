"use client";

import {
  normalizeStoreFooter,
  type ClientStoreFooter,
} from "@/lib/client-store-theme";
import { cn } from "@/lib/utils";

export function StoreFooter({
  storeName,
  footer,
  className,
}: {
  storeName: string;
  footer?: ClientStoreFooter | null;
  className?: string;
}) {
  const next = normalizeStoreFooter(footer);
  if (!next.enabled) return null;
  if (!next.showStoreName && !next.text.trim()) return null;

  return (
    <footer className={cn("border-t border-[#e3e3e3] px-4 py-8 sm:px-6", className)}>
      <div className="mx-auto max-w-[var(--store-content-max,1200px)] text-center">
        {next.showStoreName ? (
          <p className="text-[13px] font-semibold text-[#303030]">{storeName}</p>
        ) : null}
        {next.text.trim() ? (
          <p
            className={cn(
              "text-[12px] leading-relaxed text-[#616161]",
              next.showStoreName && "mt-1"
            )}
          >
            {next.text.trim()}
          </p>
        ) : null}
      </div>
    </footer>
  );
}
