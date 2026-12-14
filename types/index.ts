export type OrderStatus =
  | "draft"
  | "quote_sent"
  | "awaiting_approval"
  | "approved"
  | "in_production"
  | "ready_to_ship"
  | "shipped"
  | "ready_to_invoice"
  | "invoice_sent"
  | "completed";

export type TaskStatus = "pending" | "in_progress" | "blocked" | "done";

/** Built-in decoration methods with first-class workflow support */
export type BuiltInDecorationType =
  | "screen_print"
  | "embroidery"
  | "dtf"
  | "vinyl"
  | "finishing"
  | "subcontract";

/** Lifecycle for work sent to an outside vendor (patches, specialty sew, etc.). */
export type SubcontractStatus =
  | "planned"
  | "awaiting_blanks"
  | "ready_to_send"
  | "at_vendor"
  | "partial_return"
  | "returned"
  | "complete";

export interface SubcontractDetails {
  vendorName?: string;
  poNumber?: string;
  /** What the vendor is doing — e.g. "Sew-on patches" */
  workDescription?: string;
  expectedQty?: number;
  sentQty?: number;
  sentAt?: string | null;
  expectedReturnAt?: string | null;
  returnedQty?: number;
  returnedAt?: string | null;
  /** Derived or manually set status for the send/return loop */
  status?: SubcontractStatus;
  notes?: string;
}

/**
 * Decoration method key — built-in values, or a shop-configured custom type
 * from Settings → Decoration locations.
 */
export type DecorationType = BuiltInDecorationType | (string & {});

export type DocumentType = "quote" | "sales_order" | "invoice";

/** Billing address on a customer account (street / suite / city / state / ZIP). */
export type CustomerBillingAddress = {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
};

export interface Customer {
  id: string;
  /**
   * Shop-facing account number shown on estimates (e.g. "1000").
   * Auto-assigned on create; legacy accounts can generate one from the customer page.
   */
  customerNumber?: string | null;
  company: string;
  email: string;
  phone: string;
  /**
   * Structured billing address. May be a legacy free-form string from an
   * earlier iteration — prefer object shape going forward.
   */
  billingAddress?: CustomerBillingAddress | string;
  city: string;
  state: string;
  postalCode?: string;
  totalOrders: number;
  lifetimeValue: number;
  /** Staff-only notes about this account (legacy freeform) */
  notes?: string;
  /** Structured internal notes — use priority "warning" for order alerts */
  accountNotes?: CustomerNote[];
  /** Contact first name */
  firstName?: string;
  /** Contact last name */
  lastName?: string;
  /** Full contact name (first + last, or legacy single field) */
  name: string;
  /** @deprecated Legacy account manager field — use firstName/lastName for contacts */
  accountOwner?: string;
  /** When this customer was first added */
  customerSince?: string;
  /** Customer/brand logo — https URL or inline data URL (under 400 KB) */
  logoUrl?: string;
  /** Production accent color key (blue, violet, emerald, etc.) — auto-assigned when unset */
  accentColorKey?: string;
  /** Public website used to pull a brand kit. https URL. */
  website?: string;
  /** Logos, fonts, and colors read from the public website. */
  brandKit?: import("@/lib/brand-kit").CustomerBrandKit | null;
  /** Soft-archived from active lists — admins can restore */
  archived?: boolean;
  archivedAt?: string;
  archivedBy?: string;
  /** Saved ship-to addresses for split shipments */
  shippingLocations?: CustomerShippingLocation[];
  /**
   * Carrier accounts the customer provides for third-party / collect billing.
   * Default account is copied onto new orders and remains editable per order.
   */
  thirdPartyShippingAccounts?: ThirdPartyShippingAccount[];
  /** Additional people at this company (estimators, POs, A/P, etc.) */
  contacts?: CustomerContact[];
  /** End businesses / accounts under a broker or contractor parent */
  subCustomers?: SubCustomer[];
  /** Account-specific pricing shared with the customer in their portal */
  negotiatedPricing?: CustomerNegotiatedPricing;
  /** Staff-visible audit trail for profile, pricing, and location changes */
  activity?: CustomerActivityEvent[];
  /** Default sales rep for new orders on this account */
  salesRepId?: string;
  salesRepName?: string;
  /**
   * Payment terms for invoices (e.g. Net 30).
   * `paymentTermsDays` drives due dates; label is what staff see.
   */
  paymentTermsDays?: number | null;
  paymentTermsLabel?: string | null;
  /** When true, tax is not applied to this account's orders */
  taxExempt?: boolean;
  /** Resale / exemption certificate number on file */
  taxExemptNumber?: string;
  /** Uploaded exemption certificates and related tax documents */
  taxDocuments?: CustomerTaxDocument[];
  /** General supporting documents on the account (contracts, art briefs, etc.) */
  files?: CustomerFile[];
}

/** Internal staff note on a customer account. */
export type CustomerNotePriority = "normal" | "high" | "warning";

export type CustomerNote = {
  id: string;
  content: string;
  priority: CustomerNotePriority;
  createdAt: string;
  updatedAt: string;
  author?: string;
};

/** Certificate or supporting tax document stored on a customer account. */
export type CustomerTaxDocument = {
  id: string;
  name: string;
  kind: "sales_certificate" | "supporting";
  uploadedBy: string;
  uploadedAt: string;
  downloadUrl?: string;
  storagePath?: string;
  storageBucket?: string;
  previewUrl?: string;
  previewPath?: string;
  contentType?: string;
  /** Small images may be stored inline instead of Cloud Storage */
  dataUrl?: string;
};

