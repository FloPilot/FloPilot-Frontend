"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CreditCard,
  Eye,
  Loader2,
  Trash2,
  X,
} from "lucide-react";
import { FloPilotWatermark } from "@/components/branding/flopilot-watermark";
import { PublicReviewStorefrontView } from "@/components/stores/public-review-storefront-view";
import { StoreFooter } from "@/components/stores/store-footer";
import { StoreHeader } from "@/components/stores/store-header";
import { StoreProductCardMedia } from "@/components/stores/store-product-card-media";
import { StoreProductCommerceMeta } from "@/components/stores/store-product-commerce-meta";
import { StoreProductDetailInteractive, StoreProductMediaThumb } from "@/components/stores/store-product-detail";
import { StoreQtyStepper } from "@/components/stores/store-qty-stepper";
import { StoreSectionRenderer } from "@/components/stores/store-section-renderer";
import { StoreSecureCheckout } from "@/components/stores/store-secure-checkout";
import {
  StoreRequestCheckout,
  StoreRequestSuccess,
  StoreRequestWelcome,
  requestMinimumHints,
  type SentRequestSummary,
} from "@/components/stores/store-request-checkout";
import {
  readRememberedRequest,
  writeRememberedRequest,
  type RememberedRequest,
} from "@/lib/client-store-requests";
import { resolveStoreStripePublishableKey } from "@/components/stores/store-stripe-payment-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import {
  createClientStoreCheckout,
  getPublicClientStore,
  submitClientStoreOrder,
  trackClientStoreVisit,
} from "@/lib/api";
import {
  clearClientStoreCart,
  readClientStoreCart,
  writeClientStoreCart,
} from "@/lib/client-store-cart";
import {
  ensureStoreTheme,
  resolveCollectionProducts,
  resolveNavItemAction,
  themeDesignClassName,
  themeDesignStyle,
  type ClientStoreNavItem,
  type StoreNavAction,
} from "@/lib/client-store-theme";
import type {
  PublicClientStore,
  PublicClientStoreProduct,
} from "@/lib/client-stores";
import { useStorefrontProductNav } from "@/hooks/use-storefront-product-nav";
import {
  expandStorefrontCatalog,
  getMockupsForColor,
  getProductColorNames,
  getStorefrontListingTitle,
  isClientStoreRequestMode,
  isClientStoreShowMode,
  resolveClientStoreUnitPrice,
} from "@/lib/client-stores";
import { StoreProductPriceLabel } from "@/components/stores/store-product-price-breaks";
import {
  CUSTOMER_ACCENT_OPTIONS,
  type CustomerAccent,
} from "@/lib/production-customer-colors";
import { DEFAULT_PRIMARY_COLOR } from "@/lib/tenant-branding";
import { formatCurrency } from "@/lib/format";
import { storeThemeFontClassName } from "@/lib/store-theme-fonts";
import { cn } from "@/lib/utils";

type CartLine = {
  key: string;
  productId: string;
  productName: string;
  size: string;
  color?: string;
  qty: number;
  unitPrice: number;
  mockupUrl?: string;
};

function withTieredCartPrices(
  lines: CartLine[],
  products: PublicClientStoreProduct[]
): CartLine[] {
  const byId = new Map(products.map((product) => [product.id, product]));
  const qtyByProduct = new Map<string, number>();
  for (const line of lines) {
    qtyByProduct.set(
      line.productId,
      (qtyByProduct.get(line.productId) || 0) + line.qty
    );
  }
  return lines.map((line) => {
    const product = byId.get(line.productId);
    if (!product) return line;
    const unitPrice = resolveClientStoreUnitPrice(
      product,
      qtyByProduct.get(line.productId) || line.qty
    );
    return unitPrice === line.unitPrice ? line : { ...line, unitPrice };
  });
}

function accentFor(key?: string): CustomerAccent {
  return (
    CUSTOMER_ACCENT_OPTIONS.find((opt) => opt.key === key) ||
    CUSTOMER_ACCENT_OPTIONS[0]
  );
}


