export type ClientStoreStatus = "draft" | "published" | "closed";

/**
 * order = sale. request = reusable order-request link (no payment).
 * show = browse-only promo site. review = legacy company preview (existing stores only).
 */
export type ClientStoreMode = "order" | "request" | "review" | "show";

export type ClientStoreSellPriceMode = "markup" | "fixed";

/** Apparel uses size runs; accessories are always One Size. */
export type ClientStoreProductKind = "apparel" | "accessory";

/** How the store fulfills this product for shoppers. */
export type ClientStoreFulfillmentMode = "pod" | "warehouse";

/** On-hand qty for one color × size cell (warehouse mode). */
export type ClientStoreInventoryLevel = {
  /** Color variant id; empty string when the product has no variants. */
  colorId: string;
  size: string;
  qty: number;
};

export const CLIENT_STORE_ONE_SIZE = "One Size";

export type ClientStoreReviewDecision = "included" | "excluded";

export type ClientStoreReviewPhase = "voting" | "selection";

export type ClientStoreReviewVote = "up" | "down";

export type ClientStoreVoteSummaryRow = {
  key: string;
  productId: string;
  color?: string;
  up: number;
  down: number;
};

export type ClientStoreSizeOption = {
  size: string;
  enabled: boolean;
};

/** Placement of artwork on a mockup canvas (0–1 coordinates + scale). */
export type ClientStoreDesignTransform = {
  x: number;
  y: number;
  scale: number;
  rotation?: number;
};

/**
 * Re-editable design applied to a product's mockups. Kept at the product level
 * so one uploaded artwork can be stamped across every color (compact + the
 * common case), mirroring the order Design studio.
 */
export type ClientStoreDesignArtLayer = {
  id: string;
  url: string;
  cleanUrl?: string;
  backgroundRemoved?: boolean;
  transform: ClientStoreDesignTransform;
  label?: string;
};

/** Artwork stack for one garment face (front or back). */
export type ClientStoreViewArt = {
  artLayers?: ClientStoreDesignArtLayer[];
  artworkUrl?: string;
  artworkCleanUrl?: string;
  backgroundRemoved?: boolean;
  transform?: ClientStoreDesignTransform;
  placementPresetId?: string;
  stageMode?: "garment" | "color";
};

export type ClientStoreProductDesign = {
  /** Preferred multi-layer artwork stack (bottom → top) for the active blankView. */
  artLayers?: ClientStoreDesignArtLayer[];
  artworkUrl?: string;
  artworkCleanUrl?: string;
  backgroundRemoved?: boolean;
  /** garment = compose onto the vendor blank photo; color = solid color backdrop. */
  stageMode?: "garment" | "color";
  /** Which mockup slot the studio last edited (front = 0, back = 1). */
  blankView?: "front" | "back";
  /**
   * Independent artwork per garment face. Front and back are separate designs —
   * art placed on the front must not appear on the back (and vice versa).
   */
  viewArt?: {
    front?: ClientStoreViewArt;
    back?: ClientStoreViewArt;
  };
  transform: ClientStoreDesignTransform;
  placementPresetId?: string;
  updatedAt?: string;
  /**
   * Linked Design Studio library file. Created/updated when artwork is saved
   * from the client-store Design Studio so shop designs stay in the library.
   */
  libraryDesignId?: string;
};

/**
 * Decoration placement on a store product (from shop print locations).
 * Images here are shown in the storefront gallery alongside color mockups.
 */
export type ClientStoreDecorationLocation = {
  id: string;
  locationKey: string;
  locationLabel: string;
  /** Uploaded / composed mockup for this placement. */
  imageUrl?: string;
  sortOrder: number;
};

/** One offerable color on a store product, with optional front/back mockups. */
export type ClientStoreColorVariant = {
  id: string;
  name: string;
  colorCode?: string;
  colorHex?: string;
  swatchUrl?: string;
  enabled: boolean;
  /**
   * Semantic slots for Design studio: [0] front, [1] back, then extras.
   * Storefront gallery order is controlled by mockupDisplayOrder.
   */
  mockupUrls: string[];
  /**
   * Pristine blank sources (usually vendor photo URLs) the Design studio
   * composes onto, so re-editing doesn't stack art on an already-decorated
   * mockup. Slot-aligned with mockupUrls.
   */
  blankMockupUrls?: string[];
  /**
   * Storefront gallery order as indices into mockupUrls (filled slots only).
   * Example: [1, 0] shows the back mockup first, then front. Omitted = natural
   * slot order (front → back → extras).
   */
  mockupDisplayOrder?: number[];
};

/** Quantity tier: when product total qty >= minQty, use this unit price. */
export type ClientStorePriceBreak = {
  minQty: number;
  unitPrice: number;
};

export type ClientStoreProduct = {
  id: string;
  name: string;
  description?: string;
  /** Talking points / insights for review-store browsers. */
  insights?: string;
  brand?: string;
  /** Primary / first enabled color name (compat + submissions). */
  color?: string;
  /** Enabled color names (compat with older storefronts). */
  colors?: string[];
  /** Preferred structured color + mockup data. */
  colorVariants?: ClientStoreColorVariant[];
  /**
   * apparel = size run (XS–4XL); accessory = One Size only.
   * Defaults to apparel for older products.
   */
  productKind?: ClientStoreProductKind;
  sizes: ClientStoreSizeOption[];
  /** Fallback hero image = first mockup of first enabled color. */
  mockupUrl?: string;
  galleryUrls?: string[];
  /** Labels used by smart collections (e.g. "t-shirts", "hoodies"). */
  tags?: string[];
  /** Artwork + placement composed into the color mockups (admin-only). */
  design?: ClientStoreProductDesign;
  productKey?: string;
  colorKey?: string;
  supplier?: "ssActivewear" | "sanMar";
  supplierPartNumber?: string;
  supplierStyleId?: string;
  blankCost: number;
  /** Per-unit decoration / imprint cost added on top of blank cost. */
  decorationCost?: number;
  /** Free-text decoration method label (e.g. "DTF", "Left chest screen print"). */
  decorationType?: string;
  /**
   * Decoration placements (from shop settings) with optional mockup images.
   * Images are merged into the storefront product gallery.
   */
  decorationLocations?: ClientStoreDecorationLocation[];
  /**
   * Minimum pieces for this product on a storefront order.
   * 0 / omitted = no minimum.
   */
  minOrderQty?: number;
  /** One-time setup / art fee charged once per product in an order. */
  setupFee?: number;
  markupPercent: number;
  sellPrice: number;
  sellPriceMode: ClientStoreSellPriceMode;
  /**
   * Optional quantity discounts. Base `sellPrice` applies below the first break.
   * Resolved against total pieces of this product across sizes/colors.
   */
  priceBreaks?: ClientStorePriceBreak[];
  /**
   * pod = print on demand (no stock tracking).
   * warehouse = sell from on-hand inventory by color × size.
   */
  fulfillmentMode?: ClientStoreFulfillmentMode;
  /** Warehouse only: let shoppers order when a cell is at 0. */
  allowBackorder?: boolean;
  /** Warehouse on-hand levels keyed by color variant id + size. */
  inventoryLevels?: ClientStoreInventoryLevel[];
  /**
   * When true and the product has multiple enabled colors, the public
   * storefront lists each color as its own product card. Cart/orders still
   * use the same productId + color (no duplicated products in the catalog).
   */
  listColorsSeparately?: boolean;
  sortOrder: number;
  enabled: boolean;
};