/** General customer file (supporting docs beyond tax certificates). */
export type CustomerFile = {
  id: string;
  name: string;
  kind: "supporting" | "other";
  uploadedBy: string;
  uploadedAt: string;
  downloadUrl?: string;
  storagePath?: string;
  storageBucket?: string;
  previewUrl?: string;
  previewPath?: string;
  contentType?: string;
  dataUrl?: string;
  size?: number;
};

export type CustomerActivityType =
  | "created"
  | "updated"
  | "archived"
  | "restored"
  | "note"
  | "branding_updated"
  | "portal_updated"
  | "shipping_location_added"
  | "shipping_location_updated"
  | "shipping_location_removed"
  | "third_party_shipping_added"
  | "third_party_shipping_updated"
  | "third_party_shipping_removed"
  | "contact_added"
  | "contact_updated"
  | "contact_removed"
  | "tax_exemption_updated"
  | "tax_document_uploaded"
  | "tax_document_removed"
  | "file_uploaded"
  | "file_removed"
  | "pricing_note_updated"
  | "pricing_sheet_added"
  | "pricing_sheet_updated"
  | "pricing_sheet_removed"
  | "sub_customer_added"
  | "sub_customer_updated"
  | "sub_customer_removed";

export interface CustomerActivityEvent {
  id: string;
  type: CustomerActivityType;
  title: string;
  detail?: string;
  timestamp: string;
  author?: string;
}

export type CustomerNegotiatedPricingItem = {
  id: string;
  label: string;
  decoration?: string;
  detail?: string;
  unitPrice?: number;
  minQty?: number;
};

export type CustomerContractFeeKind =
  | "setup"
  | "additional_location"
  | "custom";

export type CustomerContractFeeChargeMode =
  | "per_order"
  | "per_location"
  | "per_piece";

export type CustomerContractFeeTier = {
  minQty: number;
  amount: number;
};

/** Contract fee on a customer rate sheet — setup, extra locations, etc. */
export type CustomerContractFee = {
  id: string;
  kind: CustomerContractFeeKind;
  label: string;
  amount: number;
  chargeMode: CustomerContractFeeChargeMode;
  /** Locations bundled in decoration base rate (additional_location only) */
  includedLocations?: number;
  /** Tiered unit price by order piece count (additional_location only) */
  quantityTiers?: CustomerContractFeeTier[];
  enabled: boolean;
  notes?: string;
};

/** One negotiated pricing matrix for a customer account */
export type CustomerNegotiatedRateSheet = {
  id: string;
  name: string;
  notes?: string;
  isDefault?: boolean;
  enabled: boolean;
  methods: import("@/lib/shop-settings").PricingMethod[];
  /** Setup, additional location, and other contract fees for this sheet */
  contractFees?: CustomerContractFee[];
  createdAt?: string;
  updatedAt?: string;
};

/**
 * Order-scoped rate sheet override — does not change shop or customer sheets.
 * Decoration methods are stored at base rates; `decorationRateAdjustPercent`
 * is applied when resolving pricing.
 */
export type OrderOneTimeRateSheet = {
  id: "one-time";
  name: string;
  baseSheetId?: string | null;
  baseSheetName?: string | null;
  blankMarkupPercent: number;
  /** Percent adjustment vs base decoration unit prices (e.g. 10 = +10%). */
  decorationRateAdjustPercent?: number;
  methods: import("@/lib/shop-settings").PricingMethod[];
  contractFees?: CustomerContractFee[];
  createdAt?: string;
  updatedAt?: string;
};

/** Categorized fee line on an order estimate */
export type OrderEstimateFeeCategory =
  | "setup"
  | "decoration"
  | "finishing"
  | "other";

/** Manual or auto-applied fee line on an order estimate */
export type OrderEstimateAdjustment = {
  id: string;
  label: string;
  detail?: string;
  qty: number;
  unitPrice: number;
  source: "auto" | "manual";
  category: OrderEstimateFeeCategory;
  contractFeeId?: string;
};

/**
 * Payment / processing surcharge on an estimate (e.g. 3% card fee).
 * Applied after garments, decoration, and other fees — before tax.
 */
export type OrderPaymentSurcharge = {
  enabled: boolean;
  /** Percent of pre-surcharge subtotal (3 = 3%) */
  percent: number;
  label: string;
  /**
   * When set, uses this fixed dollar amount instead of percent × base.
   * Cleared when staff recalculates after order changes.
   */
  amountOverride?: number | null;
  updatedAt?: string;
};

export type CustomerNegotiatedPricing = {
  summary?: string;
  updatedAt?: string;
  /** Full pricing matrices negotiated for this account */
  rateSheets?: CustomerNegotiatedRateSheet[];
  /** Legacy flat-rate items (portal fallback) */
  items?: CustomerNegotiatedPricingItem[];
};

export interface ShippingAddress {
  label?: string;
  attention?: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
}

export interface CustomerShippingLocation extends ShippingAddress {
  id: string;
  isDefault?: boolean;
}

/** Carrier used for third-party / collect freight billing */
export type ThirdPartyShippingCarrier =
  | "ups"
  | "fedex"
  | "dhl"
  | "usps"
  | "other";

/** Who is billed on the carrier label */
export type ThirdPartyBillingType = "third_party" | "collect" | "consignee";

/**
 * Customer-book carrier account for third-party shipping.
 * Account # + billing ZIP are required by UPS/FedEx for 3rd-party billing.
 */