export function PublicStorefrontView({
  token,
  initialStore,
  previewMode = false,
}: {
  /** Public share path / JWT. Optional when `initialStore` is provided for staff preview. */
  token?: string;
  /** Preloaded store for staff preview (drafts included). */
  initialStore?: PublicClientStore | null;
  /** Staff-only: skip public API, analytics, and real checkout. */
  previewMode?: boolean;
}) {
  const cartKey = token || (initialStore ? `preview:${initialStore.shareId}` : "preview");
  const [store, setStore] = useState<PublicClientStore | null>(
    initialStore || null
  );
  const [loading, setLoading] = useState(!initialStore);
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [employeeCode, setEmployeeCode] = useState("");
  const [accessError, setAccessError] = useState<string | null>(null);
  const scrollPaneRef = useRef<HTMLDivElement | null>(null);
  const { selected, selectedColor, selectProduct } = useStorefrontProductNav(
    store?.products || [],
    scrollPaneRef
  );
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(
    null
  );
  const [activePageHandle, setActivePageHandle] = useState("home");
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [mockupIndex, setMockupIndex] = useState(0);
  const [qty, setQty] = useState(1);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<"cart" | "checkout">("cart");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [shipLine1, setShipLine1] = useState("");
  const [shipLine2, setShipLine2] = useState("");
  const [shipCity, setShipCity] = useState("");
  const [shipState, setShipState] = useState("");
  const [shipPostal, setShipPostal] = useState("");
  const [company, setCompany] = useState("");
  const [neededBy, setNeededBy] = useState("");
  const [sizeQtys, setSizeQtys] = useState<Record<string, number>>({});
  const [sentRequest, setSentRequest] = useState<SentRequestSummary | null>(
    null
  );
  const [remembered, setRemembered] = useState<RememberedRequest | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [paidOnline, setPaidOnline] = useState(false);
  const [cardPayment, setCardPayment] = useState<{
    clientSecret: string;
    paymentIntentId: string;
    publishableKey: string;
    stripeAccountId: string;
    submissionId: string;
    amount: number;
  } | null>(null);
  const [preparingPayment, setPreparingPayment] = useState(false);
  const paymentPrepKeyRef = useRef<string | null>(null);
  const searchParams = useSearchParams();

  useEffect(() => {
    if (previewMode || !token) return;
    try {
      const key = "flopilot-client-store-visitor";
      let visitorId = localStorage.getItem(key);
      if (!visitorId) {
        visitorId = crypto.randomUUID();
        localStorage.setItem(key, visitorId);
      }
      void trackClientStoreVisit({
        token,
        visitorId,
        referrer: document.referrer,
        locale: navigator.language,
      }).catch(() => {
        // Analytics must never block the shopper experience.
      });
    } catch {
      // Storage may be unavailable in private browsing contexts.
    }
  }, [token, previewMode]);

  const openCart = useCallback(() => {
    setCheckoutStep("cart");
    setError(null);
    setCheckoutOpen(true);
  }, []);

  const closeCheckoutPanel = useCallback((open: boolean) => {
    setCheckoutOpen(open);
    if (!open) {
      setCheckoutStep("cart");
      setError(null);
    }
  }, []);

  const load = useCallback(
    async (opts?: { password?: string; employeeCode?: string }) => {
      if (previewMode) {
        if (initialStore) setStore(initialStore);
        setLoading(false);
        return;
      }
      if (!token) {
        setError("Missing store link.");
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      setAccessError(null);
      const pwd = opts?.password !== undefined ? opts.password : password;
      const code =
        opts?.employeeCode !== undefined ? opts.employeeCode : employeeCode;
      try {
        const res = await getPublicClientStore(token, {
          password: pwd || undefined,
          employeeCode: code || undefined,
        });
        setStore(res.store);
        if (res.store.unlocked && code) {
          try {
            sessionStorage.setItem(`store-employee-code:${token}`, code);
          } catch {
            // ignore
          }
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Could not load store";
        if (/password|access code|employee/i.test(message)) {
          setAccessError(message);
        } else {
          setError(message);
        }
      } finally {
        setLoading(false);
      }
    },
    [token, password, employeeCode, previewMode, initialStore]
  );

  useEffect(() => {
    if (previewMode) {
      if (initialStore) setStore(initialStore);
      setLoading(false);
      return;
    }
    if (!token) return;
    let saved = "";
    try {
      saved = sessionStorage.getItem(`store-employee-code:${token}`) || "";
    } catch {
      // ignore
    }
    if (saved) setEmployeeCode(saved);
    void load({ employeeCode: saved || undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, previewMode, initialStore]);

  useEffect(() => {
    if (!store?.employee) return;
    setEmail((prev) => prev || store.employee?.email || "");
    setName((prev) => prev || store.employee?.name || "");
  }, [store?.employee]);

  useEffect(() => {
    if (searchParams.get("paid") === "1") {
      setPaidOnline(true);
      setSubmitted(true);
      setCart([]);
      clearClientStoreCart(cartKey);
    }
  }, [searchParams, cartKey]);

  useEffect(() => {
    const stored = readClientStoreCart(cartKey);
    setCart(stored);
    setCartHydrated(true);
  }, [cartKey]);

  useEffect(() => {
    if (!store?.products?.length || !cartHydrated) return;
    setCart((prev) => {
      const next = withTieredCartPrices(prev, store.products);
      const unchanged =
        next.length === prev.length &&
        next.every(
          (line, index) =>
            line === prev[index] ||
            (line.key === prev[index]?.key &&
              line.qty === prev[index]?.qty &&
              line.unitPrice === prev[index]?.unitPrice)
        );
      return unchanged ? prev : next;
    });
  }, [store?.products, cartHydrated]);

  useEffect(() => {
    if (!cartHydrated) return;
    writeClientStoreCart(cartKey, cart);
  }, [cart, cartHydrated, cartKey]);

  useEffect(() => {
    if (!store || !cartHydrated) return;
    const productIds = new Set(store.products.map((product) => product.id));
    setCart((prev) => {
      const next = prev.filter((line) => productIds.has(line.productId));
      return next.length === prev.length ? prev : next;
    });
  }, [store, cartHydrated]);

  useEffect(() => {
    if (!selected) return;
    const firstSize = selected.sizes.find((row) => row.enabled)?.size || "";
    setSize(firstSize);
    const colorNames = getProductColorNames(selected);
    const locked =
      selectedColor &&
      colorNames.find(
        (name) => name.toLowerCase() === selectedColor.toLowerCase()
      );
    setColor(locked || colorNames[0] || "");
    setMockupIndex(0);
    const moq = Math.max(0, Math.floor(Number(selected.minOrderQty) || 0));
    setQty(moq > 0 ? moq : 1);
    setError(null);
  }, [selected, selectedColor]);

  useEffect(() => {
    setMockupIndex(0);
    setSizeQtys({});
  }, [color, selected]);

  const isRequestMode = isClientStoreRequestMode(store);

  useEffect(() => {
    if (!isRequestMode) return;
    const saved = readRememberedRequest(cartKey);
    setRemembered(saved);
    if (saved?.contact) {
      setName((prev) => prev || saved.contact.name || "");
      setEmail((prev) => prev || saved.contact.email || "");
      setPhone((prev) => prev || saved.contact.phone || "");
      setCompany((prev) => prev || saved.contact.company || "");
    }
  }, [isRequestMode, cartKey]);

  const selectedMockups = useMemo(
    () => (selected ? getMockupsForColor(selected, color || undefined) : []),
    [selected, color]
  );
  const activeMockup =
    selectedMockups[mockupIndex] ||
    selectedMockups[0] ||
    selected?.mockupUrl;

  const accent = accentFor(store?.accentColorKey);
  const accentHex = accent.hex || DEFAULT_PRIMARY_COLOR;
  const isShowMode = isClientStoreShowMode(store);
  const cartCount = useMemo(
    () => cart.reduce((sum, line) => sum + line.qty, 0),
    [cart]
  );

  const theme = useMemo(
    () =>
      ensureStoreTheme(store?.theme, {
        name: store?.name,
        headline: store?.headline,
        description: store?.description,
        heroImageUrl: store?.heroImageUrl,
      }),
    [store]
  );

  const navigation = useMemo(
    () => theme.navigation || { items: [] },
    [theme.navigation]
  );

  const handleNavAction = useCallback((action: StoreNavAction) => {
    if (action.kind === "noop") return;
    if (action.kind === "url") {
      if (action.openInNewTab) {
        window.open(action.href, "_blank", "noopener,noreferrer");
      } else {
        window.location.href = action.href;
      }
      return;
    }
    selectProduct(null, { historyMode: "replace" });
    if (action.kind === "collection") {
      setActiveCollectionId(action.collectionId);
      setActivePageHandle("home");
      return;
    }
    setActiveCollectionId(null);
    if (action.kind === "home" || action.kind === "products") {
      setActivePageHandle("home");
      return;
    }
    if (action.kind === "page") {
      setActivePageHandle(action.handle);
    }
  }, [selectProduct]);

  const handleNavItem = useCallback(
    (item: ClientStoreNavItem) => {
      handleNavAction(resolveNavItemAction(item, theme));
    },
    [handleNavAction, theme]
  );

  const productPage = useMemo(
    () =>
      theme.pages.find((page) => page.handle === "product") || null,
    [theme.pages]
  );

  const productPageSections = productPage?.sections || [];

  const productMediaSettings = useMemo(() => {
    const detail = productPageSections.find(
      (section) => section.type === "product_detail"
    );
    return detail?.settings || null;
  }, [productPageSections]);

  const activePage = useMemo(() => {
    return (
      theme.pages.find(
        (page) => page.handle === activePageHandle && page.enabled
      ) ||
      theme.pages.find((page) => page.handle === "home") ||
      theme.pages[0] ||
      null
    );
  }, [theme.pages, activePageHandle]);

  const pageSections = activePage?.sections || theme.sections;

  const activeCollection = useMemo(
    () =>
      theme.collections.find(
        (collection) => collection.id === activeCollectionId && collection.enabled
      ) || null,
    [theme.collections, activeCollectionId]
  );

  const collectionProducts = useMemo(() => {
    if (!store || !activeCollection) return [];
    return expandStorefrontCatalog(
      resolveCollectionProducts(activeCollection, store.products)
    );
  }, [store, activeCollection]);
  const colorLockedOnPdp = Boolean(selected?.listColorsSeparately);
  const cartMerchandiseTotal = useMemo(
    () => cart.reduce((sum, line) => sum + line.unitPrice * line.qty, 0),
    [cart]
  );
  const cartSetupFees = useMemo(() => {
    if (!store) return [];
    const productIds = new Set(cart.map((line) => line.productId));
    const fees: { productId: string; productName: string; amount: number }[] =
      [];
    for (const productId of productIds) {
      const product = store.products.find((row) => row.id === productId);
      const amount = Math.max(0, Number(product?.setupFee) || 0);
      if (!product || amount <= 0) continue;
      fees.push({
        productId: product.id,
        productName: product.name,
        amount,
      });
    }
    return fees;
  }, [cart, store]);
  const cartSetupFeesTotal = useMemo(
    () => cartSetupFees.reduce((sum, fee) => sum + fee.amount, 0),
    [cartSetupFees]
  );
  const cartTotal = useMemo(
    () => cartMerchandiseTotal + cartSetupFeesTotal,
    [cartMerchandiseTotal, cartSetupFeesTotal]
  );
  const creditBalance = store?.employee?.creditBalance ?? 0;
  const creditsEnabled = store?.settings?.creditsEnabled === true;
  const creditAppliedPreview =
    creditsEnabled && creditBalance > 0
      ? Math.min(creditBalance, cartTotal)
      : 0;
  const amountDuePreview = Math.max(0, cartTotal - creditAppliedPreview);

  const requestInCart = useMemo(() => {
    const bySize: Record<string, number> = {};
    if (!selected) return bySize;
    for (const line of cart) {
      if (line.productId !== selected.id) continue;
      if ((line.color || "") !== (color || "")) continue;
      bySize[line.size] = (bySize[line.size] || 0) + line.qty;
    }
    return bySize;
  }, [cart, selected, color]);

  const addSizesToRequest = () => {
    if (!selected) return;
    const entries = selected.sizes
      .filter((row) => row.enabled && (sizeQtys[row.size] || 0) > 0)
      .map((row) => ({ size: row.size, qty: sizeQtys[row.size] }));
    if (entries.length === 0) return;
    const productName = getStorefrontListingTitle(
      selected,
      selected.listColorsSeparately ? color : undefined
    );
    setError(null);
    setCart((prev) => {
      let next = [...prev];
      for (const entry of entries) {
        const key = `${selected.id}:${entry.size}:${color || ""}`;
        const existing = next.find((line) => line.key === key);
        next = existing
          ? next.map((line) =>
              line.key === key ? { ...line, qty: line.qty + entry.qty } : line
            )
          : [
              ...next,
              {
                key,
                productId: selected.id,
                productName,
                size: entry.size,
                color: color || undefined,
                qty: entry.qty,
                unitPrice: selected.sellPrice || 0,
                mockupUrl: activeMockup || selected.mockupUrl,
              },
            ];
      }
      return withTieredCartPrices(next, store?.products || []);
    });
    setSizeQtys({});
    setCheckoutStep("cart");
    setCheckoutOpen(true);
  };

  const startFromRemembered = () => {
    if (!store || !remembered) return;
    const restored: CartLine[] = [];
    let skipped = 0;
    for (const line of remembered.lines) {
      const product = store.products.find((row) => row.id === line.productId);
      const sizeOk = product?.sizes.some(
        (row) => row.enabled && row.size === line.size
      );
      if (!product || !sizeOk || line.qty <= 0) {
        skipped += 1;
        continue;
      }
      restored.push({
        key: `${line.productId}:${line.size}:${line.color || ""}`,
        productId: line.productId,
        productName: line.productName,
        size: line.size,
        color: line.color,
        qty: line.qty,
        unitPrice: product.sellPrice || 0,
        mockupUrl: line.mockupUrl || product.mockupUrl,
      });
    }
    setCart(withTieredCartPrices(restored, store.products));
    setError(
      restored.length === 0
        ? "Those items aren’t in the store anymore — pick something new."
        : skipped > 0
          ? "A few items from last time aren’t available anymore, so we left them out."
          : null
    );
    setCheckoutStep("cart");
    setCheckoutOpen(true);
  };

  const addToCart = () => {
    if (isRequestMode) {
      addSizesToRequest();
      return;
    }
    if (!selected || !size) return;
    const moq = Math.max(0, Math.floor(Number(selected.minOrderQty) || 0));
    const key = `${selected.id}:${size}:${color || ""}`;
    const otherQty = cart
      .filter((line) => line.productId === selected.id && line.key !== key)
      .reduce((sum, line) => sum + line.qty, 0);
    const existing = cart.find((line) => line.key === key);
    const nextLineQty = (existing?.qty || 0) + qty;
    const nextProductQty = otherQty + nextLineQty;
    if (moq > 0 && nextProductQty < moq) {
      setError(
        `${selected.name} requires a minimum of ${moq} pieces (you’d have ${nextProductQty}).`
      );
      return;
    }
    setError(null);
    setCart((prev) => {
      const current = prev.find((line) => line.key === key);
      const nextLines = current
        ? prev.map((line) =>
            line.key === key ? { ...line, qty: line.qty + qty } : line
          )
        : [
            ...prev,
            {
              key,
              productId: selected.id,
              productName: getStorefrontListingTitle(
                selected,
                selected.listColorsSeparately ? color : undefined
              ),
              size,
              color: color || undefined,
              qty,
              unitPrice: selected.sellPrice || 0,
              mockupUrl: activeMockup || selected.mockupUrl,
            },
          ];
      return withTieredCartPrices(nextLines, store?.products || []);
    });
    setCheckoutStep("cart");
    setCheckoutOpen(true);
  };

  const buildCheckoutPayload = useCallback(() => {
    if (!store) return null;
    const shippingAddress = store.settings.collectShippingAddress
      ? {
          line1: shipLine1.trim(),
          line2: shipLine2.trim() || undefined,
          city: shipCity.trim(),
          state: shipState.trim(),
          postalCode: shipPostal.trim(),
        }
      : undefined;
    return {
      name: name.trim(),
      email: email.trim() || undefined,
      phone: phone.trim() || undefined,
      notes: notes.trim() || undefined,
      password: password || undefined,
      employeeCode: employeeCode.trim() || undefined,
      ...(shippingAddress ? { shippingAddress } : {}),
      items: cart.map((line) => ({
        productId: line.productId,
        size: line.size,
        color: line.color,
        qty: line.qty,
      })),
    };
  }, [
    store,
    shipLine1,
    shipLine2,
    shipCity,
    shipState,
    shipPostal,
    name,
    email,
    phone,
    notes,
    password,
    employeeCode,
    cart,
  ]);

  const checkoutDetailsReady = useMemo(() => {
    if (!store || !store.isOpen || !name.trim()) return false;
    if (store.settings.collectEmail !== false && !email.trim()) return false;
    if (store.settings.collectPhone && !phone.trim()) return false;
    if (store.settings.collectShippingAddress) {
      if (
        !shipLine1.trim() ||
        !shipCity.trim() ||
        !shipState.trim() ||
        !shipPostal.trim()
      ) {
        return false;
      }
    }
    return cart.length > 0;
  }, [
    store,
    name,
    email,
    phone,
    shipLine1,
    shipCity,
    shipState,
    shipPostal,
    cart.length,
  ]);

  const needsOnPageCard = Boolean(
    store?.paymentsEnabled && amountDuePreview > 0 && !previewMode
  );

  const paymentFingerprint = useMemo(() => {
    if (!needsOnPageCard || !checkoutDetailsReady) return null;
    return [
      amountDuePreview.toFixed(2),
      name.trim().toLowerCase(),
      email.trim().toLowerCase(),
      phone.trim(),
      shipLine1.trim(),
      shipCity.trim(),
      shipState.trim(),
      shipPostal.trim(),
      employeeCode.trim().toUpperCase(),
      cart.map((line) => `${line.productId}:${line.size}:${line.color || ""}:${line.qty}`).join("|"),
    ].join("::");
  }, [
    needsOnPageCard,
    checkoutDetailsReady,
    amountDuePreview,
    name,
    email,
    phone,
    shipLine1,
    shipCity,
    shipState,
    shipPostal,
    employeeCode,
    cart,
  ]);

  const prepareCardPayment = useCallback(async () => {
    if (!store || !token || previewMode || !needsOnPageCard) return false;
    if (!checkoutDetailsReady || !paymentFingerprint) return false;
    if (paymentPrepKeyRef.current === paymentFingerprint && cardPayment) {
      return true;
    }

    setPreparingPayment(true);
    setError(null);
    try {
      const payload = buildCheckoutPayload();
      if (!payload) return false;
      const result = await createClientStoreCheckout(token, payload);
      if (result.paid) {
        paymentPrepKeyRef.current = paymentFingerprint;
        setCardPayment(null);
        setSubmitted(true);
        setPaidOnline(true);
        setCart([]);
        clearClientStoreCart(cartKey);
        setCheckoutOpen(false);
        selectProduct(null, { historyMode: "replace" });
        if (employeeCode.trim()) {
          void load({ employeeCode: employeeCode.trim() });
        }
        return true;
      }

      if (result.payUrl && !result.clientSecret) {
        throw new Error(
          "Checkout is still on the old Stripe redirect flow. Restart/redeploy the backend, then refresh this page."
        );
      }

      const publishableKey = resolveStoreStripePublishableKey(
        result.publishableKey || store.stripePublishableKey
      );
      if (
        !result.clientSecret ||
        !result.paymentIntentId ||
        !result.stripeAccountId ||
        !publishableKey
      ) {
        throw new Error(
          !publishableKey
            ? "Stripe publishable key is missing. Ask the shop to check Payments settings."
            : "Could not start on-page card payment. Refresh and try again."
        );
      }

      paymentPrepKeyRef.current = paymentFingerprint;
      setCardPayment({
        clientSecret: result.clientSecret,
        paymentIntentId: result.paymentIntentId,
        publishableKey,
        stripeAccountId: result.stripeAccountId,
        submissionId: result.submissionId,
        amount: result.amount,
      });
      return true;
    } catch (err) {
      paymentPrepKeyRef.current = null;
      setCardPayment(null);
      setError(
        err instanceof Error ? err.message : "Could not prepare card payment"
      );
      return false;
    } finally {
      setPreparingPayment(false);
    }
  }, [
    store,
    token,
    previewMode,
    needsOnPageCard,
    checkoutDetailsReady,
    paymentFingerprint,
    cardPayment,
    buildCheckoutPayload,
    cartKey,
    employeeCode,
    load,
    selectProduct,
  ]);

  // Like Plus One Caps: once contact + shipping are ready, open card fields here.
  useEffect(() => {
    if (checkoutStep !== "checkout") return;
    if (!needsOnPageCard || !checkoutDetailsReady || !paymentFingerprint) return;
    if (paymentPrepKeyRef.current === paymentFingerprint && cardPayment) return;
    if (preparingPayment) return;
    const timer = window.setTimeout(() => {
      void prepareCardPayment();
    }, 350);
    return () => window.clearTimeout(timer);
  }, [
    checkoutStep,
    needsOnPageCard,
    checkoutDetailsReady,
    paymentFingerprint,
    cardPayment,
    preparingPayment,
    prepareCardPayment,
  ]);

  const submitRequest = async () => {
    if (!store) return;
    const payload = buildCheckoutPayload();
    if (!payload) return;
    if (!payload.name) {
      setError("Add your name so the shop knows who this is from.");
      return;
    }
    const pieces = cart.reduce((sum, line) => sum + line.qty, 0);
    const linesSnapshot = cart.map((line) => ({ ...line }));
    const finish = (orderNumber?: string, preview = false) => {
      setSentRequest({
        orderNumber,
        name: payload.name,
        email: payload.email,
        pieces,
        lines: linesSnapshot,
        neededBy: neededBy || undefined,
        preview,
      });
      setSubmitted(true);
      setPaidOnline(false);
      setCart([]);
      clearClientStoreCart(cartKey);
      setCheckoutOpen(false);
      setCheckoutStep("cart");
      selectProduct(null, { historyMode: "replace" });
    };
    if (previewMode) {
      finish(undefined, true);
      return;
    }
    if (!token) {
      setError("Missing store link.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await submitClientStoreOrder(token, {
        ...payload,
        company: company.trim() || undefined,
        neededBy: neededBy || undefined,
      });
      const orderNumber = res.submission?.orderNumber;
      const saved: RememberedRequest = {
        orderNumber,
        submittedAt: new Date().toISOString(),
        pieces,
        lines: linesSnapshot.map((line) => ({
          productId: line.productId,
          productName: line.productName,
          size: line.size,
          color: line.color,
          qty: line.qty,
          mockupUrl: line.mockupUrl,
        })),
        contact: {
          name: payload.name,
          email: payload.email,
          phone: payload.phone,
          company: company.trim() || undefined,
        },
      };
      writeRememberedRequest(cartKey, saved);
      setRemembered(saved);
      setNotes("");
      setNeededBy("");
      finish(orderNumber);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not send your request"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const submitOrder = async () => {
    if (!store) return;
    if (isRequestMode) {
      await submitRequest();
      return;
    }
    if (previewMode) {
      setError(
        "This is a preview — publish the store to take real orders from this link."
      );
      return;
    }
    if (!token) {
      setError("Missing store link.");
      return;
    }
    if (!checkoutDetailsReady) {
      setError("Please complete the required checkout fields.");
      return;
    }

    // Card path is handled by Stripe Elements + Place order on this page.
    if (needsOnPageCard) {
      await prepareCardPayment();
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const payload = buildCheckoutPayload();
      if (!payload) return;

      const useCreditCheckout =
        store.settings.creditsEnabled === true &&
        Boolean(employeeCode.trim());

      if (useCreditCheckout) {
        const result = await createClientStoreCheckout(token, payload);
        if (result.paid) {
          setCardPayment(null);
          setSubmitted(true);
          setPaidOnline(true);
          setCart([]);
          clearClientStoreCart(cartKey);
          setCheckoutOpen(false);
          selectProduct(null, { historyMode: "replace" });
          void load({ employeeCode: employeeCode.trim() });
          return;
        }
        throw new Error(
          "Card payment is required for the remaining balance. Connect Stripe or adjust the cart."
        );
      }

      await submitClientStoreOrder(token, payload);
      setCardPayment(null);
      setSubmitted(true);
      setPaidOnline(false);
      setCart([]);
      clearClientStoreCart(cartKey);
      setCheckoutOpen(false);
      selectProduct(null, { historyMode: "replace" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit order");
    } finally {
      setSubmitting(false);
    }
  };

  const finishCardPaymentSuccess = () => {
    paymentPrepKeyRef.current = null;
    setCardPayment(null);
    setSubmitted(true);
    setPaidOnline(true);
    setCart([]);
    clearClientStoreCart(cartKey);
    setCheckoutOpen(false);
    selectProduct(null, { historyMode: "replace" });
    if (employeeCode.trim()) {
      void load({ employeeCode: employeeCode.trim() });
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center gap-2 bg-[#f6f6f7] text-[13px] text-[#616161]">
        <Loader2 className="size-4 animate-spin" />
        Loading store…
      </div>
    );
  }

  if (error && !store) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#f6f6f7] px-4">
        <div className="max-w-md text-center">
          <p className="text-[18px] font-semibold text-[#303030]">
            Store unavailable
          </p>
          <p className="mt-2 text-[14px] text-[#616161]">{error}</p>
        </div>
      </div>
    );
  }

  if (!store) return null;

  if (store.mode === "review") {
    if (previewMode || !token) {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-[#f6f6f7] px-4">
          <div className="max-w-md text-center">
            <p className="text-[18px] font-semibold text-[#303030]">
              Review store preview
            </p>
            <p className="mt-2 text-[14px] text-[#616161]">
              Publish this store to open the live review experience, or switch
              the store to order mode to preview shopping here.
            </p>
          </div>
        </div>
      );
    }
    return <PublicReviewStorefrontView token={token} />;
  }

  const updateCartLineQty = (lineKey: string, nextQty: number) => {
    const line = cart.find((row) => row.key === lineKey);
    if (!line) return;
    const product = store.products.find((row) => row.id === line.productId);
    const moq = Math.max(0, Math.floor(Number(product?.minOrderQty) || 0));
    setCart((prev) => {
      const otherQty = prev
        .filter(
          (row) => row.productId === line.productId && row.key !== lineKey
        )
        .reduce((sum, row) => sum + row.qty, 0);
      if (!isRequestMode && moq > 0 && otherQty + nextQty < moq) {
        return prev.filter((row) => row.productId !== line.productId);
      }
      const next = prev
        .map((row) => (row.key === lineKey ? { ...row, qty: nextQty } : row))
        .filter((row) => row.qty > 0);
      return withTieredCartPrices(next, store.products);
    });
  };

  if (isRequestMode && checkoutStep === "checkout") {
    return (
      <div
        className={cn(
          "flex flex-col overflow-hidden",
          previewMode ? "h-full max-h-full" : "h-dvh max-h-dvh",
          storeThemeFontClassName
        )}
      >
        <StoreRequestCheckout
          store={store}
          theme={theme}
          accentHex={accentHex}
          lines={cart}
          showPrices={store.settings.showPrices === true}
          estTotal={cartTotal}
          minimumHints={requestMinimumHints(cart, store.products)}
          name={name}
          email={email}
          phone={phone}
          company={company}
          neededBy={neededBy}
          notes={notes}
          shipLine1={shipLine1}
          shipLine2={shipLine2}
          shipCity={shipCity}
          shipState={shipState}
          shipPostal={shipPostal}
          onNameChange={setName}
          onEmailChange={setEmail}
          onPhoneChange={setPhone}
          onCompanyChange={setCompany}
          onNeededByChange={setNeededBy}
          onNotesChange={setNotes}
          onShipLine1Change={setShipLine1}
          onShipLine2Change={setShipLine2}
          onShipCityChange={setShipCity}
          onShipStateChange={setShipState}
          onShipPostalChange={setShipPostal}
          onQtyChange={updateCartLineQty}
          onRemoveLine={(lineKey) =>
            setCart((prev) => prev.filter((row) => row.key !== lineKey))
          }
          onBack={() => {
            setError(null);
            setCheckoutStep("cart");
            setCheckoutOpen(false);
          }}
          onSubmit={() => void submitOrder()}
          submitting={submitting}
          error={error}
          previewMode={previewMode}
          productMediaSettings={productMediaSettings || undefined}
        />
      </div>
    );
  }

  if (!isShowMode && checkoutStep === "checkout") {
    return (
      <StoreSecureCheckout
        store={store}
        theme={theme}
        accentHex={accentHex}
        cart={cart}
        cartCount={cartCount}
        merchandiseTotal={cartMerchandiseTotal}
        setupFees={cartSetupFees}
        cartTotal={cartTotal}
        creditApplied={creditAppliedPreview}
        amountDue={amountDuePreview}
        creditsEnabled={creditsEnabled}
        employeeCode={employeeCode}
        onEmployeeCodeChange={setEmployeeCode}
        onReloadEmployee={() => {
          if (employeeCode.trim()) {
            void load({
              employeeCode: employeeCode.trim(),
              password: password || undefined,
            });
          }
        }}
        name={name}
        email={email}
        phone={phone}
        notes={notes}
        shipLine1={shipLine1}
        shipLine2={shipLine2}
        shipCity={shipCity}
        shipState={shipState}
        shipPostal={shipPostal}
        onNameChange={setName}
        onEmailChange={setEmail}
        onPhoneChange={setPhone}
        onNotesChange={setNotes}
        onShipLine1Change={setShipLine1}
        onShipLine2Change={setShipLine2}
        onShipCityChange={setShipCity}
        onShipStateChange={setShipState}
        onShipPostalChange={setShipPostal}
        onQtyChange={updateCartLineQty}
        onRemoveLine={(lineKey) =>
          setCart((prev) => prev.filter((row) => row.key !== lineKey))
        }
        onBackToCart={() => {
          setError(null);
          setCheckoutStep("cart");
          setCheckoutOpen(true);
        }}
        onContinueShopping={() => {
          setError(null);
          setCheckoutStep("cart");
          setCheckoutOpen(false);
        }}
        onSubmit={() => void submitOrder()}
        submitting={submitting}
        error={error}
        previewMode={previewMode}
        productMediaSettings={productMediaSettings || undefined}
        storeToken={token || undefined}
        cardPayment={cardPayment}
        preparingPayment={preparingPayment}
        onCardPaymentSuccess={finishCardPaymentSuccess}
        onCardPaymentError={setError}
        onClearCardPayment={() => {
          paymentPrepKeyRef.current = null;
          setCardPayment(null);
        }}
      />
    );
  }

  if (
    (store.passwordProtected || store.employeeAccessRequired) &&
    !store.unlocked
  ) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#f6f6f7] px-4">
        <div className="w-full max-w-sm rounded-xl border border-[#e3e3e3] bg-white p-6 shadow-sm">
          {store.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={store.logoUrl}
              alt=""
              className="mx-auto mb-4 h-10 w-auto object-contain"
            />
          ) : null}
          <h1 className="text-center text-[17px] font-semibold text-[#303030]">
            {store.name}
          </h1>
          <p className="mt-1 text-center text-[13px] text-[#616161]">
            {store.employeeAccessRequired
              ? "Enter your employee access code to continue."
              : "Enter the store password to continue."}
          </p>
          {store.passwordProtected ? (
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  void load({
                    password,
                    employeeCode: employeeCode.trim() || undefined,
                  });
                }
              }}
              className="mt-5 h-10 rounded-lg border-[#e3e3e3]"
              placeholder="Store password"
            />
          ) : null}
          {store.employeeAccessRequired ? (
            <Input
              value={employeeCode}
              onChange={(e) => setEmployeeCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  void load({
                    password: password || undefined,
                    employeeCode: employeeCode.trim(),
                  });
                }
              }}
              className={cn(
                "h-10 rounded-lg border-[#e3e3e3] font-mono tracking-wide",
                store.passwordProtected ? "mt-3" : "mt-5"
              )}
              placeholder="FLO-XXXX-XXXX"
              autoComplete="off"
            />
          ) : null}
          {accessError ? (
            <p className="mt-2 text-[12px] text-red-700">{accessError}</p>
          ) : null}
          <Button
            type="button"
            className="mt-4 h-10 w-full rounded-lg text-white hover:opacity-95"
            style={{ background: accentHex }}
            onClick={() =>
              void load({
                password: password || undefined,
                employeeCode: employeeCode.trim() || undefined,
              })
            }
          >
            Enter store
          </Button>
        </div>
      </div>
    );
  }

  if (submitted && isRequestMode && sentRequest) {
    return (
      <div
        className={cn(
          "flex flex-col overflow-hidden bg-[#fafafa]",
          previewMode ? "h-full max-h-full" : "h-dvh max-h-dvh",
          storeThemeFontClassName
        )}
      >
        <StoreHeader
          store={store}
          theme={theme}
          navigation={navigation}
          activePageHandle={activePage?.handle || "home"}
          activeCollectionId={null}
          accentHex={accentHex}
          cartCount={0}
          onCart={() => undefined}
          onNavItem={() => undefined}
        />
        <div className="min-h-0 flex-1 overflow-y-auto">
          <StoreRequestSuccess
            store={store}
            accentHex={accentHex}
            sent={sentRequest}
            shareUrl={
              !previewMode && typeof window !== "undefined"
                ? `${window.location.origin}${window.location.pathname}`
                : undefined
            }
            onStartAnother={() => {
              setSubmitted(false);
              setSentRequest(null);
              setError(null);
            }}
          />
        </div>
        <FloPilotWatermark />
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="flex h-dvh max-h-dvh flex-col overflow-hidden bg-white">
        <StoreHeader
          store={store}
          theme={theme}
          navigation={navigation}
          activePageHandle={activePage?.handle || "home"}
          activeCollectionId={null}
          accentHex={accentHex}
          cartCount={0}
          onCart={() => undefined}
          onNavItem={() => undefined}
        />
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-4 py-16">
          <div className="max-w-md text-center">
            <div
              className="mx-auto flex size-12 items-center justify-center rounded-full text-white"
              style={{ background: accentHex }}
            >
              <Check className="size-5" />
            </div>
            <p className="mt-5 text-[22px] font-semibold tracking-tight text-[#303030]">
              {paidOnline ? "Payment received" : "Order received"}
            </p>
            <p className="mt-2 text-[14px] leading-relaxed text-[#616161]">
              {paidOnline
                ? "Thanks — your card payment went through. The shop has your order and will follow up on fulfillment."
                : "Thanks — the shop has your sizes and will follow up on fulfillment."}
            </p>
            <Button
              type="button"
              className="mt-6 h-10 rounded-lg px-5 text-white hover:opacity-95"
              style={{ background: accentHex }}
              onClick={() => {
                setSubmitted(false);
                setPaidOnline(false);
                if (typeof window !== "undefined") {
                  const url = new URL(window.location.href);
                  url.searchParams.delete("paid");
                  url.searchParams.delete("submission");
                  url.searchParams.delete("checkout");
                  window.history.replaceState({}, "", url.pathname + url.search);
                }
              }}
            >
              Continue shopping
            </Button>
          </div>
        </div>
        <FloPilotWatermark />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden",
        previewMode ? "h-full max-h-full" : "h-dvh max-h-dvh",
        storeThemeFontClassName,
        themeDesignClassName(theme.design)
      )}
      style={{
        ...themeDesignStyle(theme.design),
        background: store.settings?.pageBackgroundColor || "#ffffff",
      }}
    >
      {previewMode ? (
        <div className="flex shrink-0 items-center justify-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-[12px] font-medium text-amber-950">
          <Eye className="size-3.5 shrink-0" />
          {isRequestMode
            ? "Preview mode — try the request flow. Nothing is sent to the shop until you publish."
            : "Preview mode — browsing the current draft. Checkout stays disabled until you publish."}
        </div>
      ) : null}
      <StoreHeader
        store={store}
        theme={theme}
        navigation={navigation}
        activePageHandle={activePage?.handle || "home"}
        activeCollectionId={activeCollectionId}
        accentHex={accentHex}
        cartCount={isShowMode ? undefined : cartCount}
        onCart={isShowMode ? undefined : openCart}
        onNavItem={handleNavItem}
        actionSlot={
          isShowMode ? (
            <span className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#e3e3e3] bg-white px-3 text-[13px] font-medium text-[#616161]">
              <Eye className="size-4" style={{ color: accentHex }} />
              <span className="hidden sm:inline">Catalog</span>
            </span>
          ) : undefined
        }
      />

      <div
        ref={scrollPaneRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain"
      >
      {!selected ? (
        activeCollection ? (
          <main className="mx-auto max-w-[var(--store-content-max,1200px)] px-4 py-8 sm:px-6 sm:py-10">
            <button
              type="button"
              onClick={() => setActiveCollectionId(null)}
              className="mb-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#616161] transition-colors hover:text-[#303030]"
            >
              <ArrowLeft className="size-3.5" />
              Back to store
            </button>
            <div className="mb-8">
              <h1 className="text-[1.75rem] font-semibold tracking-tight text-[#303030]">
                {activeCollection.name}
              </h1>
              {activeCollection.description ? (
                <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-[#616161]">
                  {activeCollection.description}
                </p>
              ) : null}
            </div>
            {collectionProducts.length === 0 ? (
              <p className="py-16 text-center text-[14px] text-[#8a8a8a]">
                No products in this collection yet.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
                {collectionProducts.map((entry) => {
                  const title = getStorefrontListingTitle(
                    entry.product,
                    entry.lockedColor
                  );
                  const subtitle = [
                    entry.product.brand,
                    entry.lockedColor || entry.product.color,
                  ]
                    .filter(Boolean)
                    .join(" · ");
                  return (
                    <button
                      key={entry.key}
                      type="button"
                      onClick={() =>
                        selectProduct(entry.product, {
                          color: entry.lockedColor,
                        })
                      }
                      className="group text-left"
                    >
                      <StoreProductCardMedia
                        product={entry.product}
                        colorName={entry.lockedColor}
                        className="shadow-[0_4px_16px_rgba(26,26,26,0.06)]"
                      />
                      <p className="mt-3 text-[13px] font-medium leading-snug text-[#303030]">
                        {title}
                      </p>
                      {subtitle ? (
                        <p className="mt-1 text-[12px] text-[#8a8a8a]">
                          {subtitle}
                        </p>
                      ) : null}
                      <StoreProductCommerceMeta product={entry.product} />
                      {entry.product.sellPrice != null ? (
                        <StoreProductPriceLabel
                          product={entry.product}
                          className="mt-1.5 text-[13px] font-semibold text-[#303030]"
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}
          </main>
        ) : (
          <div>
            {!store.isOpen ? (
              <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-center text-[13px] text-amber-900 sm:px-6">
                {isShowMode
                  ? "This catalog is not currently available."
                  : isRequestMode
                    ? "This store isn’t taking order requests right now — reach out to the shop directly."
                    : "This store is not currently accepting orders."}
              </div>
            ) : null}
            {isRequestMode && store.isOpen ? (
              <StoreRequestWelcome
                store={store}
                accentHex={accentHex}
                remembered={cart.length === 0 ? remembered : null}
                cartPieces={cartCount}
                onReorder={startFromRemembered}
                onOpenRequest={openCart}
                onDismissRemembered={() => setRemembered(null)}
              />
            ) : null}
            {pageSections
              .filter((section) => section.enabled)
              .map((section) => (
                <StoreSectionRenderer
                  key={section.id}
                  section={section}
                  products={store.products}
                  collections={theme.collections}
                  accentHex={accentHex}
                  theme={theme}
                  onSelectProduct={selectProduct}
                  onSelectCollection={(collection) =>
                    setActiveCollectionId(collection.id)
                  }
                  onNavigate={handleNavAction}
                />
              ))}
          </div>
        )
      ) : (
        <div>
          <div className="mx-auto max-w-[var(--store-content-max,1200px)] px-4 pt-6 sm:px-6 sm:pt-8">
            <button
              type="button"
              onClick={() => selectProduct(null)}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#616161] transition-colors hover:text-[#303030]"
            >
              <ArrowLeft className="size-3.5" />
              Back to store
            </button>
          </div>
          {productPageSections
            .filter((section) => section.enabled)
            .map((section) => (
              <StoreSectionRenderer
                key={section.id}
                section={section}
                products={store.products}
                collections={theme.collections}
                accentHex={accentHex}
                theme={theme}
                previewProduct={selected}
                productDetailSlot={
                  section.type === "product_detail" ? (
                    <StoreProductDetailInteractive
                      section={section}
                      product={selected}
                      accentHex={accentHex}
                      browseOnly={isShowMode}
                      controls={{
                        size,
                        color,
                        qty,
                        mockupIndex,
                        onSizeChange: setSize,
                        onColorChange: setColor,
                        onQtyChange: setQty,
                        onMockupIndexChange: setMockupIndex,
                        onAddToCart: addToCart,
                        storeOpen: store.isOpen,
                        brandFallback: store.company || store.customerName,
                        error,
                        lockColor: colorLockedOnPdp,
                        request: isRequestMode
                          ? {
                              sizeQtys,
                              onSizeQtyChange: (sizeKey, nextQty) =>
                                setSizeQtys((prev) => ({
                                  ...prev,
                                  [sizeKey]: nextQty,
                                })),
                              inRequest: requestInCart,
                            }
                          : undefined,
                      }}
                    />
                  ) : undefined
                }
                onSelectProduct={selectProduct}
                onSelectCollection={(collection) => {
                  selectProduct(null, { historyMode: "replace" });
                  setActiveCollectionId(collection.id);
                }}
                onNavigate={handleNavAction}
              />
            ))}
        </div>
      )}
        <StoreFooter storeName={store.name} footer={theme.footer} />
      </div>

      <FloPilotWatermark />

      {!isShowMode ? (
      <Sheet open={checkoutOpen} onOpenChange={closeCheckoutPanel}>
        <SheetContent
          side="right"
          showCloseButton={false}
          className={cn(
            "flex w-full flex-col gap-0 border-l border-[#e3e3e3] bg-white p-0 shadow-xl sm:max-w-lg data-[side=right]:sm:max-w-lg",
            "duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
            "data-[side=right]:data-starting-style:translate-x-full",
            "data-[side=right]:data-ending-style:translate-x-full"
          )}
        >
          <SheetHeader className="flex flex-row items-center justify-between space-y-0 border-b border-[#ebebeb] px-5 py-4">
            <SheetTitle className="text-[16px] font-semibold text-[#303030]">
              {isRequestMode ? "Your request" : "Cart"}
            </SheetTitle>
            <button
              type="button"
              className="rounded-md p-1.5 text-[#616161] transition-colors hover:bg-[#f6f6f7]"
              onClick={() => closeCheckoutPanel(false)}
            >
              <X className="size-4" />
              <span className="sr-only">Close</span>
            </button>
          </SheetHeader>

          {checkoutStep === "cart" ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
                {cart.length === 0 ? (
                  <div className="py-16 text-center">
                    <p className="text-[13px] text-[#8a8a8a]">
                      {isRequestMode
                        ? "Nothing in your request yet."
                        : "Your cart is empty."}
                    </p>
                    {isRequestMode && error ? (
                      <p className="mt-2 text-[13px] text-red-700">{error}</p>
                    ) : null}
                    {isRequestMode ? (
                      <p className="mx-auto mt-1 max-w-xs text-[12px] text-[#a0a0a0]">
                        Open any item, enter quantities for each size, and add
                        it here.
                      </p>
                    ) : null}
                  </div>
                ) : (
                  cart.map((line) => (
                    <div
                      key={line.key}
                      className="flex gap-3 animate-in fade-in-0 slide-in-from-right-2 duration-300"
                    >
                      <StoreProductMediaThumb
                        imageUrl={line.mockupUrl}
                        settings={productMediaSettings}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-[#303030]">
                          {line.productName}
                        </p>
                        <p className="mt-0.5 text-[12px] text-[#8a8a8a]">
                          {line.color ? `${line.color} / ` : ""}
                          {line.size}
                        </p>
                        {!isRequestMode ||
                        (store.settings.showPrices && line.unitPrice > 0) ? (
                          <p className="mt-1 text-[13px] font-semibold tabular-nums">
                            {isRequestMode ? (
                              <span className="mr-1 text-[11px] font-normal text-[#8a8a8a]">
                                est.
                              </span>
                            ) : null}
                            {formatCurrency(line.unitPrice * line.qty)}
                          </p>
                        ) : null}
                        <div className="mt-2">
                          <StoreQtyStepper
                            size="sm"
                            value={line.qty}
                            min={1}
                            onChange={(nextQty) => {
                              const product = store.products.find(
                                (row) => row.id === line.productId
                              );
                              const moq = Math.max(
                                0,
                                Math.floor(Number(product?.minOrderQty) || 0)
                              );
                              setCart((prev) => {
                                const otherQty = prev
                                  .filter(
                                    (row) =>
                                      row.productId === line.productId &&
                                      row.key !== line.key
                                  )
                                  .reduce((sum, row) => sum + row.qty, 0);
                                if (
                                  !isRequestMode &&
                                  moq > 0 &&
                                  otherQty + nextQty < moq
                                ) {
                                  // Drop all lines for this product rather than leave under MOQ
                                  return prev.filter(
                                    (row) => row.productId !== line.productId
                                  );
                                }
                                const next = prev
                                  .map((row) =>
                                    row.key === line.key
                                      ? { ...row, qty: nextQty }
                                      : row
                                  )
                                  .filter((row) => row.qty > 0);
                                return withTieredCartPrices(
                                  next,
                                  store.products
                                );
                              });
                            }}
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        className="self-start p-1 text-[#8a8a8a] transition-colors hover:text-red-700"
                        onClick={() =>
                          setCart((prev) =>
                            prev.filter((row) => row.key !== line.key)
                          )
                        }
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              {cart.length > 0 ? (
                <div className="border-t border-[#ebebeb] px-5 py-4">
                  {error ? (
                    <p className="mb-3 text-[13px] text-red-700">{error}</p>
                  ) : null}
                  {isRequestMode ? (
                    <>
                      {requestMinimumHints(cart, store.products).map((hint) => (
                        <p
                          key={hint.productId}
                          className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-[12px] text-amber-950"
                        >
                          {hint.productName}: usual minimum is{" "}
                          {hint.minOrderQty} (you have {hint.qty}). You can
                          still request it.
                        </p>
                      ))}
                      <div className="mb-1 flex items-center justify-between text-[14px] font-semibold">
                        <span>Total pieces</span>
                        <span className="tabular-nums">{cartCount}</span>
                      </div>
                      {store.settings.showPrices && cartTotal > 0 ? (
                        <div className="mb-3 flex items-center justify-between text-[12px] text-[#616161]">
                          <span>Estimated total</span>
                          <span className="tabular-nums text-[#303030]">
                            {formatCurrency(cartTotal)}
                          </span>
                        </div>
                      ) : (
                        <div className="mb-3" />
                      )}
                      <Button
                        type="button"
                        disabled={!store.isOpen}
                        onClick={() => {
                          setError(null);
                          setCheckoutOpen(false);
                          setCheckoutStep("checkout");
                        }}
                        className="h-11 w-full rounded-lg text-[13px] font-semibold text-white transition-opacity hover:opacity-95"
                        style={{ background: accentHex }}
                      >
                        Review & send request
                      </Button>
                      <p className="mt-2 text-center text-[11px] text-[#8a8a8a]">
                        No payment — the shop confirms pricing and timing
                        with you first.
                      </p>
                    </>
                  ) : null}
                  {!isRequestMode && cartSetupFees.length > 0 ? (
                    <div className="mb-3 space-y-1.5 text-[12px] text-[#616161]">
                      <div className="flex items-center justify-between">
                        <span>Merchandise</span>
                        <span className="tabular-nums text-[#303030]">
                          {formatCurrency(cartMerchandiseTotal)}
                        </span>
                      </div>
                      {cartSetupFees.map((fee) => (
                        <div
                          key={fee.productId}
                          className="flex items-center justify-between gap-3"
                        >
                          <span className="min-w-0 truncate">
                            Setup · {fee.productName}
                          </span>
                          <span className="shrink-0 tabular-nums text-[#303030]">
                            {formatCurrency(fee.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  {!isRequestMode ? (
                  <>
                  <div className="mb-3 flex items-center justify-between text-[14px] font-semibold">
                    <span>Subtotal</span>
                    <span className="tabular-nums">
                      {formatCurrency(cartTotal)}
                    </span>
                  </div>
                  <Button
                    type="button"
                    disabled={!store.isOpen}
                    onClick={() => {
                      if (!store) return;
                      for (const product of store.products) {
                        const moq = Math.max(
                          0,
                          Math.floor(Number(product.minOrderQty) || 0)
                        );
                        if (moq <= 0) continue;
                        const totalQty = cart
                          .filter((line) => line.productId === product.id)
                          .reduce((sum, line) => sum + line.qty, 0);
                        if (totalQty > 0 && totalQty < moq) {
                          setError(
                            `${product.name} requires a minimum of ${moq} pieces (cart has ${totalQty}).`
                          );
                          return;
                        }
                      }
                      setError(null);
                      setCheckoutOpen(false);
                      setCheckoutStep("checkout");
                    }}
                    className="h-11 w-full rounded-lg text-[13px] font-semibold text-white transition-opacity hover:opacity-95"
                    style={{ background: accentHex }}
                  >
                    Checkout
                  </Button>
                  <p className="mt-2 text-center text-[11px] text-[#8a8a8a]">
                    {store.paymentsEnabled
                      ? "Next: secure checkout — contact, shipping, then card."
                      : "Next: secure checkout — contact details, then submit."}
                  </p>
                  </>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
      ) : null}
    </div>
  );
}
