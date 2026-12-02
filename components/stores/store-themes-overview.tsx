"use client";

import { useMemo } from "react";
import {
  ExternalLink,
  Eye,
  LayoutTemplate,
  MoreHorizontal,
  Pencil,
} from "lucide-react";
import { StoreSectionRenderer } from "@/components/stores/store-section-renderer";
import { StoreThemePresetCard } from "@/components/stores/store-theme-preset-card";
import { Button } from "@/components/ui/button";
import {
  ensureStoreTheme,
  getPageById,
  themeDesignClassName,
  themeDesignStyle,
  type ClientStoreTheme,
} from "@/lib/client-store-theme";
import {
  CLIENT_STORE_THEME_PRESETS,
  getClientStoreThemePreset,
} from "@/lib/client-store-theme-presets";
import { storeThemeFontClassName } from "@/lib/store-theme-fonts";
import type { ClientStore } from "@/lib/client-stores";
import {
  clientStoreStaffPreviewPath,
  clientStoreStatusLabel,
  resolveClientStoreShareUrl,
} from "@/lib/client-stores";
import {
  dashboardCardClass,
  dashboardControlClass,
  dashboardPrimaryButtonClass,
} from "@/lib/dashboard-styles";
import { formatDateTime } from "@/lib/format";
import {
  CUSTOMER_ACCENT_OPTIONS,
  type CustomerAccentKey,
} from "@/lib/production-customer-colors";
import { cn } from "@/lib/utils";