export interface ThirdPartyShippingAccount {
  id: string;
  /** Short name for staff (e.g. “Acme UPS collect”) */
  label?: string;
  carrier: ThirdPartyShippingCarrier;
  /** When carrier is `other`, the free-text carrier name */
  carrierOther?: string;
  accountNumber: string;
  /** Billing ZIP/postal required to validate the carrier account */
  billingPostalCode: string;
  billingCountry?: string;
  /** Name on the carrier account */
  accountName?: string;
  billingType?: ThirdPartyBillingType;
  notes?: string;
  isDefault?: boolean;
}

/**
 * Order-level snapshot of third-party shipping billing.
 * Copied from the customer default on create; editable per order.
 */
export interface OrderThirdPartyShippingAccount {
  /** Customer book entry this was copied from (if any) */
  customerAccountId?: string | null;
  label?: string;
  carrier: ThirdPartyShippingCarrier;
  /** When carrier is `other`, the free-text carrier name */
  carrierOther?: string;
  accountNumber: string;
  billingPostalCode: string;
  billingCountry?: string;
  accountName?: string;
  billingType?: ThirdPartyBillingType;
  notes?: string;
}

/** Account billing profile option in order Bill To select. */
export const ORDER_BILL_TO_ACCOUNT = "account_billing";

/**
 * Bill-to / ship-to selection on an order.
 * `locationId` is `account_billing`, a customer shipping location id, or omitted when cleared.
 * `address` is a snapshot used for documents when the book entry changes later.
 */
export type OrderAddressSelection = {
  locationId?: string | null;
  address?: ShippingAddress | null;
};

/** A person at a customer company who can be attached to estimates/invoices. */
export interface CustomerContact {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  department?: string;
  position?: string;
  createdAt?: string;
  updatedAt?: string;
}

/** An end business or brand managed under a broker/contractor customer account. */
export interface SubCustomer {
  id: string;
  /** Business or brand name shown on orders */
  name: string;
  contactName?: string;
  email?: string;
  phone?: string;
  notes?: string;
  /** When true, this account may use the parent customer's ship-to locations */
  warehousesAtParent?: boolean;
  shippingLocations?: CustomerShippingLocation[];
  createdAt?: string;
  updatedAt?: string;
}

export interface SizeBreakdown {
  size: string;
  quantity: number;
}

export type LineItemSupplier = "ssActivewear" | "sanMar";

export interface LineItem {
  id: string;
  productName: string;
  brand: string;
  color: string;
  sizes: SizeBreakdown[];
  unitCost: number;
  /**
   * Editable garment description for this order (estimate / PO label).
   * When unset, falls back to brand + productName.
   */
  description?: string;
  /** Markup % over shop blank cost — defaults from shop settings when unset */
  markupPercent?: number;
  /** Customer-facing unit price; overrides markup-derived price when set */
  customerUnitPrice?: number;
  /**
   * Who supplies this blank. When unset, falls back to
   * `order.materials.blankSource` so mixed shop + customer lines can coexist.
   */
  blankSource?: BlankSource;
  /** Staff note on this blank — damages, reorder reason, etc. */
  notes?: string;
  /** Catalog keys for editing blank garments on the order */
  productKey?: string;
  colorKey?: string;
  /** Supplier catalog when blank was added from an integration */
  supplier?: LineItemSupplier;
  supplierPartNumber?: string;
  supplierStyleId?: number | string | null;
  /** Optional blank product image for design mockups */
  imageUrl?: string;
  /** Hex from supplier colorway when available */
  colorHex?: string;
}

export type ImprintLocationKey = string;

export interface RevisionNote {
  id: string;
  content: string;
  author: string;
  role?: "staff" | "customer";
  timestamp: string;
  kind?: "revision_request" | "comment";
}

export interface ProofSlide {
  id: string;
  previewUrl?: string;
  /** e.g. "Front mockup", "Logo file" */
  label?: string;
  sortOrder: number;
  uploadedAt: string;
  uploadedBy?: string;
}

export interface ArtworkFile {
  id: string;
  name: string;
  version: number;
  /**
   * Proof pipeline:
   * - pending: drafting / not yet with art (legacy open proofs also use this)
   * - with_art: submitted to the artwork department
   * - art_ready: art complete — sent back to the team for review before customer send
   * - approved / revision_requested: customer sign-off states
   */
  status:
    | "pending"
    | "with_art"
    | "art_ready"
    | "approved"
    | "revision_requested";
  uploadedAt: string;
  uploadedBy?: string;
  /** Short label for mockup preview, e.g. dimensions and colors */
  mockupLabel?: string;
  kind?: OrderFileKind;
  /** Inline image preview for PNG/JPG uploads (metadata-only storage today) */
  previewUrl?: string;
  /** Ordered images for the current proof (logo, mockup, detail shots, etc.) */
  proofSlides?: ProofSlide[];
  /** Previous versions of this imprint artwork */
  history?: ArtworkVersion[];
  /** Customer or staff notes tied to this proof (revision requests, follow-ups) */
  revisionNotes?: RevisionNote[];
  /** Assigned artwork artist (staff user id) */
  artAssigneeId?: string;
  artAssigneeName?: string;
  artSubmittedAt?: string;
  artCompletedAt?: string;
  /** When art should be finished (ISO date `YYYY-MM-DD` or full ISO). */
  artDueAt?: string;
}

export interface ArtworkVersion {
  id: string;
  name: string;
  version: number;
  uploadedAt: string;
  uploadedBy: string;
  mockupLabel?: string;
  previewUrl?: string;
  proofSlides?: ProofSlide[];
}

export type OrderFileKind =
  | "mockup"
  | "production_art"
  | "separation"
  | "embroidery_file"
  | "embroidery_sewout"
  | "purchase_order"
  | "invoice"
  | "quote"
  | "packing_list"
  | "customer_supplied"
  | "internal"
  | "tech_pack"
  | "other";

