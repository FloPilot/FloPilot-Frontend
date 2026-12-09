"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  GripVertical,
  ImagePlus,
  Layers,
  Loader2,
  Package,
  Plus,
  CreditCard,
  Repeat,
  Tags,
  Trash2,
  Upload,
} from "lucide-react";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import { CSS } from "@dnd-kit/utilities";
import { useAuth } from "@/components/providers/auth-provider";
import {
  useRegisterUnsavedChanges,
  useStaffUnsavedChanges,
} from "@/components/layout/staff-unsaved-changes-provider";
import {
  buildStoreEditorNavTabs,
  useStoreEditorNav,
  type StoreEditorTab,
} from "@/components/stores/store-editor-nav-context";
import { ConnectStripeForSaleStoreDialog } from "@/components/stores/connect-stripe-for-sale-store-dialog";
import { StoreCollectionsPanel } from "@/components/stores/store-collections-panel";
import { StoreAnalyticsPanel } from "@/components/stores/store-analytics-panel";
import { StoreBatchProductionDialog } from "@/components/stores/store-batch-production-dialog";
import { StoreEmployeesPanel } from "@/components/stores/store-employees-panel";
import { StoreOnlineSettingsPanel } from "@/components/stores/store-online-settings-panel";
import { StoreOrdersPanel } from "@/components/stores/store-orders-panel";
import { StoreRequestReminderDialog } from "@/components/stores/store-request-reminder-dialog";
import { StoreRequestsPanel } from "@/components/stores/store-requests-panel";
import { StoreOverviewDashboard } from "@/components/stores/store-overview-dashboard";
import { StoreModePicker } from "@/components/stores/store-mode-picker";
import { StorePagesPanel } from "@/components/stores/store-pages-panel";
import { StoreProductBulkEditor } from "@/components/stores/store-product-bulk-editor";
import { StoreProductEditor } from "@/components/stores/store-product-editor";
import { StoreThemesOverview } from "@/components/stores/store-themes-overview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  deleteClientStore,
  fetchPaymentIntegrations,
  getClientStore,
  convertClientStoreSubmission,
  listClientStoreSubmissions,
  updateClientStore,
  updateClientStoreSubmission,
} from "@/lib/api";
import { isStripeConnected } from "@/lib/payment-integrations";
import { readStoreMockupDataUrl } from "@/lib/artwork-preview";
import {
  collectProductTags,
  ensureStoreTheme,
  type ClientStoreTheme,
} from "@/lib/client-store-theme";
import { applyClientStoreThemePreset } from "@/lib/client-store-theme-presets";
import {
  clientStoreModeLabel,
  clientStoreReviewPhase,
  clientStoreReviewPhaseLabel,
  clientStoreStatusLabel,
  computeClientStoreEconomics,
  getEnabledColorVariants,
  getPrimaryMockupUrl,
  insertDuplicatedClientStoreProduct,
  isClientStoreRequestMode,
  isClientStoreReviewMode,
  isClientStoreSaleMode,
  isClientStoreShowMode,
  DEFAULT_REQUEST_PROMPT,
  deriveClientStoreOrderNumberPrefix,
  normalizeClientStoreOrderNumberPrefix,
  normalizeClientStorePublicUrlSegments,
  normalizeClientStoreSlug,
  previewClientStoreCustomerUrl,
  resolveClientStoreOrderNumberPrefix,
  resolveClientStoreShareUrl,
  buildClientStorePublicPathParts,
  CLIENT_STORE_PUBLIC_URL_SEGMENT_OPTIONS,
  type ClientStore,
  type ClientStoreMode,
  type ClientStoreProduct,
  type ClientStorePublicUrlSegment,
  type ClientStoreReviewPhase,
  type ClientStoreShippingMode,
  type ClientStoreSubmission,
} from "@/lib/client-stores";
import { supplierProviderLabel } from "@/lib/supplier-integrations";
import {
  dashboardCardClass,
  dashboardControlClass,
  dashboardGhostButtonClass,
  dashboardPrimaryButtonClass,
} from "@/lib/dashboard-styles";
import { formatCurrency, formatDate } from "@/lib/format";
import {
  CUSTOMER_ACCENT_OPTIONS,
  type CustomerAccentKey,
} from "@/lib/production-customer-colors";
import { cn } from "@/lib/utils";

type EditorTab = StoreEditorTab;

const PRODUCT_DRAFT_STORAGE_PREFIX = "flopilot.clientStoreProductDraft.";

function productDraftStorageKey(storeId: string) {
  return `${PRODUCT_DRAFT_STORAGE_PREFIX}${storeId}`;
}

function readProductDraft(storeId: string): ClientStoreProduct | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(productDraftStorageKey(storeId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { draft?: ClientStoreProduct };
    if (!parsed?.draft || typeof parsed.draft.id !== "string" || !parsed.draft.id) {
      return null;
    }
    if (typeof parsed.draft.name !== "string") return null;
    return parsed.draft;
  } catch {
    return null;
  }
}

function writeProductDraft(storeId: string, draft: ClientStoreProduct) {
  try {
    sessionStorage.setItem(
      productDraftStorageKey(storeId),
      JSON.stringify({ productId: draft.id, draft })
    );
  } catch {
    // Private mode or a full quota should not block editing.
  }
}

function clearProductDraft(storeId: string) {
  try {
    sessionStorage.removeItem(productDraftStorageKey(storeId));
  } catch {
    // ignore
  }
}

type StoreDraftSnapshotInput = {
  mode: ClientStoreMode;
  name: string;
  slug: string;
  publicUrlSegments: ClientStorePublicUrlSegment[];
  headline: string;
  description: string;
  shareTitle: string;
  shareDescription: string;
  shareImageUrl: string;
  opensAt: string;
  closesAt: string;
  password: string;
  privateMode: boolean;
  collectEmail: boolean;
  collectPhone: boolean;
  shippingMode: ClientStoreShippingMode;
  collectShippingAddress: boolean;
  requireEmployeeAccess: boolean;
  orderInstructions: string;
  orderNumberPrefix: string;
  reviewPrompt: string;
  reviewPhase: ClientStoreReviewPhase;
  showPrices: boolean;
  pageBackgroundColor: string;
  accentColorKey: CustomerAccentKey | null;
  theme: ClientStoreTheme;
};

function serializeStoreDraft(input: StoreDraftSnapshotInput): string {
  return JSON.stringify({
    mode: input.mode || "order",
    name: input.name.trim(),
    slug: input.slug.trim().toLowerCase(),
    publicUrlSegments: normalizeClientStorePublicUrlSegments(
      input.publicUrlSegments
    ),
    headline: input.headline.trim(),
    description: input.description.trim(),
    shareTitle: input.shareTitle.trim(),
    shareDescription: input.shareDescription.trim(),
    shareImageUrl: input.shareImageUrl.trim(),
    opensAt: input.opensAt,
    closesAt: input.closesAt,
    password: input.password.trim(),
    privateMode: input.privateMode,
    collectEmail: input.collectEmail,
    collectPhone: input.collectPhone,
    shippingMode: input.shippingMode,
    collectShippingAddress: input.collectShippingAddress,
    requireEmployeeAccess: input.requireEmployeeAccess,
    orderInstructions: input.orderInstructions.trim(),
    orderNumberPrefix: normalizeClientStoreOrderNumberPrefix(
      input.orderNumberPrefix
    ),
    reviewPrompt: input.reviewPrompt.trim(),
    reviewPhase: input.reviewPhase,
    showPrices: input.showPrices,
    pageBackgroundColor: input.pageBackgroundColor.trim() || "#ffffff",
    accentColorKey: input.accentColorKey,
    theme: input.theme,
  });
}

