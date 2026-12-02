"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowLeft,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  ImagePlus,
  Loader2,
  Package,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { readStoreMockupDataUrl } from "@/lib/artwork-preview";
import {
  collectProductTags,
  insertDuplicatedClientStoreCollection,
  newStoreCollectionId,
  newStoreCollectionRuleId,
  resolveCollectionProducts,
  type ClientStoreCollection,
  type ClientStoreCollectionRule,
  type ClientStoreTheme,
} from "@/lib/client-store-theme";
import {
  getPrimaryMockupUrl,
  type ClientStoreProduct,
} from "@/lib/client-stores";
import {
  dashboardCardClass,
  dashboardControlClass,
  dashboardPrimaryButtonClass,
} from "@/lib/dashboard-styles";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

function emptyRule(): ClientStoreCollectionRule {
  return {
    id: newStoreCollectionRuleId(),
    field: "tag",
    operator: "equals",
    value: "",
  };
}

function collectionSelectionType(
  collection: ClientStoreCollection
): "manual" | "smart" {
  if (collection.selectionType === "smart") return "smart";
  if (
    collection.selectionType !== "manual" &&
    (collection.rules || []).some((rule) => String(rule.value || "").trim())
  ) {
    return "smart";
  }
  return "manual";
}

function SortableCollectionTableRow({
  collection,
  count,
  onOpen,
  onDuplicate,
}: {
  collection: ClientStoreCollection;
  count: number;
  onOpen: () => void;
  onDuplicate: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: collection.id });
  const type = collectionSelectionType(collection);

  return (
    <tr
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      onClick={onOpen}
      className={cn(
        "cursor-pointer bg-white transition-colors hover:bg-[#fafafa]",
        isDragging && "relative z-20 bg-white shadow-[0_8px_24px_rgba(26,26,26,0.12)]"
      )}
    >
      <td
        className="w-10 px-2 py-3 sm:px-3"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className={cn(
            "inline-flex size-7 shrink-0 cursor-grab items-center justify-center rounded-md text-[#c0c0c4] transition-colors",
            "hover:bg-[#f1f1f1] hover:text-[#616161] active:cursor-grabbing",
            isDragging && "cursor-grabbing text-[#616161]"
          )}
          aria-label={`Reorder ${collection.name}`}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-3.5" />
        </button>
      </td>
      <td className="px-3 py-3 sm:px-4">
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#ebebeb] bg-[#fafafa]">
            {collection.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={collection.imageUrl}
                alt=""
                className="size-full object-cover"
              />
            ) : (
              <Package className="size-4 text-[#c0c0c4]" />
            )}
          </div>
          <div className="min-w-0">
            <p className="max-w-[320px] truncate text-[13px] font-medium text-[#303030]">
              {collection.name}
            </p>
            <p className="max-w-[320px] truncate text-[11px] text-[#8a8a8a]">
              {collection.description?.trim() || "No description"}
            </p>
          </div>
        </div>
      </td>
      <td className="px-3 py-3">
        <span
          className={cn(
            "inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold",
            collection.enabled
              ? "bg-emerald-50 text-emerald-700"
              : "bg-[#eef3fb] text-[#2c6ecb]"
          )}
        >
          {collection.enabled ? "Active" : "Hidden"}
        </span>
      </td>
      <td className="px-3 py-3">
        <span
          className={cn(
            "inline-flex rounded-md px-1.5 py-0.5 text-[11px] font-semibold",
            type === "smart"
              ? "bg-[#eef3fb] text-[#2c6ecb]"
              : "bg-[#f1f1f1] text-[#616161]"
          )}
        >
          {type === "smart" ? "Smart" : "Manual"}
        </span>
      </td>
      <td className="whitespace-nowrap px-3 py-3 text-[13px] tabular-nums text-[#303030]">
        {count} product{count === 1 ? "" : "s"}
      </td>
      <td
        className="w-12 px-3 py-3"
        onClick={(e) => e.stopPropagation()}
      >
        <Button
          type="button"
          className={cn(dashboardControlClass, "size-8 p-0")}
          aria-label={`Duplicate ${collection.name}`}
          onClick={onDuplicate}
        >
          <Copy className="size-3.5" />
        </Button>
      </td>
    </tr>
  );
}