export type GarmentReceiveStatus = "waiting" | "partial" | "received";

export type MaterialReceiveStatus = GarmentReceiveStatus;

export type OrderMaterialKind =
  | "garments"
  | "dtf_transfers"
  | "screen_setup"
  | "ink_prep"
  | "screen_supplies"
  | "supplies"
  | "subcontract_return";

export interface OrderMaterialLine {
  id: string;
  kind: OrderMaterialKind;
  label: string;
  expectedQty: number;
  receivedQty: number;
  status: MaterialReceiveStatus;
  vendor?: string;
  poNumber?: string;
  eta?: string;
  /** Target date for prep work (screen burn, ink mix) — staff-set, soft deadline */
  prepDueAt?: string;
  notes?: string;
  /** Ink prep — imprint ink row ids marked mixed and staged */
  preppedInkColorIds?: string[];
  /** Production jobs that depend on this material line */
  linkedJobIds?: string[];
  /** Garment receiving — ties back to order line item + size */
  lineItemId?: string;
  size?: string;
  productName?: string;
  brand?: string;
  color?: string;
  /** DTF receiving — ties back to production event */
  jobId?: string;
  imprintId?: string;
  updatedAt?: string;
  /** Staff member who last received qty for this line */
  receivedBy?: string;
  /** When qty was last received or updated on the floor */
  receivedAt?: string;
}

export type BlankSource = "shop_orders" | "customer_supplies";

export interface OrderMaterials {
  lines: OrderMaterialLine[];
  /** Who orders blank garments — shop PO or customer ships their own */
  blankSource?: BlankSource;
  /**
   * Short callout pinned at the top of the Receiving tab for the floor team
   * (e.g. “Watch for short Mediums — vendor reshipping Thursday”).
   */
  receivingCallout?: string | null;
  updatedAt?: string;
}

/** Per size row of finished goods after production */
export type ProducedGoodsLineStatus = "pending" | "recorded";

export interface OrderProducedGoodsLine {
  id: string;
  lineItemId: string;
  size: string;
  productName?: string;
  brand?: string;
  color?: string;
  orderedQty: number;
  producedQty: number;
  status: ProducedGoodsLineStatus;
  notes?: string;
  updatedAt?: string;
  recordedBy?: string;
  recordedAt?: string;
}

export interface OrderProducedGoods {
  lines: OrderProducedGoodsLine[];
  notes?: string;
  updatedAt?: string;
  confirmedAt?: string;
  confirmedBy?: string;
}

/** In-app invoice send / snapshot metadata (separate from QuickBooks) */
export interface OrderInvoiceMeta {
  sentAt?: string;
  sentTo?: string;
  lastPreviewedAt?: string;
  /**
   * Payment due date (YYYY-MM-DD). When unset, document filters fall back
   * to the order in-hands date for statement-style "due by" queries.
   */
  dueDate?: string;
  /** Staff notes printed on the customer invoice PDF */
  customerNotes?: string | null;
  /** Totals captured when the invoice was last sent */
  subtotal?: number;
  tax?: number;
  total?: number;
  /** Stripe Checkout URL for the open balance (cleared after payment) */
  payUrl?: string | null;
  stripeCheckoutSessionId?: string | null;
  stripePaymentIntentId?: string | null;
  stripeAccountId?: string | null;
  stripeCheckoutCreatedAt?: string | null;
  stripeAmountDue?: number | null;
  stripePaidAt?: string | null;
  stripePaidAmount?: number | null;
}

/** @deprecated Prefer order.materials — kept for backward compatibility */
export interface OrderGarments {
  status: GarmentReceiveStatus;
  expectedCount: number;
  receivedCount: number;
  updatedAt?: string;
}

export interface OrderFile {
  id: string;
  name: string;
  /** Primary category — kept in sync with kinds[0] for older clients. */
  kind: OrderFileKind;
  /** One or more categories this file belongs to. */
  kinds?: OrderFileKind[];
  uploadedAt: string;
  uploadedBy: string;
  /** Web-friendly preview image URL (e.g. PNG rendered from a TIFF). */
  previewUrl?: string;
  /** Cloud Storage download URL for the full file (large files live here). */
  downloadUrl?: string;
  /** Object path within the storage bucket, for future deletion/management. */
  storagePath?: string;
  /** Object path of the generated preview image, for cleanup on delete. */
  previewPath?: string;
  storageBucket?: string;
  jobId?: string;
  imprintId?: string;
  notes?: string;
}

export interface InternalNote {
  id: string;
  author: string;
  content: string;
  timestamp: string;
  /**
   * Optional department this note is aimed at (e.g. receiving).
   * When set, that team sees it as a popup when they open the app.
   */
  targetDepartment?: import("@/lib/departments").DepartmentSlug | null;
  /** Staff user IDs who dismissed the department popup for this note. */
  acknowledgedBy?: string[];
}

export type OrderActivityType =
  | "artwork_uploaded"
  | "artwork_approved"
  | "artwork_revision"
  | "estimate_approved"
  | "scheduled"
  | "message"
  | "payment"
  | "note"
  | "status"
  | "file_uploaded"
  | "file_updated"
  | "file_deleted"
  | "proof_sent"
  | "ink_updated"
  | "review_sent";

export interface OrderActivityEvent {
  id: string;
  type: OrderActivityType;
  title: string;
  detail?: string;
  timestamp: string;
  author?: string;
  /**
   * Timeline divider — e.g. request → order conversion.
   * Rendered as a full-width break, not a normal row.
   */
  milestone?: boolean;
  /** Origin phase for inherited request history on an order. */
  phase?: "request" | "conversion" | "order";
}

