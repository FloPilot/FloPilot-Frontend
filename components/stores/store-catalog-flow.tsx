"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  closestCenter,
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowLeft,
  Check,
  GripVertical,
  ImagePlus,
  Loader2,
  Package,
  Plus,
  Search,
  Trash2,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { ClientStoreColorVariant, ClientStoreSizeOption } from "@/lib/client-stores";
import { normalizeMockupDisplayOrder } from "@/lib/client-stores";
import { readStoreMockupDataUrl } from "@/lib/artwork-preview";
import {
  dashboardGhostButtonClass,
  dashboardInsetSurfaceClass,
  dashboardTaskDetailClass,
  dashboardTaskTitleClass,
} from "@/lib/dashboard-styles";
import { enhanceMockupClarity } from "@/lib/mockup-clarity";
import type {
  SupplierColorVariant,
  SupplierStyleDetail,
} from "@/lib/supplier-integrations";
import { cn } from "@/lib/utils";

function colorKey(color: SupplierColorVariant): string {
  return `${color.colorCode || ""}::${color.colorName}`;
}

function seedMockups(color: SupplierColorVariant): string[] {
  const urls = [
    color.colorFrontImageLargeUrl || color.colorFrontImageUrl,
    color.colorBackImageUrl,
  ].filter(Boolean) as string[];
  return urls.slice(0, 2);
}

/**
 * Keep pristine supplier blanks separate from composed mockups so the builder
 * can re-edit / apply-to-all without stacking art on decorated images.
 */
export function ensureBlankMockups(
  variants: ClientStoreColorVariant[]
): ClientStoreColorVariant[] {
  return variants.map((variant) => {
    if ((variant.blankMockupUrls || []).some((url) => Boolean(url?.trim()))) {
      return variant;
    }
    const blanks = [...(variant.mockupUrls || [])];
    return blanks.some(Boolean)
      ? { ...variant, blankMockupUrls: blanks }
      : variant;
  });
}

export function buildVariantsFromSelection(
  style: SupplierStyleDetail,
  selectedKeys: Set<string>
): ClientStoreColorVariant[] {
  return style.colors
    .filter((color) => selectedKeys.has(colorKey(color)))
    .map((color, index) => {
      const mockupUrls = seedMockups(color);
      return {
        id: `cvar-${color.colorCode || index}-${color.colorName}`
          .replace(/\s+/g, "-")
          .slice(0, 64),
        name: color.colorName,
        colorCode: color.colorCode || undefined,
        colorHex: color.colorHex || undefined,
        swatchUrl: color.colorSwatchImageUrl || undefined,
        enabled: true,
        mockupUrls,
        // Seed blanks immediately so Mockup builder can apply placement
        // across colors even before the first studio save.
        blankMockupUrls: [...mockupUrls],
      };
    });
}

export function collectSizesFromColors(
  colors: SupplierColorVariant[],
  enabledNames?: Set<string>
): ClientStoreSizeOption[] {
  const seen = new Map<string, boolean>();
  for (const color of colors) {
    for (const sku of color.sizes || []) {
      const name = sku.sizeName || sku.sizeCode;
      if (!name || seen.has(name)) continue;
      seen.set(
        name,
        enabledNames ? enabledNames.has(name) : true
      );
    }
  }
  return Array.from(seen.entries()).map(([size, enabled]) => ({
    size,
    enabled,
  }));
}

export function blankCostFromColors(colors: SupplierColorVariant[]): number {
  for (const color of colors) {
    for (const sku of color.sizes || []) {
      const price =
        sku.standardUnitPrice ?? sku.piecePrice ?? sku.customerPrice;
      if (price != null && Number(price) > 0) {
        return Math.round(Number(price) * 100) / 100;
      }
    }
  }
  return 0;
}

