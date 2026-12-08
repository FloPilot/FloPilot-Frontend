"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type {
  ClientStoreSection,
  StoreSectionSettings,
} from "@/lib/client-store-theme";
import type { PublicClientStoreProduct } from "@/lib/client-stores";
import {
  getClientStoreInventoryQty,
  getMockupsForColor,
  getPrimaryMockupUrl,
  getProductColorNames,
  normalizeClientStoreFulfillmentMode,
} from "@/lib/client-stores";
import { sampleImageCornerColor } from "@/lib/sample-image-color";
import { StoreProductCommerceMeta } from "@/components/stores/store-product-commerce-meta";
import {
  StoreProductPriceBreaksTable,
  StoreProductPriceLabel,
} from "@/components/stores/store-product-price-breaks";
import { StoreQtyStepper } from "@/components/stores/store-qty-stepper";
import { resolveClientStoreUnitPrice } from "@/lib/client-stores";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

type ProductDetailControls = {
  size: string;
  color: string;
  qty: number;
  mockupIndex: number;
  onSizeChange: (size: string) => void;
  onColorChange: (color: string) => void;
  onQtyChange: (qty: number) => void;
  onMockupIndexChange: (index: number) => void;
  onAddToCart: () => void;
  storeOpen?: boolean;
  brandFallback?: string;
  error?: string | null;
  /**
   * When true (color-breakout listings), show the active color as text only —
   * shoppers pick a different color from its own product card.
   */
  lockColor?: boolean;
  /** Order request stores: pick a quantity per size, no stock or payment. */
  request?: {
    sizeQtys: Record<string, number>;
    onSizeQtyChange: (size: string, qty: number) => void;
    /** Pieces of this product + color already in the request, by size. */
    inRequest: Record<string, number>;
  };
};

function RequestSizeCell({
  size,
  qty,
  inRequest,
  accentHex,
  onChange,
}: {
  size: string;
  qty: number;
  inRequest: number;
  accentHex: string;
  onChange: (qty: number) => void;
}) {
  const active = qty > 0;
  return (
    <div
      className={cn(
        "rounded-lg border bg-white px-2 pt-2 pb-1.5 transition-colors",
        active ? "border-transparent" : "border-[#e3e3e3]"
      )}
      style={
        active
          ? { boxShadow: `0 0 0 1.5px ${accentHex}`, background: `${accentHex}0d` }
          : undefined
      }
    >
      <div className="flex items-baseline justify-between gap-1 px-0.5">
        <span className="text-[13px] font-semibold text-[#303030]">{size}</span>
        {inRequest > 0 ? (
          <span className="text-[10px] font-medium text-[#8a8a8a]">
            {inRequest} added
          </span>
        ) : null}
      </div>
      <div className="mt-1.5 flex items-center">
        <button
          type="button"
          aria-label={`Fewer ${size}`}
          disabled={qty <= 0}
          onClick={() => onChange(Math.max(0, qty - 1))}
          className="flex size-7 shrink-0 items-center justify-center rounded-md text-[15px] text-[#616161] transition-colors hover:bg-[#f1f1f1] disabled:opacity-30"
        >
          −
        </button>
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          aria-label={`${size} quantity`}
          placeholder="0"
          value={qty ? String(qty) : ""}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => {
            const next = event.target.value.replace(/[^\d]/g, "").slice(0, 5);
            onChange(next ? Math.floor(Number(next)) : 0);
          }}
          className="h-7 w-full min-w-0 bg-transparent text-center text-[14px] font-semibold tabular-nums text-[#303030] outline-none placeholder:font-normal placeholder:text-[#c0c0c4]"
        />
        <button
          type="button"
          aria-label={`More ${size}`}
          onClick={() => onChange(qty + 1)}
          className="flex size-7 shrink-0 items-center justify-center rounded-md text-[15px] text-[#616161] transition-colors hover:bg-[#f1f1f1]"
        >
          +
        </button>
      </div>
    </div>
  );
}