function SortablePublicUrlSegmentRow({
  segmentId,
  label,
  value,
  canRemove,
  onRemove,
}: {
  segmentId: ClientStorePublicUrlSegment;
  label: string;
  value: string;
  canRemove: boolean;
  onRemove: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: segmentId });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={cn(
        "flex items-center gap-2 rounded-lg border border-[#e3e3e3] bg-white px-2 py-1.5",
        isDragging && "relative z-20 shadow-[0_8px_24px_rgba(26,26,26,0.12)]"
      )}
    >
      <button
        type="button"
        className={cn(
          "inline-flex size-7 shrink-0 cursor-grab items-center justify-center rounded-md text-[#c0c0c4] transition-colors",
          "hover:bg-[#f1f1f1] hover:text-[#616161] active:cursor-grabbing",
          isDragging && "cursor-grabbing text-[#616161]"
        )}
        aria-label={`Drag to reorder ${label}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-3.5" />
      </button>
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-semibold text-[#303030]">{label}</p>
        <p className="truncate font-mono text-[11px] text-[#8a8a8a]">/{value}</p>
      </div>
      {canRemove ? (
        <button
          type="button"
          onClick={onRemove}
          className="shrink-0 text-[11px] font-medium text-[#8a8a8a] hover:text-[#303030]"
        >
          Remove
        </button>
      ) : null}
    </div>
  );
}

export function StoreEditorView({ storeId }: { storeId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { getIdToken, profile } = useAuth();
  const { requestLeave } = useStaffUnsavedChanges();
  const { setSession: setStoreNavSession } = useStoreEditorNav();
  const tenantSlug =
    profile?.type === "staff" || profile?.type === "portal"
      ? profile.tenant.slug
      : "";
  const [store, setStore] = useState<ClientStore | null>(null);
  const [submissions, setSubmissions] = useState<ClientStoreSubmission[]>([]);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [tab, setTab] = useState<EditorTab>("overview");
  const themeEditorOpen = false;
  const initialTabApplied = useRef(false);
  const productLocationRestored = useRef(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [publishSuccess, setPublishSuccess] = useState(false);
  const [productOpen, setProductOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ClientStoreProduct | null>(
    null
  );
  const [productBaseline, setProductBaseline] =
    useState<ClientStoreProduct | null>(null);
  const [productSession, setProductSession] = useState(0);
  const [productDirty, setProductDirty] = useState(false);
  const [productSaving, setProductSaving] = useState(false);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [bulkTagDraft, setBulkTagDraft] = useState("");
  const [bulkSaving, setBulkSaving] = useState(false);
  const [bulkEditorOpen, setBulkEditorOpen] = useState(false);
  const productActionsRef = useRef<{
    save: () => Promise<void>;
    discard: () => void;
  } | null>(null);
  const [draftBaseline, setDraftBaseline] = useState("");
  const [batchSubmissions, setBatchSubmissions] = useState<
    ClientStoreSubmission[] | null
  >(null);
  const [uploadingAsset, setUploadingAsset] = useState<"logo" | "hero" | null>(
    null
  );
  const [stripeReady, setStripeReady] = useState(false);
  const [stripeLoading, setStripeLoading] = useState(true);
  const [stripePublishPromptOpen, setStripePublishPromptOpen] = useState(false);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [publicUrlSegments, setPublicUrlSegments] = useState<
    ClientStorePublicUrlSegment[]
  >(["shop", "store"]);
  const [mode, setMode] = useState<ClientStoreMode>("order");
  const isSaleMode = isClientStoreSaleMode({ mode });
  const isRequestMode = isClientStoreRequestMode({ mode });
  const [headline, setHeadline] = useState("");
  const [description, setDescription] = useState("");
  const [shareTitle, setShareTitle] = useState("");
  const [shareDescription, setShareDescription] = useState("");
  const [shareImageUrl, setShareImageUrl] = useState("");
  const [uploadingShareImage, setUploadingShareImage] = useState(false);
  const [opensAt, setOpensAt] = useState("");
  const [closesAt, setClosesAt] = useState("");
  const [password, setPassword] = useState("");
  const [privateMode, setPrivateMode] = useState(false);
  const [collectEmail, setCollectEmail] = useState(true);
  const [collectPhone, setCollectPhone] = useState(false);
  const [shippingMode, setShippingMode] =
    useState<ClientStoreShippingMode>("bulk_ship_pickup");
  const collectShippingAddress = shippingMode === "direct_to_customer";
  const [requireEmployeeAccess, setRequireEmployeeAccess] = useState(false);
  const [orderInstructions, setOrderInstructions] = useState("");
  const [orderNumberPrefix, setOrderNumberPrefix] = useState("");
  const [reviewPrompt, setReviewPrompt] = useState("");
  const [reviewPhase, setReviewPhase] =
    useState<ClientStoreReviewPhase>("selection");
  const [showPrices, setShowPrices] = useState(false);
  const [pageBackgroundColor, setPageBackgroundColor] = useState("#ffffff");
  const [accentColorKey, setAccentColorKey] =
    useState<CustomerAccentKey | null>(null);
  const [theme, setTheme] = useState<ClientStoreTheme>(() =>
    ensureStoreTheme(null)
  );

  const load = useCallback(async () => {
    const token = await getIdToken();
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const [storeRes, submissionRes] = await Promise.all([
        getClientStore(token, storeId),
        listClientStoreSubmissions(token, { storeId }),
      ]);
      setStore(storeRes.store);
      setSubmissions(submissionRes.submissions);
      const nextName = storeRes.store.name || "";
      const nextSlug = storeRes.store.slug || "";
      const nextPublicUrlSegments = normalizeClientStorePublicUrlSegments(
        storeRes.store.settings?.publicUrlSegments
      );
      const nextMode = (storeRes.store.mode || "order") as ClientStoreMode;
      const nextHeadline = storeRes.store.headline || "";
      const nextDescription = storeRes.store.description || "";
      const nextShareTitle = storeRes.store.shareTitle || "";
      const nextShareDescription = storeRes.store.shareDescription || "";
      const nextShareImageUrl = storeRes.store.shareImageUrl || "";
      const nextOpensAt = storeRes.store.opensAt?.slice(0, 16) || "";
      const nextClosesAt = storeRes.store.closesAt?.slice(0, 16) || "";
      const nextOrderInstructions =
        storeRes.store.settings?.orderInstructions || "";
      const nextOrderNumberPrefix = normalizeClientStoreOrderNumberPrefix(
        storeRes.store.settings?.orderNumberPrefix
      );
      const nextReviewPrompt = storeRes.store.settings?.reviewPrompt || "";
      const nextReviewPhase = clientStoreReviewPhase(storeRes.store);
      const nextShowPrices = storeRes.store.settings?.showPrices === true;
      const nextPrivateMode = Boolean(
        storeRes.store.passwordProtected || storeRes.store.hasPassword
      );
      const nextCollectEmail = storeRes.store.settings?.collectEmail !== false;
      const nextCollectPhone = storeRes.store.settings?.collectPhone === true;
      const nextShippingMode: ClientStoreShippingMode =
        storeRes.store.settings?.shippingMode === "direct_to_customer" ||
        storeRes.store.settings?.collectShippingAddress === true
          ? "direct_to_customer"
          : "bulk_ship_pickup";
      const nextCollectShippingAddress =
        nextShippingMode === "direct_to_customer";
      const nextRequireEmployeeAccess =
        storeRes.store.settings?.requireEmployeeAccess === true;
      const nextPageBackgroundColor =
        storeRes.store.settings?.pageBackgroundColor || "#ffffff";
      const nextAccent =
        (CUSTOMER_ACCENT_OPTIONS.find(
          (opt) => opt.key === storeRes.store.accentColorKey
        )?.key as CustomerAccentKey | undefined) || null;
      const nextTheme = ensureStoreTheme(storeRes.store.theme, {
        name: storeRes.store.name,
        headline: storeRes.store.headline,
        description: storeRes.store.description,
        heroImageUrl: storeRes.store.heroImageUrl,
      });
      setName(nextName);
      setSlug(nextSlug);
      setPublicUrlSegments(nextPublicUrlSegments);
      setMode(nextMode);
      setHeadline(nextHeadline);
      setDescription(nextDescription);
      setShareTitle(nextShareTitle);
      setShareDescription(nextShareDescription);
      setShareImageUrl(nextShareImageUrl);
      setOpensAt(nextOpensAt);
      setClosesAt(nextClosesAt);
      setPassword("");
      setPrivateMode(nextPrivateMode);
      setCollectEmail(nextCollectEmail);
      setCollectPhone(nextCollectPhone);
      setShippingMode(nextShippingMode);
      setRequireEmployeeAccess(nextRequireEmployeeAccess);
      setOrderInstructions(nextOrderInstructions);
      setOrderNumberPrefix(nextOrderNumberPrefix);
      setReviewPrompt(nextReviewPrompt);
      setReviewPhase(nextReviewPhase);
      setShowPrices(nextShowPrices);
      setPageBackgroundColor(nextPageBackgroundColor);
      setAccentColorKey(nextAccent);
      setTheme(nextTheme);
      setDraftBaseline(serializeStoreDraft({
        mode: nextMode,
        name: nextName,
        slug: nextSlug,
        publicUrlSegments: nextPublicUrlSegments,
        headline: nextHeadline,
        description: nextDescription,
        shareTitle: nextShareTitle,
        shareDescription: nextShareDescription,
        shareImageUrl: nextShareImageUrl,
        opensAt: nextOpensAt,
        closesAt: nextClosesAt,
        password: "",
        privateMode: nextPrivateMode,
        collectEmail: nextCollectEmail,
        collectPhone: nextCollectPhone,
        shippingMode: nextShippingMode,
        collectShippingAddress: nextCollectShippingAddress,
        requireEmployeeAccess: nextRequireEmployeeAccess,
        orderInstructions: nextOrderInstructions,
        orderNumberPrefix: nextOrderNumberPrefix,
        reviewPrompt: nextReviewPrompt,
        reviewPhase: nextReviewPhase,
        showPrices: nextShowPrices,
        pageBackgroundColor: nextPageBackgroundColor,
        accentColorKey: nextAccent,
        theme: nextTheme,
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load store");
    } finally {
      setLoading(false);
    }
  }, [getIdToken, storeId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (loading || !store || productLocationRestored.current) return;
    productLocationRestored.current = true;
    const params = new URLSearchParams(window.location.search);
    if (params.get("tab") !== "products") return;
    const requested = params.get("product");
    if (!requested) return;

    const stored = readProductDraft(store.id);
    const saved =
      requested === "new"
        ? null
        : (store.products || []).find((row) => row.id === requested) || null;

    if (requested === "new" || (stored && stored.id === requested) || saved) {
      const seed =
        requested === "new"
          ? stored
          : stored && stored.id === requested
            ? stored
            : saved;
      setProductBaseline(saved);
      setEditingProduct(seed);
      setProductOpen(true);
      setProductDirty(Boolean(seed && seed !== saved));
      setProductSession((current) => current + 1);
      setTab("products");
    }
  }, [loading, store]);

  useEffect(() => {
    let cancelled = false;
    async function loadStripe() {
      setStripeLoading(true);
      try {
        const token = await getIdToken();
        if (!token) return;
        const result = await fetchPaymentIntegrations(token);
        const stripe = result.integrations?.find(
          (entry) => entry.provider === "stripe"
        );
        if (!cancelled) setStripeReady(isStripeConnected(stripe));
      } catch {
        if (!cancelled) setStripeReady(false);
      } finally {
        if (!cancelled) setStripeLoading(false);
      }
    }
    void loadStripe();
    return () => {
      cancelled = true;
    };
  }, [getIdToken]);

  const enabledProducts = useMemo(
    () => (store?.products || []).filter((p) => p.enabled),
    [store]
  );

  const draftSnapshot = useMemo(
    () =>
      serializeStoreDraft({
        mode,
        name,
        slug,
        publicUrlSegments,
        headline,
        description,
        shareTitle,
        shareDescription,
        shareImageUrl,
        opensAt,
        closesAt,
        password,
        privateMode,
        collectEmail,
        collectPhone,
        shippingMode,
        collectShippingAddress,
        requireEmployeeAccess,
        orderInstructions,
        orderNumberPrefix,
        reviewPrompt,
        reviewPhase,
        showPrices,
        pageBackgroundColor,
        accentColorKey,
        theme,
      }),
    [
      mode,
      name,
      slug,
      publicUrlSegments,
      headline,
      description,
      shareTitle,
      shareDescription,
      shareImageUrl,
      opensAt,
      closesAt,
      password,
      privateMode,
      collectEmail,
      collectPhone,
      shippingMode,
      collectShippingAddress,
      requireEmployeeAccess,
      orderInstructions,
      orderNumberPrefix,
      reviewPrompt,
      reviewPhase,
      showPrices,
      pageBackgroundColor,
      accentColorKey,
      theme,
    ]
  );

  const storeDirty =
    Boolean(store) && !loading && draftSnapshot !== draftBaseline;

  const openThemeEditor = useCallback(
    (pageId?: string) => {
      const blocked = productOpen ? productDirty : storeDirty;
      if (blocked) {
        requestLeave();
        return;
      }
      const params = new URLSearchParams();
      if (typeof pageId === "string" && pageId) params.set("page", pageId);
      const query = params.toString();
      router.push(`/app/stores/${storeId}/theme${query ? `?${query}` : ""}`);
    },
    [productDirty, productOpen, requestLeave, router, storeDirty, storeId]
  );

  const closeThemeEditor = useCallback(() => {
    router.push(`/app/stores/${storeId}?tab=themes`);
  }, [router, storeId]);

  const replaceEditorUrl = useCallback(
    (nextTab: EditorTab, productId?: string | null) => {
      const params = new URLSearchParams(window.location.search);
      params.set("tab", nextTab);
      if (productId) params.set("product", productId);
      else params.delete("product");
      // Collection drill-down is owned by the collections panel; parent tab
      // navigation always returns to the collections list.
      params.delete("collection");
      const next = params.toString();
      if (next === window.location.search.replace(/^\?/, "")) return;
      router.replace(`/app/stores/${storeId}?${next}`, { scroll: false });
    },
    [router, storeId]
  );

  const closeProductEditor = useCallback(() => {
    clearProductDraft(storeId);
    setProductOpen(false);
    setEditingProduct(null);
    setProductBaseline(null);
    setProductDirty(false);
    setProductSaving(false);
    setTab("products");
    replaceEditorUrl("products");
  }, [replaceEditorUrl, storeId]);

  const openProductEditor = useCallback(
    (
      baseline: ClientStoreProduct | null,
      seed: ClientStoreProduct | null,
      productId: string
    ) => {
      setProductBaseline(baseline);
      setEditingProduct(seed);
      setProductOpen(true);
      setProductDirty(Boolean(seed && seed !== baseline));
      setProductSession((current) => current + 1);
      setTab("products");
      replaceEditorUrl("products", productId);
    },
    [replaceEditorUrl]
  );

  const rememberProductDraft = useCallback(
    (draft: ClientStoreProduct) => {
      writeProductDraft(storeId, draft);
      const params = new URLSearchParams(window.location.search);
      if (params.get("product") === "new" && draft.id) {
        replaceEditorUrl("products", draft.id);
      }
    },
    [replaceEditorUrl, storeId]
  );

  const requestTabChange = useCallback(
    (nextTab: EditorTab) => {
      if (nextTab === "customize") {
        openThemeEditor();
        return;
      }
      const resolved: EditorTab =
        nextTab === "navigation" ? "online-settings" : nextTab;

      if (resolved === tab && !productOpen) {
        // Re-clicking Collections while a collection is open returns to the list
        // (same idea as Products closing the product editor).
        if (resolved === "collections") {
          const params = new URLSearchParams(window.location.search);
          if (params.get("collection")) {
            replaceEditorUrl("collections");
          }
        }
        return;
      }

      const blocked = productOpen ? productDirty : storeDirty;
      if (blocked) {
        requestLeave();
        return;
      }

      if (productOpen) {
        clearProductDraft(storeId);
        setProductOpen(false);
        setEditingProduct(null);
        setProductBaseline(null);
        setProductDirty(false);
        setProductSaving(false);
      }
      setTab(resolved);
      replaceEditorUrl(resolved);
    },
    [
      tab,
      productOpen,
      productDirty,
      storeDirty,
      requestLeave,
      openThemeEditor,
      replaceEditorUrl,
      storeId,
    ]
  );

  useEffect(() => {
    if (initialTabApplied.current) return;
    initialTabApplied.current = true;
    const requested = searchParams.get("tab");
    const allowed: EditorTab[] = [
      "overview",
      "settings",
      "products",
      "collections",
      "themes",
      "pages",
      "online-settings",
      "analytics",
      "share",
      "employees",
      "orders",
    ];
    if (requested && allowed.includes(requested as EditorTab)) {
      setTab(requested as EditorTab);
    }
  }, [searchParams]);

  const tabs = useMemo(
    () =>
      buildStoreEditorNavTabs({
        mode,
        products: enabledProducts,
        theme,
        submissionsCount: submissions.length,
      }),
    [enabledProducts, theme, mode, submissions.length]
  );

  useEffect(() => {
    return () => {
      setStoreNavSession(null);
    };
  }, [setStoreNavSession]);

  const discardStoreDraft = useCallback(() => {
    if (!store) return;
    const nextName = store.name || "";
    const nextSlug = store.slug || "";
    const nextPublicUrlSegments = normalizeClientStorePublicUrlSegments(
      store.settings?.publicUrlSegments
    );
    const nextMode = (store.mode || "order") as ClientStoreMode;
    const nextHeadline = store.headline || "";
    const nextDescription = store.description || "";
    const nextShareTitle = store.shareTitle || "";
    const nextShareDescription = store.shareDescription || "";
    const nextShareImageUrl = store.shareImageUrl || "";
    const nextOpensAt = store.opensAt?.slice(0, 16) || "";
    const nextClosesAt = store.closesAt?.slice(0, 16) || "";
    const nextOrderInstructions = store.settings?.orderInstructions || "";
    const nextOrderNumberPrefix = normalizeClientStoreOrderNumberPrefix(
      store.settings?.orderNumberPrefix
    );
    const nextReviewPrompt = store.settings?.reviewPrompt || "";
    const nextReviewPhase = clientStoreReviewPhase(store);
    const nextShowPrices = store.settings?.showPrices === true;
    const nextPrivateMode = Boolean(store.passwordProtected || store.hasPassword);
    const nextCollectEmail = store.settings?.collectEmail !== false;
    const nextCollectPhone = store.settings?.collectPhone === true;
    const nextShippingMode: ClientStoreShippingMode =
      store.settings?.shippingMode === "direct_to_customer" ||
      store.settings?.collectShippingAddress === true
        ? "direct_to_customer"
        : "bulk_ship_pickup";
    const nextCollectShippingAddress =
      nextShippingMode === "direct_to_customer";
    const nextRequireEmployeeAccess =
      store.settings?.requireEmployeeAccess === true;
    const nextPageBackgroundColor =
      store.settings?.pageBackgroundColor || "#ffffff";
    const nextAccent =
      (CUSTOMER_ACCENT_OPTIONS.find((opt) => opt.key === store.accentColorKey)
        ?.key as CustomerAccentKey | undefined) || null;
    const nextTheme = ensureStoreTheme(store.theme, {
      name: store.name,
      headline: store.headline,
      description: store.description,
      heroImageUrl: store.heroImageUrl,
    });
    setName(nextName);
    setSlug(nextSlug);
    setPublicUrlSegments(nextPublicUrlSegments);
    setMode(nextMode);
    setHeadline(nextHeadline);
    setDescription(nextDescription);
    setShareTitle(nextShareTitle);
    setShareDescription(nextShareDescription);
    setShareImageUrl(nextShareImageUrl);
    setOpensAt(nextOpensAt);
    setClosesAt(nextClosesAt);
    setPassword("");
    setPrivateMode(nextPrivateMode);
    setCollectEmail(nextCollectEmail);
    setCollectPhone(nextCollectPhone);
    setShippingMode(nextShippingMode);
    setRequireEmployeeAccess(nextRequireEmployeeAccess);
    setOrderInstructions(nextOrderInstructions);
    setOrderNumberPrefix(nextOrderNumberPrefix);
    setReviewPrompt(nextReviewPrompt);
    setReviewPhase(nextReviewPhase);
    setShowPrices(nextShowPrices);
    setPageBackgroundColor(nextPageBackgroundColor);
    setAccentColorKey(nextAccent);
    setTheme(nextTheme);
    setDraftBaseline(serializeStoreDraft({
      mode: nextMode,
      name: nextName,
      slug: nextSlug,
      publicUrlSegments: nextPublicUrlSegments,
      headline: nextHeadline,
      description: nextDescription,
      shareTitle: nextShareTitle,
      shareDescription: nextShareDescription,
      shareImageUrl: nextShareImageUrl,
      opensAt: nextOpensAt,
      closesAt: nextClosesAt,
      password: "",
      privateMode: nextPrivateMode,
      collectEmail: nextCollectEmail,
      collectPhone: nextCollectPhone,
      shippingMode: nextShippingMode,
      collectShippingAddress: nextCollectShippingAddress,
      requireEmployeeAccess: nextRequireEmployeeAccess,
      orderInstructions: nextOrderInstructions,
      orderNumberPrefix: nextOrderNumberPrefix,
      reviewPrompt: nextReviewPrompt,
      reviewPhase: nextReviewPhase,
      showPrices: nextShowPrices,
      pageBackgroundColor: nextPageBackgroundColor,
      accentColorKey: nextAccent,
      theme: nextTheme,
    }));
  }, [store]);

  const saveDrafts = async () => {
    const token = await getIdToken();
    if (!token || !store) return;
    const nextSlug = normalizeClientStoreSlug(slug);
    if (!nextSlug) {
      setError("Store URL name is required.");
      return;
    }
    if (
      privateMode &&
      !password.trim() &&
      !(store.hasPassword || store.passwordProtected)
    ) {
      setError("Add a password before turning on private mode.");
      return;
    }
    const nextPublicUrlSegments =
      normalizeClientStorePublicUrlSegments(publicUrlSegments);
    setSaving(true);
    setError(null);
    try {
      const res = await updateClientStore(token, store.id, {
        mode,
        name: name.trim(),
        slug: nextSlug,
        opensAt: opensAt ? new Date(opensAt).toISOString() : null,
        closesAt: closesAt ? new Date(closesAt).toISOString() : null,
        headline: headline.trim() || undefined,
        description: description.trim() || undefined,
        shareTitle: shareTitle.trim() ? shareTitle.trim() : null,
        shareDescription: shareDescription.trim()
          ? shareDescription.trim()
          : null,
        shareImageUrl: shareImageUrl.trim() ? shareImageUrl.trim() : null,
        accentColorKey: accentColorKey ?? null,
        theme,
        settings: {
          ...store.settings,
          orderInstructions: orderInstructions.trim() || undefined,
          orderNumberPrefix:
            normalizeClientStoreOrderNumberPrefix(orderNumberPrefix) ||
            undefined,
          reviewPrompt: reviewPrompt.trim() || undefined,
          reviewPhase,
          showPrices,
          pageBackgroundColor: pageBackgroundColor.trim() || "#ffffff",
          publicUrlSegments: nextPublicUrlSegments,
          collectEmail,
          collectPhone,
          shippingMode,
          collectShippingAddress,
          requireEmployeeAccess,
        },
        ...(privateMode
          ? password.trim()
            ? { password: password.trim(), passwordProtected: true }
            : { passwordProtected: true }
          : { clearPassword: true, passwordProtected: false }),
      });
      setStore(res.store);
      setPassword("");
      setPrivateMode(Boolean(res.store.passwordProtected || res.store.hasPassword));
      setCollectEmail(res.store.settings?.collectEmail !== false);
      setCollectPhone(res.store.settings?.collectPhone === true);
      setShippingMode(
        res.store.settings?.shippingMode === "direct_to_customer" ||
          res.store.settings?.collectShippingAddress === true
          ? "direct_to_customer"
          : "bulk_ship_pickup"
      );
      setRequireEmployeeAccess(
        res.store.settings?.requireEmployeeAccess === true
      );
      const nextMode = (res.store.mode || "order") as ClientStoreMode;
      setMode(nextMode);
      const nextTheme = ensureStoreTheme(res.store.theme, {
        name: res.store.name,
        headline: res.store.headline,
        description: res.store.description,
        heroImageUrl: res.store.heroImageUrl,
      });
      setTheme(nextTheme);
      setHeadline(res.store.headline || "");
      setDescription(res.store.description || "");
      setShareTitle(res.store.shareTitle || "");
      setShareDescription(res.store.shareDescription || "");
      setShareImageUrl(res.store.shareImageUrl || "");
      setName(res.store.name || "");
      setSlug(res.store.slug || "");
      setPublicUrlSegments(
        normalizeClientStorePublicUrlSegments(
          res.store.settings?.publicUrlSegments
        )
      );
      setOpensAt(res.store.opensAt?.slice(0, 16) || "");
      setClosesAt(res.store.closesAt?.slice(0, 16) || "");
      setOrderInstructions(res.store.settings?.orderInstructions || "");
      setOrderNumberPrefix(
        normalizeClientStoreOrderNumberPrefix(
          res.store.settings?.orderNumberPrefix
        )
      );
      setReviewPrompt(res.store.settings?.reviewPrompt || "");
      setReviewPhase(clientStoreReviewPhase(res.store));
      setShowPrices(res.store.settings?.showPrices === true);
      setPageBackgroundColor(
        res.store.settings?.pageBackgroundColor || "#ffffff"
      );
      setAccentColorKey(
        (CUSTOMER_ACCENT_OPTIONS.find(
          (opt) => opt.key === res.store.accentColorKey
        )?.key as CustomerAccentKey | undefined) || null
      );
      setDraftBaseline(serializeStoreDraft({
        mode: nextMode,
        name: res.store.name || "",
        slug: res.store.slug || "",
        publicUrlSegments: normalizeClientStorePublicUrlSegments(
          res.store.settings?.publicUrlSegments
        ),
        headline: res.store.headline || "",
        description: res.store.description || "",
        shareTitle: res.store.shareTitle || "",
        shareDescription: res.store.shareDescription || "",
        shareImageUrl: res.store.shareImageUrl || "",
        opensAt: res.store.opensAt?.slice(0, 16) || "",
        closesAt: res.store.closesAt?.slice(0, 16) || "",
        password: "",
        privateMode: Boolean(
          res.store.passwordProtected || res.store.hasPassword
        ),
        collectEmail: res.store.settings?.collectEmail !== false,
        collectPhone: res.store.settings?.collectPhone === true,
        shippingMode:
          res.store.settings?.shippingMode === "direct_to_customer" ||
          res.store.settings?.collectShippingAddress === true
            ? "direct_to_customer"
            : "bulk_ship_pickup",
        collectShippingAddress:
          res.store.settings?.shippingMode === "direct_to_customer" ||
          res.store.settings?.collectShippingAddress === true,
        requireEmployeeAccess:
          res.store.settings?.requireEmployeeAccess === true,
        orderInstructions: res.store.settings?.orderInstructions || "",
        orderNumberPrefix: normalizeClientStoreOrderNumberPrefix(
          res.store.settings?.orderNumberPrefix
        ),
        reviewPrompt: res.store.settings?.reviewPrompt || "",
        reviewPhase: clientStoreReviewPhase(res.store),
        showPrices: res.store.settings?.showPrices === true,
        pageBackgroundColor:
          res.store.settings?.pageBackgroundColor || "#ffffff",
        accentColorKey:
          (CUSTOMER_ACCENT_OPTIONS.find(
            (opt) => opt.key === res.store.accentColorKey
          )?.key as CustomerAccentKey | undefined) || null,
        theme: nextTheme,
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save store");
    } finally {
      setSaving(false);
    }
  };

  useRegisterUnsavedChanges(
    bulkEditorOpen
      ? null
      : productOpen
        ? {
            dirty: productDirty,
            saving: productSaving || saving,
            label: "Unsaved product",
            onSave: async () => {
              await productActionsRef.current?.save();
            },
            onDiscard: () => {
              productActionsRef.current?.discard();
              closeProductEditor();
            },
          }
        : {
            dirty: storeDirty,
            saving,
            label: "Unsaved changes",
            onSave: () => saveDrafts(),
            onDiscard: discardStoreDraft,
          }
  );

  const saveCustomize = async () => {
    await saveDrafts();
  };

  const setStatus = async (status: ClientStore["status"]) => {
    const token = await getIdToken();
    if (!token || !store) return;

    if (status === "published") {
      const enabled = (store.products || []).filter((product) => product.enabled);
      if (enabled.length === 0) {
        setError("Add at least one enabled product before publishing.");
        setTab("products");
        replaceEditorUrl("products");
        return;
      }
      if (isSaleMode) {
        const readyProducts = enabled.filter((product) => product.sellPrice > 0);
        if (readyProducts.length === 0) {
          setError(
            "Add at least one enabled product with a shopper price before publishing."
          );
          setTab("products");
          replaceEditorUrl("products");
          return;
        }
        if (!stripeLoading && !stripeReady) {
          setError(null);
          setStripePublishPromptOpen(true);
          return;
        }
      }
    }

    setSaving(true);
    setError(null);
    try {
      const res = await updateClientStore(token, store.id, { status });
      setStore(res.store);
      if (status === "published") {
        setPublishSuccess(true);
        setTab("share");
        replaceEditorUrl("share");
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not update status";
      // Backend Stripe gate — surface the same connect prompt for sale stores.
      if (
        status === "published" &&
        isSaleMode &&
        /stripe/i.test(message)
      ) {
        setStripePublishPromptOpen(true);
        setError(null);
      } else {
        setError(message);
      }
    } finally {
      setSaving(false);
    }
  };

  const saveProducts = async (products: ClientStoreProduct[]) => {
    const token = await getIdToken();
    if (!token) {
      throw new Error("Not signed in. Refresh and try saving again.");
    }
    if (!store) {
      throw new Error("Store is not loaded yet. Try again in a moment.");
    }
    setSaving(true);
    setError(null);
    try {
      const res = await updateClientStore(token, store.id, { products });
      setStore(res.store);
      return res.store;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not save products";
      setError(message);
      throw err instanceof Error ? err : new Error(message);
    } finally {
      setSaving(false);
    }
  };

  const duplicateProduct = (productId: string) => {
    if (!store) return;
    const result = insertDuplicatedClientStoreProduct(
      store.products || [],
      productId
    );
    if (!result) return;
    // Keep the copy in the editor until Save. Writing it now left
    // "Name (copy)" in the catalog if the merchant left first.
    writeProductDraft(storeId, result.duplicate);
    openProductEditor(null, result.duplicate, result.duplicate.id);
    setProductDirty(true);
  };

  const sortedCatalogProducts = useMemo(
    () =>
      (store?.products || [])
        .slice()
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [store?.products]
  );

  const selectedProductIdSet = useMemo(
    () => new Set(selectedProductIds),
    [selectedProductIds]
  );

  const allCatalogSelected =
    sortedCatalogProducts.length > 0 &&
    sortedCatalogProducts.every((product) =>
      selectedProductIdSet.has(product.id)
    );

  const selectedCatalogProducts = useMemo(
    () =>
      sortedCatalogProducts.filter((product) =>
        selectedProductIdSet.has(product.id)
      ),
    [sortedCatalogProducts, selectedProductIdSet]
  );

  const availableCatalogTags = useMemo(
    () => collectProductTags(store?.products || []),
    [store?.products]
  );

  const openBulkEditor = () => {
    if (selectedCatalogProducts.length === 0) return;
    setBulkEditorOpen(true);
  };

  const closeBulkEditor = (options?: { force?: boolean }) => {
    if (!options?.force && !requestLeave(undefined, { inPage: true })) return;
    setBulkEditorOpen(false);
  };

  const saveBulkEditorProducts = async (nextProducts: ClientStoreProduct[]) => {
    if (!store) return;
    const byId = new Map(nextProducts.map((product) => [product.id, product]));
    const merged = (store.products || []).map(
      (product) => byId.get(product.id) || product
    );
    await saveProducts(merged);
  };

  const toggleProductSelected = (productId: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
  };

  const toggleSelectAllProducts = () => {
    if (allCatalogSelected) {
      setSelectedProductIds([]);
      return;
    }
    setSelectedProductIds(sortedCatalogProducts.map((product) => product.id));
  };

  const normalizeBulkTags = (raw: string): string[] => {
    const seen = new Set<string>();
    const tags: string[] = [];
    for (const part of raw.split(/[,\n]/)) {
      const tag = part.trim().slice(0, 40);
      if (!tag) continue;
      const key = tag.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      tags.push(tag);
      if (tags.length >= 24) break;
    }
    return tags;
  };

  const applyBulkProductPatch = async (
    patch: (product: ClientStoreProduct) => ClientStoreProduct
  ) => {
    if (!store || selectedProductIds.length === 0) return;
    const selected = new Set(selectedProductIds);
    const products = (store.products || []).map((product) =>
      selected.has(product.id) ? patch(product) : product
    );
    setBulkSaving(true);
    setError(null);
    try {
      await saveProducts(products);
      setSelectedProductIds([]);
      setBulkTagDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update products");
    } finally {
      setBulkSaving(false);
    }
  };

  const bulkAddTags = async () => {
    const tagsToAdd = normalizeBulkTags(bulkTagDraft);
    if (!tagsToAdd.length) {
      setError("Enter at least one tag to add.");
      return;
    }
    await applyBulkProductPatch((product) => {
      const existing = product.tags || [];
      const seen = new Set(existing.map((tag) => tag.toLowerCase()));
      const merged = [...existing];
      for (const tag of tagsToAdd) {
        if (seen.has(tag.toLowerCase())) continue;
        seen.add(tag.toLowerCase());
        merged.push(tag);
        if (merged.length >= 24) break;
      }
      return { ...product, tags: merged };
    });
  };

  const bulkRemoveTags = async () => {
    const tagsToRemove = new Set(
      normalizeBulkTags(bulkTagDraft).map((tag) => tag.toLowerCase())
    );
    if (!tagsToRemove.size) {
      setError("Enter at least one tag to remove.");
      return;
    }
    await applyBulkProductPatch((product) => ({
      ...product,
      tags: (product.tags || []).filter(
        (tag) => !tagsToRemove.has(tag.toLowerCase())
      ),
    }));
  };

  const handleAssetUpload = async (
    kind: "logo" | "hero",
    file: File | null
  ) => {
    if (!file || !store) return;
    setUploadingAsset(kind);
    setError(null);
    try {
      const { previewUrl, error: readError } = await readStoreMockupDataUrl(file);
      if (readError || !previewUrl) {
        setError(readError || "Could not read that image.");
        return;
      }
      const token = await getIdToken();
      if (!token) return;
      const res = await updateClientStore(
        token,
        store.id,
        kind === "logo" ? { logoUrl: previewUrl } : { heroImageUrl: previewUrl }
      );
      setStore(res.store);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : kind === "logo"
            ? "Could not update logo"
            : "Could not update hero image"
      );
    } finally {
      setUploadingAsset(null);
    }
  };

  const clearAsset = async (kind: "logo" | "hero") => {
    if (!store) return;
    const token = await getIdToken();
    if (!token) return;
    setSaving(true);
    setError(null);
    try {
      const res = await updateClientStore(
        token,
        store.id,
        kind === "logo" ? { logoUrl: "" } : { heroImageUrl: "" }
      );
      setStore(res.store);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove image");
    } finally {
      setSaving(false);
    }
  };

  const shareUrl = useMemo(
    () =>
      store
        ? resolveClientStoreShareUrl({
            ...store,
            tenantSlug: store.tenantSlug || tenantSlug || undefined,
          })
        : "",
    [store, tenantSlug]
  );

  useEffect(() => {
    if (!store) {
      setStoreNavSession(null);
      return;
    }

    setStoreNavSession({
      storeId: store.id,
      name: store.name || name || "Untitled store",
      company: store.company,
      customerName: store.customerName,
      logoUrl: store.logoUrl,
      mode: store.mode || mode,
      status: store.status,
      tab,
      tabs,
      themeEditorOpen,
      shareUrl: shareUrl || undefined,
      requestTabChange,
      openThemeEditor,
      closeThemeEditor,
    });
  }, [
    store,
    name,
    mode,
    tab,
    tabs,
    themeEditorOpen,
    shareUrl,
    requestTabChange,
    openThemeEditor,
    closeThemeEditor,
    setStoreNavSession,
  ]);

  const exampleCustomerUrl = useMemo(
    () =>
      previewClientStoreCustomerUrl({
        tenantSlug: store?.tenantSlug || tenantSlug,
        storeSlug: slug,
        segments: publicUrlSegments,
      }),
    [store?.tenantSlug, tenantSlug, slug, publicUrlSegments]
  );

  const urlPreviewParts = useMemo(
    () =>
      buildClientStorePublicPathParts({
        tenantSlug: store?.tenantSlug || tenantSlug,
        storeSlug: slug,
        segments: publicUrlSegments,
      }),
    [store?.tenantSlug, tenantSlug, slug, publicUrlSegments]
  );

  const publicUrlSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const togglePublicUrlSegment = (segment: ClientStorePublicUrlSegment) => {
    setPublicUrlSegments((current) => {
      const has = current.includes(segment);
      if (has) {
        if (segment === "store") return current;
        return normalizeClientStorePublicUrlSegments(
          current.filter((item) => item !== segment)
        );
      }
      return normalizeClientStorePublicUrlSegments([...current, segment]);
    });
  };

  const handlePublicUrlSegmentDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setPublicUrlSegments((current) => {
      const list = normalizeClientStorePublicUrlSegments(current);
      const oldIndex = list.indexOf(active.id as ClientStorePublicUrlSegment);
      const newIndex = list.indexOf(over.id as ClientStorePublicUrlSegment);
      if (oldIndex < 0 || newIndex < 0) return list;
      return arrayMove(list, oldIndex, newIndex);
    });
  };

  const copyShareLink = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const removeStore = async () => {
    if (!store) return;
    if (!window.confirm(`Delete “${store.name}”? This cannot be undone.`)) {
      return;
    }
    const token = await getIdToken();
    if (!token) return;
    await deleteClientStore(token, store.id);
    window.location.href = "/app/stores";
  };

  if (loading) {
    return (
      <main className="flex w-full flex-1 flex-col gap-4 p-4 sm:gap-5 sm:p-6 lg:p-8">
        <div className="flex items-center justify-center gap-2 py-24 text-[13px] text-[#616161]">
          <Loader2 className="size-4 animate-spin" />
          Loading store…
        </div>
      </main>
    );
  }

  if (!store) {
    return (
      <main className="flex w-full flex-1 flex-col gap-4 p-4 sm:gap-5 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-lg py-16 text-center">
          <p className="text-[15px] font-semibold text-[#303030]">
            Store not found
          </p>
          <Link
            href="/app/stores"
            className="mt-3 inline-flex text-[13px] text-brand-primary"
          >
            Back to Client Stores
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main
      className={cn(
        "flex w-full flex-col gap-4 p-4 sm:gap-5 sm:p-6 lg:p-8",
        // flex-1 fills the pane on normal tabs; product editor must NOT be a
        // flex-1 child or the white card background stays viewport-tall while
        // content spills onto the grey page under it.
        !productOpen && !themeEditorOpen && "flex-1",
        themeEditorOpen && "gap-0 p-0 sm:gap-0 sm:p-0 lg:p-0",
        productOpen &&
          !themeEditorOpen &&
          // Space under the card so rounded corners read clearly above Powered-by.
          "min-h-full shrink-0 gap-0 p-4 pb-6 sm:p-6 sm:pb-8 lg:p-8 lg:pb-10"
      )}
    >
      {!themeEditorOpen && !productOpen ? (
        <>
          <div className="lg:hidden">
            <Link
              href="/app/stores"
              className="inline-flex items-center gap-1 text-[12px] font-medium text-[#616161] hover:text-[#303030]"
            >
              <ArrowLeft className="size-3.5" />
              Client Stores
            </Link>
          </div>

          {error ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800">
              {error}
            </div>
          ) : null}

          {/* Desktop uses the store context sidebar; keep a compact strip on small screens. */}
          <div className="flex gap-1 overflow-x-auto border-b border-[#ebebeb] lg:hidden">
            {tabs.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => requestTabChange(item.id)}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-[13px] font-medium transition-colors",
                    tab === item.id
                      ? "border-brand-primary text-[#303030]"
                      : "border-transparent text-[#616161] hover:text-[#303030]"
                  )}
                >
                  <Icon className="size-3.5" />
                  {item.label}
                  {typeof item.count === "number" ? (
                    <span className="rounded-full bg-[#ebebeb] px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-[#616161]">
                      {new Intl.NumberFormat("en-US").format(item.count)}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </>
      ) : error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800">
          {error}
        </div>
      ) : null}

      {tab === "overview" ? (
        <StoreOverviewDashboard
          store={store}
          theme={theme}
          submissions={submissions}
          getIdToken={getIdToken}
          onSendReminder={() => setReminderOpen(true)}
          onEditTheme={() => openThemeEditor()}
          onOpenTab={(next) => {
            if (next === "themes") {
              requestTabChange("themes");
              return;
            }
            requestTabChange(next);
          }}
        />
      ) : null}

      {tab === "settings" ? (
        <div className="space-y-4">
          <div>
            <h2 className="text-[22px] font-semibold tracking-tight text-[#303030]">
              Settings
            </h2>
            <p className="mt-1 text-[13px] text-[#8a8a8a]">
              Configure how this client store works — type, URL, access, and
              lifecycle.
            </p>
          </div>
        <div className="grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
          <div className={cn(dashboardCardClass, "space-y-4 p-4 sm:p-5")}>
            <div>
              <Label className="text-[13px]">Store type</Label>
              <div className="mt-1.5">
                <StoreModePicker
                  mode={mode}
                  disabled={saving}
                  showLegacyReview={store.mode === "review"}
                  onChange={(next) => {
                    setMode(next);
                    if (next === "show") setShowPrices(true);
                    if (next === "request" && mode !== "request") {
                      setShowPrices(true);
                      setReviewPrompt((current) =>
                        current.trim() ? current : DEFAULT_REQUEST_PROMPT
                      );
                    }
                  }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-[#8a8a8a]">
                Changes apply when you save.
              </p>
            </div>

            {mode === "order" ? (
              <div
                className={cn(
                  "rounded-xl border px-3.5 py-3",
                  stripeReady
                    ? "border-[#cdeccd] bg-[#f1faf1]"
                    : "border-[#ebebeb] bg-[#fafafa]"
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#303030]">
                      <CreditCard className="size-3.5" />
                      Card checkout
                    </p>
                    <p className="mt-1 text-[12px] leading-relaxed text-[#616161]">
                      {stripeLoading
                        ? "Checking Stripe…"
                        : stripeReady
                          ? "Stripe is connected. Shoppers will pay by card at checkout; FloPilot takes a small platform fee from your payout (not added to the shopper’s total)."
                          : "Connect Stripe under Settings → Payments so this store can take card payments. Until then, shoppers can only submit an unpaid order request."}
                    </p>
                  </div>
                  {!stripeLoading && !stripeReady ? (
                    <Link
                      href="/app/settings/integrations/payments"
                      className="text-[12px] font-semibold text-brand-primary hover:underline"
                    >
                      Connect Stripe
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : null}

            {isRequestMode ? (
              <div className="rounded-xl border border-[#cdeccd] bg-[#f1faf1] px-3.5 py-3">
                <p className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#303030]">
                  <Repeat className="size-3.5" />
                  Reusable request link
                </p>
                <p className="mt-1 text-[12px] leading-relaxed text-[#616161]">
                  No Stripe needed. Your customer can submit as many requests
                  as they want from the same link — today or six months from
                  now. Each one lands in Requests for you to confirm and turn
                  into an order. Leave “Closes” empty to keep it open.
                </p>
              </div>
            ) : null}

            <div>
              <Label className="text-[13px]">Store name</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 h-9 border-[#e3e3e3] text-[13px]"
              />
            </div>

            <div>
              <Label className="text-[13px]">Store URL</Label>
              <div className="mt-1.5 rounded-xl border border-[#e3e3e3] bg-white px-3 py-3">
                <p className="break-all font-mono text-[12px] leading-relaxed text-[#303030]">
                  <span className="text-[#8a8a8a]">/store</span>
                  {urlPreviewParts.length > 0 ? (
                    urlPreviewParts.map((part, index) => (
                      <span key={`${index}-${part}`}>
                        <span className="text-[#8a8a8a]">/</span>
                        <span>{part}</span>
                      </span>
                    ))
                  ) : (
                    <span className="text-[#8a8a8a]">/…</span>
                  )}
                </p>

                <div className="mt-3 space-y-2">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-[#8a8a8a]">
                    Path order
                  </p>
                  <DndContext
                    sensors={publicUrlSensors}
                    collisionDetection={closestCenter}
                    modifiers={[restrictToVerticalAxis]}
                    onDragEnd={handlePublicUrlSegmentDragEnd}
                  >
                    <SortableContext
                      items={publicUrlSegments}
                      strategy={verticalListSortingStrategy}
                    >
                      <div className="flex flex-col gap-2">
                        {publicUrlSegments.map((segmentId) => {
                          const option =
                            CLIENT_STORE_PUBLIC_URL_SEGMENT_OPTIONS.find(
                              (row) => row.id === segmentId
                            );
                          if (!option) return null;
                          const value =
                            segmentId === "shop"
                              ? (
                                  store?.tenantSlug ||
                                  tenantSlug ||
                                  "your-shop"
                                ).toLowerCase()
                              : normalizeClientStoreSlug(slug) || "store-name";
                          return (
                            <SortablePublicUrlSegmentRow
                              key={segmentId}
                              segmentId={segmentId}
                              label={option.label}
                              value={value}
                              canRemove={segmentId !== "store"}
                              onRemove={() =>
                                togglePublicUrlSegment(segmentId)
                              }
                            />
                          );
                        })}
                      </div>
                    </SortableContext>
                  </DndContext>
                </div>

                {CLIENT_STORE_PUBLIC_URL_SEGMENT_OPTIONS.some(
                  (option) => !publicUrlSegments.includes(option.id)
                ) ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {CLIENT_STORE_PUBLIC_URL_SEGMENT_OPTIONS.filter(
                      (option) => !publicUrlSegments.includes(option.id)
                    ).map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        title={option.hint}
                        onClick={() => togglePublicUrlSegment(option.id)}
                        className="rounded-lg border border-[#e3e3e3] bg-white px-2.5 py-1.5 text-left text-[12px] text-[#616161] transition-colors hover:border-[#c9cccf]"
                      >
                        + {option.label}
                      </button>
                    ))}
                  </div>
                ) : null}

                {publicUrlSegments.includes("store") ? (
                  <div className="mt-3">
                    <Label className="text-[12px] text-[#616161]">
                      Store name in URL
                    </Label>
                    <Input
                      value={slug}
                      onChange={(e) =>
                        setSlug(
                          e.target.value
                            .toLowerCase()
                            .replace(/[^a-z0-9-]/g, "")
                        )
                      }
                      onBlur={() => setSlug(normalizeClientStoreSlug(slug))}
                      placeholder="socalsolarpro"
                      className="mt-1.5 h-9 border-[#e3e3e3] text-[13px]"
                    />
                  </div>
                ) : null}
              </div>
              {exampleCustomerUrl ? (
                <p className="mt-1.5 break-all text-[12px] text-[#616161]">
                  Customers get{" "}
                  <span className="font-medium text-[#303030]">
                    {exampleCustomerUrl}
                  </span>
                </p>
              ) : (
                <p className="mt-1.5 text-[12px] text-[#8a8a8a]">
                  Add Shop name and/or Store name, then drag to rearrange.
                  Changes apply when you save.
                </p>
              )}
              <p className="mt-1 text-[11px] text-[#8a8a8a]">
                Drag the grip to change order. Store name is required. Changes
                apply when you save.
              </p>
            </div>

            <div className="rounded-xl border border-[#ebebeb] bg-[#fafafa] px-3.5 py-3">
              <p className="text-[13px] font-semibold text-[#303030]">
                Sharing and access
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-[#8a8a8a]">
                Social previews, private mode, and checkout fields live under
                Online Store → Preferences.
              </p>
              <Button
                type="button"
                className={cn(dashboardControlClass, "mt-3")}
                onClick={() => requestTabChange("online-settings")}
              >
                Open Preferences
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label className="text-[13px]">Opens</Label>
                <Input
                  type="datetime-local"
                  value={opensAt}
                  onChange={(e) => setOpensAt(e.target.value)}
                  className="mt-1.5 h-9 border-[#e3e3e3] text-[13px]"
                />
              </div>
              <div>
                <Label className="text-[13px]">Closes</Label>
                <Input
                  type="datetime-local"
                  value={closesAt}
                  onChange={(e) => setClosesAt(e.target.value)}
                  className="mt-1.5 h-9 border-[#e3e3e3] text-[13px]"
                />
              </div>
            </div>
            <div>
              <Label className="text-[13px]">
                {isClientStoreReviewMode({ mode })
                  ? "Review instructions"
                  : isClientStoreShowMode({ mode })
                    ? "Promo note"
                    : isRequestMode
                      ? "Request instructions"
                      : "Order instructions"}
              </Label>
              <Textarea
                value={orderInstructions}
                onChange={(e) => setOrderInstructions(e.target.value)}
                placeholder={
                  isClientStoreReviewMode({ mode })
                    ? "Shown near submit — deadlines, who to include, etc."
                    : isClientStoreShowMode({ mode })
                      ? "Optional note for the promo site — lead times, contact, etc."
                      : isRequestMode
                        ? "Shown on the submit page — typical turnaround, minimums, names & numbers, etc."
                        : "Shown at checkout — pickup notes, deadlines, etc."
                }
                className="mt-1.5 min-h-[80px] border-[#e3e3e3] text-[13px]"
              />
            </div>
            {!isClientStoreShowMode({ mode }) ? (
              <div>
                <Label className="text-[13px]">
                  {isRequestMode ? "Request number prefix" : "Order number prefix"}
                </Label>
                <Input
                  value={orderNumberPrefix}
                  onChange={(e) =>
                    setOrderNumberPrefix(
                      normalizeClientStoreOrderNumberPrefix(e.target.value)
                    )
                  }
                  placeholder={deriveClientStoreOrderNumberPrefix(name)}
                  maxLength={8}
                  className="mt-1.5 h-9 border-[#e3e3e3] font-mono text-[13px] uppercase tracking-wide"
                />
                <p className="mt-1.5 text-[12px] leading-relaxed text-[#8a8a8a]">
                  {isRequestMode ? "New requests use" : "New store orders use"}{" "}
                  <span className="font-medium text-[#303030]">
                    {resolveClientStoreOrderNumberPrefix({
                      name,
                      settings: { orderNumberPrefix },
                    })}
                    -1
                  </span>
                  ,{" "}
                  <span className="font-medium text-[#303030]">
                    {resolveClientStoreOrderNumberPrefix({
                      name,
                      settings: { orderNumberPrefix },
                    })}
                    -2
                  </span>
                  , and so on. Leave blank to use the store name initials (
                  {deriveClientStoreOrderNumberPrefix(name)}).
                </p>
              </div>
            ) : null}
            {isClientStoreShowMode({ mode }) ? (
              <label className="flex items-start gap-2.5 rounded-lg border border-[#ebebeb] bg-[#fafafa] px-3 py-2.5">
                <input
                  type="checkbox"
                  checked={showPrices}
                  onChange={(e) => setShowPrices(e.target.checked)}
                  className="mt-0.5 size-4 rounded border-[#c9cccf]"
                />
                <span>
                  <span className="block text-[13px] font-medium text-[#303030]">
                    Show prices
                  </span>
                  <span className="mt-0.5 block text-[12px] leading-relaxed text-[#8a8a8a]">
                    Display sell prices on the public catalog. Turn off for a
                    lookbook-style browse.
                  </span>
                </span>
              </label>
            ) : null}
            {isRequestMode ? (
              <>
                <div>
                  <Label className="text-[13px]">Welcome message</Label>
                  <Textarea
                    value={reviewPrompt}
                    onChange={(e) => setReviewPrompt(e.target.value)}
                    placeholder={DEFAULT_REQUEST_PROMPT}
                    className="mt-1.5 min-h-[72px] border-[#e3e3e3] text-[13px]"
                  />
                  <p className="mt-1 text-[11px] text-[#8a8a8a]">
                    Shown in the banner at the top of the store so customers
                    know how requests work.
                  </p>
                </div>
                <label className="flex items-start gap-2.5 rounded-lg border border-[#ebebeb] bg-[#fafafa] px-3 py-2.5">
                  <input
                    type="checkbox"
                    checked={showPrices}
                    onChange={(e) => setShowPrices(e.target.checked)}
                    className="mt-0.5 size-4 rounded border-[#c9cccf]"
                  />
                  <span>
                    <span className="block text-[13px] font-medium text-[#303030]">
                      Show estimated prices
                    </span>
                    <span className="mt-0.5 block text-[12px] leading-relaxed text-[#8a8a8a]">
                      Customers see per-piece pricing and an estimated total.
                      Turn off if you’d rather quote each request yourself.
                    </span>
                  </span>
                </label>
              </>
            ) : null}
            {isClientStoreReviewMode({ mode }) ? (
              <>
                <div>
                  <Label className="text-[13px]">Review phase</Label>
                  <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                    {(
                      [
                        {
                          value: "voting" as ClientStoreReviewPhase,
                          title: "Voting",
                          body: "Anyone with the link can thumbs up or down. Best for broad internal feedback.",
                        },
                        {
                          value: "selection" as ClientStoreReviewPhase,
                          title: "Selection",
                          body: "Turn on include / pass for final picks. Vote totals stay visible.",
                        },
                      ] as const
                    ).map((option) => {
                      const active = reviewPhase === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setReviewPhase(option.value)}
                          className={cn(
                            "rounded-xl border px-3 py-3 text-left transition-colors",
                            active
                              ? "border-brand-primary/40 bg-[#f4f7ff]"
                              : "border-[#e3e3e3] bg-white hover:border-[#c9cccf]"
                          )}
                        >
                          <p className="text-[13px] font-semibold text-[#303030]">
                            {option.title}
                          </p>
                          <p className="mt-1 text-[12px] leading-relaxed text-[#8a8a8a]">
                            {option.body}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#8a8a8a]">
                    Current: {clientStoreReviewPhaseLabel(reviewPhase)}. Save
                    overview to apply. Share internally in Voting first, then
                    switch to Selection when you’re ready for final include /
                    pass.
                  </p>
                </div>
                <div>
                  <Label className="text-[13px]">Review prompt</Label>
                  <Textarea
                    value={reviewPrompt}
                    onChange={(e) => setReviewPrompt(e.target.value)}
                    placeholder={
                      reviewPhase === "voting"
                        ? "Browse each style and thumbs up or down the colors your team likes."
                        : "Browse each style and mark what you’d like included for this program."
                    }
                    className="mt-1.5 min-h-[72px] border-[#e3e3e3] text-[13px]"
                  />
                  <p className="mt-1 text-[11px] text-[#8a8a8a]">
                    Shown at the top of the public review storefront.
                  </p>
                </div>
                <label className="flex items-start gap-2.5 rounded-lg border border-[#ebebeb] bg-[#fafafa] px-3 py-2.5">
                  <input
                    type="checkbox"
                    checked={showPrices}
                    onChange={(e) => setShowPrices(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    <span className="block text-[13px] font-medium text-[#303030]">
                      Show prices on the review storefront
                    </span>
                    <span className="mt-0.5 block text-[12px] text-[#8a8a8a]">
                      Off by default so clients focus on product fit, not cost.
                    </span>
                  </span>
                </label>
                <div>
                  <Label className="text-[13px]">Page background</Label>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    {["#ffffff", "#f6f6f7", "#f7f5f1", "#f4f7ff", "#0f172a"].map(
                      (color) => (
                        <button
                          key={color}
                          type="button"
                          title={color}
                          onClick={() => setPageBackgroundColor(color)}
                          className={cn(
                            "size-8 rounded-md border",
                            pageBackgroundColor === color
                              ? "ring-2 ring-brand-primary/40"
                              : "border-[#e3e3e3]"
                          )}
                          style={{ background: color }}
                        />
                      )
                    )}
                    <Input
                      value={pageBackgroundColor}
                      onChange={(e) => setPageBackgroundColor(e.target.value)}
                      placeholder="#ffffff"
                      className="h-9 w-28 border-[#e3e3e3] text-[12px]"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-[#8a8a8a]">
                    Matches the live review storefront. Defaults to white.
                  </p>
                </div>
              </>
            ) : null}
          </div>

          <div className="space-y-4">
            <div className={cn(dashboardCardClass, "p-4 sm:p-5")}>
              <p className="text-[13px] font-semibold text-[#303030]">
                Online Store
              </p>
              <p className="mt-1 text-[12px] text-[#8a8a8a]">
                Preview themes, edit the storefront, manage pages, and set
                preferences under Sales channels → Online Store.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  type="button"
                  className={dashboardControlClass}
                  onClick={() => requestTabChange("themes")}
                >
                  View themes
                </Button>
                <Button
                  type="button"
                  className={dashboardPrimaryButtonClass}
                  onClick={() => openThemeEditor()}
                >
                  Edit theme
                </Button>
              </div>
            </div>
            <div className={cn(dashboardCardClass, "p-4 sm:p-5")}>
              <p className="text-[13px] font-semibold text-[#303030]">
                Store status
              </p>
              <p className="mt-1 text-[12px] text-[#8a8a8a]">
                {store.company || store.customerName || "Client store"}
                {" · "}
                {clientStoreModeLabel(mode)} store
                {" · "}
                Currently{" "}
                <span className="font-medium text-[#303030]">
                  {clientStoreStatusLabel(store.status)}
                </span>
              </p>
              {isSaleMode &&
              store.status !== "published" &&
              !stripeReady ? (
                <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] leading-relaxed text-amber-950">
                  Sale stores stay draft until Stripe is connected. Card checkout
                  and payouts need your shop Stripe account before going live.
                </p>
              ) : null}
              <div className="mt-4 flex flex-wrap gap-2">
                {store.status !== "published" ? (
                  <Button
                    type="button"
                    className={dashboardPrimaryButtonClass}
                    disabled={saving || stripeLoading}
                    onClick={() => void setStatus("published")}
                  >
                    {isSaleMode && !stripeReady
                      ? "Connect Stripe to publish"
                      : "Publish"}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    className={dashboardControlClass}
                    disabled={saving}
                    onClick={() => void setStatus("closed")}
                  >
                    Close store
                  </Button>
                )}
                {store.status === "closed" || store.status === "published" ? (
                  <Button
                    type="button"
                    className={dashboardGhostButtonClass}
                    disabled={saving}
                    onClick={() => void setStatus("draft")}
                  >
                    Revert to draft
                  </Button>
                ) : null}
              </div>
            </div>
            <div className={cn(dashboardCardClass, "p-4 sm:p-5")}>
              <p className="text-[13px] font-semibold text-[#303030]">Danger zone</p>
              <Button
                type="button"
                variant="ghost"
                className="mt-3 h-9 px-3 text-[13px] text-red-700 hover:bg-red-50 hover:text-red-800"
                onClick={() => void removeStore()}
              >
                <Trash2 className="size-3.5" />
                Delete store
              </Button>
            </div>
          </div>
        </div>
        </div>
      ) : null}

      {tab === "analytics" ? (
        <StoreAnalyticsPanel storeId={store.id} getIdToken={getIdToken} />
      ) : null}

      {tab === "products" ? (
        productOpen ? (
          <StoreProductEditor
            key={productSession || editingProduct?.id || "new-product"}
            product={productBaseline}
            initialDraft={
              editingProduct && editingProduct !== productBaseline
                ? editingProduct
                : null
            }
            sessionKey={productSession}
            collections={theme.collections || []}
            onOpenCollections={() => {
              requestTabChange("collections");
            }}
            onBack={() => {
              if (productDirty) {
                requestLeave();
                return;
              }
              closeProductEditor();
            }}
            onLeaveBlocked={() => {
              requestLeave();
            }}
            onDirtyChange={setProductDirty}
            onDraftChange={rememberProductDraft}
            onSavingChange={setProductSaving}
            onBindUnsavedActions={(actions) => {
              productActionsRef.current = actions;
            }}
            onSave={async (product) => {
              const products = [...(store.products || [])];
              const index = products.findIndex((row) => row.id === product.id);
              if (index >= 0) products[index] = product;
              else products.push(product);
              await saveProducts(products);
              closeProductEditor();
            }}
            onDuplicate={
              editingProduct &&
              (store.products || []).some((row) => row.id === editingProduct.id)
                ? async () => {
                    if (productDirty) {
                      requestLeave();
                      return;
                    }
                    duplicateProduct(editingProduct.id);
                  }
                : undefined
            }
            onDelete={
              editingProduct &&
              (store.products || []).some((row) => row.id === editingProduct.id)
                ? async () => {
                    if (
                      !window.confirm(
                        `Remove “${editingProduct.name}” from this store?`
                      )
                    ) {
                      return;
                    }
                    const products = (store.products || []).filter(
                      (row) => row.id !== editingProduct.id
                    );
                    await saveProducts(products);
                    closeProductEditor();
                  }
                : undefined
            }
          />
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[13px] font-semibold text-[#303030]">
                  Catalog
                </p>
                <p className="text-[12px] text-[#8a8a8a]">
                  Add blanks from suppliers or create manual products with
                  mockups and markup. Select rows for quick tag actions or open
                  Bulk edit for spreadsheet-style pricing and fields.
                </p>
              </div>
              <Button
                type="button"
                className={dashboardPrimaryButtonClass}
                onClick={() => {
                  clearProductDraft(storeId);
                  openProductEditor(null, null, "new");
                }}
              >
                <Plus className="size-4" />
                Add product
              </Button>
            </div>

            {(store.products || []).length === 0 ? (
              <div className={cn(dashboardCardClass, "px-6 py-14 text-center")}>
                <p className="text-[15px] font-semibold text-[#303030]">
                  No products yet
                </p>
                <p className="mt-1 text-[13px] text-[#616161]">
                  Add the tees, hoodies, and hats this client’s team can order.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {selectedProductIds.length > 0 ? (
                  <div
                    className={cn(
                      dashboardCardClass,
                      "flex flex-col gap-3 p-3.5 sm:flex-row sm:items-end sm:justify-between"
                    )}
                  >
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Tags className="size-3.5 text-[#2c6ecb]" />
                        <p className="text-[13px] font-semibold text-[#303030]">
                          {selectedProductIds.length} selected
                        </p>
                        <button
                          type="button"
                          className="text-[12px] font-medium text-[#2c6ecb] hover:underline"
                          onClick={() => setSelectedProductIds([])}
                        >
                          Clear
                        </button>
                        <Button
                          type="button"
                          className={cn(dashboardControlClass, "h-8")}
                          onClick={openBulkEditor}
                        >
                          Bulk edit
                        </Button>
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <Input
                          value={bulkTagDraft}
                          onChange={(e) => setBulkTagDraft(e.target.value)}
                          placeholder="Tags to add or remove (comma-separated)"
                          className="h-9 max-w-md border-[#e3e3e3] text-[12px]"
                          disabled={bulkSaving}
                        />
                        <div className="flex flex-wrap gap-1.5">
                          <Button
                            type="button"
                            className={cn(dashboardControlClass, "h-9")}
                            disabled={bulkSaving}
                            onClick={() => void bulkAddTags()}
                          >
                            Add tags
                          </Button>
                          <Button
                            type="button"
                            className={cn(dashboardControlClass, "h-9")}
                            disabled={bulkSaving}
                            onClick={() => void bulkRemoveTags()}
                          >
                            Remove tags
                          </Button>
                          <Button
                            type="button"
                            className={cn(dashboardControlClass, "h-9")}
                            disabled={bulkSaving}
                            onClick={() =>
                              void applyBulkProductPatch((product) => ({
                                ...product,
                                enabled: true,
                              }))
                            }
                          >
                            Set active
                          </Button>
                          <Button
                            type="button"
                            className={cn(dashboardControlClass, "h-9")}
                            disabled={bulkSaving}
                            onClick={() =>
                              void applyBulkProductPatch((product) => ({
                                ...product,
                                enabled: false,
                              }))
                            }
                          >
                            Set draft
                          </Button>
                        </div>
                      </div>
                      {availableCatalogTags.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {availableCatalogTags.slice(0, 12).map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              disabled={bulkSaving}
                              onClick={() =>
                                setBulkTagDraft((prev) => {
                                  const parts = normalizeBulkTags(prev);
                                  if (
                                    parts.some(
                                      (row) =>
                                        row.toLowerCase() === tag.toLowerCase()
                                    )
                                  ) {
                                    return parts.join(", ");
                                  }
                                  return [...parts, tag].join(", ");
                                })
                              }
                              className="rounded-md border border-[#e3e3e3] bg-white px-2 py-0.5 text-[11px] font-medium text-[#616161] hover:border-[#c9cccf] hover:text-[#303030]"
                            >
                              {tag}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>
                    {bulkSaving ? (
                      <Loader2 className="size-4 shrink-0 animate-spin text-[#8a8a8a]" />
                    ) : null}
                  </div>
                ) : null}

                <div className={cn(dashboardCardClass, "overflow-x-auto")}>
                  <table className="w-full min-w-[820px] text-left">
                    <thead>
                      <tr className="border-b border-[#ebebeb] bg-[#fafafa]">
                        <th className="w-10 px-3 py-2.5 sm:px-4">
                          <input
                            type="checkbox"
                            checked={allCatalogSelected}
                            onChange={toggleSelectAllProducts}
                            aria-label="Select all products"
                            className="size-3.5 rounded border-[#c9cccf]"
                          />
                        </th>
                        <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a] sm:px-4">
                          Product
                        </th>
                        <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
                          Status
                        </th>
                        <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
                          Price
                        </th>
                        <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
                          Profit
                        </th>
                        <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
                          Variants
                        </th>
                        <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
                          Tags
                        </th>
                        <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
                          Vendor
                        </th>
                        <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a] sm:px-5">
                          Supplier
                        </th>
                        <th className="w-12 px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ebebeb]">
                      {sortedCatalogProducts.map((product) => {
                        const colorCount =
                          getEnabledColorVariants(product).length;
                        const sizeCount = (product.sizes || []).filter(
                          (row) => row.enabled
                        ).length;
                        const economics = computeClientStoreEconomics(product);
                        const selected = selectedProductIdSet.has(product.id);
                        return (
                          <tr
                            key={product.id}
                            onClick={() => {
                              clearProductDraft(storeId);
                              openProductEditor(product, product, product.id);
                            }}
                            className={cn(
                              "cursor-pointer bg-white transition-colors hover:bg-[#fafafa]",
                              selected && "bg-[#f6f8ff] hover:bg-[#f0f4ff]"
                            )}
                          >
                            <td
                              className="px-3 py-3 sm:px-4"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="checkbox"
                                checked={selected}
                                onChange={() =>
                                  toggleProductSelected(product.id)
                                }
                                aria-label={`Select ${product.name}`}
                                className="size-3.5 rounded border-[#c9cccf]"
                              />
                            </td>
                            <td className="px-3 py-3 sm:px-4">
                              <div className="flex items-center gap-3">
                                <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#ebebeb] bg-[#fafafa] p-0.5">
                                  {getPrimaryMockupUrl(product) ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      src={getPrimaryMockupUrl(product)}
                                      alt=""
                                      className="size-full object-contain"
                                    />
                                  ) : (
                                    <Package className="size-4 text-[#c0c0c4]" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="max-w-[260px] truncate text-[13px] font-medium text-[#303030]">
                                    {product.name}
                                  </p>
                                  <p className="max-w-[260px] truncate text-[11px] text-[#8a8a8a]">
                                    {[
                                      product.color,
                                      product.decorationType,
                                      Number(product.minOrderQty) > 0
                                        ? `MOQ ${product.minOrderQty}`
                                        : null,
                                      Number(product.setupFee) > 0
                                        ? `Setup ${formatCurrency(product.setupFee || 0)}`
                                        : null,
                                    ]
                                      .map((part) =>
                                        typeof part === "string"
                                          ? part.trim()
                                          : part
                                      )
                                      .filter(Boolean)
                                      .join(" · ") || "—"}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <span
                                className={cn(
                                  "inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold",
                                  product.enabled
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-[#eef3fb] text-[#2c6ecb]"
                                )}
                              >
                                {product.enabled ? "Active" : "Draft"}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-3 py-3">
                              <p className="text-[13px] font-medium tabular-nums text-[#303030]">
                                {formatCurrency(economics.sellPrice)}
                              </p>
                              <p className="text-[11px] text-[#8a8a8a]">
                                {product.sellPriceMode === "fixed"
                                  ? "Fixed"
                                  : `${product.markupPercent}% markup`}
                              </p>
                            </td>
                            <td className="whitespace-nowrap px-3 py-3">
                              <p
                                className={cn(
                                  "text-[13px] font-medium tabular-nums",
                                  economics.profit > 0
                                    ? "text-emerald-700"
                                    : economics.profit < 0
                                      ? "text-red-700"
                                      : "text-[#303030]"
                                )}
                              >
                                {formatCurrency(economics.profit)}
                              </p>
                              <p className="text-[11px] text-[#8a8a8a]">
                                {economics.marginPercent}% margin
                              </p>
                            </td>
                            <td className="whitespace-nowrap px-3 py-3 text-[12px] text-[#616161]">
                              {colorCount > 0
                                ? `${colorCount} color${colorCount === 1 ? "" : "s"}`
                                : "—"}
                              {sizeCount > 0
                                ? ` · ${sizeCount} size${sizeCount === 1 ? "" : "s"}`
                                : ""}
                            </td>
                            <td className="px-3 py-3">
                              {(product.tags || []).length > 0 ? (
                                <div className="flex flex-wrap gap-1">
                                  {(product.tags || [])
                                    .slice(0, 2)
                                    .map((tag) => (
                                      <span
                                        key={tag}
                                        className="rounded-md bg-[#f1f1f1] px-1.5 py-0.5 text-[10px] font-medium text-[#616161]"
                                      >
                                        {tag}
                                      </span>
                                    ))}
                                  {(product.tags || []).length > 2 ? (
                                    <span className="text-[10px] text-[#8a8a8a]">
                                      +{(product.tags || []).length - 2}
                                    </span>
                                  ) : null}
                                </div>
                              ) : (
                                <span className="text-[12px] text-[#8a8a8a]">
                                  —
                                </span>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-3 py-3 text-[12px] text-[#616161]">
                              {product.brand || "—"}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-[12px] text-[#616161] sm:px-5">
                              {product.supplier
                                ? supplierProviderLabel(product.supplier)
                                : "Manual"}
                            </td>
                            <td
                              className="px-2 py-3"
                              onClick={(event) => event.stopPropagation()}
                            >
                              <Button
                                type="button"
                                variant="ghost"
                                className="size-8 rounded-lg p-0 text-[#8a8a8a] hover:bg-[#f1f1f1] hover:text-[#303030]"
                                disabled={saving}
                                title="Duplicate product"
                                aria-label={`Duplicate ${product.name}`}
                                onClick={() =>
                                  void duplicateProduct(product.id)
                                }
                              >
                                <Copy className="size-3.5" />
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <StoreProductBulkEditor
              open={bulkEditorOpen}
              products={selectedCatalogProducts}
              saving={saving}
              onClose={closeBulkEditor}
              onSave={saveBulkEditorProducts}
            />
          </div>
        )
      ) : null}

      {tab === "collections" ? (
        <StoreCollectionsPanel
          theme={theme}
          onThemeChange={setTheme}
          products={store.products || []}
          onSave={() => void saveCustomize()}
          saving={saving}
          showSave={false}
          storeId={store.id}
        />
      ) : null}

      {!themeEditorOpen && tab === "themes" ? (
        <StoreThemesOverview
          store={store}
          theme={theme}
          pageBackgroundColor={pageBackgroundColor}
          accentColorKey={accentColorKey}
          tenantSlug={tenantSlug}
          onEditTheme={() => openThemeEditor()}
          onApplyPreset={(presetId) => {
            const applied = applyClientStoreThemePreset(theme, presetId, {
              name,
              headline,
              description,
              heroImageUrl: store.heroImageUrl,
            });
            if (!applied) return;
            setTheme(applied.theme);
            setPageBackgroundColor(applied.pageBackgroundColor);
            setAccentColorKey(applied.accentColorKey);
          }}
        />
      ) : null}

      {!themeEditorOpen && tab === "pages" ? (
        <StorePagesPanel
          theme={theme}
          onThemeChange={setTheme}
          onCustomizePage={(pageId) => openThemeEditor(pageId)}
          onSave={() => void saveCustomize()}
          saving={saving}
          showSave={false}
        />
      ) : null}

      {!themeEditorOpen && tab === "online-settings" ? (
        <StoreOnlineSettingsPanel
          theme={theme}
          storeName={store.name}
          logoUrl={store.logoUrl}
          shareTitle={shareTitle}
          shareDescription={shareDescription}
          shareImageUrl={shareImageUrl}
          uploadingShareImage={uploadingShareImage}
          privateMode={privateMode}
          hasPassword={Boolean(store.hasPassword || store.passwordProtected)}
          password={password}
          collectEmail={collectEmail}
          collectPhone={collectPhone}
          shippingMode={shippingMode}
          requireEmployeeAccess={requireEmployeeAccess}
          onThemeChange={setTheme}
          onShareTitleChange={setShareTitle}
          onShareDescriptionChange={setShareDescription}
          onShareImageChange={setShareImageUrl}
          onUploadShareImage={(file) => {
            if (!file) return;
            setUploadingShareImage(true);
            setError(null);
            void readStoreMockupDataUrl(file).then(
              ({ previewUrl, error: readError }) => {
                setUploadingShareImage(false);
                if (readError || !previewUrl) {
                  setError(readError || "Could not read that image.");
                  return;
                }
                setShareImageUrl(previewUrl);
              }
            );
          }}
          onClearShareImage={() => setShareImageUrl("")}
          onPrivateModeChange={setPrivateMode}
          onPasswordChange={setPassword}
          onCollectEmailChange={setCollectEmail}
          onCollectPhoneChange={setCollectPhone}
          onShippingModeChange={setShippingMode}
          onRequireEmployeeAccessChange={setRequireEmployeeAccess}
        />
      ) : null}

      {tab === "share" ? (
        <div className="space-y-4">
          <div className={cn(dashboardCardClass, "space-y-4 p-4 sm:p-5")}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[14px] font-semibold text-[#121a2e]">
                  Client share link
                </p>
                <p className="mt-1 text-[13px] text-[#616161]">
                  {store.status === "published"
                    ? isRequestMode
                      ? "Send this link to your client — they can come back and submit a new order request anytime."
                      : "Send this link to your client so their team can order."
                    : "Publish the store to activate this link for shoppers."}
                </p>
              </div>
              <span
                className={cn(
                  "inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold",
                  store.status === "published"
                    ? "bg-emerald-50 text-emerald-800"
                    : "bg-[#f4f4f5] text-[#616161]"
                )}
              >
                {clientStoreStatusLabel(store.status)}
              </span>
            </div>

            {store.status !== "published" ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-950">
                {isSaleMode && !stripeReady
                  ? "This sale store stays a draft until Stripe is connected. Connect under Settings → Payments, then publish to activate the share link."
                  : "This store is still a draft. Shoppers can’t open the link until you publish."}
                <div className="mt-3 flex flex-wrap gap-2">
                  {isSaleMode && !stripeReady ? (
                    <Button
                      type="button"
                      className={dashboardPrimaryButtonClass}
                      disabled={saving || stripeLoading}
                      onClick={() => setStripePublishPromptOpen(true)}
                    >
                      Connect Stripe to publish
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      className={dashboardPrimaryButtonClass}
                      disabled={saving}
                      onClick={() => void setStatus("published")}
                    >
                      Publish & get link
                    </Button>
                  )}
                </div>
              </div>
            ) : null}

            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                readOnly
                value={shareUrl || ""}
                className="h-10 border-[#e3e3e3] bg-[#fafafa] text-[12px]"
              />
              <Button
                type="button"
                className={dashboardControlClass}
                disabled={!shareUrl || store.status !== "published"}
                onClick={() => void copyShareLink()}
              >
                <Copy className="size-3.5" />
                {copied ? "Copied" : "Copy link"}
              </Button>
              {shareUrl && store.status === "published" ? (
                <Link
                  href={shareUrl}
                  target="_blank"
                  className={cn(dashboardControlClass, "justify-center")}
                >
                  <ExternalLink className="size-3.5" />
                  Preview
                </Link>
              ) : null}
            </div>
            {store.hasPassword ? (
              <p className="text-[12px] text-[#8a8a8a]">
                Password protected — share the password with your client
                separately.
              </p>
            ) : null}
          </div>

          <div className={cn(dashboardCardClass, "p-4 sm:p-5")}>
            <p className="text-[13px] font-semibold text-[#303030]">
              Ready to share checklist
            </p>
            <ul className="mt-3 space-y-2 text-[13px] text-[#616161]">
              <li className="flex items-center gap-2">
                <Check
                  className={cn(
                    "size-3.5",
                    enabledProducts.length > 0
                      ? "text-emerald-600"
                      : "text-[#c0c0c4]"
                  )}
                />
                {enabledProducts.length} product
                {enabledProducts.length === 1 ? "" : "s"} ready
              </li>
              <li className="flex items-center gap-2">
                <Check
                  className={cn(
                    "size-3.5",
                    store.logoUrl || store.heroImageUrl || headline
                      ? "text-emerald-600"
                      : "text-[#c0c0c4]"
                  )}
                />
                Storefront customized
              </li>
              {isSaleMode ? (
                <li className="flex items-center gap-2">
                  <Check
                    className={cn(
                      "size-3.5",
                      stripeReady ? "text-emerald-600" : "text-[#c0c0c4]"
                    )}
                  />
                  {stripeReady
                    ? "Stripe connected for card checkout"
                    : "Connect Stripe before going live"}
                </li>
              ) : null}
              <li className="flex items-center gap-2">
                <Check
                  className={cn(
                    "size-3.5",
                    store.status === "published"
                      ? "text-emerald-600"
                      : "text-[#c0c0c4]"
                  )}
                />
                Published / live
              </li>
            </ul>
          </div>

          {store.mode === "request" ? (
            <div className={cn(dashboardCardClass, "p-4 sm:p-5")}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[#303030]">
                    Bring them back for the next order
                  </p>
                  <p className="mt-1 max-w-xl text-[12px] leading-relaxed text-[#616161]">
                    This link never expires. Months from now, send{" "}
                    {store.company || store.customerName || "your client"} a
                    quick “need anything new?” email and they can submit
                    another request in a couple of minutes.
                  </p>
                  {store.reminders?.[0] ? (
                    <p className="mt-2 text-[12px] text-[#8a8a8a]">
                      Last reminder sent{" "}
                      {formatDate(store.reminders[0].sentAt)} to{" "}
                      {store.reminders[0].sentCount}{" "}
                      {store.reminders[0].sentCount === 1 ? "person" : "people"}
                      .
                    </p>
                  ) : null}
                </div>
                <Button
                  type="button"
                  className={cn(dashboardPrimaryButtonClass, "shrink-0")}
                  disabled={store.status !== "published"}
                  onClick={() => setReminderOpen(true)}
                >
                  Send a reminder
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {store.mode === "request" ? (
        <StoreRequestReminderDialog
          open={reminderOpen}
          onOpenChange={setReminderOpen}
          store={store}
          shareUrl={shareUrl || ""}
          submissions={submissions}
          onSent={(reminders) =>
            setStore((prev) => (prev ? { ...prev, reminders } : prev))
          }
        />
      ) : null}

      {tab === "employees" &&
      !isClientStoreReviewMode({ mode }) &&
      !isClientStoreShowMode({ mode }) ? (
        <StoreEmployeesPanel
          store={store}
          onStoreUpdated={(next) => setStore(next)}
        />
      ) : null}

      {tab === "orders" && store.mode === "request" ? (
        <StoreRequestsPanel
          store={store}
          shareUrl={shareUrl || ""}
          submissions={submissions}
          onUpdateStatus={async (submissionId, status) => {
            const token = await getIdToken();
            if (!token) throw new Error("Not signed in.");
            const res = await updateClientStoreSubmission(
              token,
              submissionId,
              status
            );
            setSubmissions((prev) =>
              prev.map((row) =>
                row.id === submissionId ? res.submission : row
              )
            );
          }}
          onConvert={async (submissionId) => {
            const token = await getIdToken();
            if (!token) throw new Error("Not signed in.");
            const res = await convertClientStoreSubmission(token, {
              submissionId,
            });
            setSubmissions((prev) =>
              prev.map((row) =>
                row.id === submissionId ? res.submission : row
              )
            );
          }}
          onRemindersChange={(reminders) =>
            setStore((prev) => (prev ? { ...prev, reminders } : prev))
          }
        />
      ) : null}

      {tab === "orders" &&
      !isClientStoreShowMode({ mode }) &&
      store.mode !== "request" ? (
        <StoreOrdersPanel
          store={store}
          submissions={submissions}
          onUpdateStatus={async (submissionId, status) => {
            const token = await getIdToken();
            if (!token) return;
            const res = await updateClientStoreSubmission(
              token,
              submissionId,
              status
            );
            setSubmissions((prev) =>
              prev.map((row) =>
                row.id === submissionId ? res.submission : row
              )
            );
          }}
          onBatchForProduction={(rows) => setBatchSubmissions(rows)}
        />
      ) : null}

      <StoreBatchProductionDialog
        open={Boolean(batchSubmissions?.length)}
        onOpenChange={(open) => {
          if (!open) setBatchSubmissions(null);
        }}
        submissions={batchSubmissions || []}
        onBatched={({ submissions: nextRows }) => {
          setSubmissions((prev) => {
            const byId = new Map(nextRows.map((row) => [row.id, row]));
            return prev.map((row) => byId.get(row.id) || row);
          });
        }}
      />

      <ConnectStripeForSaleStoreDialog
        open={stripePublishPromptOpen}
        reason="publish"
        onOpenChange={setStripePublishPromptOpen}
        onContinueWithoutStripe={() => {
          setStripePublishPromptOpen(false);
          setError(
            "Sale stores stay draft until Stripe is connected. Connect under Settings → Payments, then publish."
          );
        }}
      />

      {publishSuccess && shareUrl ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#e3e3e3] bg-white p-6 shadow-xl">
            <div className="mx-auto flex size-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
              <Check className="size-5" />
            </div>
            <h3 className="mt-4 text-center text-[18px] font-semibold text-[#121a2e]">
              Store is live
            </h3>
            <p className="mt-2 text-center text-[13px] leading-relaxed text-[#5a6478]">
              Copy this link and send it to{" "}
              {store.company || store.customerName || "your client"}.
              {isClientStoreReviewMode(store)
                ? clientStoreReviewPhase(store) === "voting"
                  ? " Their team can open it and thumbs up or down products."
                  : " Their team can open it, review products, and mark what to include."
                : isClientStoreRequestMode(store)
                  ? " They can pick items and sizes and send you an order request — and reuse the same link for every future order."
                  : " Their team can open it and place size requests."}
            </p>
            <div className="mt-5 flex gap-2">
              <Input
                readOnly
                value={shareUrl}
                className="h-10 border-[#e3e3e3] bg-[#fafafa] text-[11px]"
              />
              <Button
                type="button"
                className={dashboardPrimaryButtonClass}
                onClick={() => void copyShareLink()}
              >
                <Copy className="size-3.5" />
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
            <div className="mt-3 flex gap-2">
              <Link
                href={shareUrl}
                target="_blank"
                className={cn(dashboardControlClass, "flex-1 justify-center")}
              >
                <ExternalLink className="size-3.5" />
                Preview store
              </Link>
              <Button
                type="button"
                variant="ghost"
                className="h-9 px-3 text-[13px]"
                onClick={() => setPublishSuccess(false)}
              >
                Done
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