function StepRail({
  step,
}: {
  step: "configure" | "mockups";
}) {
  const items = [
    { id: "configure", label: "Colors & sizes" },
    { id: "mockups", label: "Mockups" },
    { id: "edit", label: "Pricing" },
  ] as const;
  const activeIndex = step === "configure" ? 0 : 1;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {items.map((item, index) => {
        const done = index < activeIndex;
        const active = index === activeIndex;
        return (
          <div key={item.id} className="flex items-center gap-2">
            {index > 0 ? (
              <span className="hidden h-px w-4 bg-[#e3e3e3] sm:block" />
            ) : null}
            <div
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[12px] font-medium",
                active
                  ? "border-brand-primary/30 bg-brand-primary/8 text-[#121a2e]"
                  : done
                    ? "border-[#d7e3d2] bg-[#f3f8f1] text-[#2f5d2c]"
                    : "border-[#ebebeb] bg-white text-[#8a8a8a]"
              )}
            >
              <span
                className={cn(
                  "flex size-5 items-center justify-center rounded-full text-[11px]",
                  active
                    ? "bg-brand-primary text-white"
                    : done
                      ? "bg-[#2f5d2c] text-white"
                      : "bg-[#f4f4f5] text-[#8a8a8a]"
                )}
              >
                {done ? <Check className="size-3" /> : index + 1}
              </span>
              {item.label}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function StoreCatalogConfigureStep({
  styleDetail,
  selectedKeys,
  onSelectedKeysChange,
  sizes,
  onSizesChange,
  onBack,
}: {
  styleDetail: SupplierStyleDetail;
  selectedKeys: Set<string>;
  onSelectedKeysChange: (next: Set<string>) => void;
  sizes: ClientStoreSizeOption[];
  onSizesChange: (next: ClientStoreSizeOption[]) => void;
  onBack: () => void;
}) {
  const [focusKey, setFocusKey] = useState<string>(() => {
    const first = styleDetail.colors[0];
    return first ? colorKey(first) : "";
  });
  const [colorQuery, setColorQuery] = useState("");

  const filteredColors = useMemo(() => {
    const q = colorQuery.trim().toLowerCase();
    if (!q) return styleDetail.colors;
    return styleDetail.colors.filter((color) => {
      const haystack = [
        color.colorName,
        color.colorCode,
        color.colorHex,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [styleDetail.colors, colorQuery]);

  const focusColor =
    styleDetail.colors.find((color) => colorKey(color) === focusKey) ||
    styleDetail.colors.find((color) => selectedKeys.has(colorKey(color))) ||
    styleDetail.colors[0] ||
    null;

  const previewUrl =
    focusColor?.colorFrontImageLargeUrl ||
    focusColor?.colorFrontImageUrl ||
    styleDetail.styleImageLargeUrl ||
    styleDetail.styleImageUrl ||
    "";

  const selectedCount = selectedKeys.size;
  const enabledSizeCount = sizes.filter((row) => row.enabled).length;
  const showingFiltered = colorQuery.trim().length > 0;

  const toggleColor = (color: SupplierColorVariant) => {
    const key = colorKey(color);
    const next = new Set(selectedKeys);
    if (next.has(key)) {
      if (next.size <= 1) return;
      next.delete(key);
    } else {
      next.add(key);
    }
    onSelectedKeysChange(next);
    setFocusKey(key);
  };

  const selectAllColors = () => {
    const source = showingFiltered ? filteredColors : styleDetail.colors;
    if (source.length === 0) return;
    const next = new Set(selectedKeys);
    for (const color of source) next.add(colorKey(color));
    onSelectedKeysChange(next);
  };

  const selectSizeRange = (from: string, to: string) => {
    const names = sizes.map((row) => row.size);
    const start = names.indexOf(from);
    const end = names.indexOf(to);
    if (start < 0 || end < 0) return;
    const [lo, hi] = start <= end ? [start, end] : [end, start];
    onSizesChange(
      sizes.map((row, index) => ({
        ...row,
        enabled: index >= lo && index <= hi,
      }))
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#e3e3e3] bg-white px-2.5 text-[12px] font-medium text-[#303030] hover:bg-[#fafafa]"
        >
          <ArrowLeft className="size-3.5 text-[#616161]" />
          Back to catalog
        </button>
        <StepRail step="configure" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_240px]">
        <div className="space-y-5">
          <div className="flex flex-wrap items-start gap-4">
            <div className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#ebebeb] bg-[#fafafa]">
              {previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt=""
                  className="size-full object-contain"
                />
              ) : (
                <Package className="size-7 text-[#8a8a8a]" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-[17px] font-semibold tracking-tight text-[#121a2e]">
                {styleDetail.brandName} {styleDetail.styleName}
              </h3>
              <p className="mt-0.5 text-[13px] text-[#5a6478]">
                {styleDetail.title}
              </p>
              <p className="mt-1 text-[12px] text-[#8a8a8a]">
                {styleDetail.baseCategory}
                {styleDetail.partNumber ? ` · Part ${styleDetail.partNumber}` : ""}
                {` · ${styleDetail.colors.length} colors`}
              </p>
            </div>
          </div>

          <section className="rounded-xl border border-[#e3e3e3] bg-white p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-[14px] font-semibold text-[#121a2e]">
                  Colors to offer
                </h4>
                <p className="mt-0.5 text-[12px] text-[#8a8a8a]">
                  Select every color shoppers can choose on this product.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <p className="text-[11px] tabular-nums text-[#8a8a8a]">
                  {showingFiltered
                    ? `${filteredColors.length} of ${styleDetail.colors.length}`
                    : `${styleDetail.colors.length} colors`}
                </p>
                <button
                  type="button"
                  onClick={selectAllColors}
                  disabled={filteredColors.length === 0}
                  className="text-[12px] font-medium text-brand-primary hover:underline disabled:pointer-events-none disabled:opacity-40"
                >
                  {showingFiltered ? "Select matches" : "Select all"}
                </button>
              </div>
            </div>
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[#8a8a8a]" />
              <Input
                value={colorQuery}
                onChange={(event) => setColorQuery(event.target.value)}
                placeholder="Search colors…"
                className="h-9 rounded-lg border-[#e3e3e3] bg-[#fafafa] pl-8 pr-8 text-[13px] focus-visible:bg-white"
              />
              {colorQuery ? (
                <button
                  type="button"
                  onClick={() => setColorQuery("")}
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-[#8a8a8a] hover:bg-[#f3f3f3] hover:text-[#303030]"
                  aria-label="Clear color search"
                >
                  <X className="size-3.5" />
                </button>
              ) : null}
            </div>
            {filteredColors.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[#e3e3e3] bg-[#fafafa] px-3 py-4 text-center text-[13px] text-[#8a8a8a]">
                No colors match “{colorQuery.trim()}”.
              </p>
            ) : (
              <div className="flex max-h-52 flex-wrap gap-2 overflow-y-auto">
                {filteredColors.map((color) => {
                  const key = colorKey(color);
                  const selected = selectedKeys.has(key);
                  const focused = focusKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleColor(color)}
                      onMouseEnter={() => setFocusKey(key)}
                      className={cn(
                        "inline-flex max-w-full items-center gap-2 rounded-md border px-2.5 py-1.5 text-left text-[12px] transition-colors",
                        selected
                          ? "border-brand-primary bg-[#eef1ff] text-[#303030] ring-2 ring-brand-primary/30"
                          : focused
                            ? "border-[#c9d7ef] bg-white text-[#303030]"
                            : "border-[#e3e3e3] bg-white text-[#616161] hover:border-[#c9d7ef]"
                      )}
                    >
                      <span
                        className="size-4 shrink-0 rounded-[3px] border border-black/10"
                        style={{
                          backgroundColor: color.colorHex || "#f3f3f3",
                        }}
                      />
                      <span className="truncate font-medium">
                        {color.colorName}
                      </span>
                      {selected ? (
                        <Check className="size-3.5 shrink-0 text-brand-primary" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}
            <p className="mt-3 text-[12px] text-[#8a8a8a]">
              {selectedCount} color{selectedCount === 1 ? "" : "s"} selected
              {focusColor ? ` · Previewing ${focusColor.colorName}` : ""}
            </p>
          </section>

          <section className="rounded-xl border border-[#e3e3e3] bg-white p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h4 className="text-[14px] font-semibold text-[#121a2e]">
                  Sizes to offer
                </h4>
                <p className="mt-0.5 text-[12px] text-[#8a8a8a]">
                  Toggle the size run for this product — for example L through 3XL.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onSizesChange(sizes.map((row) => ({ ...row, enabled: true })))
                  }
                  className="text-[12px] font-medium text-brand-primary hover:underline"
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => selectSizeRange("L", "3XL")}
                  className="text-[12px] font-medium text-brand-primary hover:underline"
                >
                  L–3XL
                </button>
                <button
                  type="button"
                  onClick={() => selectSizeRange("S", "XL")}
                  className="text-[12px] font-medium text-brand-primary hover:underline"
                >
                  S–XL
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {sizes.map((row) => (
                <button
                  key={row.size}
                  type="button"
                  onClick={() =>
                    onSizesChange(
                      sizes.map((size) =>
                        size.size === row.size
                          ? { ...size, enabled: !size.enabled }
                          : size
                      )
                    )
                  }
                  className={cn(
                    "min-w-11 rounded-lg border px-3 py-2 text-[13px] font-medium transition-colors",
                    row.enabled
                      ? "border-brand-primary/30 bg-brand-primary/8 text-[#121a2e]"
                      : "border-[#e3e3e3] bg-white text-[#8a8a8a] hover:border-[#c9cccf]"
                  )}
                >
                  {row.size}
                </button>
              ))}
            </div>
            <p className="mt-3 text-[12px] text-[#8a8a8a]">
              {enabledSizeCount} size{enabledSizeCount === 1 ? "" : "s"} available
            </p>
          </section>
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-0 overflow-hidden rounded-xl border border-[#e3e3e3] bg-[#f4f4f5]">
            <div className="aspect-square">
              {previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt=""
                  className="size-full object-contain p-3"
                />
              ) : (
                <div className="flex size-full items-center justify-center">
                  <Package className="size-8 text-[#c0c0c4]" />
                </div>
              )}
            </div>
            <div className="border-t border-[#ebebeb] bg-white px-3 py-3">
              <p className="text-[13px] font-medium text-[#121a2e]">
                {focusColor?.colorName || "Blank preview"}
              </p>
              <p className="mt-0.5 text-[11px] text-[#8a8a8a]">
                Supplier blank image — replace with decorated mockups next.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

const SLOT_LABELS = ["Front", "Back", "Extra"];

function slotLabel(slot: number): string {
  return SLOT_LABELS[slot] || `Angle ${slot + 1}`;
}

function SortableMockupCard({
  id,
  slot,
  url,
  isPrimary,
  isUploading,
  uploading,
  onUpload,
  onClear,
}: {
  id: string;
  slot: number;
  url: string;
  isPrimary: boolean;
  isUploading: boolean;
  uploading: boolean;
  onUpload: () => void;
  onClear: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled: !url });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={cn(
        "overflow-hidden rounded-xl border bg-[#f4f4f5]",
        isPrimary ? "border-brand-primary ring-2 ring-brand-primary/25" : "border-[#e3e3e3]",
        isDragging && "relative z-20 shadow-[0_10px_28px_rgba(26,26,26,0.14)]"
      )}
    >
      <div className="relative flex aspect-square items-center justify-center">
        {url ? (
          <button
            type="button"
            className={cn(
              "absolute left-2 top-2 z-10 inline-flex size-7 cursor-grab items-center justify-center rounded-md border border-[#e3e3e3] bg-white/95 text-[#8a8a8a] shadow-sm",
              "hover:bg-white hover:text-[#303030] active:cursor-grabbing",
              isDragging && "cursor-grabbing"
            )}
            aria-label={`Reorder ${slotLabel(slot)}`}
            {...attributes}
            {...listeners}
          >
            <GripVertical className="size-3.5" />
          </button>
        ) : null}
        {isPrimary ? (
          <span className="absolute right-2 top-2 z-10 rounded-md bg-brand-primary px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
            Storefront first
          </span>
        ) : null}
        {isUploading ? (
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="size-5 animate-spin text-[#8a8a8a]" />
            <p className="text-[12px] text-[#8a8a8a]">Preparing…</p>
          </div>
        ) : url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" className="size-full object-contain p-2" />
        ) : (
          <div className="flex flex-col items-center gap-2 px-3 text-center">
            <ImagePlus className="size-5 text-[#c0c0c4]" />
            <p className="text-[12px] text-[#8a8a8a]">{slotLabel(slot)}</p>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-[#ebebeb] bg-white px-2.5 py-2">
        <p className="min-w-0 flex-1 truncate text-[12px] font-medium text-[#303030]">
          {slotLabel(slot)}
          {isPrimary ? (
            <span className="ml-1 font-normal text-[#8a8a8a]">· preview</span>
          ) : null}
        </p>
        <Button
          type="button"
          variant="outline"
          disabled={uploading}
          className="h-8 rounded-lg border-[#e3e3e3] px-2.5 text-[11px]"
          onClick={onUpload}
        >
          <Upload className="size-3" />
          {url ? "Replace" : "Upload"}
        </Button>
        {url ? (
          <button
            type="button"
            disabled={uploading}
            className="rounded-lg p-1.5 text-[#8a8a8a] hover:bg-[#f4f4f5] hover:text-red-700"
            onClick={onClear}
          >
            <Trash2 className="size-3.5" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function StoreCatalogMockupsStep({
  variants,
  onVariantsChange,
  onBack,
  onError,
  onOpenMockupBuilder,
  backLabel = "Back to colors & sizes",
}: {
  variants: ClientStoreColorVariant[];
  onVariantsChange: (next: ClientStoreColorVariant[]) => void;
  onBack: () => void;
  onError: (message: string | null) => void;
  /** Opens the in-app mockup builder with these color blanks preloaded. */
  onOpenMockupBuilder?: () => void;
  backLabel?: string;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadTarget, setUploadTarget] = useState<{
    variantId: string;
    slot: number;
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [activeVariantId, setActiveVariantId] = useState("");
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  const activeVariant =
    variants.find((variant) => variant.id === activeVariantId) || null;
  const pendingDeleteVariant =
    variants.find((variant) => variant.id === pendingDeleteId) || null;

  useEffect(() => {
    if (
      activeVariantId &&
      !variants.some((variant) => variant.id === activeVariantId)
    ) {
      setActiveVariantId("");
    }
  }, [variants, activeVariantId]);

  const slotCount = useMemo(() => {
    const max = Math.max(
      2,
      ...variants.map((variant) => variant.mockupUrls.length)
    );
    return Math.min(6, Math.max(2, max));
  }, [variants]);

  const activeSlotCount = Math.max(
    slotCount,
    activeVariant?.mockupUrls.length || 2
  );

  const displayOrder = useMemo(() => {
    if (!activeVariant) return [] as number[];
    const urls = [...(activeVariant.mockupUrls || [])];
    while (urls.length < activeSlotCount) urls.push("");
    return normalizeMockupDisplayOrder(
      urls,
      activeVariant.mockupDisplayOrder
    );
  }, [activeVariant, activeSlotCount]);

  const orderedSlots = useMemo(() => {
    if (!activeVariant) return [] as number[];
    const urls = activeVariant.mockupUrls || [];
    const orderedFilled = displayOrder.filter((slot) =>
      Boolean((urls[slot] || "").trim())
    );
    const emptySlots: number[] = [];
    for (let slot = 0; slot < activeSlotCount; slot += 1) {
      if ((urls[slot] || "").trim()) continue;
      emptySlots.push(slot);
    }
    return [...orderedFilled, ...emptySlots];
  }, [activeVariant, activeSlotCount, displayOrder]);

  const patchVariant = (
    variantId: string,
    patch: Partial<ClientStoreColorVariant> | ((variant: ClientStoreColorVariant) => ClientStoreColorVariant)
  ) => {
    onVariantsChange(
      variants.map((variant) => {
        if (variant.id !== variantId) return variant;
        return typeof patch === "function" ? patch(variant) : { ...variant, ...patch };
      })
    );
  };

  const updateVariantUrls = (
    variantId: string,
    updater: (urls: string[]) => string[]
  ) => {
    patchVariant(variantId, (variant) => {
      const nextUrls = updater([...(variant.mockupUrls || [])]);
      const nextOrder = normalizeMockupDisplayOrder(
        nextUrls,
        variant.mockupDisplayOrder
      );
      const orderIsDefault = nextOrder.every(
        (slot, index) => slot === index
      );
      return {
        ...variant,
        mockupUrls: nextUrls,
        mockupDisplayOrder:
          nextOrder.length > 1 && !orderIsDefault ? nextOrder : undefined,
      };
    });
  };

  const handleMockupDragEnd = (event: DragEndEvent) => {
    if (!activeVariant) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const current = orderedSlots.filter((slot) =>
      Boolean((activeVariant.mockupUrls[slot] || "").trim())
    );
    const oldIndex = current.findIndex(
      (slot) => `mockup-${activeVariant.id}-${slot}` === String(active.id)
    );
    const newIndex = current.findIndex(
      (slot) => `mockup-${activeVariant.id}-${slot}` === String(over.id)
    );
    if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return;
    const nextOrder = arrayMove(current, oldIndex, newIndex);
    const orderIsDefault = nextOrder.every((slot, index) => slot === index);
    patchVariant(activeVariant.id, {
      mockupDisplayOrder:
        nextOrder.length > 1 && !orderIsDefault ? nextOrder : undefined,
    });
  };

  const confirmDeleteColor = () => {
    if (!pendingDeleteId) return;
    if (variants.length <= 1) {
      onError("Keep at least one color on this product.");
      setPendingDeleteId(null);
      return;
    }
    const next = variants.filter((variant) => variant.id !== pendingDeleteId);
    onVariantsChange(next);
    if (activeVariantId === pendingDeleteId) {
      setActiveVariantId("");
    }
    setPendingDeleteId(null);
    onError(null);
  };

  const handleFile = async (file: File | null) => {
    if (!file || !uploadTarget) return;
    setUploading(true);
    onError(null);
    try {
      const { previewUrl, error } = await readStoreMockupDataUrl(file);
      if (error || !previewUrl) {
        onError(
          error ||
            "Could not read that image. Try a PNG, JPG, or WebP under ~10MB."
        );
        return;
      }
      // Auto-sharpen on upload so manual mockups stay crisp without a
      // separate "Make clearer" step.
      let finalUrl = previewUrl;
      try {
        finalUrl = (await enhanceMockupClarity(previewUrl)).dataUrl;
      } catch {
        finalUrl = previewUrl;
      }
      updateVariantUrls(uploadTarget.variantId, (urls) => {
        const next = [...urls];
        while (next.length <= uploadTarget.slot) next.push("");
        next[uploadTarget.slot] = finalUrl;
        return next;
      });
    } catch {
      onError("Could not process that image. Please try another file.");
    } finally {
      setUploading(false);
      setUploadTarget(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#e3e3e3] bg-white px-2.5 text-[12px] font-medium text-[#303030] hover:bg-[#fafafa]"
        >
          <ArrowLeft className="size-3.5 text-[#616161]" />
          {backLabel}
        </button>
        <StepRail step="mockups" />
      </div>

      <div>
        <h3 className="text-[16px] font-semibold text-[#121a2e]">
          Assign mockups by color
        </h3>
        <p className="mt-1 text-[13px] leading-relaxed text-[#5a6478]">
          Supplier blanks are prefilled for each selected color. Use Mockup
          builder to place a logo once and apply it across every color — or
          upload finished mockups manually below. Drag images to choose which
          angle shoppers see first on the storefront.
        </p>
      </div>

      {onOpenMockupBuilder ? (
        <div className="overflow-hidden rounded-xl border border-brand-primary/25 bg-gradient-to-br from-[#eef1ff] via-white to-[#f7f8fc] p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-brand-primary/20 bg-white/80 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-brand-primary">
                <Wand2 className="size-3" />
                Recommended
              </div>
              <h4 className="text-[15px] font-semibold text-[#121a2e]">
                Build decorated mockups in FloPilot
              </h4>
              <p className="max-w-xl text-[13px] leading-relaxed text-[#5a6478]">
                Pull in these garment photos, upload your logo, clean the
                background, place and position the art, then apply the same
                placement to every color — no Canva export needed.
              </p>
            </div>
            <Button
              type="button"
              className="h-10 shrink-0 rounded-lg bg-brand-primary px-4 text-[13px] font-semibold text-white hover:bg-brand-primary/90"
              onClick={onOpenMockupBuilder}
            >
              <Wand2 className="size-3.5" />
              Use mockup builder
            </Button>
          </div>
        </div>
      ) : null}

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12px] text-[#8a8a8a]">
            Click a color to assign mockups. Right-click to remove a color.
          </p>
          <p className="text-[11px] tabular-nums text-[#8a8a8a]">
            {variants.length} color{variants.length === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {variants.map((variant) => {
            const selected = activeVariant?.id === variant.id;
            const mockupCount = (variant.mockupUrls || []).filter(Boolean).length;
            return (
              <button
                key={variant.id}
                type="button"
                onClick={() =>
                  setActiveVariantId((current) =>
                    current === variant.id ? "" : variant.id
                  )
                }
                onContextMenu={(event) => {
                  event.preventDefault();
                  setPendingDeleteId(variant.id);
                }}
                className={cn(
                  "inline-flex max-w-full items-center gap-2 rounded-md border px-2.5 py-1.5 text-left text-[12px] font-medium transition-colors",
                  selected
                    ? "border-brand-primary bg-[#eef1ff] text-[#303030] ring-2 ring-brand-primary/30"
                    : "border-[#e3e3e3] bg-white text-[#616161] hover:border-[#c9d7ef]"
                )}
              >
                <span
                  className="size-4 shrink-0 rounded-[3px] border border-black/10"
                  style={{ backgroundColor: variant.colorHex || "#e5e5e5" }}
                />
                <span className="truncate">{variant.name}</span>
                <span className="tabular-nums text-[#8a8a8a]">{mockupCount}</span>
              </button>
            );
          })}
        </div>
      </div>

      {activeVariant ? (
        <div className="rounded-xl border border-[#e3e3e3] bg-white p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h4 className="text-[14px] font-semibold text-[#121a2e]">
                {activeVariant.name}
              </h4>
              <p className="mt-0.5 text-[12px] text-[#8a8a8a]">
                Drag to set storefront order. The first image is the product
                card and gallery preview — even when colors are listed
                separately.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="h-9 rounded-lg border-[#e3e3e3] text-[12px]"
              onClick={() =>
                updateVariantUrls(activeVariant.id, (urls) =>
                  urls.length >= 6 ? urls : [...urls, ""]
                )
              }
            >
              <Plus className="size-3.5" />
              Add angle
            </Button>
          </div>

          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleMockupDragEnd}
          >
            <SortableContext
              items={orderedSlots
                .filter((slot) =>
                  Boolean((activeVariant.mockupUrls[slot] || "").trim())
                )
                .map((slot) => `mockup-${activeVariant.id}-${slot}`)}
              strategy={rectSortingStrategy}
            >
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {orderedSlots.map((slot, position) => {
                  const url = activeVariant.mockupUrls[slot] || "";
                  const isUploading =
                    uploading &&
                    uploadTarget?.variantId === activeVariant.id &&
                    uploadTarget.slot === slot;
                  const filledBefore = orderedSlots
                    .slice(0, position)
                    .filter((entry) =>
                      Boolean((activeVariant.mockupUrls[entry] || "").trim())
                    ).length;
                  const isPrimary = Boolean(url) && filledBefore === 0;

                  return (
                    <SortableMockupCard
                      key={`${activeVariant.id}-${slot}`}
                      id={`mockup-${activeVariant.id}-${slot}`}
                      slot={slot}
                      url={url}
                      isPrimary={isPrimary}
                      isUploading={isUploading}
                      uploading={uploading}
                      onUpload={() => {
                        setUploadTarget({
                          variantId: activeVariant.id,
                          slot,
                        });
                        fileInputRef.current?.click();
                      }}
                      onClear={() =>
                        updateVariantUrls(activeVariant.id, (urls) => {
                          const next = [...urls];
                          next[slot] = "";
                          return next;
                        })
                      }
                    />
                  );
                })}
              </div>
            </SortableContext>
          </DndContext>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[#e3e3e3] bg-white px-4 py-10 text-center">
          <p className="text-[14px] font-medium text-[#303030]">
            Choose a color to edit mockups
          </p>
          <p className="mx-auto mt-1 max-w-sm text-[13px] leading-relaxed text-[#8a8a8a]">
            Select a color above to upload or replace mockups. Right-click any
            color if you want to remove it from this product.
          </p>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,.webp"
        className="hidden"
        onChange={(e) => {
          void handleFile(e.target.files?.[0] || null);
          e.target.value = "";
        }}
      />

      <Dialog
        open={Boolean(pendingDeleteVariant)}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteId(null);
        }}
      >
        <DialogContent
          showCloseButton
          className="gap-0 overflow-hidden p-0 sm:max-w-md"
        >
          <DialogHeader className="border-b border-[#ebebeb] px-5 py-4">
            <DialogTitle className={dashboardTaskTitleClass}>
              Remove color?
            </DialogTitle>
            <p className={dashboardTaskDetailClass}>
              This removes the color and any mockups assigned to it from this
              product. You can add it again from Colors & sizes.
            </p>
          </DialogHeader>

          {pendingDeleteVariant ? (
            <div className="px-5 py-4">
              <div
                className={cn(
                  dashboardInsetSurfaceClass,
                  "flex items-center gap-3 px-4 py-3"
                )}
              >
                <span
                  className="size-9 shrink-0 rounded-md border border-black/10"
                  style={{
                    backgroundColor:
                      pendingDeleteVariant.colorHex || "#e5e5e5",
                  }}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-[#303030]">
                    {pendingDeleteVariant.name}
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#8a8a8a]">
                    {(pendingDeleteVariant.mockupUrls || []).filter(Boolean)
                      .length || 0}{" "}
                    mockup
                    {(pendingDeleteVariant.mockupUrls || []).filter(Boolean)
                      .length === 1
                      ? ""
                      : "s"}
                    {pendingDeleteVariant.colorCode
                      ? ` · ${pendingDeleteVariant.colorCode}`
                      : ""}
                  </p>
                </div>
              </div>
              {variants.length <= 1 ? (
                <p className="mt-3 text-[12px] text-[#8f1f1f]">
                  Keep at least one color on this product.
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-[#ebebeb] bg-[#fafafa] px-5 py-4">
            <Button
              type="button"
              variant="ghost"
              className={cn(dashboardGhostButtonClass, "h-9")}
              onClick={() => setPendingDeleteId(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={variants.length <= 1}
              className="h-9 rounded-lg bg-[#c0392b] px-4 text-[13px] font-medium text-white hover:bg-[#a93226] focus-visible:ring-[#c0392b]/30 disabled:opacity-40"
              onClick={confirmDeleteColor}
            >
              <Trash2 className="size-3.5" />
              Remove color
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export { colorKey };