function cardShadowClass(
  shadow?: StoreSectionSettings["cardShadow"]
): string {
  if (shadow === "none") return "";
  if (shadow === "medium") {
    return "shadow-[0_8px_24px_rgba(26,26,26,0.10)]";
  }
  if (shadow === "strong") {
    return "shadow-[0_14px_36px_rgba(26,26,26,0.14)]";
  }
  return "shadow-[0_4px_16px_rgba(26,26,26,0.06)]";
}

function useProductMediaBackground(
  imageUrl: string | undefined,
  settings: StoreSectionSettings
) {
  const mode = settings.cardBackgroundMode || "auto";
  const custom = settings.cardBackgroundColor || "#ffffff";
  const [autoBg, setAutoBg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (mode !== "auto" || !imageUrl) {
      setAutoBg(null);
      return;
    }
    void sampleImageCornerColor(imageUrl).then((color) => {
      if (!cancelled) setAutoBg(color);
    });
    return () => {
      cancelled = true;
    };
  }, [mode, imageUrl]);

  return mode === "custom" ? custom : autoBg || custom;
}

function ProductMediaFrame({
  imageUrl,
  settings,
  className,
  children,
}: {
  imageUrl?: string;
  settings: StoreSectionSettings;
  className?: string;
  children: React.ReactNode;
}) {
  const mediaBg = useProductMediaBackground(imageUrl, settings);
  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl",
        cardShadowClass(settings.cardShadow || "soft"),
        className
      )}
      style={{ background: mediaBg }}
    >
      {children}
    </div>
  );
}

/** Compact thumb that inherits product-page media background + shadow settings. */
export function StoreProductMediaThumb({
  imageUrl,
  settings,
  className,
}: {
  imageUrl?: string;
  settings?: StoreSectionSettings | null;
  className?: string;
}) {
  const resolved: StoreSectionSettings = {
    cardBackgroundMode: settings?.cardBackgroundMode || "auto",
    cardBackgroundColor: settings?.cardBackgroundColor || "#ffffff",
    cardShadow: settings?.cardShadow || "soft",
  };
  return (
    <ProductMediaFrame
      imageUrl={imageUrl}
      settings={resolved}
      className={cn("size-16 shrink-0 rounded-lg", className)}
    >
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt=""
          className="size-full object-contain p-1.5"
        />
      ) : null}
    </ProductMediaFrame>
  );
}