/** Squeegee durometer / type on press — presets plus shop-specific custom values */
export type InkSqueegeeType = string;

/** One ink stroke / flash on press for screen print imprints */
export interface ImprintInkColor {
  id: string;
  /** Ink name on press, e.g. "Dyno Base", "White", "Flash" */
  name: string;
  /** Pantone or PMS code, e.g. "289 C" */
  pmsCode?: string;
  mesh?: number;
  squeegee?: InkSqueegeeType;
  /** DTF transfer peel type — cold peel, hot peel, etc. */
  transferType?: string;
  /** Flash cure stroke — not a printed color */
  isFlash?: boolean;
}

/** Thread / color line on an embroidery location. */
export type EmbroideryThreadLine = {
  id: string;
  /** Thread color name or number */
  color?: string;
  /** Manufacturer thread code */
  mfgCode?: string;
};

/** Freeform embroidery production line (puff, stop, letter height, etc.). */
export type EmbroideryExtraLine = {
  id: string;
  /** e.g. "2mm puff", "3mm puff", "Stop" */
  text?: string;
};

export interface ImprintProductionNotes {
  colors?: string;
  dimensions?: string;
  instructions?: string;
  /** Placement relative to garment, e.g. "3\" below collar" */
  placement?: string;
  /** Primary ink system for this location */
  inkType?: string;
  /** Screen frame size preset id from shop settings */
  screenSizeId?: string;
  /** DTF imprint area preset id from shop settings */
  dtfImprintAreaId?: string;
  colorCount?: number;
  flashCount?: number;
  /** Embroidery stitch count (e.g. 8500) */
  stitchCount?: string;
  /** Embroidery hoop size preset id from shop settings */
  embroideryHoopSizeId?: string;
  /** Embroidery backing type */
  embroideryBackingType?: string;
  /** Thread colors / MFG codes for this embroidery location */
  embroideryThreads?: EmbroideryThreadLine[];
  /** Puff, stops, letter heights, and other embroidery notes */
  embroideryExtras?: EmbroideryExtraLine[];
  /** Heat transfer / vinyl press temperature */
  applicationTemp?: string;
  /** Heat transfer / vinyl application instructions */
  applicationNotes?: string;
}

export type PrepCheckpointStatus =
  | "not_needed"
  | "pending"
  | "in_progress"
  | "done";

/** Staff-set workflow status for a production event (imprint) */
export type ProductionEventWorkflowStatus =
  | "needs_attention"
  | "in_progress"
  | "blocked"
  | "completed";

export interface ProductionEventCheckpoints {
  artwork?: PrepCheckpointStatus;
  materials?: PrepCheckpointStatus;
  /** Screens, digitizing, machine setup, etc. */
  prep?: PrepCheckpointStatus;
}

export interface ProductionEventWorkflow {
  /** Manual override — floor run state still wins when active */
  status?: ProductionEventWorkflowStatus;
  assignee?: string;
  blockedReason?: string;
  onHold?: boolean;
  checkpoints?: ProductionEventCheckpoints;
}

/** Normalized art transform on a blank mockup canvas (0–1 relative coords). */
export interface DesignMockupTransform {
  /** Center X of artwork box as fraction of canvas width */
  x: number;
  /** Center Y of artwork box as fraction of canvas height */
  y: number;
  /** Artwork width as fraction of canvas width */
  scale: number;
  rotation?: number;
}

/**
 * How the design stage is filled:
 * - garment — vendor / blank photo (chest, back, etc.)
 * - color — solid backdrop matching the blank color (neck labels, tags)
 */
export type DesignMockupStageMode = "garment" | "color";

/** One artwork overlay on a design mockup (stack order = paint order). */
export interface DesignMockupArtLayer {
  id: string;
  url: string;
  cleanUrl?: string;
  backgroundRemoved?: boolean;
  transform: DesignMockupTransform;
  label?: string;
}

/** Staff-composed garment mockup for a decoration location / event. */
export interface OrderDesignMockup {
  id: string;
  lineItemId?: string;
  /**
   * Fingerprint of the blank garment (color/model/image) when this mockup
   * was saved — used to detect stale blanks after Blanks tab edits.
   */
  garmentKey?: string;
  /** garment photo vs solid color backdrop */
  stageMode?: DesignMockupStageMode;
  /** Which vendor blank photo to use — front or back */
  blankView?: "front" | "back";
  blankImageUrl?: string;
  /** Optional alternate garment photos so studio can switch Front/Back views. */
  blankImageFrontUrl?: string;
  blankImageBackUrl?: string;
  /** Hex color overlay when blank photo lacks this colorway */
  blankColorHex?: string;
  /** Preferred multi-layer artwork stack (bottom → top). */
  artLayers?: DesignMockupArtLayer[];
  /** Legacy / primary artwork — kept in sync with the top art layer. */
  artworkUrl?: string;
  /** Artwork with background removed (transparent PNG data URL or storage URL) */
  artworkCleanUrl?: string;
  backgroundRemoved?: boolean;
  placementPresetId?: string;
  locationKey?: ImprintLocationKey;
  transform: DesignMockupTransform;
  /** Suggested print width in inches (studio + proof). */
  printWidthIn?: number;
  /** Suggested print height in inches (locked to art aspect when set from width). */
  printHeightIn?: number;
  /** Distance below collar / neckline in inches. */
  offsetBelowCollarIn?: number;
  /** Shop / customer-facing notes baked into proof sheets. */
  productionNotes?: string;
  /** Flattened mockup preview ready for proofs */
  composedPreviewUrl?: string;
  updatedAt: string;
  updatedBy?: string;
}