/** How sale-store orders are fulfilled for shipping. */
export type ClientStoreShippingMode =
  | "direct_to_customer"
  | "bulk_ship_pickup";

export type ClientStoreSettings = {
  collectEmail: boolean;
  collectPhone: boolean;
  /**
   * direct_to_customer = collect shopper ship-to address
   * bulk_ship_pickup = no address (shop ships bulk / pickup)
   */
  shippingMode?: ClientStoreShippingMode;
  collectShippingAddress: boolean;
  orderInstructions?: string;
  /** Intro prompt shown on review and order request storefronts. */
  reviewPrompt?: string;
  /** Review stores hide prices unless this is true. */
  showPrices?: boolean;
  /** Public page canvas background (defaults to white). */
  pageBackgroundColor?: string;
  /**
   * Review stores only.
   * voting = thumbs up/down for broad internal feedback
   * selection = include/pass for final picks (vote totals stay visible)
   */
  reviewPhase?: ClientStoreReviewPhase;
  /** Employee gift / store-credit program. */
  creditsEnabled?: boolean;
  /** Lock catalog until a valid employee access code is entered. */
  requireEmployeeAccess?: boolean;
  /** Default $ balance when importing employees without a credit column. */
  defaultCreditAmount?: number;
  /** Allow paying cart remainder by card when over employee credit. */
  allowCreditOverage?: boolean;
  /**
   * Ordered pieces after /store/ in the public URL.
   * "shop" = tenant slug, "store" = store slug (always included).
   */
  publicUrlSegments?: ClientStorePublicUrlSegment[];
  /**
   * Optional storefront order-number prefix (e.g. ACME → ACME-12).
   * When empty, FloPilot derives initials from the store name.
   */
  orderNumberPrefix?: string;
};

export type ClientStorePublicUrlSegment = "shop" | "store";

export const CLIENT_STORE_PUBLIC_URL_SEGMENT_OPTIONS: {
  id: ClientStorePublicUrlSegment;
  label: string;
  hint: string;
}[] = [
  { id: "shop", label: "Shop name", hint: "Your FloPilot shop slug" },
  { id: "store", label: "Store name", hint: "This store’s URL name" },
];

export function normalizeClientStorePublicUrlSegments(
  raw?: ClientStorePublicUrlSegment[] | null
): ClientStorePublicUrlSegment[] {
  const list = Array.isArray(raw) ? raw : [];
  if (list.length === 0) return ["shop", "store"];
  const cleaned: ClientStorePublicUrlSegment[] = [];
  for (const item of list) {
    if ((item === "shop" || item === "store") && !cleaned.includes(item)) {
      cleaned.push(item);
    }
  }
  if (!cleaned.includes("store")) cleaned.push("store");
  return cleaned.length > 0 ? cleaned : ["shop", "store"];
}

export function buildClientStorePublicPathParts(input: {
  tenantSlug?: string | null;
  storeSlug?: string | null;
  segments?: ClientStorePublicUrlSegment[] | null;
}): string[] {
  const shop = normalizeClientStoreSlug(String(input.tenantSlug || ""));
  const store = normalizeClientStoreSlug(String(input.storeSlug || ""));
  const parts: string[] = [];
  for (const key of normalizeClientStorePublicUrlSegments(input.segments)) {
    if (key === "shop" && shop) parts.push(shop);
    if (key === "store" && store) parts.push(store);
  }
  return parts;
}

export function buildClientStorePublicPath(input: {
  tenantSlug?: string | null;
  storeSlug?: string | null;
  segments?: ClientStorePublicUrlSegment[] | null;
}): string {
  const parts = buildClientStorePublicPathParts(input);
  if (parts.length === 0) return "";
  return `/store/${parts.map((part) => encodeURIComponent(part)).join("/")}`;
}

export type ClientStore = {
  id: string;
  shareId: string;
  customerId: string;
  customerName?: string;
  company?: string;
  name: string;
  slug: string;
  status: ClientStoreStatus;
  mode?: ClientStoreMode;
  headline?: string;
  description?: string;
  /** Open Graph / link-unfurl title when sharing the store URL. */
  shareTitle?: string;
  /** Open Graph / link-unfurl description when sharing the store URL. */
  shareDescription?: string;
  /** Open Graph / link-unfurl image when sharing the store URL. */
  shareImageUrl?: string;
  logoUrl?: string;
  accentColorKey?: string;
  heroImageUrl?: string;
  passwordProtected: boolean;
  hasPassword?: boolean;
  opensAt?: string | null;
  closesAt?: string | null;
  products: ClientStoreProduct[];
  /** Page builder sections + product collections. */
  theme?: import("./client-store-theme").ClientStoreTheme;
  settings: ClientStoreSettings;
  /** Last issued storefront order sequence (PREFIX-{n}). */
  orderNumberSeq?: number;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string | null;
  createdBy?: string;
  /** Shop / tenant slug used in friendly public URLs. */
  tenantSlug?: string;
  shareToken?: string;
  shareUrl?: string;
  /** Path-only friendly link, e.g. `/store/{tenant}/{store}`. */
  sharePath?: string;
  /** Aggregated thumbs for review stores. */
  voteSummary?: ClientStoreVoteSummaryRow[];
  /** Recent "time for a new order?" emails (order request stores). */
  reminders?: ClientStoreReminder[];
  /** Extra emails saved on this store’s Share list for easy resends. */
  shareRecipients?: ClientStoreShareRecipient[];
};

export type ClientStoreShareRecipient = {
  email: string;
  name?: string;
  addedAt?: string;
};

export type ClientStoreShareDeliveryStatus =
  | "queued"
  | "sent"
  | "delivered"
  | "opened"
  | "clicked"
  | "bounced"
  | "failed"
  | string;

export type ClientStoreShareDelivery = {
  email: string;
  name?: string;
  status: ClientStoreShareDeliveryStatus;
  sent: boolean;
  error?: string | null;
  resendId?: string | null;
  sentAt?: string | null;
  deliveredAt?: string | null;
  openedAt?: string | null;
  openCount?: number;
  clickedAt?: string | null;
  clickCount?: number;
  bouncedAt?: string | null;
  failedAt?: string | null;
};

export type ClientStoreReminder = {
  id: string;
  storeId?: string;
  sentAt: string;
  sentBy?: string;
  sentByEmail?: string;
  subject?: string;
  /** Full message body for reuse-as-draft. */
  message?: string;
  messagePreview?: string;
  /** Which logo was used on this send. */
  brandingLogo?: "shop" | "store" | "none" | string;
  /** "share" for Share-tab emails; "reminder" for request nudges. */
  kind?: "share" | "reminder" | string;
  recipientCount: number;
  sentCount: number;
  failedCount?: number;
  openedCount?: number;
  recipients?: string[];
  deliveries?: ClientStoreShareDelivery[];
};

export type ClientStoreSubmissionStatus =
  | "new"
  | "awaiting_payment"
  | "reviewed"
  | "converted"
  | "cancelled";