export function StoreProductDetailPreview({
  section,
  product,
  accentHex,
  compact = false,
}: {
  section: ClientStoreSection;
  product?: PublicClientStoreProduct | null;
  accentHex: string;
  compact?: boolean;
}) {
  const settings = section.settings || {};
  const bg = settings.backgroundColor || "#ffffff";
  const textColor = settings.textColor || "#303030";
  const colorNames = product ? getProductColorNames(product) : [];
  const activeColor = colorNames[0] || "";
  const mockups = product
    ? getMockupsForColor(product, activeColor || undefined)
    : [];
  const image =
    mockups[0] || (product ? getPrimaryMockupUrl(product) : undefined);
  const enabledSizes = (product?.sizes || []).filter((row) => row.enabled);
  const activeSize = enabledSizes[0]?.size || "";
  const thumbBg = settings.cardBackgroundColor || "#ffffff";

  return (
    <section
      className={cn(compact ? "px-4 py-6" : "px-4 py-8 sm:px-6 sm:py-10")}
      style={{ background: bg, color: textColor }}
    >
      <div className="mx-auto grid max-w-[var(--store-content-max,1200px)] gap-6 lg:grid-cols-2 lg:gap-10">
        <div>
          <ProductMediaFrame
            imageUrl={image}
            settings={settings}
            className="aspect-square"
          >
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={image}
                alt=""
                className="size-full object-contain p-4"
              />
            ) : (
              <div className="flex size-full items-center justify-center text-[13px] text-[#8a8a8a]">
                Product preview
              </div>
            )}
          </ProductMediaFrame>
          {mockups.length > 1 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {mockups.slice(0, 4).map((url, index) => (
                <div
                  key={`${url.slice(0, 24)}-${index}`}
                  className={cn(
                    "size-14 overflow-hidden rounded-md border",
                    index === 0 ? "border-[#303030]" : "border-transparent"
                  )}
                  style={{ background: thumbBg }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    alt=""
                    className="size-full object-contain p-1"
                  />
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div className="lg:pt-2">
          <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-[#8a8a8a]">
            {settings.title || product?.brand || "Product"}
          </p>
          <h2
            className={cn(
              "mt-2 font-semibold tracking-tight",
              compact ? "text-[1.35rem]" : "text-[1.75rem] sm:text-[2rem]"
            )}
          >
            {product?.name || "Sample product"}
          </h2>
          <StoreProductPriceLabel
            product={product}
            className="mt-3 text-[1.15rem] font-semibold"
          />
          <StoreProductPriceBreaksTable product={product} />
          <StoreProductCommerceMeta product={product} density="detail" />
          {product?.description ? (
            <p className="mt-3 text-[13px] leading-relaxed opacity-80">
              {product.description}
            </p>
          ) : null}
          {settings.body ? (
            <p className="mt-3 text-[13px] leading-relaxed opacity-70">
              {settings.body}
            </p>
          ) : null}

          {colorNames.length > 0 ? (
            <div className={cn(compact ? "mt-5" : "mt-8")}>
              <div className="flex items-baseline justify-between">
                <p className="text-[13px] font-medium">Color</p>
                {activeColor ? (
                  <span className="text-[12px] opacity-70">{activeColor}</span>
                ) : null}
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {colorNames.map((option) => {
                  const variant = product?.colorVariants?.find(
                    (entry) => entry.name === option
                  );
                  const active = activeColor === option;
                  return (
                    <div
                      key={option}
                      data-variant-pill=""
                      style={{ borderRadius: "var(--store-pill-radius, 6px)" }}
                      className={cn(
                        "inline-flex items-center gap-2 rounded-md border px-3 py-2 text-[13px]",
                        active
                          ? "border-[#303030] bg-[#303030] text-white"
                          : "border-[#e3e3e3] text-[#616161]"
                      )}
                    >
                      {variant?.colorHex ? (
                        <span
                          className="size-3.5 rounded-full border border-black/10"
                          style={{ background: variant.colorHex }}
                        />
                      ) : null}
                      {option}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div
            className={cn(
              colorNames.length > 0 ? "mt-5" : compact ? "mt-5" : "mt-8"
            )}
          >
            <p className="text-[13px] font-medium">Size</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {enabledSizes.length > 0 ? (
                enabledSizes.map((row) => {
                  const active = activeSize === row.size;
                  return (
                    <div
                      key={row.size}
                      data-variant-pill=""
                      style={{ borderRadius: "var(--store-pill-radius, 6px)" }}
                      className={cn(
                        "min-w-11 rounded-md border px-3 py-2 text-center text-[13px] font-medium",
                        active
                          ? "border-[#303030] bg-[#303030] text-white"
                          : "border-[#e3e3e3] text-[#616161]"
                      )}
                    >
                      {row.size}
                    </div>
                  );
                })
              ) : (
                <p className="text-[12px] text-[#8a8a8a]">
                  Add enabled sizes on the product to preview them here.
                </p>
              )}
            </div>
          </div>

          <div className="mt-5">
            <p className="text-[13px] font-medium">Quantity</p>
            <div className="mt-2.5">
              <StoreQtyStepper value={1} onChange={() => {}} disabled />
            </div>
          </div>

          <div
            className="mt-6 inline-flex rounded-lg px-4 py-2.5 text-[13px] font-semibold text-white"
            style={{ background: accentHex }}
          >
            {settings.buttonLabel || "Add to cart"}
          </div>
        </div>
      </div>
    </section>
  );
}

export function StoreProductDetailInteractive({
  section,
  product,
  accentHex,
  controls,
  browseOnly = false,
}: {
  section: ClientStoreSection;
  product: PublicClientStoreProduct;
  accentHex: string;
  controls: ProductDetailControls;
  /** Catalog / show stores — view colors & sizes, no cart actions. */
  browseOnly?: boolean;
}) {
  const settings = section.settings || {};
  const bg = settings.backgroundColor || "#ffffff";
  const textColor = settings.textColor || "#303030";
  const mockups = getMockupsForColor(product, controls.color || undefined);
  const activeMockup =
    mockups[controls.mockupIndex] ||
    mockups[0] ||
    product.mockupUrl ||
    getPrimaryMockupUrl(product);
  const colorNames = getProductColorNames(product);
  const enabledSizes = product.sizes.filter((row) => row.enabled);
  const thumbBg = settings.cardBackgroundColor || "#ffffff";
  const request = browseOnly ? undefined : controls.request;
  const requestPieces = request
    ? enabledSizes.reduce(
        (sum, row) => sum + (request.sizeQtys[row.size] || 0),
        0
      )
    : 0;
  const alreadyRequested = request
    ? Object.values(request.inRequest).reduce((sum, qty) => sum + qty, 0)
    : 0;
  const priceQty = request
    ? Math.max(1, requestPieces + alreadyRequested)
    : controls.qty;
  const minOrderQty = Math.max(0, Math.floor(Number(product.minOrderQty) || 0));

  return (
    <section
      className="px-4 py-6 sm:px-6 sm:py-10"
      style={{ background: bg, color: textColor }}
    >
      <div className="mx-auto grid max-w-[var(--store-content-max,1200px)] gap-8 lg:grid-cols-2 lg:gap-12">
        <div>
          <ProductMediaFrame
            imageUrl={activeMockup}
            settings={settings}
            className="aspect-square"
          >
            {activeMockup ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={activeMockup}
                alt=""
                className="size-full object-contain p-4"
              />
            ) : (
              <div className="flex size-full items-center justify-center text-[13px] text-[#8a8a8a]">
                Product preview
              </div>
            )}
          </ProductMediaFrame>
          {mockups.length > 1 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {mockups.map((url, index) => (
                <button
                  key={`${url.slice(0, 24)}-${index}`}
                  type="button"
                  onClick={() => controls.onMockupIndexChange(index)}
                  className={cn(
                    "size-16 overflow-hidden rounded-md border",
                    controls.mockupIndex === index
                      ? "border-[#303030]"
                      : "border-transparent hover:border-[#c9cccf]"
                  )}
                  style={{ background: thumbBg }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    alt=""
                    className="size-full object-contain p-1"
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="lg:pt-2">
          <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-[#8a8a8a]">
            {settings.title ||
              product.brand ||
              controls.brandFallback ||
              "Product"}
          </p>
          <h1 className="mt-2 text-[1.75rem] font-semibold tracking-tight sm:text-[2rem]">
            {controls.lockColor && controls.color
              ? `${product.name} — ${controls.color}`
              : product.name}
          </h1>
          <p className="mt-3 text-[1.25rem] font-semibold tabular-nums">
            {product.sellPrice != null ? (
              <>
                {request ? (
                  <span className="mr-1.5 text-[12px] font-medium uppercase tracking-wide text-[#8a8a8a]">
                    Est.
                  </span>
                ) : null}
                {(product.priceBreaks || []).length > 0 ? (
                  <>
                    {formatCurrency(
                      resolveClientStoreUnitPrice(product, priceQty)
                    )}
                    <span className="ml-1.5 text-[12px] font-normal text-[#8a8a8a]">
                      /ea
                    </span>
                  </>
                ) : (
                  formatCurrency(product.sellPrice)
                )}
              </>
            ) : null}
          </p>
          {request && product.sellPrice != null ? (
            <p className="mt-1 text-[12px] text-[#8a8a8a]">
              Final pricing is confirmed by the shop — nothing is charged now.
            </p>
          ) : null}
          <StoreProductPriceBreaksTable
            product={product}
            activeQty={priceQty}
          />
          <StoreProductCommerceMeta product={product} density="detail" />
          {product.description ? (
            <p className="mt-4 text-[14px] leading-relaxed opacity-80">
              {product.description}
            </p>
          ) : null}
          {product.insights ? (
            <p className="mt-3 rounded-xl border border-amber-100 bg-amber-50/70 px-3.5 py-3 text-[13px] leading-relaxed text-[#5a4a2a]">
              {product.insights}
            </p>
          ) : null}
          {settings.body ? (
            <p className="mt-3 text-[13px] leading-relaxed opacity-70">
              {request
                ? "Enter how many you need in each size, then add them to your request."
                : controls.lockColor
                  ? "Choose your size, then add it to your cart."
                  : settings.body}
            </p>
          ) : null}

          {colorNames.length > 0 ? (
            <div className="mt-8">
              <div className="flex items-baseline justify-between">
                <Label className="text-[13px] font-medium">Color</Label>
                {controls.color ? (
                  <span className="text-[12px] opacity-70">{controls.color}</span>
                ) : null}
              </div>
              {controls.lockColor ? (
                <div className="mt-2.5 inline-flex items-center gap-2 rounded-md border border-[#e3e3e3] bg-[#fafafa] px-3 py-2 text-[13px] text-[#303030]">
                  {product.colorVariants?.find(
                    (entry) => entry.name === controls.color
                  )?.colorHex ? (
                    <span
                      className="size-3.5 rounded-full border border-black/10"
                      style={{
                        background:
                          product.colorVariants?.find(
                            (entry) => entry.name === controls.color
                          )?.colorHex || undefined,
                      }}
                    />
                  ) : null}
                  {controls.color || colorNames[0]}
                </div>
              ) : (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {colorNames.map((option) => {
                    const variant = product.colorVariants?.find(
                      (entry) => entry.name === option
                    );
                    const active = controls.color === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        data-variant-pill=""
                        style={{ borderRadius: "var(--store-pill-radius, 6px)" }}
                        onClick={() => controls.onColorChange(option)}
                        className={cn(
                          "inline-flex items-center gap-2 rounded-md border px-3 py-2 text-[13px] transition-colors",
                          active
                            ? "border-[#303030] bg-[#303030] text-white"
                            : "border-[#e3e3e3] text-[#616161] hover:border-[#c9cccf]"
                        )}
                      >
                        {variant?.colorHex ? (
                          <span
                            className="size-3.5 rounded-full border border-black/10"
                            style={{ background: variant.colorHex }}
                          />
                        ) : null}
                        {option}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}

          {request ? (
            <div className="mt-6">
              <div className="flex items-baseline justify-between gap-3">
                <Label className="text-[13px] font-medium">
                  Sizes & quantities
                </Label>
                {requestPieces > 0 ? (
                  <button
                    type="button"
                    className="text-[12px] text-[#8a8a8a] underline-offset-2 hover:text-[#303030] hover:underline"
                    onClick={() => {
                      for (const row of enabledSizes) {
                        if (request.sizeQtys[row.size]) {
                          request.onSizeQtyChange(row.size, 0);
                        }
                      }
                    }}
                  >
                    Clear
                  </button>
                ) : null}
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {enabledSizes.map((row) => (
                  <RequestSizeCell
                    key={row.size}
                    size={row.size}
                    qty={request.sizeQtys[row.size] || 0}
                    inRequest={request.inRequest[row.size] || 0}
                    accentHex={accentHex}
                    onChange={(next) => request.onSizeQtyChange(row.size, next)}
                  />
                ))}
              </div>
              {minOrderQty > 0 ? (
                <p className="mt-2 text-[12px] text-[#8a8a8a]">
                  Usual minimum is {minOrderQty} pieces for this item
                  {alreadyRequested > 0
                    ? ` · ${alreadyRequested} already in your request`
                    : ""}
                  . Need fewer? Request anyway and the shop will let you know.
                </p>
              ) : alreadyRequested > 0 ? (
                <p className="mt-2 text-[12px] text-[#8a8a8a]">
                  {alreadyRequested} already in your request — anything you add
                  here is added on top.
                </p>
              ) : null}
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Button
                  type="button"
                  disabled={requestPieces <= 0 || controls.storeOpen === false}
                  className="h-11 flex-1 rounded-lg text-[13px] font-semibold text-white hover:opacity-95 disabled:opacity-50"
                  style={{ background: accentHex }}
                  onClick={controls.onAddToCart}
                >
                  {requestPieces > 0
                    ? `Add ${requestPieces} ${requestPieces === 1 ? "piece" : "pieces"} to request`
                    : "Enter quantities to add"}
                </Button>
              </div>
            </div>
          ) : null}

          {!request ? (
          <div className="mt-6">
            <Label className="text-[13px] font-medium">Size</Label>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {enabledSizes.map((row) => {
                const active = controls.size === row.size;
                const warehouse =
                  normalizeClientStoreFulfillmentMode(
                    product.fulfillmentMode
                  ) === "warehouse";
                const onHand = warehouse
                  ? getClientStoreInventoryQty(product, {
                      colorName: controls.color,
                      size: row.size,
                    })
                  : Number.POSITIVE_INFINITY;
                const soldOut =
                  warehouse &&
                  product.allowBackorder !== true &&
                  onHand <= 0;
                return (
                  <button
                    key={row.size}
                    type="button"
                    data-variant-pill=""
                    style={{ borderRadius: "var(--store-pill-radius, 6px)" }}
                    disabled={soldOut}
                    onClick={() => controls.onSizeChange(row.size)}
                    className={cn(
                      "min-w-11 rounded-md border px-3 py-2 text-[13px] font-medium transition-colors",
                      soldOut && "cursor-not-allowed opacity-40",
                      active
                        ? "border-[#303030] bg-[#303030] text-white"
                        : "border-[#e3e3e3] text-[#616161] hover:border-[#c9cccf]"
                    )}
                  >
                    {row.size}
                  </button>
                );
              })}
            </div>
          </div>
          ) : null}

          {!browseOnly && !request ? (
            <div className="mt-6">
              <Label className="text-[13px] font-medium">Quantity</Label>
              <div className="mt-2.5">
                {(() => {
                  const warehouse =
                    normalizeClientStoreFulfillmentMode(
                      product.fulfillmentMode
                    ) === "warehouse";
                  const onHand = warehouse
                    ? getClientStoreInventoryQty(product, {
                        colorName: controls.color,
                        size: controls.size,
                      })
                    : Number.POSITIVE_INFINITY;
                  const minQty = Math.max(
                    1,
                    Math.floor(Number(product.minOrderQty) || 0) || 1
                  );
                  const stockLimited =
                    warehouse && product.allowBackorder !== true;
                  const maxQty = stockLimited
                    ? Math.max(0, Math.floor(onHand))
                    : undefined;
                  const stepperMin =
                    stockLimited && onHand <= 0 ? 0 : minQty;
                  return (
                    <StoreQtyStepper
                      value={controls.qty}
                      min={Math.max(1, stepperMin) || 1}
                      max={
                        maxQty != null && maxQty > 0
                          ? Math.max(1, maxQty)
                          : maxQty === 0
                            ? 1
                            : undefined
                      }
                      disabled={stockLimited && onHand <= 0}
                      onChange={controls.onQtyChange}
                    />
                  );
                })()}
              </div>
              {Number(product.minOrderQty) > 0 ? (
                <p className="mt-1.5 text-[11px] text-[#8a8a8a]">
                  Minimum {product.minOrderQty} pieces for this product
                </p>
              ) : null}
              {(() => {
                if (
                  normalizeClientStoreFulfillmentMode(
                    product.fulfillmentMode
                  ) !== "warehouse" ||
                  product.allowBackorder === true ||
                  !controls.size
                ) {
                  return null;
                }
                const onHand = getClientStoreInventoryQty(product, {
                  colorName: controls.color,
                  size: controls.size,
                });
                return (
                  <p className="mt-1.5 text-[11px] text-[#8a8a8a]">
                    {onHand > 0 ? `${onHand} in stock` : "Out of stock"}
                  </p>
                );
              })()}
            </div>
          ) : null}

          {!browseOnly && !request ? (
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button
                type="button"
                disabled={
                  !controls.size ||
                  controls.storeOpen === false ||
                  (normalizeClientStoreFulfillmentMode(
                    product.fulfillmentMode
                  ) === "warehouse" &&
                    product.allowBackorder !== true &&
                    getClientStoreInventoryQty(product, {
                      colorName: controls.color,
                      size: controls.size,
                    }) <= 0)
                }
                className="h-11 flex-1 rounded-lg text-[13px] font-semibold text-white hover:opacity-95 disabled:opacity-50"
                style={{ background: accentHex }}
                onClick={controls.onAddToCart}
              >
                {settings.buttonLabel || "Add to cart"}
              </Button>
            </div>
          ) : null}
          {controls.error ? (
            <p className="mt-3 text-[13px] text-red-700">{controls.error}</p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