function SortableCollectionProductRow({
  product,
  selectionType,
  onRemove,
}: {
  product: ClientStoreProduct;
  selectionType: "manual" | "smart";
  onRemove: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: product.id });

  return (
    <li
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={cn(
        "flex items-center gap-2 bg-white px-3 py-3 sm:gap-3 sm:px-4",
        "hover:bg-[#fafafa]",
        isDragging && "relative z-20 bg-white shadow-[0_8px_24px_rgba(26,26,26,0.12)]"
      )}
    >
      <button
        type="button"
        className={cn(
          "inline-flex size-7 shrink-0 cursor-grab items-center justify-center rounded-md text-[#c0c0c4] transition-colors",
          "hover:bg-[#f1f1f1] hover:text-[#616161] active:cursor-grabbing",
          isDragging && "cursor-grabbing text-[#616161]"
        )}
        aria-label={`Reorder ${product.name}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-3.5" />
      </button>
      <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#ebebeb] bg-[#fafafa] p-0.5">
        {getPrimaryMockupUrl(product) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={getPrimaryMockupUrl(product)}
            alt=""
            className="size-full object-contain"
          />
        ) : (
          <Package className="size-3.5 text-[#c0c0c4]" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium text-[#303030]">
          {product.name}
        </p>
        <p className="truncate text-[11px] text-[#8a8a8a]">
          {[
            [product.brand, product.color].filter(Boolean).join(" · "),
            formatCurrency(product.sellPrice),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {(product.tags || []).length > 0 ? (
          <div className="mt-1 flex flex-wrap gap-1">
            {(product.tags || []).slice(0, 4).map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-[#f1f1f1] px-1.5 py-0.5 text-[10px] font-medium text-[#616161]"
              >
                {tag}
              </span>
            ))}
          </div>
        ) : null}
      </div>
      <span
        className={cn(
          "hidden shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold sm:inline-flex",
          product.enabled
            ? "bg-emerald-50 text-emerald-700"
            : "bg-[#eef3fb] text-[#2c6ecb]"
        )}
      >
        {product.enabled ? "Active" : "Draft"}
      </span>
      <Button
        type="button"
        className={cn(dashboardControlClass, "h-8 shrink-0 px-2.5 text-[12px]")}
        onClick={onRemove}
      >
        {selectionType === "smart" ? "Exclude" : "Remove"}
      </Button>
    </li>
  );
}

function ProductSearchAdd({
  products,
  onAdd,
}: {
  products: ClientStoreProduct[];
  onAdd: (productId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = !q
      ? products
      : products.filter((product) => {
          const haystack = [
            product.name,
            product.brand,
            product.color,
            product.decorationType,
            ...(product.tags || []),
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          return haystack.includes(q);
        });
    return filtered.slice(0, 10);
  }, [products, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const pick = (productId: string) => {
    onAdd(productId);
    setQuery("");
    setOpen(true);
    inputRef.current?.focus();
  };

  const showMenu = open && (matches.length > 0 || Boolean(query.trim()));

  return (
    <div ref={rootRef} className="relative w-full">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-[#8a8a8a]" />
        <Input
          ref={inputRef}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (!showMenu) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActiveIndex((index) =>
                Math.min(index + 1, Math.max(matches.length - 1, 0))
              );
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActiveIndex((index) => Math.max(index - 1, 0));
            } else if (e.key === "Enter") {
              e.preventDefault();
              if (matches[activeIndex]) pick(matches[activeIndex].id);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          placeholder={
            products.length === 0
              ? "All enabled products are in this collection"
              : "Search products — click to add"
          }
          disabled={products.length === 0}
          className="h-9 border-[#e3e3e3] pl-9 text-[13px]"
          autoComplete="off"
        />
      </div>
      {showMenu ? (
        <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 overflow-hidden rounded-lg border border-[#e3e3e3] bg-white shadow-[0_8px_24px_rgba(26,26,26,0.10)]">
          {matches.length > 0 ? (
            <ul className="max-h-64 overflow-y-auto py-1">
              {matches.map((product, index) => (
                <li key={product.id}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(product.id)}
                    className={cn(
                      "flex w-full items-center gap-2.5 px-3 py-2.5 text-left",
                      index === activeIndex
                        ? "bg-[#f6f8ff]"
                        : "hover:bg-[#fafafa]"
                    )}
                  >
                    <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#ebebeb] bg-[#fafafa] p-0.5">
                      {getPrimaryMockupUrl(product) ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={getPrimaryMockupUrl(product)}
                          alt=""
                          className="size-full object-contain"
                        />
                      ) : (
                        <Package className="size-3 text-[#c0c0c4]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-[#303030]">
                        {product.name}
                      </p>
                      {[product.brand, product.color]
                        .filter(Boolean)
                        .join(" · ") ? (
                        <p className="truncate text-[11px] text-[#8a8a8a]">
                          {[product.brand, product.color]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      ) : null}
                    </div>
                    <Plus className="size-3.5 shrink-0 text-[#2c6ecb]" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3 py-2.5 text-[11px] text-[#8a8a8a]">
              No matching products to add.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}

function TagSuggestInput({
  value,
  onChange,
  suggestions,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  suggestions: string[];
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const matches = useMemo(() => {
    const query = value.trim().toLowerCase();
    const filtered = suggestions.filter((tag) => {
      if (!query) return true;
      return tag.toLowerCase().includes(query);
    });
    return filtered
      .slice()
      .sort((a, b) => {
        if (!query) {
          return a.localeCompare(b, undefined, { sensitivity: "base" });
        }
        const aStarts = a.toLowerCase().startsWith(query) ? 0 : 1;
        const bStarts = b.toLowerCase().startsWith(query) ? 0 : 1;
        if (aStarts !== bStarts) return aStarts - bStarts;
        return a.localeCompare(b, undefined, { sensitivity: "base" });
      })
      .slice(0, 8);
  }, [suggestions, value]);

  const exactMatch = suggestions.some(
    (tag) => tag.toLowerCase() === value.trim().toLowerCase()
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [value, open]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const pick = (tag: string) => {
    onChange(tag);
    setOpen(false);
    inputRef.current?.blur();
  };

  const showMenu =
    open && (matches.length > 0 || (Boolean(value.trim()) && !exactMatch));

  return (
    <div ref={rootRef} className="relative min-w-[160px] flex-1">
      <Input
        ref={inputRef}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (!showMenu) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActiveIndex((index) =>
              Math.min(index + 1, Math.max(matches.length - 1, 0))
            );
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActiveIndex((index) => Math.max(index - 1, 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            if (matches[activeIndex]) pick(matches[activeIndex]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        placeholder={placeholder}
        className="h-8 border-[#e3e3e3] text-[12px]"
        autoComplete="off"
      />
      {showMenu ? (
        <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 overflow-hidden rounded-lg border border-[#e3e3e3] bg-white shadow-[0_8px_24px_rgba(26,26,26,0.10)]">
          {matches.length > 0 ? (
            <ul className="max-h-48 overflow-y-auto py-1">
              {matches.map((tag, index) => (
                <li key={tag}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(tag)}
                    className={cn(
                      "flex w-full items-center px-3 py-1.5 text-left text-[12px]",
                      index === activeIndex
                        ? "bg-[#f4f7fd] text-[#2c6ecb]"
                        : "text-[#303030] hover:bg-[#f6f6f7]"
                    )}
                  >
                    {tag}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3 py-2 text-[11px] text-[#8a8a8a]">
              No matching tags yet — add this tag on a product first.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}

export function StoreCollectionsPanel({
  theme,
  onThemeChange,
  products,
  onSave,
  saving,
  showSave = true,
  storeId,
}: {
  theme: ClientStoreTheme;
  onThemeChange: (theme: ClientStoreTheme) => void;
  products: ClientStoreProduct[];
  onSave: () => void;
  saving: boolean;
  showSave?: boolean;
  storeId?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [uploading, setUploading] = useState(false);
  // Local override so Add collection can open the editor before the URL/theme
  // round-trip settles (avoids bouncing back to the list).
  const [openOverride, setOpenOverride] = useState<string | null>(null);

  const urlOpenId =
    searchParams.get("tab") === "collections"
      ? searchParams.get("collection")
      : null;
  const openId = openOverride ?? urlOpenId;

  const setOpenId = (collectionId: string | null) => {
    setOpenOverride(collectionId);
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", "collections");
    if (collectionId) params.set("collection", collectionId);
    else params.delete("collection");
    const next = params.toString();
    const path = storeId
      ? `/app/stores/${storeId}?${next}`
      : `${window.location.pathname}?${next}`;
    router.replace(path, { scroll: false });
  };

  useEffect(() => {
    if (openOverride == null) return;
    if (urlOpenId === openOverride) setOpenOverride(null);
  }, [openOverride, urlOpenId]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const selected =
    (openId &&
      theme.collections.find((row) => row.id === openId)) ||
    null;

  // Clear stale deep links (deleted collection / bad URL), but never while the
  // local override is holding a just-created id waiting for theme state.
  useEffect(() => {
    if (!openId) return;
    if (openOverride === openId) return;
    if (theme.collections.some((row) => row.id === openId)) return;
    setOpenId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional stale-link cleanup
  }, [openId, openOverride, theme.collections]);

  const updateCollections = (collections: ClientStoreCollection[]) => {
    onThemeChange({
      ...theme,
      collections: collections.map((collection, index) => ({
        ...collection,
        sortOrder: index,
      })),
    });
  };

  const patchCollection = (
    collectionId: string,
    patch: Partial<ClientStoreCollection>
  ) => {
    updateCollections(
      theme.collections.map((collection) =>
        collection.id === collectionId ? { ...collection, ...patch } : collection
      )
    );
  };

  const addCollection = () => {
    const collection: ClientStoreCollection = {
      id: newStoreCollectionId(),
      name: "New collection",
      description: "",
      selectionType: "manual",
      productIds: [],
      excludedProductIds: [],
      rules: [],
      matchType: "all",
      sortOrder: theme.collections.length,
      enabled: true,
    };
    updateCollections([...theme.collections, collection]);
    setOpenId(collection.id);
  };

  const removeCollection = (collectionId: string) => {
    if (
      !window.confirm(
        `Delete “${selected?.name || "this collection"}”? This can’t be undone until you discard unsaved changes.`
      )
    ) {
      return;
    }
    const next = theme.collections.filter((row) => row.id !== collectionId);
    updateCollections(next);
    setOpenId(null);
  };

  const duplicateCollection = (collectionId: string, openAfter = true) => {
    const result = insertDuplicatedClientStoreCollection(
      theme.collections,
      collectionId
    );
    if (!result) return;
    updateCollections(result.collections);
    if (openAfter) setOpenId(result.duplicate.id);
  };

  const uploadCover = async (file: File | null) => {
    if (!file || !selected) return;
    setUploading(true);
    try {
      const { previewUrl, error } = await readStoreMockupDataUrl(file);
      if (error || !previewUrl) return;
      patchCollection(selected.id, { imageUrl: previewUrl });
    } finally {
      setUploading(false);
    }
  };

  const enabledProducts = useMemo(
    () => products.filter((product) => product.enabled),
    [products]
  );

  const availableTags = useMemo(
    () => collectProductTags(enabledProducts),
    [enabledProducts]
  );

  const collectionItems = useMemo(() => {
    if (!selected) return [];
    return resolveCollectionProducts(selected, enabledProducts);
  }, [selected, enabledProducts]);

  const selectionType = selected
    ? collectionSelectionType(selected)
    : "manual";

  const productsNotInManual = useMemo(() => {
    if (!selected || selectionType !== "manual") return [];
    const inCollection = new Set(selected.productIds);
    return enabledProducts.filter((product) => !inCollection.has(product.id));
  }, [selected, selectionType, enabledProducts]);

  /** Keep productIds ordered to current smart matches so Manual mode + DnD stay honest. */
  const orderedSmartProductIds = (
    collection: ClientStoreCollection,
    nextPatch: Partial<ClientStoreCollection> = {}
  ) => {
    const draft: ClientStoreCollection = {
      ...collection,
      ...nextPatch,
      selectionType: "smart",
    };
    const matchedIds = resolveCollectionProducts(draft, enabledProducts).map(
      (product) => product.id
    );
    const previous = draft.productIds || [];
    const pinned = previous.filter((id) => matchedIds.includes(id));
    const rest = matchedIds.filter((id) => !pinned.includes(id));
    return [...pinned, ...rest];
  };

  const patchSmartCollection = (
    collectionId: string,
    patch: Partial<ClientStoreCollection>
  ) => {
    if (!selected || selected.id !== collectionId) {
      patchCollection(collectionId, patch);
      return;
    }
    patchCollection(collectionId, {
      ...patch,
      productIds: orderedSmartProductIds(selected, patch),
    });
  };

  const excludedSmartProducts = useMemo(() => {
    if (!selected || selectionType !== "smart") return [];
    const excluded = new Set(selected.excludedProductIds || []);
    if (excluded.size === 0) return [];
    return enabledProducts.filter((product) => excluded.has(product.id));
  }, [selected, selectionType, enabledProducts]);

  const setSelectionType = (next: "manual" | "smart") => {
    if (!selected) return;
    if (next === "smart") {
      const nextRules =
        selected.rules && selected.rules.length > 0
          ? selected.rules
          : [emptyRule()];
      const hasRuleValues = nextRules.some((rule) =>
        String(rule.value || "").trim()
      );
      const smartDraft: ClientStoreCollection = {
        ...selected,
        selectionType: "smart",
        rules: nextRules,
        matchType: selected.matchType || "all",
        excludedProductIds: selected.excludedProductIds || [],
      };
      patchCollection(selected.id, {
        ...smartDraft,
        // Empty rules keep prior manual picks as a temporary order seed until
        // the merchant types a tag; once rules have values, membership is tags.
        productIds: hasRuleValues
          ? orderedSmartProductIds(smartDraft)
          : selected.productIds.slice(),
      });
      return;
    }
    // Snapshot whatever smart (or manual) currently shows so Manual doesn't
    // suddenly empty after editing tags.
    patchCollection(selected.id, {
      selectionType: "manual",
      productIds: resolveCollectionProducts(selected, enabledProducts).map(
        (product) => product.id
      ),
    });
  };

  const patchRule = (
    ruleId: string,
    patch: Partial<ClientStoreCollectionRule>
  ) => {
    if (!selected) return;
    const rules = (selected.rules || []).map((rule) =>
      rule.id === ruleId ? { ...rule, ...patch } : rule
    );
    patchSmartCollection(selected.id, { rules });
  };

  const removeFromCollection = (productId: string) => {
    if (!selected) return;
    if (selectionType === "smart") {
      const excluded = new Set(selected.excludedProductIds || []);
      excluded.add(productId);
      patchSmartCollection(selected.id, {
        excludedProductIds: Array.from(excluded),
        productIds: (selected.productIds || []).filter((id) => id !== productId),
      });
      return;
    }
    patchCollection(selected.id, {
      productIds: selected.productIds.filter((id) => id !== productId),
    });
  };

  const includeExcludedProduct = (productId: string) => {
    if (!selected) return;
    const excluded = (selected.excludedProductIds || []).filter(
      (id) => id !== productId
    );
    patchSmartCollection(selected.id, {
      excludedProductIds: excluded,
    });
  };

  const addManualProduct = (productId: string) => {
    if (!selected || !productId) return;
    if (selected.productIds.includes(productId)) return;
    patchCollection(selected.id, {
      productIds: [...selected.productIds, productId],
    });
  };

  const handleCollectionDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = theme.collections.findIndex((row) => row.id === active.id);
    const newIndex = theme.collections.findIndex((row) => row.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    updateCollections(arrayMove(theme.collections, oldIndex, newIndex));
  };

  const handleProductDragEnd = (event: DragEndEvent) => {
    if (!selected) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    // Use the resolved list so smart collections can pin order via productIds
    // even when membership still comes from tag rules.
    const ids = collectionItems.map((product) => product.id);
    const oldIndex = ids.indexOf(String(active.id));
    const newIndex = ids.indexOf(String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;
    patchCollection(selected.id, {
      productIds: arrayMove(ids, oldIndex, newIndex),
    });
  };

  if (selected) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <button
              type="button"
              onClick={() => setOpenId(null)}
              aria-label="Back to collections"
              className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-[#e3e3e3] bg-white text-[#616161] transition-colors hover:bg-[#fafafa] hover:text-[#303030]"
            >
              <ArrowLeft className="size-4" />
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="max-w-[420px] truncate text-[17px] font-semibold tracking-tight text-[#121a2e]">
                  {selected.name.trim() || "Untitled collection"}
                </h2>
                <span
                  className={cn(
                    "inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold",
                    selected.enabled
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-[#eef3fb] text-[#2c6ecb]"
                  )}
                >
                  {selected.enabled ? "Active" : "Hidden"}
                </span>
                <span
                  className={cn(
                    "inline-flex rounded-md px-1.5 py-0.5 text-[11px] font-semibold",
                    selectionType === "smart"
                      ? "bg-[#eef3fb] text-[#2c6ecb]"
                      : "bg-[#f1f1f1] text-[#616161]"
                  )}
                >
                  {selectionType === "smart" ? "Smart" : "Manual"}
                </span>
              </div>
              <p className="mt-0.5 text-[12px] leading-relaxed text-[#8a8a8a]">
                Cover, name, and which products appear in this collection.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              className={cn(dashboardControlClass, "h-8 px-2.5")}
              onClick={() => duplicateCollection(selected.id)}
            >
              <Copy className="size-3.5" />
              Duplicate
            </Button>
            <Button
              type="button"
              className={cn(dashboardControlClass, "h-8 px-2.5")}
              onClick={() =>
                patchCollection(selected.id, {
                  enabled: !selected.enabled,
                })
              }
            >
              {selected.enabled ? (
                <EyeOff className="size-3.5" />
              ) : (
                <Eye className="size-3.5" />
              )}
              {selected.enabled ? "Hide" : "Show"}
            </Button>
            <Button
              type="button"
              className={cn(
                dashboardControlClass,
                "h-8 px-2.5 text-red-700 hover:bg-red-50 hover:text-red-800"
              )}
              onClick={() => removeCollection(selected.id)}
            >
              <Trash2 className="size-3.5" />
              Delete
            </Button>
            {showSave ? (
              <Button
                type="button"
                className={dashboardControlClass}
                disabled={saving}
                onClick={onSave}
              >
                {saving ? <Loader2 className="size-4 animate-spin" /> : null}
                Save
              </Button>
            ) : null}
          </div>
        </div>

        <div className={cn(dashboardCardClass, "p-4 sm:p-5")}>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-[#303030]">
              Collection details
            </p>
            <p className="mt-0.5 text-[12px] text-[#8a8a8a]">
              Cover, name, and visibility for the storefront.
            </p>
          </div>

          <div className="mt-4 flex flex-col gap-4 sm:flex-row">
            <div className="shrink-0">
              <div className="flex size-28 items-center justify-center overflow-hidden rounded-lg border border-[#e3e3e3] bg-[#fafafa]">
                {uploading ? (
                  <Loader2 className="size-4 animate-spin text-[#8a8a8a]" />
                ) : selected.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={selected.imageUrl}
                    alt=""
                    className="size-full object-cover"
                  />
                ) : (
                  <ImagePlus className="size-5 text-[#c0c0c4]" />
                )}
              </div>
              <div className="mt-2 flex gap-1.5">
                <label
                  className={cn(
                    dashboardControlClass,
                    "h-8 flex-1 cursor-pointer justify-center px-2 text-[11px]"
                  )}
                >
                  <Upload className="size-3" />
                  Upload
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp"
                    className="hidden"
                    onChange={(e) => {
                      void uploadCover(e.target.files?.[0] || null);
                      e.target.value = "";
                    }}
                  />
                </label>
                {selected.imageUrl ? (
                  <Button
                    type="button"
                    className={cn(
                      dashboardControlClass,
                      "h-8 px-2 text-[#8a8a8a] hover:text-red-700"
                    )}
                    onClick={() =>
                      patchCollection(selected.id, {
                        imageUrl: undefined,
                      })
                    }
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-3">
              <div>
                <Label className="text-[12px] font-medium text-[#616161]">
                  Name
                </Label>
                <Input
                  value={selected.name}
                  onChange={(e) =>
                    patchCollection(selected.id, {
                      name: e.target.value,
                    })
                  }
                  className="mt-1.5 h-9 border-[#e3e3e3] text-[13px]"
                />
              </div>
              <div>
                <Label className="text-[12px] font-medium text-[#616161]">
                  Description
                </Label>
                <Textarea
                  value={selected.description || ""}
                  onChange={(e) =>
                    patchCollection(selected.id, {
                      description: e.target.value,
                    })
                  }
                  placeholder="Optional — shown on the collection page"
                  className="mt-1.5 min-h-[80px] resize-none border-[#e3e3e3] text-[13px]"
                />
              </div>
            </div>
          </div>
        </div>

        <div className={cn(dashboardCardClass, "overflow-hidden p-0")}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ebebeb] px-4 py-3.5 sm:px-5">
            <div>
              <p className="text-[13px] font-semibold text-[#303030]">
                Products in collection
              </p>
              <p className="mt-0.5 text-[12px] text-[#8a8a8a]">
                Choose products by hand or auto-match with tags.
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-[#e3e3e3] bg-[#f4f4f5] p-0.5">
              {(
                [
                  ["manual", "Manual"],
                  ["smart", "Smart"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setSelectionType(value)}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors",
                    selectionType === value
                      ? "bg-white text-[#303030] shadow-[0_1px_2px_rgba(26,26,26,0.08)]"
                      : "text-[#616161] hover:text-[#303030]"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4 px-4 py-4 sm:px-5">
            {selectionType === "smart" ? (
              <div className="space-y-3 rounded-lg border border-[#ebebeb] bg-[#fafafa] p-3.5">
                <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#616161]">
                  <span>Products must match</span>
                  <select
                    value={selected.matchType || "all"}
                    onChange={(e) =>
                      patchSmartCollection(selected.id, {
                        matchType: e.target.value === "any" ? "any" : "all",
                      })
                    }
                    className="h-8 rounded-md border border-[#e3e3e3] bg-white px-2 text-[12px] text-[#303030]"
                  >
                    <option value="all">all</option>
                    <option value="any">any</option>
                  </select>
                  <span>conditions</span>
                </div>

                <div className="space-y-2">
                  {(selected.rules || []).map((rule) => (
                    <div
                      key={rule.id}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <span className="inline-flex h-8 items-center rounded-md border border-[#e3e3e3] bg-white px-2.5 text-[12px] font-medium text-[#303030]">
                        Product tag
                      </span>
                      <span className="inline-flex h-8 items-center rounded-md border border-[#e3e3e3] bg-white px-2.5 text-[12px] text-[#616161]">
                        is equal to
                      </span>
                      <TagSuggestInput
                        value={rule.value}
                        onChange={(next) =>
                          patchRule(rule.id, { value: next })
                        }
                        suggestions={availableTags}
                        placeholder="Start typing a tag…"
                      />
                      <Button
                        type="button"
                        className={cn(
                          dashboardControlClass,
                          "h-8 px-2 text-[#8a8a8a] hover:text-red-700"
                        )}
                        onClick={() =>
                          patchSmartCollection(selected.id, {
                            rules: (selected.rules || []).filter(
                              (row) => row.id !== rule.id
                            ),
                          })
                        }
                      >
                        <X className="size-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>

                <Button
                  type="button"
                  className={cn(
                    dashboardControlClass,
                    "h-8 px-2.5 text-[12px] text-[#2c6ecb]"
                  )}
                  onClick={() =>
                    patchSmartCollection(selected.id, {
                      rules: [...(selected.rules || []), emptyRule()],
                    })
                  }
                >
                  <Plus className="size-3.5" />
                  Add condition
                </Button>

                {availableTags.length === 0 ? (
                  <p className="text-[11px] leading-relaxed text-[#8a8a8a]">
                    Tip: add tags on products (Products tab) so smart collections
                    can match them automatically.
                  </p>
                ) : (
                  <p className="text-[11px] leading-relaxed text-[#8a8a8a]">
                    Suggestions come from tags already on your products. Click
                    one to use the exact spelling.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                <ProductSearchAdd
                  products={productsNotInManual}
                  onAdd={addManualProduct}
                />
                <p className="text-[11px] text-[#8a8a8a]">
                  Click a result to add it. Drag items below to set the order on
                  the site.
                </p>
              </div>
            )}

            <div>
              <div className="mb-2 flex items-center gap-2 border-b border-[#ebebeb] bg-[#fafafa] px-3 py-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
                  Collection items
                </p>
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-white px-1.5 text-[11px] font-semibold tabular-nums text-[#616161] ring-1 ring-[#ebebeb]">
                  {collectionItems.length}
                </span>
                {collectionItems.length > 1 ? (
                  <span className="text-[11px] text-[#8a8a8a]">
                    Drag to reorder
                  </span>
                ) : null}
              </div>

              {collectionItems.length === 0 ? (
                <div
                  className={cn(
                    dashboardCardClass,
                    "border-dashed px-4 py-10 text-center shadow-none"
                  )}
                >
                  <p className="text-[15px] font-semibold text-[#303030]">
                    No products in this collection yet
                  </p>
                  <p className="mt-1 text-[13px] text-[#616161]">
                    {selectionType === "smart"
                      ? "Add a tag condition above, or tag products so they match."
                      : "Search above and click a product to add it."}
                  </p>
                </div>
              ) : (
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  modifiers={[restrictToVerticalAxis]}
                  onDragEnd={handleProductDragEnd}
                >
                  <SortableContext
                    items={collectionItems.map((row) => row.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <ul className="divide-y divide-[#ebebeb] overflow-hidden rounded-lg border border-[#e3e3e3]">
                      {collectionItems.map((product) => (
                        <SortableCollectionProductRow
                          key={product.id}
                          product={product}
                          selectionType={selectionType}
                          onRemove={() => removeFromCollection(product.id)}
                        />
                      ))}
                    </ul>
                  </SortableContext>
                </DndContext>
              )}
            </div>

            {selectionType === "smart" && excludedSmartProducts.length > 0 ? (
              <div>
                <div className="mb-2 flex items-center gap-2 border-b border-[#ebebeb] bg-[#fafafa] px-3 py-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
                    Excluded
                  </p>
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-white px-1.5 text-[11px] font-semibold tabular-nums text-[#616161] ring-1 ring-[#ebebeb]">
                    {excludedSmartProducts.length}
                  </span>
                  <span className="text-[11px] text-[#8a8a8a]">
                    Matched by tags but hidden from this collection
                  </span>
                </div>
                <ul className="divide-y divide-[#ebebeb] overflow-hidden rounded-lg border border-dashed border-[#e3e3e3]">
                  {excludedSmartProducts.map((product) => (
                    <li
                      key={product.id}
                      className="flex items-center gap-2 bg-[#fafafa] px-3 py-3 sm:gap-3 sm:px-4"
                    >
                      <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#ebebeb] bg-white p-0.5">
                        {getPrimaryMockupUrl(product) ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={getPrimaryMockupUrl(product)}
                            alt=""
                            className="size-full object-contain"
                          />
                        ) : (
                          <Package className="size-3.5 text-[#c0c0c4]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-[#303030]">
                          {product.name}
                        </p>
                        <p className="truncate text-[11px] text-[#8a8a8a]">
                          {[product.brand, product.color]
                            .filter(Boolean)
                            .join(" · ") || "Excluded"}
                        </p>
                      </div>
                      <Button
                        type="button"
                        className={cn(
                          dashboardControlClass,
                          "h-8 shrink-0 px-2.5 text-[12px] text-[#2c6ecb]"
                        )}
                        onClick={() => includeExcludedProduct(product.id)}
                      >
                        Include
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[13px] font-semibold text-[#303030]">
            Collections
          </p>
          <p className="text-[12px] text-[#8a8a8a]">
            Group products for the storefront. Open a collection to edit
            details, or drag rows to set the order shoppers see.
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button
            type="button"
            className={dashboardPrimaryButtonClass}
            onClick={addCollection}
          >
            <Plus className="size-4" />
            Add collection
          </Button>
          {showSave ? (
            <Button
              type="button"
              className={dashboardControlClass}
              disabled={saving}
              onClick={onSave}
            >
              {saving ? <Loader2 className="size-4 animate-spin" /> : null}
              Save
            </Button>
          ) : null}
        </div>
      </div>

      {theme.collections.length === 0 ? (
        <div className={cn(dashboardCardClass, "px-6 py-14 text-center")}>
          <p className="text-[15px] font-semibold text-[#303030]">
            No collections yet
          </p>
          <p className="mt-1 text-[13px] text-[#616161]">
            Create groups like Tees, Hoodies, or Holiday Gear so shoppers can
            browse by category.
          </p>
          <Button
            type="button"
            className={cn(dashboardPrimaryButtonClass, "mt-4")}
            onClick={addCollection}
          >
            <Plus className="size-4" />
            Add collection
          </Button>
        </div>
      ) : (
        <div className={cn(dashboardCardClass, "overflow-x-auto")}>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            modifiers={[restrictToVerticalAxis]}
            onDragEnd={handleCollectionDragEnd}
          >
            <table className="w-full min-w-[720px] text-left">
              <thead>
                <tr className="border-b border-[#ebebeb] bg-[#fafafa]">
                  <th className="w-10 px-2 py-2.5 sm:px-3">
                    <span className="sr-only">Reorder</span>
                  </th>
                  <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a] sm:px-4">
                    Collection
                  </th>
                  <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
                    Status
                  </th>
                  <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
                    Type
                  </th>
                  <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
                    Products
                  </th>
                  <th className="w-12 px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <SortableContext
                items={theme.collections.map((row) => row.id)}
                strategy={verticalListSortingStrategy}
              >
                <tbody className="divide-y divide-[#ebebeb]">
                  {theme.collections.map((collection) => {
                    const count = resolveCollectionProducts(
                      collection,
                      enabledProducts
                    ).length;
                    return (
                      <SortableCollectionTableRow
                        key={collection.id}
                        collection={collection}
                        count={count}
                        onOpen={() => setOpenId(collection.id)}
                        onDuplicate={() =>
                          duplicateCollection(collection.id, true)
                        }
                      />
                    );
                  })}
                </tbody>
              </SortableContext>
            </table>
          </DndContext>
        </div>
      )}
    </div>
  );
}