/** Mirrored from the linked sales order for store Orders UI. */
export type ClientStoreOrderFulfillmentStatus =
  | "approved"
  | "in_production"
  | "ready_to_ship"
  | "shipped";

export type ClientStoreSubmissionItem = {
  productId: string;
  productName: string;
  size: string;
  color?: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  /** Color-specific storefront image captured at submit time. */
  mockupUrl?: string;
};

export type ClientStoreReviewDecisionRow = {
  productId: string;
  productName: string;
  brand?: string;
  /** Color option reviewed (when the product offers multiple colors). */
  color?: string;
  colorHex?: string;
  mockupUrl?: string;
  decision: ClientStoreReviewDecision;
  note?: string;
};

export type ClientStoreSubmissionStaffNote = {
  id: string;
  content: string;
  author: string;
  timestamp: string;
};

export type ClientStoreSubmissionActivity = {
  id: string;
  type: string;
  title: string;
  detail?: string;
  author?: string;
  timestamp: string;
};

export type ClientStoreSubmission = {
  id: string;
  storeId: string;
  shareId: string;
  customerId: string;
  storeName: string;
  kind?: "order" | "request" | "review";
  status: ClientStoreSubmissionStatus;
  shopper: {
    name: string;
    email?: string;
    phone?: string;
    /** Team / organization (order requests). */
    company?: string;
    notes?: string;
    shippingAddress?: {
      line1?: string;
      line2?: string;
      city?: string;
      state?: string;
      postalCode?: string;
    };
  };
  items: ClientStoreSubmissionItem[];
  decisions?: ClientStoreReviewDecisionRow[];
  includedCount?: number;
  excludedCount?: number;
  subtotal: number;
  /** Order requests: optional in-hands date (YYYY-MM-DD). */
  neededBy?: string;
  /** Order requests: products submitted under their minimum (soft warning). */
  minimumWarnings?: {
    productId: string;
    productName: string;
    minOrderQty: number;
    qty: number;
  }[];
  payment?: {
    status?:
      | "pending"
      | "paid"
      | "failed"
      | "partially_refunded"
      | "refunded";
    provider?: string;
    amount?: number;
    /** Store credit applied at checkout (dollars). */
    creditApplied?: number;
    cartSubtotal?: number;
    paidAt?: string | null;
    checkoutSessionId?: string | null;
    paymentIntentId?: string | null;
    stripeAccountId?: string | null;
    applicationFeeCents?: number | null;
    platformFeePercent?: number | null;
    /** Total refunded so far (card + restored credit). */
    refundedAmount?: number;
    stripeRefundedAmount?: number;
    creditRefundedAmount?: number;
    refundIds?: string[];
    refundedAt?: string | null;
    lastRefundReason?: string | null;
    lastRefundAuthor?: string | null;
  };
  /** Internal shop notes on this storefront order. */
  staffNotes?: ClientStoreSubmissionStaffNote[];
  /** Timeline / audit trail for this storefront order. */
  activity?: ClientStoreSubmissionActivity[];
  /** Set when converted into a FloPilot sales order */
  orderId?: string;
  /** Storefront order number, e.g. ACME-12 */
  orderNumber?: string;
  /** Linked production / sales order number, e.g. SO-1043 */
  productionOrderNumber?: string;
  convertedAt?: string;
  /** Production/shipping progress mirrored from the linked sales order. */
  orderFulfillmentStatus?: ClientStoreOrderFulfillmentStatus;
  orderFulfillmentUpdatedAt?: string;
  createdAt: string;
  updatedAt?: string;
};

export type PublicClientStoreProduct = {
  id: string;
  name: string;
  description?: string;
  insights?: string;
  brand?: string;
  color?: string;
  colors?: string[];
  colorVariants?: ClientStoreColorVariant[];
  productKind?: ClientStoreProductKind;
  sizes: ClientStoreSizeOption[];
  mockupUrl?: string;
  galleryUrls?: string[];
  tags?: string[];
  sellPrice?: number;
  decorationType?: string;
  decorationLocations?: ClientStoreDecorationLocation[];
  minOrderQty?: number;
  setupFee?: number;
  priceBreaks?: ClientStorePriceBreak[];
  fulfillmentMode?: ClientStoreFulfillmentMode;
  allowBackorder?: boolean;
  inventoryLevels?: ClientStoreInventoryLevel[];
  /** See ClientStoreProduct.listColorsSeparately. */
  listColorsSeparately?: boolean;
};

/** One storefront grid card — either a whole product or one locked color. */
export type StorefrontCatalogEntry = {
  key: string;
  product: PublicClientStoreProduct;
  /** When set, this card represents that color only. */
  lockedColor?: string;
};

export type ClientStoreEmployee = {
  id: string;
  storeId: string;
  name?: string;
  email: string;
  code: string;
  creditBalance: number;
  initialCredit: number;
  redeemedTotal: number;
  status: "active" | "revoked";
  invitedAt?: string | null;
  lastEmailAt?: string | null;
  emailCount?: number;
  createdAt: string;
  updatedAt: string;
};

export type ClientStoreEmployeeSummary = {
  total: number;
  active: number;
  revoked: number;
  creditRemaining: number;
  creditIssued: number;
  creditRedeemed: number;
};

export type PublicClientStoreEmployee = {
  id: string;
  name?: string;
  email: string;
  code: string;
  creditBalance: number;
  initialCredit: number;
  status: "active" | "revoked";
};

export type PublicClientStore = {
  shareId: string;
  name: string;
  slug: string;
  status: ClientStoreStatus;
  mode?: ClientStoreMode;
  headline?: string;
  description?: string;
  shareTitle?: string;
  shareDescription?: string;
  shareImageUrl?: string;
  logoUrl?: string;
  accentColorKey?: string;
  heroImageUrl?: string;
  company?: string;
  customerName?: string;
  opensAt?: string | null;
  closesAt?: string | null;
  passwordProtected: boolean;
  employeeAccessRequired?: boolean;
  unlocked: boolean;
  isOpen: boolean;
  closedReason?: "closed" | "outside_window" | null;
  /** True when the shop’s Stripe Connect account can take card payments */
  paymentsEnabled?: boolean;
  /** FloPilot take-rate on paid checkouts (informational; not charged to shopper) */
  platformFeePercent?: number | null;
  /** Platform publishable key for on-page Elements (Connect uses stripeAccount separately). */
  stripePublishableKey?: string | null;
  settings: ClientStoreSettings;
  products: PublicClientStoreProduct[];
  theme?: import("./client-store-theme").ClientStoreTheme;
  /** Aggregated thumbs for review stores. */
  voteSummary?: ClientStoreVoteSummaryRow[];
  /** Present when unlocked with a valid employee code. */
  employee?: PublicClientStoreEmployee | null;
};

export const CLIENT_STORE_DEFAULT_SIZES = [
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "2XL",
  "3XL",
  "4XL",
] as const;

export function normalizeClientStoreFulfillmentMode(
  value: unknown
): ClientStoreFulfillmentMode {
  return value === "warehouse" ? "warehouse" : "pod";
}