/** One decoration spot on the garment — each has its own mockup and specs */
export interface JobImprint {
  id: string;
  locationKey: ImprintLocationKey;
  /** Display label, e.g. "Front left chest" */
  label: string;
  /**
   * Optional custom proof name (legacy — prefer designCode for identifiers).
   * When set, used as the primary display name.
   */
  customLabel?: string;
  /**
   * Per-artwork design code (e.g. DC-1063-FLC). The order can also have a
   * job-level designCode — this is the code for this decoration location.
   */
  designCode?: string | null;
  decoration: DecorationType;
  artwork: ArtworkFile;
  notes?: ImprintProductionNotes;
  /** Screen print ink strokes with Pantone codes for the floor */
  inkColors?: ImprintInkColor[];
  /** Link to a saved design in the library for reorder */
  libraryDesignId?: string;
  /**
   * Reused / previously approved design — skip art department by default
   * and show an “Old design” tag on Proofs.
   */
  isLegacy?: boolean;
  /** Per-event workflow — prep, assignment, and status overrides */
  workflow?: ProductionEventWorkflow;
  /** Composed blank + artwork mockup from the Design tab */
  designMockup?: OrderDesignMockup;
  /**
   * Outside vendor work for this event — blanks leave the shop, return finished.
   * Present when decoration is subcontract (or job.kind is subcontract).
   */
  subcontract?: SubcontractDetails;
}

export interface Task {
  id: string;
  title: string;
  department: string;
  assignee: string;
  status: TaskStatus;
  dueDate: string;
  orderId: string;
  orderNumber: string;
  /** Order-level custom name for display (SO-123 — label) */
  orderCustomLabel?: string;
  customerId?: string;
  customerName: string;
  /** Current workflow phase when this row mirrors a production event */
  phase?: string;
  /** Links board cards to imprint workflow (Tasks screen, event sheet) */
  productionEvent?: {
    jobId: string;
    imprintId: string;
  };
}

/**
 * Which blank (and optionally which sizes) a decoration event runs on.
 * Omit `sizes` (or leave empty) to include every size on that blank.
 */
export interface JobBlankAssignment {
  lineItemId: string;
  sizes?: string[];
}

/** Decoration work package — one production event on the order (may include multiple imprint locations) */
export interface Job {
  id: string;
  name: string;
  /**
   * Blanks linked to this decoration. Empty / omitted = all blanks.
   * Derived from `blankAssignments` when size-level mapping is used.
   */
  lineItemIds?: string[];
  /**
   * Per-blank (and optional per-size) decoration mapping.
   * When set, preferred over `lineItemIds` alone for piece counts / matrix tiers.
   */
  blankAssignments?: JobBlankAssignment[];
  imprints: JobImprint[];
  tasks: Task[];
  /** Finishing steps like bagging don't need garment decoration specs */
  kind?: "decoration" | "finishing" | "subcontract";
  /** Links to shop finishing step preset for priced bagging/labeling/etc. */
  finishingStepId?: string;
  /** Links to shop subcontract service preset (Settings → Subcontracting). */
  subcontractServiceId?: string;
}

export interface ShipmentAllocation {
  lineItemId: string;
  sizes: SizeBreakdown[];
}

export interface Shipment {
  id: string;
  label?: string;
  method: string;
  methodKey?: string;
  trackingNumber?: string;
  status:
    | "pending"
    | "labeled"
    | "in_transit"
    | "delivered"
    | "picked_up";
  /** Display label — kept for legacy rows and quick lists */
  destination: string;
  address?: ShippingAddress;
  /** Customer profile location used for this shipment */
  customerLocationId?: string;
  handlingNotes?: string;
  handlingCost?: number;
  /** Which blanks/garments ship in this package */
  allocations?: ShipmentAllocation[];
}

export interface OrderShippingSettings {
  instructions?: string;
  defaultMethodKey?: string;
  /**
   * Third-party / collect carrier billing for this order.
   * `null` = shop pays (no 3rd party). Omitted until first save may fall
   * back to the customer’s default account in the UI.
   */
  thirdPartyAccount?: OrderThirdPartyShippingAccount | null;
  updatedAt?: string;
}

export interface Message {
  id: string;
  author: string;
  role: "staff" | "customer";
  content: string;
  timestamp: string;
  /** When set, this message belongs to a specific proof location. */
  jobId?: string;
  imprintId?: string;
}

export interface OrderProductionRunMember {
  orderId: string;
  orderNumber: string;
  customLabel?: string;
  quantity: number;
}

/** One decoration / finishing event participating in a ganged press run. */
export interface OrderProductionRunEventMember {
  orderId: string;
  orderNumber: string;
  customLabel?: string;
  jobId: string;
  jobName: string;
  imprintId: string;
  imprintLabel: string;
  locationKey: string;
  decoration: string;
  quantity: number;
}

/**
 * Events from one or more orders that should run together on press
 * (e.g. left chest on SO-1 + left chest on SO-2).
 */
export interface OrderProductionRunEventGang {
  id: string;
  members: OrderProductionRunEventMember[];
  combinedQuantity: number;
}

export interface OrderProductionRun {
  id: string;
  members: OrderProductionRunMember[];
  combinedQuantity: number;
  /** Event-level gangs; when present, members are derived from these. */
  eventGangs?: OrderProductionRunEventGang[];
  updatedAt: string;
}