export function StoreThemesOverview({
  store,
  theme,
  pageBackgroundColor,
  accentColorKey,
  tenantSlug,
  onEditTheme,
  onApplyPreset,
}: {
  store: ClientStore;
  theme: ClientStoreTheme;
  pageBackgroundColor?: string;
  accentColorKey: CustomerAccentKey | null;
  tenantSlug?: string;
  onEditTheme: () => void;
  onApplyPreset: (presetId: string) => void;
}) {
  const safeTheme = useMemo(() => ensureStoreTheme(theme), [theme]);
  const homePage =
    getPageById(safeTheme, safeTheme.pages.find((p) => p.handle === "home")?.id) ||
    safeTheme.pages[0] ||
    null;
  const previewSections = (homePage?.sections || []).filter(
    (section) => section.enabled
  );

  const accent =
    CUSTOMER_ACCENT_OPTIONS.find((opt) => opt.key === accentColorKey) ||
    CUSTOMER_ACCENT_OPTIONS[0];
  const activePreset = getClientStoreThemePreset(safeTheme.presetId);

  const publicProducts = useMemo(
    () =>
      (store.products || [])
        .filter((product) => product.enabled)
        .map((product) => ({
          id: product.id,
          name: product.name,
          description: product.description,
          insights: product.insights,
          brand: product.brand,
          color: product.color,
          colors: product.colors,
          colorVariants: product.colorVariants,
          productKind: product.productKind,
          sizes: product.sizes,
          mockupUrl: product.mockupUrl,
          galleryUrls: product.galleryUrls,
          tags: product.tags || [],
          sellPrice: product.sellPrice,
          decorationType: product.decorationType,
          decorationLocations: product.decorationLocations || [],
          minOrderQty: product.minOrderQty,
          setupFee: product.setupFee,
          priceBreaks: product.priceBreaks || [],
        })),
    [store.products]
  );

  const shareUrl = resolveClientStoreShareUrl({
    ...store,
    tenantSlug: store.tenantSlug || tenantSlug || undefined,
  });
  const previewPath = clientStoreStaffPreviewPath(store.id);
  const canOpenLive = Boolean(shareUrl && store.status === "published");

  const lastSaved = store.updatedAt ? formatDateTime(store.updatedAt) : null;
  const statusLabel = clientStoreStatusLabel(store.status);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-[18px] font-semibold tracking-tight text-[#303030]">
            Online Store
          </h2>
          <p className="mt-1 text-[13px] text-[#8a8a8a]">
            Choose a starting look, then edit sections and branding. Applying a
            theme updates this draft — save to put it on the storefront.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={previewPath}
            target="_blank"
            rel="noreferrer"
            className={cn(
              dashboardControlClass,
              "inline-flex h-8 items-center gap-1.5 px-2.5 text-[13px]"
            )}
          >
            <Eye className="size-3.5" />
            Try shopping
          </a>
          {canOpenLive ? (
            <a
              href={shareUrl}
              target="_blank"
              rel="noreferrer"
              className={cn(
                dashboardControlClass,
                "inline-flex h-8 items-center gap-1.5 px-2.5 text-[13px]"
              )}
            >
              <ExternalLink className="size-3.5" />
              View live store
            </a>
          ) : null}
          <Button
            type="button"
            className={dashboardPrimaryButtonClass}
            onClick={onEditTheme}
          >
            <Pencil className="size-3.5" />
            Edit theme
          </Button>
        </div>
      </div>

      <div className={cn(dashboardCardClass, "overflow-hidden p-0")}>
        <div className="border-b border-[#ebebeb] bg-[#fafafa] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <div
              className="flex size-7 items-center justify-center rounded-md"
              style={{ background: accent?.swatch || "#eef1ff" }}
            >
              <LayoutTemplate className="size-3.5 text-[#303030]" />
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-[#303030]">
                {activePreset?.name || "Custom theme"}
              </p>
              <p className="text-[12px] text-[#8a8a8a]">
                Current theme · {statusLabel}
                {lastSaved ? ` · Last saved ${lastSaved}` : ""}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-[#e8e8ea] p-4 sm:p-6">
          <div
            className={cn(
              "mx-auto max-w-[980px] overflow-hidden rounded-xl border border-[#d4d4d4] bg-white shadow-[0_12px_40px_rgba(26,26,26,0.08)]",
              storeThemeFontClassName,
              themeDesignClassName(safeTheme.design)
            )}
            style={{
              background: pageBackgroundColor || "#ffffff",
              ...themeDesignStyle(safeTheme.design),
            }}
          >
            <div className="flex h-11 items-center justify-between gap-3 border-b border-[#e3e3e3] px-4">
              <div className="flex min-w-0 items-center gap-2">
                {safeTheme.navigation?.logoMode === "none" ? null : safeTheme
                    .navigation?.logoMode === "custom" &&
                  safeTheme.navigation.customLogoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={safeTheme.navigation.customLogoUrl}
                    alt=""
                    className="h-6 w-auto object-contain"
                  />
                ) : store.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={store.logoUrl}
                    alt=""
                    className="h-6 w-auto object-contain"
                  />
                ) : (
                  <span className="truncate text-[12px] font-semibold text-[#303030]">
                    {store.name}
                  </span>
                )}
                {safeTheme.navigation?.showStoreName !== false &&
                (store.logoUrl ||
                  safeTheme.navigation?.logoMode === "custom" ||
                  safeTheme.navigation?.logoMode === "none") ? (
                  <span className="truncate text-[12px] font-semibold text-[#303030]">
                    {store.name}
                  </span>
                ) : null}
              </div>
              <div className="flex min-w-0 items-center gap-1 overflow-hidden">
                {(safeTheme.navigation?.items || [])
                  .filter((item) => item.enabled !== false)
                  .slice(0, 4)
                  .map((item) => (
                    <span
                      key={item.id}
                      className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium text-[#8a8a8a]"
                    >
                      {item.label}
                    </span>
                  ))}
              </div>
            </div>

            <div className="pointer-events-none select-none">
              {previewSections.length === 0 ? (
                <div className="flex min-h-[280px] flex-col items-center justify-center gap-2 px-6 py-16 text-center">
                  <LayoutTemplate className="size-8 text-[#c7c7cc]" />
                  <p className="text-[14px] font-medium text-[#303030]">
                    No sections on the home page yet
                  </p>
                  <p className="max-w-sm text-[12px] text-[#8a8a8a]">
                    Open the theme editor to add a hero, product grid, or other
                    widgets.
                  </p>
                </div>
              ) : (
                previewSections.map((section) => (
                  <StoreSectionRenderer
                    key={section.id}
                    section={section}
                    products={publicProducts}
                    collections={safeTheme.collections}
                    accentHex={accent.hex}
                    compact
                    theme={safeTheme}
                    previewProduct={publicProducts[0] || null}
                  />
                ))
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-[#ebebeb] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-[#303030]">
              {store.name}
            </p>
            <p className="mt-0.5 text-[12px] text-[#8a8a8a]">
              {store.company || store.customerName || "Client store"}
              {lastSaved ? ` · Last saved ${lastSaved}` : ""}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={previewPath}
              target="_blank"
              rel="noreferrer"
              className={cn(
                dashboardControlClass,
                "inline-flex h-8 items-center gap-1.5 px-2.5 text-[13px]"
              )}
            >
              <Eye className="size-3.5" />
              Try shopping
            </a>
            <Button
              type="button"
              className={dashboardPrimaryButtonClass}
              onClick={onEditTheme}
            >
              <Pencil className="size-3.5" />
              Edit theme
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="text-[#616161]"
              disabled
              title="More actions coming soon"
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </div>
        </div>
      </div>

      <section className="space-y-3">
        <div>
          <h3 className="text-[15px] font-semibold tracking-tight text-[#303030]">
            Theme library
          </h3>
          <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-[#8a8a8a]">
            Ten starting looks for print and apparel stores. Products,
            collections, and your header menu stay in place.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {CLIENT_STORE_THEME_PRESETS.map((preset) => (
            <StoreThemePresetCard
              key={preset.id}
              preset={preset}
              active={safeTheme.presetId === preset.id}
              onUse={() => onApplyPreset(preset.id)}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