export function normalizeClientStoreInventoryLevels(
  raw: unknown
): ClientStoreInventoryLevel[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, ClientStoreInventoryLevel>();
  for (const row of raw) {
    if (!row || typeof row !== "object") continue;
    const colorId =
      typeof (row as { colorId?: unknown }).colorId === "string"
        ? (row as { colorId: string }).colorId.trim().slice(0, 64)
        : "";
    const size =
      typeof (row as { size?: unknown }).size === "string"
        ? (row as { size: string }).size.trim().slice(0, 16)
        : "";
    if (!size) continue;
    const qty = Math.max(
      0,
      Math.floor(Number((row as { qty?: unknown }).qty) || 0)
    );
    byKey.set(`${colorId}::${size}`, { colorId, size, qty });
  }
  return [...byKey.values()].slice(0, 400);
}

export function resolveClientStoreInventoryColorId(
  product: {
    colorVariants?: ClientStoreColorVariant[] | null;
  },
  colorName?: string | null
): string {
  const variants = (product.colorVariants || []).filter(
    (variant) => variant.enabled !== false && variant.name?.trim()
  );
  if (variants.length === 0) return "";
  const requested = (colorName || "").trim().toLowerCase();
  if (requested) {
    const match = variants.find(
      (variant) => variant.name.trim().toLowerCase() === requested
    );
    if (match?.id) return match.id;
  }
  return variants[0]?.id || "";
}

export function getClientStoreInventoryQty(
  product: {
    fulfillmentMode?: ClientStoreFulfillmentMode | null;
    inventoryLevels?: ClientStoreInventoryLevel[] | null;
    colorVariants?: ClientStoreColorVariant[] | null;
  },
  input: { colorId?: string | null; colorName?: string | null; size: string }
): number {
  if (
    normalizeClientStoreFulfillmentMode(product.fulfillmentMode) !== "warehouse"
  ) {
    return Number.POSITIVE_INFINITY;
  }
  const size = (input.size || "").trim();
  if (!size) return 0;
  const colorId =
    (input.colorId || "").trim() ||
    resolveClientStoreInventoryColorId(product, input.colorName);
  const levels = normalizeClientStoreInventoryLevels(product.inventoryLevels);
  const exact = levels.find(
    (row) => row.colorId === colorId && row.size === size
  );
  if (exact) return exact.qty;
  if (!colorId) {
    const loose = levels.find((row) => !row.colorId && row.size === size);
    if (loose) return loose.qty;
  }
  return 0;
}

export function setClientStoreInventoryQty(
  levels: ClientStoreInventoryLevel[] | null | undefined,
  input: { colorId: string; size: string; qty: number }
): ClientStoreInventoryLevel[] {
  const size = (input.size || "").trim();
  if (!size) return normalizeClientStoreInventoryLevels(levels);
  const colorId = (input.colorId || "").trim().slice(0, 64);
  const qty = Math.max(0, Math.floor(Number(input.qty) || 0));
  const next = normalizeClientStoreInventoryLevels(levels).filter(
    (row) => !(row.colorId === colorId && row.size === size)
  );
  next.push({ colorId, size, qty });
  return next.slice(0, 400);
}

export function sumClientStoreInventory(product: {
  fulfillmentMode?: ClientStoreFulfillmentMode | null;
  inventoryLevels?: ClientStoreInventoryLevel[] | null;
}): number {
  if (
    normalizeClientStoreFulfillmentMode(product.fulfillmentMode) !== "warehouse"
  ) {
    return 0;
  }
  return normalizeClientStoreInventoryLevels(product.inventoryLevels).reduce(
    (sum, row) => sum + row.qty,
    0
  );
}

export function normalizeClientStoreProductKind(
  value: unknown
): ClientStoreProductKind {
  return value === "accessory" ? "accessory" : "apparel";
}

export function sizesForClientStoreProductKind(
  kind: ClientStoreProductKind
): ClientStoreSizeOption[] {
  if (kind === "accessory") {
    return [{ size: CLIENT_STORE_ONE_SIZE, enabled: true }];
  }
  return CLIENT_STORE_DEFAULT_SIZES.map((size) => ({ size, enabled: true }));
}

export function computeClientStoreSellPrice(product: {
  blankCost: number;
  decorationCost?: number;
  markupPercent: number;
  sellPrice: number;
  sellPriceMode: ClientStoreSellPriceMode;
}): number {
  if (product.sellPriceMode === "fixed") {
    return Math.max(0, Math.round(Number(product.sellPrice || 0) * 100) / 100);
  }
  const blank = Math.max(0, Number(product.blankCost) || 0);
  const decoration = Math.max(0, Number(product.decorationCost) || 0);
  const cost = blank + decoration;
  const markup = Math.max(0, Number(product.markupPercent) || 0);
  return Math.round(cost * (1 + markup / 100) * 100) / 100;
}

export function normalizeClientStorePriceBreaks(
  raw: unknown
): ClientStorePriceBreak[] {
  if (!Array.isArray(raw)) return [];
  const byMin = new Map<number, number>();
  for (const row of raw) {
    if (!row || typeof row !== "object") continue;
    const minQty = Math.max(
      1,
      Math.floor(Number((row as ClientStorePriceBreak).minQty) || 0)
    );
    const unitPrice = Math.max(
      0,
      Math.round(Number((row as ClientStorePriceBreak).unitPrice) * 100) / 100 ||
        0
    );
    if (!Number.isFinite(minQty) || !Number.isFinite(unitPrice)) continue;
    byMin.set(minQty, unitPrice);
  }
  return [...byMin.entries()]
    .map(([minQty, unitPrice]) => ({ minQty, unitPrice }))
    .sort((a, b) => a.minQty - b.minQty)
    .slice(0, 12);
}

/** Unit price for a product given total pieces across sizes/colors. */
export function resolveClientStoreUnitPrice(
  product: {
    sellPrice?: number;
    priceBreaks?: ClientStorePriceBreak[] | null;
  },
  quantity: number
): number {
  const base = Math.max(0, Number(product.sellPrice) || 0);
  const breaks = normalizeClientStorePriceBreaks(product.priceBreaks);
  if (breaks.length === 0) return base;
  const qty = Math.max(0, Math.floor(Number(quantity) || 0));
  const sorted = [...breaks].sort((a, b) => b.minQty - a.minQty);
  for (const tier of sorted) {
    if (qty >= tier.minQty) return tier.unitPrice;
  }
  return base;
}

export type ClientStorePriceBreakDisplayRow = {
  minQty: number;
  maxQty: number | null;
  unitPrice: number;
  label: string;
};

/** Human-readable qty ranges for storefront price tables. */
export function clientStorePriceBreakDisplayRows(product: {
  sellPrice?: number;
  priceBreaks?: ClientStorePriceBreak[] | null;
}): ClientStorePriceBreakDisplayRow[] {
  const base = Math.max(0, Number(product.sellPrice) || 0);
  const breaks = normalizeClientStorePriceBreaks(product.priceBreaks);
  if (breaks.length === 0) return [];

  const rows: ClientStorePriceBreakDisplayRow[] = [];
  const firstMin = breaks[0].minQty;
  if (firstMin > 1) {
    rows.push({
      minQty: 1,
      maxQty: firstMin - 1,
      unitPrice: base,
      label: firstMin - 1 === 1 ? "1" : `1–${firstMin - 1}`,
    });
  }
  for (let i = 0; i < breaks.length; i += 1) {
    const tier = breaks[i];
    const next = breaks[i + 1];
    const maxQty = next ? next.minQty - 1 : null;
    rows.push({
      minQty: tier.minQty,
      maxQty,
      unitPrice: tier.unitPrice,
      label:
        maxQty == null
          ? `${tier.minQty}+`
          : maxQty === tier.minQty
            ? `${tier.minQty}`
            : `${tier.minQty}–${maxQty}`,
    });
  }
  return rows;
}