export interface Order {
  id: string;
  number: string;
  type: DocumentType;
  status: OrderStatus;
  customerId: string;
  customerName: string;
  company: string;
  /** End business under the billing customer (brokers / contractors) */
  subCustomerId?: string;
  subCustomerName?: string;
  createdAt: string;
  /**
   * Editable business order date (yyyy-MM-dd). Falls back to createdAt date
   * when unset (legacy orders).
   */
  orderDate?: string | null;
  /** Target ship date (yyyy-MM-dd). */
  shipDate?: string | null;
  /** Customer in-hands / due date (yyyy-MM-dd). */
  inHandsDate: string;
  subtotal: number;
  tax: number;
  total: number;
  paid: number;
  balance: number;
  /** Set false for tax-exempt orders; otherwise the shop rate applies. */
  taxEnabled?: boolean;
  /** Optional order-specific tax rate (decimal; e.g. 0.0825 for 8.25%). */
  taxRate?: number;
  rush: boolean;
  /** Customer approved the estimate / quote */
  quoteApproved?: boolean;
  quoteApprovedAt?: string;
  /** Customer or staff revision notes tied to the estimate */
  estimateRevisionNotes?: RevisionNote[];
  proofsSentAt?: string;
  customerReview?: {
    issuedAt: string;
    expiresAt: string;
    iteration: number;
  };
  /** Blank garments for the whole order — one status for every event */
  garments?: OrderGarments;
  /** Garments, DTF transfers, and other inbound materials */
  materials?: OrderMaterials;
  /** Finished piece counts after production (may differ from ordered) */
  producedGoods?: OrderProducedGoods;
  lineItems: LineItem[];
  jobs: Job[];
  shipments: Shipment[];
  /** Order-level shipping notes and defaults */
  shipping?: OrderShippingSettings;
  messages: Message[];
  /** Order-level files not tied to a specific imprint */
  files?: OrderFile[];
  /** Staff-only notes — never shown in customer portal */
  internalNotes?: InternalNote[];
  /** Chronological order history for the activity feed */
  activity?: OrderActivityEvent[];
  /** Soft-deleted from active lists — admins can restore */
  archived?: boolean;
  archivedAt?: string;
  archivedBy?: string;
  /** Rate sheet for this order — `"shop"` uses shop matrix; `"one-time"` uses estimateOneTimeRateSheet; omit = customer default */
  selectedRateSheetId?: string | null;
  /** Order-only pricing override when selectedRateSheetId is `"one-time"` */
  estimateOneTimeRateSheet?: OrderOneTimeRateSheet | null;
  /** Staff note explaining estimate/pricing decisions — not shown to customers */
  estimateStaffNote?: string | null;
  /** One-off or auto contract fee lines on the estimate */
  estimateAdjustments?: OrderEstimateAdjustment[];
  /**
   * Optional card / processing surcharge on the estimate (typically ~3%).
   * Recalculates from order subtotal unless a locked override amount is set.
   */
  paymentSurcharge?: OrderPaymentSurcharge | null;
  /** Contract fee ids excluded from this order. Unset = all fees deselected (opt-in). */
  excludedContractFeeIds?: string[];
  /** Optional shop label shown after order number, e.g. "CUSTOM NAME" */
  customLabel?: string;
  /** Customer purchase order number / reference */
  customerPoNumber?: string | null;
  /** Origin channel — client storefront checkouts use "client_store" */
  source?: "client_store";
  clientStoreId?: string;
  clientStoreName?: string;
  clientStoreSubmissionId?: string;
  clientStoreShopperName?: string;
  /** Assigned sales rep — receives order notifications */
  salesRepId?: string;
  salesRepName?: string;
  /**
   * Shop design / job code for this order's artwork package
   * (shown in Designs and art summary).
   */
  designCode?: string | null;
  /** Invoice / estimate bill-to address selection */
  billTo?: OrderAddressSelection | null;
  /** Default ship-to address for this order (fulfillment can still split) */
  shipTo?: OrderAddressSelection | null;
  /**
   * Snapshot of customer payment terms at order create (or later override).
   * Used for invoice due dates and QuickBooks DueDate.
   */
  paymentTermsDays?: number | null;
  paymentTermsLabel?: string | null;
  /** Orders produced together; combined qty selects the shared pricing tier. */
  productionRun?: OrderProductionRun;
  /** In-app invoice (PDF) metadata — QuickBooks remains optional separately */
  invoice?: OrderInvoiceMeta;
  /** QuickBooks Online sync metadata for this order */
  quickbooks?: OrderQuickBooksSync;
}

/** Last known QuickBooks sync state for an order */
export interface OrderQuickBooksSync {
  realmId?: string;
  companyName?: string;
  customerId?: string;
  estimateId?: string;
  estimateDocNumber?: string;
  invoiceId?: string;
  invoiceDocNumber?: string;
  /** Online payment URL from QuickBooks InvoiceLink */
  invoicePaymentUrl?: string | null;
  invoicePaymentUrlAt?: string | null;
  lastSyncedAt?: string;
  lastDocType?: "estimate" | "invoice";
  lastError?: string | null;
}