/** Lowest shopper unit price (for “From $X” cards). */
export function clientStoreStartingPrice(product: {
  sellPrice?: number;
  priceBreaks?: ClientStorePriceBreak[] | null;
}): number | null {
  if (product.sellPrice == null && !product.priceBreaks?.length) return null;
  const base = Math.max(0, Number(product.sellPrice) || 0);
  const breaks = normalizeClientStorePriceBreaks(product.priceBreaks);
  if (breaks.length === 0) return base;
  return Math.min(base, ...breaks.map((row) => row.unitPrice));
}

/** Shop-facing unit economics for a store product (staff view). */
export type ClientStoreProductEconomics = {
  blankCost: number;
  decorationCost: number;
  unitCost: number;
  sellPrice: number;
  profit: number;
  /** Profit ÷ sell price (0–100). */
  marginPercent: number;
  /** Markup on unit cost (0–100+). */
  markupPercent: number;
};

export function computeClientStoreEconomics(product: {
  blankCost: number;
  decorationCost?: number;
  markupPercent: number;
  sellPrice: number;
  sellPriceMode: ClientStoreSellPriceMode;
}): ClientStoreProductEconomics {
  const blankCost = Math.max(0, Number(product.blankCost) || 0);
  const decorationCost = Math.max(0, Number(product.decorationCost) || 0);
  const unitCost = Math.round((blankCost + decorationCost) * 100) / 100;
  const sellPrice = computeClientStoreSellPrice(product);
  const profit = Math.round((sellPrice - unitCost) * 100) / 100;
  const marginPercent =
    sellPrice > 0
      ? Math.round((profit / sellPrice) * 1000) / 10
      : 0;
  const markupPercent =
    product.sellPriceMode === "fixed" && unitCost > 0
      ? Math.round(((sellPrice - unitCost) / unitCost) * 1000) / 10
      : Math.max(0, Number(product.markupPercent) || 0);

  return {
    blankCost,
    decorationCost,
    unitCost,
    sellPrice,
    profit,
    marginPercent,
    markupPercent,
  };
}

export function clientStoreStatusLabel(status: ClientStoreStatus): string {
  if (status === "published") return "Live";
  if (status === "closed") return "Closed";
  return "Draft";
}

export const CLIENT_STORE_MODE_OPTIONS: {
  value: ClientStoreMode;
  /** Short label for lists, the sidebar, and the overview. */
  label: string;
  title: string;
  body: string;
}[] = [
  {
    value: "order",
    label: "Sale",
    title: "Sale store",
    body: "Shoppers pick sizes and buy. Prices stay on, and checkout takes a card when Stripe is connected.",
  },
  {
    value: "request",
    label: "Order request",
    title: "Order request store",
    body: "A link your customer keeps. They pick items, colors, and sizes and send a request anytime — no payment. You confirm and turn it into an order.",
  },
  {
    value: "show",
    label: "Promo",
    title: "Promo store",
    body: "A browse-only promo site. Visitors see the catalog, with no cart and no votes.",
  },
];

export const DEFAULT_REQUEST_PROMPT =
  "Pick the items you need, choose colors and sizes, and send us your request. No payment needed — we’ll confirm pricing and timing and get the ball rolling.";

/** Legacy type — kept so existing review stores still render and can switch away. */
export const CLIENT_STORE_LEGACY_REVIEW_OPTION = {
  value: "review" as ClientStoreMode,
  label: "Review",
  title: "Review store (legacy)",
  body: "Company preview with include / pass. No longer offered for new stores — switch to Order request to collect real requests.",
};

export function clientStoreModeOption(mode?: ClientStoreMode) {
  if (mode === "review") return CLIENT_STORE_LEGACY_REVIEW_OPTION;
  return (
    CLIENT_STORE_MODE_OPTIONS.find((option) => option.value === mode) ||
    CLIENT_STORE_MODE_OPTIONS[0]!
  );
}

export function clientStoreModeLabel(mode?: ClientStoreMode): string {
  return clientStoreModeOption(mode).label;
}

export function isClientStoreReviewMode(store?: {
  mode?: ClientStoreMode;
} | null): boolean {
  return store?.mode === "review";
}

export function isClientStoreRequestMode(store?: {
  mode?: ClientStoreMode;
} | null): boolean {
  return store?.mode === "request";
}

/** Sale stores take card payment at checkout; every other type is payment-free. */
export function isClientStoreSaleMode(store?: {
  mode?: ClientStoreMode;
} | null): boolean {
  const mode = store?.mode;
  return !mode || mode === "order";
}

export function isClientStoreRequestSubmission(
  submission?: Pick<ClientStoreSubmission, "kind"> | null
): boolean {
  return submission?.kind === "request";
}

/** Order request status copy (reuses the shared submission status values). */
export function clientStoreRequestStatusLabel(
  status: ClientStoreSubmissionStatus,
  options: { converted?: boolean } = {}
): string {
  if (options.converted || status === "converted") return "Order created";
  if (status === "reviewed") return "In review";
  if (status === "cancelled") return "Declined";
  return "New";
}

export function clientStoreSubmissionPieces(
  submission: Pick<ClientStoreSubmission, "items">
): number {
  return (submission.items || []).reduce(
    (sum, item) => sum + (Number(item.qty) || 0),
    0
  );
}

export function isClientStoreShowMode(store?: {
  mode?: ClientStoreMode;
} | null): boolean {
  return store?.mode === "show";
}

export function clientStoreReviewPhase(
  store?: { settings?: { reviewPhase?: ClientStoreReviewPhase } } | null
): ClientStoreReviewPhase {
  return store?.settings?.reviewPhase === "voting" ? "voting" : "selection";
}

export function clientStoreReviewPhaseLabel(
  phase?: ClientStoreReviewPhase
): string {
  return phase === "voting" ? "Voting" : "Selection";
}

/**
 * Map a staff ClientStore into the public storefront payload for preview.
 * Unlocks password / employee gates and treats the store as open so drafts
 * can be browsed end-to-end inside the staff preview chrome.
 */
export function clientStoreToPublicPreview(
  store: ClientStore,
  options: { paymentsEnabled?: boolean } = {}
): PublicClientStore {
  const mode =
    store.mode === "review" || store.mode === "show" || store.mode === "request"
      ? store.mode
      : "order";
  const showPrices =
    mode === "order" ? true : store.settings?.showPrices === true;
  const paymentsEnabled = options.paymentsEnabled === true;

  return {
    shareId: store.shareId,
    name: store.name,
    slug: store.slug,
    status: store.status,
    mode,
    headline: store.headline,
    description: store.description,
    shareTitle: store.shareTitle,
    shareDescription: store.shareDescription,
    shareImageUrl: store.shareImageUrl,
    logoUrl: store.logoUrl,
    accentColorKey: store.accentColorKey,
    heroImageUrl: store.heroImageUrl,
    company: store.company,
    customerName: store.customerName,
    opensAt: store.opensAt,
    closesAt: store.closesAt,
    passwordProtected: false,
    employeeAccessRequired: false,
    unlocked: true,
    isOpen: true,
    closedReason: null,
    paymentsEnabled,
    settings: {
      ...store.settings,
      showPrices,
      collectEmail: store.settings?.collectEmail !== false,
      collectPhone: store.settings?.collectPhone === true,
      shippingMode:
        store.settings?.shippingMode === "direct_to_customer" ||
        store.settings?.collectShippingAddress === true
          ? "direct_to_customer"
          : "bulk_ship_pickup",
      collectShippingAddress:
        store.settings?.shippingMode === "direct_to_customer" ||
        store.settings?.collectShippingAddress === true,
      requireEmployeeAccess: false,
    },
    products: (store.products || [])
      .filter((product) => product.enabled)
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((product) => ({
        id: product.id,
        name: product.name,
        description: product.description,
        insights: product.insights,
        brand: product.brand,
        color: product.color,
        colors: product.colors,
        colorVariants: (product.colorVariants || [])
          .filter((variant) => variant.enabled !== false)
          .map((variant) => ({
            ...variant,
            enabled: true,
          })),
        productKind: product.productKind,
        sizes: (product.sizes || []).filter((row) => row.enabled),
        mockupUrl: product.mockupUrl,
        galleryUrls: product.galleryUrls,
        tags: product.tags || [],
        sellPrice: showPrices ? product.sellPrice : undefined,
        decorationType: product.decorationType,
        decorationLocations: product.decorationLocations || [],
        minOrderQty:
          Number(product.minOrderQty) > 0
            ? Math.floor(Number(product.minOrderQty))
            : undefined,
        setupFee:
          Number(product.setupFee) > 0 ? Number(product.setupFee) : undefined,
        priceBreaks:
          showPrices && Array.isArray(product.priceBreaks)
            ? product.priceBreaks
            : undefined,
        fulfillmentMode: product.fulfillmentMode,
        allowBackorder: product.allowBackorder,
        inventoryLevels: product.inventoryLevels,
        listColorsSeparately: product.listColorsSeparately === true,
      })),
    theme: store.theme,
    voteSummary: store.voteSummary,
    employee: null,
  };
}

/** Staff-only preview route for a client store (works for drafts). */
export function clientStoreStaffPreviewPath(storeId: string): string {
  return `/app/stores/${encodeURIComponent(storeId)}/preview`;
}

/**
 * Prefer the current app origin for share links so local testing uses
 * localhost:3000 instead of the production APP_URL baked into API responses.
 * When tenant + store slugs are available, use friendly URLs instead of JWTs.
 */