/** Reusable decoration spec saved from an order imprint */
export interface SavedDesign {
  id: string;
  name: string;
  /** Shop-facing design / job code (e.g. DC-1063) for lookup in Designs. */
  designCode?: string | null;
  customerId?: string;
  customerName?: string;
  company?: string;
  decoration: DecorationType;
  locationKey: ImprintLocationKey;
  locationLabel: string;
  /**
   * Multi-location Design Studio package. When present, each entry is a
   * decoration spot with its own mockup. Top-level locationKey / designMockup
   * stay in sync with the primary (usually first) location for legacy UIs.
   */
  locations?: SavedDesignLocation[];
  /** Snapshot of order.customLabel when synced from an order */
  sourceOrderCustomLabel?: string;
  /** Snapshot of imprint.customLabel (proof custom name) when synced */
  imprintCustomLabel?: string;
  artwork: ArtworkFile;
  inkColors?: ImprintInkColor[];
  notes?: ImprintProductionNotes;
  pmsCodes?: string[];
  tags?: string[];
  /** Composed blank + artwork mockup from Design Studio (when available). */
  designMockup?: OrderDesignMockup;
  sourceOrderId?: string;
  sourceOrderNumber?: string;
  sourceJobId?: string;
  sourceImprintId?: string;
  createdAt: string;
  updatedAt?: string;
  lastUsedAt?: string;
  archived?: boolean;
  archivedAt?: string;
  archivedBy?: string;
  archivedWithOrderId?: string;
  activity?: DesignActivityEvent[];
  versions?: DesignVersionSnapshot[];
}

/** One decoration location on a standalone Design Studio design. */
export interface SavedDesignLocation {
  id: string;
  locationKey: ImprintLocationKey;
  locationLabel: string;
  designMockup?: OrderDesignMockup;
}

export type DesignActivityType =
  | "ink_updated"
  | "specs_updated"
  | "artwork_uploaded"
  | "mockup_updated"
  | "version_restored"
  | "note";

export interface DesignActivityEvent {
  id: string;
  type: DesignActivityType;
  title: string;
  detail?: string;
  timestamp: string;
  author?: string;
  source?: "library" | "order" | "system" | "studio";
  versionId?: string;
}

export interface DesignVersionSnapshot {
  id: string;
  version: number;
  createdAt: string;
  createdBy?: string;
  label?: string;
  snapshot: {
    name?: string;
    tags?: string[];
    artwork?: ArtworkFile;
    inkColors?: ImprintInkColor[];
    notes?: ImprintProductionNotes;
    pmsCodes?: string[];
    /** Lightweight studio preview pointer for version cards */
    composedPreviewUrl?: string;
  };
}

export interface DashboardStats {
  openQuotes: number;
  activeOrders: number;
  dueThisWeek: number;
  awaitingApproval: number;
  productionTasks: number;
  lowStockItems: number;
}

export type ResourceType = "machine" | "workstation" | "dryer" | "other";

export type MachineCalendarColor =
  | "amber"
  | "blue"
  | "emerald"
  | "violet"
  | "rose"
  | "cyan"
  | "orange"
  | "slate";

export type MachineIssueType =
  | "mechanical"
  | "ink_supply"
  | "screens"
  | "electrical"
  | "other";

export interface MachineOperatingHours {
  /** 24h "HH:mm" when booking is allowed to start */
  openTime: string;
  /** 24h "HH:mm" when booking must end */
  closeTime: string;
  /** Days machine accepts jobs: 0=Sun … 6=Sat */
  daysOpen: number[];
}

export interface Machine {
  id: string;
  name: string;
  type: ResourceType;
  color: MachineCalendarColor;
  capacityPerHour: number;
  active: boolean;
  operatingHours?: MachineOperatingHours;
  notes?: string;
  /** Latest floor status message (e.g. current issue) */
  statusMessage?: string;
  statusUpdatedAt?: string;
}

export interface MachineIssueReport {
  id: string;
  machineId: string;
  issueType: MachineIssueType;
  message: string;
  reportedAt: string;
  takeOffline: boolean;
}

export interface ScheduleBlock {
  id: string;
  machineId: string;
  orderId: string;
  jobId: string;
  jobName: string;
  /** Which imprint location is scheduled on this run */
  imprintId: string;
  imprintLabel: string;
  orderNumber: string;
  customerName: string;
  startAt: string;
  endAt: string;
  pieceCount?: number;
  notes?: string;
  /** Optional shop label shown after order number on the calendar, e.g. "CUSTOM NAME" */
  customLabel?: string;
  /** Links adjacent calendar events created from the same multi-job run. */
  productionRunId?: string;
  productionRunOrderCount?: number;
}

/** Floor execution state for a scheduled slot on one machine */
export type StationJobRunStatus =
  | "upcoming"
  | "running"
  | "paused"
  | "finished"
  | "cancelled";

export interface StationJobRunNote {
  id: string;
  author: string;
  content: string;
  timestamp: string;
}

export interface StationJobRun {
  id: string;
  scheduleBlockId: string;
  machineId: string;
  status: StationJobRunStatus;
  startedAt?: string;
  pausedAt?: string;
  finishedAt?: string;
  notes: StationJobRunNote[];
}

export interface SchedulableJobOption {
  orderId: string;
  orderNumber: string;
  orderCustomLabel?: string;
  customerName: string;
  jobId: string;
  jobName: string;
  imprintId: string;
  imprintLabel: string;
  decoration: DecorationType;
  inHandsDate: string;
  /** Quantity to schedule time for (received/produced when known). */
  pieceCount: number;
  /** Original ordered total — may differ from pieceCount. */
  orderedPieceCount?: number;
}

export type StaffNotificationType =
  | "order_message"
  | "order_status"
  | "artwork"
  | "payment"
  | "machine_issue"
  | "support_ticket"
  | "task_assigned"
  | "store_request"
  | "general";

export interface StaffNotification {
  id: string;
  tenantId: string;
  recipientUserId: string;
  type: StaffNotificationType;
  title: string;
  body: string;
  href: string;
  entityType: string;
  entityId: string;
  actorName: string;
  read: boolean;
  readAt: string | null;
  createdAt: string;
  metadata: Record<string, string>;
}