export function resolveClientStoreShareUrl(store: {
  shareUrl?: string;
  shareToken?: string;
  sharePath?: string;
  tenantSlug?: string;
  slug?: string;
  settings?: { publicUrlSegments?: ClientStorePublicUrlSegment[] };
}): string {
  const composedPath =
    store.sharePath ||
    buildClientStorePublicPath({
      tenantSlug: store.tenantSlug,
      storeSlug: store.slug,
      segments: store.settings?.publicUrlSegments,
    });

  if (composedPath) {
    if (typeof window !== "undefined" && window.location?.origin) {
      return `${window.location.origin}${composedPath}`;
    }
    return store.shareUrl || composedPath;
  }

  const token =
    store.shareToken ||
    extractShareTokenFromUrl(store.shareUrl) ||
    "";
  if (!token) return store.shareUrl || "";

  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}/store/${encodeURIComponent(token)}`;
  }

  return store.shareUrl || `/store/${encodeURIComponent(token)}`;
}

/** Normalize a store URL slug for editing / save. */
export function normalizeClientStoreSlug(value: string): string {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** "Acme Team Store" → "ATS"; single word uses up to 4 letters. */
export function deriveClientStoreOrderNumberPrefix(name?: string | null): string {
  const words = String(name || "")
    .trim()
    .split(/[^a-zA-Z0-9]+/)
    .map((word) => word.replace(/[^a-zA-Z0-9]/g, ""))
    .filter(Boolean);
  if (words.length >= 2) {
    const acronym = words
      .map((word) => word[0])
      .join("")
      .toUpperCase()
      .slice(0, 6);
    if (acronym.length >= 2) return acronym;
  }
  if (words.length === 1) {
    const compact = words[0].toUpperCase().slice(0, 4);
    if (compact) return compact;
  }
  return "CS";
}

export function normalizeClientStoreOrderNumberPrefix(
  raw?: string | null
): string {
  if (typeof raw !== "string") return "";
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);
}

export function resolveClientStoreOrderNumberPrefix(
  store?:
    | Pick<ClientStore, "name" | "settings">
    | { name?: string; settings?: { orderNumberPrefix?: string } }
    | null
): string {
  const custom = normalizeClientStoreOrderNumberPrefix(
    store?.settings?.orderNumberPrefix
  );
  if (custom) return custom;
  return deriveClientStoreOrderNumberPrefix(store?.name);
}

/** Prefer stored storefront number; otherwise PREFIX + id tail. */
export function clientStoreOrderLabel(
  submission: Pick<
    ClientStoreSubmission,
    "id" | "orderNumber" | "storeName"
  >,
  store?: Pick<ClientStore, "name" | "settings"> | null
): string {
  if (submission.orderNumber) return submission.orderNumber;
  const prefix = resolveClientStoreOrderNumberPrefix(
    store || { name: submission.storeName }
  );
  const tail = submission.id.replace(/^.*?([a-z0-9]{4,})$/i, "$1").slice(-4);
  return `${prefix}-${String(tail || "0001").toUpperCase()}`;
}

/**
 * Example customer-facing URL for the Overview preview.
 */
export function previewClientStoreCustomerUrl(input: {
  tenantSlug?: string | null;
  storeSlug?: string | null;
  segments?: ClientStorePublicUrlSegment[] | null;
  origin?: string | null;
}): string {
  const path = buildClientStorePublicPath({
    tenantSlug: input.tenantSlug,
    storeSlug: input.storeSlug,
    segments: input.segments,
  });
  if (!path) return "";
  const origin =
    (input.origin && String(input.origin).replace(/\/$/, "")) ||
    (typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "https://www.flopilot.io");
  return `${origin}${path}`;
}

function extractShareTokenFromUrl(shareUrl?: string): string | undefined {
  if (!shareUrl) return undefined;
  try {
    const url = new URL(shareUrl);
    const parts = url.pathname.split("/").filter(Boolean);
    const storeIndex = parts.indexOf("store");
    if (storeIndex >= 0 && parts[storeIndex + 1]) {
      // Prefer JWT-style single segment; ignore friendly two-segment paths here.
      if (!parts[storeIndex + 2]) {
        return decodeURIComponent(parts[storeIndex + 1]);
      }
    }
  } catch {
    const match = shareUrl.match(/\/store\/([^/?#]+)$/);
    if (match?.[1]) return decodeURIComponent(match[1]);
  }
  return undefined;
}

/**
 * Expand products for public grids: multi-color products with
 * listColorsSeparately become one card per enabled color.
 */
export function expandStorefrontCatalog(
  products: PublicClientStoreProduct[]
): StorefrontCatalogEntry[] {
  const entries: StorefrontCatalogEntry[] = [];
  for (const product of products) {
    const variants = getEnabledColorVariants(product);
    if (product.listColorsSeparately === true && variants.length > 1) {
      for (const variant of variants) {
        entries.push({
          key: `${product.id}::${variant.name}`,
          product,
          lockedColor: variant.name,
        });
      }
      continue;
    }
    entries.push({ key: product.id, product });
  }
  return entries;
}

export function getStorefrontListingTitle(
  product: Pick<PublicClientStoreProduct, "name">,
  lockedColor?: string
): string {
  const color = (lockedColor || "").trim();
  if (!color) return product.name;
  return `${product.name} — ${color}`;
}

export function getEnabledColorVariants(
  product: Pick<ClientStoreProduct, "colorVariants" | "colors" | "color">
): ClientStoreColorVariant[] {
  const variants = (product.colorVariants || []).filter(
    (variant) => variant.enabled !== false && variant.name
  );
  if (variants.length > 0) return variants;

  const names =
    product.colors?.filter(Boolean) ||
    (product.color ? [product.color] : []);
  return names.map((name, index) => ({
    id: `legacy-${index}-${name}`,
    name,
    enabled: true,
    mockupUrls: [],
  }));
}

export function getProductColorNames(
  product: Pick<ClientStoreProduct, "colorVariants" | "colors" | "color">
): string[] {
  const fromVariants = getEnabledColorVariants(product).map((v) => v.name);
  if (fromVariants.length > 0) return fromVariants;
  if (product.colors?.length) return product.colors.filter(Boolean);
  return product.color ? [product.color] : [];
}

export function getDecorationLocationImages(
  product: Pick<ClientStoreProduct, "decorationLocations"> | null | undefined
): string[] {
  return (product?.decorationLocations || [])
    .slice()
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map((location) => String(location.imageUrl || "").trim())
    .filter(Boolean);
}

function uniqueUrls(urls: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const url of urls) {
    if (!url || seen.has(url)) continue;
    seen.add(url);
    out.push(url);
  }
  return out;
}

/**
 * Resolve storefront gallery order for a color's mockup slots.
 * Keeps Design-studio slot indices intact (0=front, 1=back) while letting
 * merchants choose which angle shoppers see first.
 */
export function normalizeMockupDisplayOrder(
  mockupUrls: string[] | undefined,
  displayOrder?: number[] | null
): number[] {
  const urls = mockupUrls || [];
  const filled = urls
    .map((url, index) => ({ url: (url || "").trim(), index }))
    .filter((entry) => Boolean(entry.url));
  if (!filled.length) return [];

  const valid = new Set(filled.map((entry) => entry.index));
  const ordered: number[] = [];
  const seen = new Set<number>();

  for (const index of displayOrder || []) {
    if (!Number.isInteger(index) || !valid.has(index) || seen.has(index)) {
      continue;
    }
    ordered.push(index);
    seen.add(index);
  }
  for (const entry of filled) {
    if (seen.has(entry.index)) continue;
    ordered.push(entry.index);
    seen.add(entry.index);
  }
  return ordered;
}

/** Mockup URLs for a color in storefront gallery order. */
export function getOrderedMockupUrls(
  variant: Pick<ClientStoreColorVariant, "mockupUrls" | "mockupDisplayOrder">
): string[] {
  const urls = variant.mockupUrls || [];
  return normalizeMockupDisplayOrder(urls, variant.mockupDisplayOrder)
    .map((index) => (urls[index] || "").trim())
    .filter(Boolean);
}

export function getMockupsForColor(
  product: Pick<
    ClientStoreProduct,
    "colorVariants" | "mockupUrl" | "galleryUrls" | "decorationLocations"
  >,
  colorName?: string
): string[] {
  const locationUrls = getDecorationLocationImages(product);
  const variants = product.colorVariants || [];
  if (variants.length > 0) {
    const match = colorName
      ? variants.find(
          (variant) =>
            variant.enabled !== false &&
            variant.name.toLowerCase() === colorName.toLowerCase()
        )
      : variants.find((variant) => variant.enabled !== false);
    const urls = match ? getOrderedMockupUrls(match) : [];
    if (urls.length > 0) return uniqueUrls([...urls, ...locationUrls]);
  }
  if (product.mockupUrl) {
    return uniqueUrls([product.mockupUrl, ...locationUrls]);
  }
  const legacy = (product.galleryUrls || []).filter(Boolean);
  if (legacy.length > 0) return uniqueUrls([...legacy, ...locationUrls]);
  return locationUrls;
}

export function getPrimaryMockupUrl(
  product: Pick<
    ClientStoreProduct,
    "colorVariants" | "mockupUrl" | "galleryUrls" | "decorationLocations"
  >,
  colorName?: string
): string | undefined {
  return getMockupsForColor(product, colorName)[0] || undefined;
}

/**
 * Front/back pair for product-grid hover (Shopify-style).
 * Prefer garment front/back slots when present; otherwise use the same
 * ordered gallery the PDP uses (including decoration-location images) so
 * cards show a front image and hover can crossfade to the next distinct one.
 */
export function getProductCardImages(
  product: Pick<
    ClientStoreProduct,
    | "colorVariants"
    | "mockupUrl"
    | "galleryUrls"
    | "decorationLocations"
    | "color"
    | "colors"
  >,
  colorName?: string
): { front?: string; back?: string } {
  let front: string | undefined;
  let back: string | undefined;

  const variants = product.colorVariants || [];
  if (variants.length > 0) {
    const match = colorName
      ? variants.find(
          (variant) =>
            variant.enabled !== false &&
            variant.name.toLowerCase() === colorName.toLowerCase()
        )
      : variants.find((variant) => variant.enabled !== false);
    const urls = match ? getOrderedMockupUrls(match) : [];
    if (urls.length > 0) {
      // "front"/"back" here means primary + hover secondary in gallery order.
      front = urls[0];
      back = urls[1] && urls[1] !== urls[0] ? urls[1] : undefined;
    }
  }

  if (!front && product.mockupUrl) {
    front = product.mockupUrl;
    const legacy = (product.galleryUrls || []).filter(Boolean);
    back =
      back || legacy.find((url) => url !== product.mockupUrl) || undefined;
  }

  if (!front) {
    const legacy = (product.galleryUrls || []).filter(Boolean);
    if (legacy.length > 0) {
      front = legacy[0];
      if (!back) {
        back =
          legacy[1] && legacy[1] !== legacy[0] ? legacy[1] : undefined;
      }
    }
  }

  // Same ordered gallery as the product detail page (decoration locations, etc.)
  const gallery = getMockupsForColor(product, colorName);
  if (!front) front = gallery[0];
  if (!back && front) {
    back = gallery.find((url) => url && url !== front);
  }

  return { front, back };
}

export function createClientStoreDecorationLocationId(): string {
  return `csloc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createClientStoreProductId(): string {
  return `cprod-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Deep-ish clone for “Duplicate product” — new ids, same economics/mockups/tags. */
export function duplicateClientStoreProduct(
  product: ClientStoreProduct,
  options?: { nameSuffix?: string }
): ClientStoreProduct {
  const suffix = options?.nameSuffix ?? " (copy)";
  const baseName = product.name.trim() || "Product";
  const stamp = Date.now().toString(36);

  return {
    ...product,
    id: createClientStoreProductId(),
    name: `${baseName}${suffix}`.slice(0, 120),
    colors: [...(product.colors || [])],
    tags: [...(product.tags || [])],
    // galleryUrls mirror mockups and inflate the Firestore doc — drop on copy.
    galleryUrls: undefined,
    sizes: (product.sizes || []).map((row) => ({ ...row })),
    colorVariants: (product.colorVariants || []).map((variant, index) => {
      // Keep hosted blank mockups; skip inline data URLs (backend externalizes on save,
      // but duplicating them can push the request/doc over the 1MB cap first).
      const blankMockupUrls = (variant.blankMockupUrls || []).filter(
        (url) => typeof url === "string" && url && !url.startsWith("data:")
      );
      return {
        ...variant,
        id: `color-${stamp}-${index}-${Math.random().toString(36).slice(2, 6)}`.slice(
          0,
          64
        ),
        mockupUrls: [...(variant.mockupUrls || [])],
        blankMockupUrls: blankMockupUrls.length ? blankMockupUrls : undefined,
      };
    }),
    decorationLocations: (product.decorationLocations || []).map(
      (location, index) => ({
        ...location,
        id: createClientStoreDecorationLocationId(),
        sortOrder: index,
      })
    ),
    design: product.design
      ? {
          ...product.design,
          artLayers: product.design.artLayers?.map((layer) => ({
            ...layer,
            id: `layer-${stamp}-${Math.random().toString(36).slice(2, 7)}`,
            transform: { ...layer.transform },
          })),
          viewArt: product.design.viewArt
            ? {
                front: product.design.viewArt.front
                  ? {
                      ...product.design.viewArt.front,
                      transform: product.design.viewArt.front.transform
                        ? { ...product.design.viewArt.front.transform }
                        : undefined,
                      artLayers: product.design.viewArt.front.artLayers?.map(
                        (layer) => ({
                          ...layer,
                          id: `layer-${stamp}-${Math.random().toString(36).slice(2, 7)}`,
                          transform: { ...layer.transform },
                        })
                      ),
                    }
                  : undefined,
                back: product.design.viewArt.back
                  ? {
                      ...product.design.viewArt.back,
                      transform: product.design.viewArt.back.transform
                        ? { ...product.design.viewArt.back.transform }
                        : undefined,
                      artLayers: product.design.viewArt.back.artLayers?.map(
                        (layer) => ({
                          ...layer,
                          id: `layer-${stamp}-${Math.random().toString(36).slice(2, 7)}`,
                          transform: { ...layer.transform },
                        })
                      ),
                    }
                  : undefined,
              }
            : undefined,
          transform: { ...product.design.transform },
          // New product copy should get its own library file on next save.
          libraryDesignId: undefined,
        }
      : undefined,
  };
}

/**
 * Insert a duplicated product immediately after its source and re-index sortOrder.
 */
export function insertDuplicatedClientStoreProduct(
  products: ClientStoreProduct[],
  sourceId: string
): { products: ClientStoreProduct[]; duplicate: ClientStoreProduct } | null {
  const index = products.findIndex((row) => row.id === sourceId);
  if (index < 0) return null;
  const duplicate = duplicateClientStoreProduct(products[index]);
  const next = [
    ...products.slice(0, index + 1),
    duplicate,
    ...products.slice(index + 1),
  ].map((row, sortOrder) => ({ ...row, sortOrder }));
  return { products: next, duplicate };
}

/** Keep flat color/mockup fields in sync with colorVariants for APIs + older UI. */
export function syncProductDerivedFields(
  product: ClientStoreProduct
): ClientStoreProduct {
  // Empty string means the merchant cleared Primary color — do not revive colors[0].
  const colorProvided = typeof product.color === "string";
  const requestedColor = (product.color || "").trim();
  const requestedBrand = (product.brand || "").trim();

  let enabled = (product.colorVariants || []).filter(
    (variant) => variant.enabled !== false && variant.name.trim()
  );

  if (enabled.length === 0) {
    const colors = requestedColor
      ? [requestedColor, ...(product.colors || []).filter(Boolean)].filter(
          (name, index, arr) => arr.indexOf(name) === index
        )
      : colorProvided
        ? []
        : (product.colors || []).filter(Boolean);
    return {
      ...product,
      brand: requestedBrand || undefined,
      colors,
      // Keep "" when the merchant cleared Primary color so JSON still sends
      // color (undefined is omitted and the API would revive colors[0]).
      color: colorProvided
        ? requestedColor
        : requestedColor || colors[0] || undefined,
    };
  }

  // Keep the merchant-entered primary color. If it matches a variant, use that
  // as primary (and move it first). If there's only one variant, rename it.
  if (requestedColor) {
    const matchIndex = enabled.findIndex(
      (variant) =>
        variant.name.trim().toLowerCase() === requestedColor.toLowerCase()
    );
    if (matchIndex > 0) {
      const matched = enabled[matchIndex];
      enabled = [matched, ...enabled.filter((_, i) => i !== matchIndex)];
    } else if (matchIndex < 0 && enabled.length === 1) {
      enabled = [{ ...enabled[0], name: requestedColor }];
    }
  }

  const colors = enabled.map((variant) => variant.name.trim());
  const matchedPrimary = requestedColor
    ? colors.find(
        (name) => name.toLowerCase() === requestedColor.toLowerCase()
      )
    : undefined;
  const allMockups = enabled.flatMap((variant) => getOrderedMockupUrls(variant));

  return {
    ...product,
    brand: requestedBrand || undefined,
    colorVariants: enabled.map((variant) => {
      const rawUrls = variant.mockupUrls || [];
      const kept: Array<{ oldIndex: number; url: string }> = [];
      rawUrls.forEach((url, oldIndex) => {
        const trimmed = (url || "").trim();
        if (!trimmed) return;
        kept.push({ oldIndex, url: trimmed });
      });
      const nextUrls = kept.map((entry) => entry.url).slice(0, 6);
      const oldToNew = new Map(
        kept.map((entry, newIndex) => [entry.oldIndex, newIndex])
      );
      const nextOrder = normalizeMockupDisplayOrder(
        rawUrls,
        variant.mockupDisplayOrder
      )
        .map((oldIndex) => oldToNew.get(oldIndex))
        .filter((index): index is number => typeof index === "number")
        .slice(0, 6);
      const orderIsDefault = nextOrder.every(
        (index, position) => index === position
      );

      return {
        ...variant,
        name: variant.name.trim(),
        mockupUrls: nextUrls,
        blankMockupUrls: variant.blankMockupUrls
          ? variant.blankMockupUrls.slice(0, 6)
          : undefined,
        mockupDisplayOrder:
          nextOrder.length > 1 && !orderIsDefault ? nextOrder : undefined,
      };
    }),
    colors,
    // Keep "" when cleared — undefined is stripped from the request body and
    // the backend then falls back to colors[0].
    color: colorProvided
      ? matchedPrimary || requestedColor
      : matchedPrimary || requestedColor || colors[0] || undefined,
    mockupUrl: allMockups[0] || product.mockupUrl || "",
    // Don't duplicate every mockup into galleryUrls (Firestore 1MB limit).
    galleryUrls: undefined,
  };
}
