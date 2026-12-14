import {
  DEFAULT_TENANT_BRANDING,
  normalizeTenantBranding,
  type TenantBranding,
} from "@/lib/tenant-branding";
import {
  DEFAULT_ESTIMATE_DOCUMENT,
  normalizeEstimateDocument,
  type EstimateDocumentSettings,
} from "@/lib/estimate-document";
import {
  DEFAULT_INVOICE_DOCUMENT,
  normalizeInvoiceDocument,
  type InvoiceDocumentSettings,
} from "@/lib/invoice-document";
import {
  DEFAULT_PAYMENT_OPTIONS,
  normalizePaymentOptions,
  type ShopPaymentOptions,
} from "@/lib/shop-payment-options";
import type { DecorationType } from "@/types";
import type { LucideIcon } from "lucide-react";

export type { TenantBranding };
import {
  BarChart3,
  ClipboardList,
  Factory,
  FileImage,
  Globe,
  Package,
  Store,
  Warehouse,
  Wrench,
} from "lucide-react";

export type ShopModuleKey =
  | "inventory"
  | "artwork"
  | "productionTasks"
  | "reports"
  | "machines"
  | "customerPortal"
  | "quotes"
  | "clientStores";

export type ShopModules = Record<ShopModuleKey, boolean>;

export type ShopOnboarding = {
  /** False until the shop admin finishes (or skips) the first-run setup wizard. */
  setupCompleted: boolean;
};

export type CompanyAddress = {
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
};

export type CompanyProfile = {
  legalName: string;
  description: string;
  website: string;
  currency: string;
  taxId: string;
  address: CompanyAddress;
};

export type PricingRow = {
  minQty: number;
  /** Per-unit price for each column, aligned to `PricingMethod.columns`. */
  prices: number[];
};

export type PricingMethod = {
  id: string;
  name: string;
  /**
   * Links this method to imprint decoration types so renaming the display
   * name does not break estimate lookup.
   */
  decorationType?: DecorationType;
  unit: string;
  notes: string;
  /** Column headers, e.g. ["1 COLOR", "2 COLOR"] or ["Price"]. */
  columns: string[];
  rows: PricingRow[];
  /**
   * How multiple print locations (imprints / production events) are charged.
   * - per_imprint: each location gets its own matrix charge (default)
   * - bundled: first `includedLocations` share one charge
   */
  locationChargeMode?: "per_imprint" | "bundled";
  /** Max locations covered by one decoration charge when mode is bundled. */
  includedLocations?: number;
};

export type PricingMatrix = {
  enabled: boolean;
  methods: PricingMethod[];
  /** Shop-wide setup, finishing, and other order fee presets */
  contractFees?: import("@/types").CustomerContractFee[];
  /** Default markup % applied to blank/garment shop cost on quotes and orders */
  blankMarkupPercent?: number;
};

export type SqueegeeOption = {
  value: string;
  label: string;
};

export type ScreenSizePreset = {
  id: string;
  label: string;
  widthIn: number;
  heightIn: number;
  notes: string;
};

/** DTF transfer imprint areas — priced via the pricing matrix size columns */
export type DtfImprintAreaPreset = {
  id: string;
  label: string;
  widthIn: number;
  heightIn: number;
  notes: string;
};

export type MeshPreset = {
  mesh: number;
  label: string;
  notes: string;
};

export type InkTypeOption = {
  value: string;
  label: string;
};

export type DecorationTypeOption = {
  value: string;
  label: string;
};

export type PrintLocationOption = {
  value: string;
  label: string;
  /** Default decoration method for this placement (matches a decoration type value) */
  decorationType?: string;
};

/**
 * Default art placement box on a garment mockup canvas.
 * Coordinates are percentages of the blank canvas (0–100).
 */
export type DesignPlacementPreset = {
  id: string;
  locationKey: string;
  label: string;
  /** Left edge % of canvas */
  x: number;
  /** Top edge % of canvas */
  y: number;
  /** Box width % of canvas */
  width: number;
  /** Box height % of canvas */
  height: number;
  /** Suggested print size in inches (informational) */
  maxPrintWidthIn?: number;
  maxPrintHeightIn?: number;
  enabled?: boolean;
};

export type DtfTransferTypeOption = {
  value: string;
  label: string;
};

/** Embroidery hoop sizes — same shape as DTF imprint areas for consistency */
export type EmbroideryHoopSizePreset = {
  id: string;
  label: string;
  widthIn: number;
  heightIn: number;
  notes: string;
};

export type EmbroideryBackingTypeOption = {
  value: string;
  label: string;
};

/**
 * Which decoration methods this shop offers.
 * Controls which Shop Setup sidebar sections appear.
 * Missing keys default to enabled so existing shops keep full access.
 */
export type ShopDecorationMethodKey =
  | "screen_print"
  | "embroidery"
  | "dtf"
  | "vinyl";

export type ShopDecorationMethods = Record<ShopDecorationMethodKey, boolean>;

export type FinishingChargeMode = "per_piece" | "per_order";

export type FinishingPriceTier = {
  minQty: number;
  unitPrice: number;
};

export type FinishingStepPreset = {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  /** How this finishing service is billed on estimates. */
  chargeMode?: FinishingChargeMode;
  /** Fallback / base price (per piece or per order). */
  unitPrice?: number;
  /** Qty breaks for per-piece pricing (highest qualifying minQty wins). */
  quantityTiers?: FinishingPriceTier[];
};

/** Outside-vendor services (sew-on patches, specialty sew, etc.). */
export type SubcontractServicePreset = {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  /** Optional default vendor shown when this service is added on an order */
  defaultVendorName?: string;
};

export type ShopWarehouse = {
  id: string;
  name: string;
  code: string;
  description: string;
  isDefault: boolean;
  /** Optional physical address — useful when a shop has multiple locations */
  address: CompanyAddress;
};

export type ShopProductionDefaults = {
  /** Extra squeegee types beyond Soft / Medium / Hard */
  squeegeeOptions?: SqueegeeOption[];
  /** Shop screen frame sizes for scheduling and order setup */
  screenSizes?: ScreenSizePreset[];
  /** DTF imprint areas for proofs and pricing matrix size tiers */
  dtfImprintAreas?: DtfImprintAreaPreset[];
  /** Custom DTF transfer types beyond built-in cold / hot peel */
  dtfTransferTypes?: DtfTransferTypeOption[];
  /** Embroidery hoop sizes for proofs and order setup */
  embroideryHoopSizes?: EmbroideryHoopSizePreset[];
  /** Custom embroidery backing types beyond built-in defaults */
  embroideryBackingTypes?: EmbroideryBackingTypeOption[];
  /** Common mesh counts used on the floor */
  meshPresets?: MeshPreset[];
  /** Custom ink types beyond built-in defaults */
  inkTypes?: InkTypeOption[];
  /** Decoration methods the shop offers (screen print, embroidery, DTF, custom, …) */
  decorationTypes?: DecorationTypeOption[];
  /** Decoration locations / placements for events on orders */
  printLocations?: PrintLocationOption[];
  /** Default art boxes for the Design mockup editor */
  designPlacementPresets?: DesignPlacementPreset[];
  /** Finishing steps offered (bagging, labeling, etc.) */
  finishingSteps?: FinishingStepPreset[];
  /** Subcontract services offered (patches, specialty sew, etc.) */
  subcontractServices?: SubcontractServicePreset[];
};

export type ShopPricingRateSheet = {
  id: string;
  name: string;
  notes?: string;
  isDefault?: boolean;
  enabled: boolean;
  methods: PricingMethod[];
  contractFees?: import("@/types").CustomerContractFee[];
  blankMarkupPercent?: number;
  createdAt?: string;
  updatedAt?: string;
};

export type ShopShareEmailSettings = {
  /** Sign-off block applied under “Thanks,” on share emails. */
  signature: string;
  /** Once true, Share stops prompting for a first-time signature setup. */
  configured: boolean;
};

export type ShopSettings = {
  shopName: string;
  email: string;
  phone: string;
  timezone: string;
  taxRate: number;
  modules: ShopModules;
  branding: TenantBranding;
  companyProfile: CompanyProfile;
  /** Shop-wide estimate PDF layout, line-item groups, and terms. */
  estimateDocument: EstimateDocumentSettings;
  /** Shop-wide invoice PDF layout, line-item groups, and terms. */
  invoiceDocument: InvoiceDocumentSettings;
  /**
   * Invoice payment options — Venmo / Zelle / custom methods plus defaults
   * for Stripe and QuickBooks when those integrations are connected.
   */
  paymentOptions: ShopPaymentOptions;
  /** Legacy/default view of shop pricing — kept in sync with the default rate sheet. */
  pricingMatrix: PricingMatrix;
  /** Named shop pricing sheets staff can choose on an order. */
  pricingRateSheets?: ShopPricingRateSheet[];
  /**
   * Decoration methods this shop runs (Shop Setup overview).
   * When unset on an existing shop, treat every method as enabled.
   */
  decorationMethods: ShopDecorationMethods;
  productionDefaults: ShopProductionDefaults;
  warehouses: ShopWarehouse[];
  onboarding: ShopOnboarding;
  /** Default sign-off for client-store share emails. */
  shareEmail: ShopShareEmailSettings;
};

export const SHOP_MODULE_KEYS: ShopModuleKey[] = [
  "inventory",
  "artwork",
  "productionTasks",
  "reports",
  "machines",
  "customerPortal",
  "quotes",
  "clientStores",
];

export const DEFAULT_SHOP_MODULES: ShopModules = {
  inventory: true,
  artwork: true,
  productionTasks: true,
  reports: true,
  machines: true,
  customerPortal: true,
  quotes: true,
  clientStores: true,
};

export const DEFAULT_SHOP_ONBOARDING: ShopOnboarding = {
  setupCompleted: false,
};

export const SHARE_EMAIL_SIGNATURE_MAX = 500;

export const DEFAULT_SHARE_EMAIL: ShopShareEmailSettings = {
  signature: "",
  configured: false,
};

export function normalizeShareEmailSettings(
  raw?: Partial<ShopShareEmailSettings> | null
): ShopShareEmailSettings {
  const input = raw && typeof raw === "object" ? raw : {};
  return {
    signature:
      typeof input.signature === "string"
        ? input.signature.replace(/\r\n/g, "\n").trim().slice(0, SHARE_EMAIL_SIGNATURE_MAX)
        : DEFAULT_SHARE_EMAIL.signature,
    configured: input.configured === true,
  };
}

export function defaultShareEmailSignatureDraft(input: {
  senderName?: string;
  shopName?: string;
}): string {
  return [input.senderName, input.shopName].filter(Boolean).join("\n");
}

export const DEFAULT_COMPANY_ADDRESS: CompanyAddress = {
  line1: "",
  line2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "",
};

export const DEFAULT_COMPANY_PROFILE: CompanyProfile = {
  legalName: "",
  description: "",
  website: "",
  currency: "USD",
  taxId: "",
  address: { ...DEFAULT_COMPANY_ADDRESS },
};

export const DEFAULT_PRICING_MATRIX: PricingMatrix = {
  enabled: false,
  methods: [],
  blankMarkupPercent: 0,
};

export const SHOP_DECORATION_METHOD_KEYS: ShopDecorationMethodKey[] = [
  "screen_print",
  "embroidery",
  "dtf",
  "vinyl",
];

/** Existing shops default to all methods on so nothing disappears from nav. */
export const DEFAULT_SHOP_DECORATION_METHODS: ShopDecorationMethods = {
  screen_print: true,
  embroidery: true,
  dtf: true,
  vinyl: true,
};

export type ShopDecorationMethodDefinition = {
  key: ShopDecorationMethodKey;
  label: string;
  description: string;
  /** Dedicated Shop Setup settings page, if any */
  settingsHref?: string;
};

export const SHOP_DECORATION_METHOD_DEFINITIONS: ShopDecorationMethodDefinition[] =
  [
    {
      key: "screen_print",
      label: "Screen print",
      description:
        "Mesh, inks, squeegees, and screen sizes for your print floor.",
      settingsHref: "/app/settings/shop/screen-print",
    },
    {
      key: "embroidery",
      label: "Embroidery",
      description: "Hoop sizes, backing types, and embroidery defaults.",
      settingsHref: "/app/settings/shop/embroidery",
    },
    {
      key: "dtf",
      label: "DTF",
      description: "Transfer imprint areas and peel types for DTF orders.",
      settingsHref: "/app/settings/shop/dtf",
    },
    {
      key: "vinyl",
      label: "Vinyl / heat transfer",
      description:
        "Cut vinyl and heat-applied transfers. Uses shared decoration locations.",
    },
  ];

export const DEFAULT_PRODUCTION_DEFAULTS: ShopProductionDefaults = {
  squeegeeOptions: [],
  screenSizes: [],
  dtfImprintAreas: [],
  dtfTransferTypes: [],
  embroideryHoopSizes: [],
  embroideryBackingTypes: [],
  meshPresets: [],
  inkTypes: [],
  decorationTypes: [],
  printLocations: [],
  finishingSteps: [],
  subcontractServices: [],
};

export const DEFAULT_WAREHOUSES: ShopWarehouse[] = [];

export const DEFAULT_SHOP_SETTINGS: ShopSettings = {
  shopName: "",
  email: "",
  phone: "",
  timezone: "America/Los_Angeles",
  taxRate: 0.08,
  decorationMethods: { ...DEFAULT_SHOP_DECORATION_METHODS },
  modules: { ...DEFAULT_SHOP_MODULES },
  branding: { ...DEFAULT_TENANT_BRANDING },
  companyProfile: {
    ...DEFAULT_COMPANY_PROFILE,
    address: { ...DEFAULT_COMPANY_ADDRESS },
  },
  estimateDocument: { ...DEFAULT_ESTIMATE_DOCUMENT },
  invoiceDocument: { ...DEFAULT_INVOICE_DOCUMENT },
  paymentOptions: { ...DEFAULT_PAYMENT_OPTIONS, methods: [] },
  pricingMatrix: { enabled: false, methods: [], blankMarkupPercent: 0 },
  pricingRateSheets: [
    {
      id: "shop-standard",
      name: "Shop standard",
      notes: "",
      isDefault: true,
      enabled: true,
      methods: [],
      contractFees: [],
      blankMarkupPercent: 0,
    },
  ],
  productionDefaults: { ...DEFAULT_PRODUCTION_DEFAULTS },
  warehouses: [],
  onboarding: { ...DEFAULT_SHOP_ONBOARDING },
  shareEmail: { ...DEFAULT_SHARE_EMAIL },
};

export const SHOP_CURRENCY_OPTIONS = [
  { value: "USD", label: "USD — US Dollar" },
  { value: "CAD", label: "CAD — Canadian Dollar" },
  { value: "EUR", label: "EUR — Euro" },
  { value: "GBP", label: "GBP — British Pound" },
  { value: "AUD", label: "AUD — Australian Dollar" },
  { value: "MXN", label: "MXN — Mexican Peso" },
] as const;

export type ShopModuleDefinition = {
  key: ShopModuleKey;
  label: string;
  description: string;
  icon: LucideIcon;
  /** Primary nav route hidden when disabled */
  href?: string;
  group: "operations" | "customer" | "workspace";
};

export const SHOP_MODULE_DEFINITIONS: ShopModuleDefinition[] = [
  {
    key: "inventory",
    label: "Warehouse",
    description:
      "Stock levels, blank receiving, and purchase orders for the shop.",
    icon: Warehouse,
    href: "/app/inventory",
    group: "operations",
  },
  {
    key: "artwork",
    label: "Artwork & proofs",
    description:
      "Proof queue, mockups, and customer approval workflow on orders.",
    icon: FileImage,
    href: "/app/artwork",
    group: "operations",
  },
  {
    key: "productionTasks",
    label: "Production tasks",
    description:
      "Department task board for work outside calendar production events.",
    icon: Factory,
    href: "/app/production",
    group: "operations",
  },
  {
    key: "machines",
    label: "Floor stations",
    description:
      "Machine stations, barcode scanning, and live job runs on the floor.",
    icon: Wrench,
    href: "/app/machines",
    group: "operations",
  },
  {
    key: "reports",
    label: "Reports",
    description: "Sales, production, and customer analytics.",
    icon: BarChart3,
    href: "/app/reports",
    group: "workspace",
  },
  {
    key: "customerPortal",
    label: "Customer portal",
    description:
      "Let customers sign in to view orders, approve proofs, and send messages.",
    icon: Globe,
    group: "customer",
  },
  {
    key: "clientStores",
    label: "Client Stores",
    description:
      "Branded gear stores your clients can share with their teams to order apparel.",
    icon: Store,
    href: "/app/stores",
    group: "customer",
  },
  {
    key: "quotes",
    label: "Quotes & drafts",
    description:
      "Draft quotes and customer approval before converting to sales orders.",
    icon: ClipboardList,
    group: "customer",
  },
];

export const CORE_WORKSPACE_FEATURES = [
  "Dashboard overview",
  "Orders & production events",
  "Customers",
  "Production calendar",
] as const;

const TIMEZONE_OPTIONS = [
  "America/Los_Angeles",
  "America/Denver",
  "America/Chicago",
  "America/New_York",
  "America/Phoenix",
  "Pacific/Honolulu",
] as const;

export const SHOP_TIMEZONE_OPTIONS = TIMEZONE_OPTIONS.map((value) => ({
  value,
  label: value.replace("America/", "").replace("_", " "),
}));

export function normalizeShopOnboarding(
  raw?: Partial<ShopOnboarding> & { brandKitCompleted?: boolean } | null,
  shopProfile?: Pick<ShopSettings, "email" | "phone" | "branding">
): ShopOnboarding {
  const input = raw ?? {};

  if (input.setupCompleted === true) return { setupCompleted: true };
  if (input.setupCompleted === false) return { setupCompleted: false };

  // Legacy field (inverted semantics)
  if (input.brandKitCompleted === true) return { setupCompleted: true };
  if (input.brandKitCompleted === false) return { setupCompleted: false };

  if (shopProfile && isLikelyFreshShop(shopProfile)) {
    return { setupCompleted: false };
  }

  return { setupCompleted: true };
}

function isLikelyFreshShop(
  profile: Pick<ShopSettings, "email" | "phone" | "branding">
) {
  const hasContact = Boolean(profile.email?.trim() || profile.phone?.trim());
  const hasCustomLogo = Boolean(profile.branding?.logoUrl?.trim());
  return !hasContact && !hasCustomLogo;
}

export function needsShopSetup(settings: ShopSettings): boolean {
  return !settings.onboarding.setupCompleted;
}

function cleanStr(value: unknown, max = 280): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function normalizeCompanyProfile(
  raw?: Partial<CompanyProfile> | null
): CompanyProfile {
  const input = raw ?? {};
  const address = (input.address ?? {}) as Partial<CompanyAddress>;
  const currency = cleanStr(input.currency, 8).toUpperCase();
  return {
    legalName: cleanStr(input.legalName),
    description: cleanStr(input.description, 2000),
    website: cleanStr(input.website, 2048),
    currency: currency || DEFAULT_COMPANY_PROFILE.currency,
    taxId: cleanStr(input.taxId, 64),
    address: {
      line1: cleanStr(address.line1),
      line2: cleanStr(address.line2),
      city: cleanStr(address.city),
      state: cleanStr(address.state),
      postalCode: cleanStr(address.postalCode),
      country: cleanStr(address.country),
    },
  };
}

function toPrice(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export function inferPricingDecorationType(
  name?: string | null,
  explicit?: string | null
): DecorationType | undefined {
  const explicitValue =
    typeof explicit === "string" ? explicit.trim().slice(0, 64) : "";
  // Preserve shop-configured custom types (e.g. neck_label) as well as built-ins.
  if (explicitValue) {
    return explicitValue as DecorationType;
  }

  const normalized = String(name || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  if (!normalized) return undefined;
  if (
    normalized.includes("screen print") ||
    normalized.includes("screenprint") ||
    normalized === "sp" ||
    normalized.startsWith("screen")
  ) {
    return "screen_print";
  }
  if (normalized.includes("embroid")) return "embroidery";
  if (normalized.includes("dtf")) return "dtf";
  if (normalized.includes("vinyl") || normalized.includes("heat transfer")) {
    return "vinyl";
  }
  if (normalized.includes("finish")) return "finishing";
  return undefined;
}

/** Persist explicit/inferred decoration types so renamed grids still match orders. */
export function syncDecorationTypesInMethods(
  methods: PricingMethod[]
): PricingMethod[] {
  return methods.map((method) => {
    const decorationType = inferPricingDecorationType(
      method.name,
      method.decorationType
    );
    if (!decorationType || method.decorationType === decorationType) {
      return method;
    }
    return { ...method, decorationType };
  });
}

export function normalizePricingMatrix(
  raw?: Partial<PricingMatrix> | null
): PricingMatrix {
  const input = raw ?? {};
  const methods = Array.isArray(input.methods)
    ? input.methods.slice(0, 40).map((method, index) => {
        const m = (method ?? {}) as Partial<PricingMethod> & {
          tiers?: { minQty?: number; price?: number }[];
        };

        let columns = Array.isArray(m.columns)
          ? m.columns.slice(0, 40).map((c) => cleanStr(c, 60))
          : [];
        if (columns.length === 0) columns = ["Price"];
        const colCount = columns.length;

        const rawRows = Array.isArray(m.rows)
          ? m.rows
          : Array.isArray(m.tiers)
            ? m.tiers
            : [];

        const rows = rawRows
          .slice(0, 60)
          .map((row) => {
            const r = (row ?? {}) as {
              minQty?: number;
              prices?: unknown[];
              price?: unknown;
            };
            const minQty = Number(r.minQty);
            let prices = Array.isArray(r.prices)
              ? r.prices.map(toPrice)
              : r.price !== undefined
                ? [toPrice(r.price)]
                : [];
            prices = prices.slice(0, colCount);
            while (prices.length < colCount) prices.push(0);
            return {
              minQty:
                Number.isFinite(minQty) && minQty > 0 ? Math.floor(minQty) : 1,
              prices,
            };
          })
          .sort((a, b) => a.minQty - b.minQty);

        const name = cleanStr(m.name, 80);
        const decorationType = inferPricingDecorationType(
          name,
          m.decorationType
        );

        const includedRaw = Number(
          (m as { includedLocations?: unknown }).includedLocations
        );
        const includedLocations =
          Number.isFinite(includedRaw) && includedRaw > 0
            ? Math.floor(includedRaw)
            : undefined;
        const locationChargeModeRaw = (
          m as { locationChargeMode?: unknown }
        ).locationChargeMode;
        const locationChargeMode:
          | "per_imprint"
          | "bundled"
          | undefined =
          locationChargeModeRaw === "bundled"
            ? "bundled"
            : locationChargeModeRaw === "per_imprint"
              ? "per_imprint"
              : undefined;

        return {
          id: cleanStr(m.id, 64) || `method-${index}`,
          name,
          ...(decorationType ? { decorationType } : {}),
          unit: cleanStr(m.unit, 40) || "per piece",
          notes: cleanStr(m.notes, 280),
          columns,
          rows,
          ...(locationChargeMode ? { locationChargeMode } : {}),
          ...(includedLocations ? { includedLocations } : {}),
        };
      })
    : [];
  const contractFees = Array.isArray(
    (input as { contractFees?: unknown }).contractFees
  )
    ? (
        (input as { contractFees: import("@/types").CustomerContractFee[] })
          .contractFees ?? []
      )
        .slice(0, 12)
        .map((fee) => ({
          ...fee,
          id: cleanStr(fee.id, 64) || `fee-${Date.now()}`,
          label: cleanStr(fee.label, 120) || "Fee",
          amount: toPrice(fee.amount),
          enabled: fee.enabled !== false,
        }))
    : [];

  return {
    enabled: input.enabled === true,
    methods,
    blankMarkupPercent: normalizeMarkupPercent(
      (input as { blankMarkupPercent?: unknown }).blankMarkupPercent
    ),
    ...(contractFees.length ? { contractFees } : {}),
  };
}

function normalizeMarkupPercent(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.min(500, Math.max(0, Math.round(parsed * 100) / 100));
}

/** Migrate legacy single matrix into named sheets; always returns ≥1 sheet. */
export function normalizeShopPricingRateSheetList(
  matrix: PricingMatrix,
  sheetsInput?: ShopPricingRateSheet[] | null
): ShopPricingRateSheet[] {
  let sheets = Array.isArray(sheetsInput)
    ? sheetsInput.slice(0, 12).map((sheet, index) => {
        const normalizedMatrix = normalizePricingMatrix({
          enabled: sheet?.enabled !== false,
          methods: sheet?.methods,
          contractFees: sheet?.contractFees,
          blankMarkupPercent: sheet?.blankMarkupPercent,
        });
        return {
          id:
            typeof sheet?.id === "string" && sheet.id.trim()
              ? sheet.id.trim().slice(0, 64)
              : `shop-rate-${index}`,
          name:
            typeof sheet?.name === "string" && sheet.name.trim()
              ? sheet.name.trim().slice(0, 120)
              : `Pricing sheet ${index + 1}`,
          notes:
            typeof sheet?.notes === "string"
              ? sheet.notes.trim().slice(0, 500)
              : "",
          isDefault: Boolean(sheet?.isDefault),
          enabled: sheet?.enabled !== false,
          methods: normalizedMatrix.methods,
          contractFees: normalizedMatrix.contractFees ?? [],
          blankMarkupPercent: normalizedMatrix.blankMarkupPercent ?? 0,
          createdAt:
            typeof sheet?.createdAt === "string"
              ? sheet.createdAt
              : new Date().toISOString(),
          updatedAt:
            typeof sheet?.updatedAt === "string"
              ? sheet.updatedAt
              : new Date().toISOString(),
        } satisfies ShopPricingRateSheet;
      })
    : [];

  if (sheets.length === 0) {
    const now = new Date().toISOString();
    sheets = [
      {
        id: "shop-standard",
        name: "Shop standard",
        notes: "",
        isDefault: true,
        enabled: true,
        methods: matrix.methods ?? [],
        contractFees: matrix.contractFees ?? [],
        blankMarkupPercent: matrix.blankMarkupPercent ?? 0,
        createdAt: now,
        updatedAt: now,
      },
    ];
  }

  const enabled = sheets.filter((sheet) => sheet.enabled !== false);
  const pool = enabled.length > 0 ? enabled : sheets;
  const defaultSheet = sheets.find((sheet) => sheet.isDefault) ?? pool[0];
  return sheets.map((sheet) => ({
    ...sheet,
    isDefault: sheet.id === defaultSheet.id,
  }));
}

export function matrixFromShopPricingRateSheet(
  sheet: ShopPricingRateSheet
): PricingMatrix {
  return normalizePricingMatrix({
    enabled: sheet.enabled !== false && (sheet.methods?.length ?? 0) > 0,
    methods: sheet.methods ?? [],
    contractFees: sheet.contractFees,
    blankMarkupPercent: sheet.blankMarkupPercent ?? 0,
  });
}

function slugifySqueegeeValue(label: string): string {
  const slug = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug ? `custom-${slug}` : `custom-${Date.now()}`;
}

export function normalizeProductionDefaults(
  raw?: Partial<ShopProductionDefaults> | null
): ShopProductionDefaults {
  const input = raw ?? {};
  const presetSqueegeeValues = new Set(DEFAULT_SQUEEGEE_OPTIONS.map((o) => o.value));
  const seenSqueegees = new Set<string>();
  const squeegeeOptions = Array.isArray(input.squeegeeOptions)
    ? input.squeegeeOptions
        .map((option) => {
          const label =
            typeof option?.label === "string" ? option.label.trim() : "";
          const value =
            typeof option?.value === "string" && option.value.trim()
              ? option.value.trim()
              : label
                ? slugifySqueegeeValue(label)
                : "";
          if (
            !label ||
            !value ||
            presetSqueegeeValues.has(value) ||
            seenSqueegees.has(value)
          ) {
            return null;
          }
          seenSqueegees.add(value);
          return { value, label };
        })
        .filter((option): option is SqueegeeOption => option !== null)
        .slice(0, 24)
    : [];

  const seenScreenIds = new Set<string>();
  const screenSizes = Array.isArray(input.screenSizes)
    ? input.screenSizes
        .map((item, index) => {
          const widthIn = Number(item?.widthIn);
          const heightIn = Number(item?.heightIn);
          if (
            !Number.isFinite(widthIn) ||
            !Number.isFinite(heightIn) ||
            widthIn <= 0 ||
            heightIn <= 0
          ) {
            return null;
          }
          const label =
            typeof item?.label === "string" && item.label.trim()
              ? item.label.trim().slice(0, 80)
              : `${widthIn} × ${heightIn}`;
          const id =
            typeof item?.id === "string" && item.id.trim()
              ? item.id.trim().slice(0, 64)
              : `screen-${index}`;
          if (seenScreenIds.has(id)) return null;
          seenScreenIds.add(id);
          return {
            id,
            label,
            widthIn: Math.round(widthIn * 10) / 10,
            heightIn: Math.round(heightIn * 10) / 10,
            notes:
              typeof item?.notes === "string"
                ? item.notes.trim().slice(0, 280)
                : "",
          };
        })
        .filter((item): item is ScreenSizePreset => item !== null)
        .slice(0, 40)
    : [];

  const seenDtfAreaIds = new Set<string>();
  const dtfImprintAreas = Array.isArray(input.dtfImprintAreas)
    ? input.dtfImprintAreas
        .map((item, index) => {
          const widthIn = Number(item?.widthIn);
          const heightIn = Number(item?.heightIn);
          if (
            !Number.isFinite(widthIn) ||
            !Number.isFinite(heightIn) ||
            widthIn <= 0 ||
            heightIn <= 0
          ) {
            return null;
          }
          const label =
            typeof item?.label === "string" && item.label.trim()
              ? item.label.trim().slice(0, 80)
              : `${widthIn} × ${heightIn}`;
          const id =
            typeof item?.id === "string" && item.id.trim()
              ? item.id.trim().slice(0, 64)
              : `dtf-${index}`;
          if (seenDtfAreaIds.has(id)) return null;
          seenDtfAreaIds.add(id);
          return {
            id,
            label,
            widthIn: Math.round(widthIn * 10) / 10,
            heightIn: Math.round(heightIn * 10) / 10,
            notes:
              typeof item?.notes === "string"
                ? item.notes.trim().slice(0, 280)
                : "",
          };
        })
        .filter((item): item is DtfImprintAreaPreset => item !== null)
        .slice(0, 40)
    : [];

  const presetTransferTypeValues = new Set(
    DEFAULT_DTF_TRANSFER_TYPES.map((o) => o.value)
  );
  const seenTransferTypes = new Set<string>();
  const dtfTransferTypes = Array.isArray(input.dtfTransferTypes)
    ? input.dtfTransferTypes
        .map((option) => {
          const label =
            typeof option?.label === "string" ? option.label.trim() : "";
          const value =
            typeof option?.value === "string" && option.value.trim()
              ? option.value.trim()
              : label
                ? slugifySqueegeeValue(label)
                : "";
          if (
            !label ||
            !value ||
            presetTransferTypeValues.has(value) ||
            seenTransferTypes.has(value)
          ) {
            return null;
          }
          seenTransferTypes.add(value);
          return { value, label };
        })
        .filter((option): option is DtfTransferTypeOption => option !== null)
        .slice(0, 24)
    : [];

  const seenEmbroideryHoopIds = new Set<string>();
  const embroideryHoopSizes = Array.isArray(input.embroideryHoopSizes)
    ? input.embroideryHoopSizes
        .map((item, index) => {
          const widthIn = Number(item?.widthIn);
          const heightIn = Number(item?.heightIn);
          if (
            !Number.isFinite(widthIn) ||
            !Number.isFinite(heightIn) ||
            widthIn <= 0 ||
            heightIn <= 0
          ) {
            return null;
          }
          const label =
            typeof item?.label === "string" && item.label.trim()
              ? item.label.trim().slice(0, 80)
              : `${widthIn} × ${heightIn}`;
          const id =
            typeof item?.id === "string" && item.id.trim()
              ? item.id.trim().slice(0, 64)
              : `hoop-${index}`;
          if (seenEmbroideryHoopIds.has(id)) return null;
          seenEmbroideryHoopIds.add(id);
          return {
            id,
            label,
            widthIn: Math.round(widthIn * 10) / 10,
            heightIn: Math.round(heightIn * 10) / 10,
            notes:
              typeof item?.notes === "string"
                ? item.notes.trim().slice(0, 280)
                : "",
          };
        })
        .filter((item): item is EmbroideryHoopSizePreset => item !== null)
        .slice(0, 40)
    : [];

  const presetBackingValues = new Set(
    DEFAULT_EMBROIDERY_BACKING_TYPES.map((o) => o.value)
  );
  const seenBackingTypes = new Set<string>();
  const embroideryBackingTypes = Array.isArray(input.embroideryBackingTypes)
    ? input.embroideryBackingTypes
        .map((option) => {
          const label =
            typeof option?.label === "string" ? option.label.trim() : "";
          const value =
            typeof option?.value === "string" && option.value.trim()
              ? option.value.trim()
              : label
                ? slugifySqueegeeValue(label)
                : "";
          if (
            !label ||
            !value ||
            presetBackingValues.has(value) ||
            seenBackingTypes.has(value)
          ) {
            return null;
          }
          seenBackingTypes.add(value);
          return { value, label };
        })
        .filter(
          (option): option is EmbroideryBackingTypeOption => option !== null
        )
        .slice(0, 24)
    : [];

  const seenMesh = new Set<number>();
  const meshPresets = Array.isArray(input.meshPresets)
    ? input.meshPresets
        .map((item) => {
          const mesh = Number(item?.mesh);
          if (!Number.isFinite(mesh) || mesh < 20 || mesh > 500 || seenMesh.has(mesh)) {
            return null;
          }
          seenMesh.add(mesh);
          const label =
            typeof item?.label === "string" && item.label.trim()
              ? item.label.trim().slice(0, 80)
              : `${mesh} mesh`;
          return {
            mesh: Math.round(mesh),
            label,
            notes:
              typeof item?.notes === "string"
                ? item.notes.trim().slice(0, 280)
                : "",
          };
        })
        .filter((item): item is MeshPreset => item !== null)
        .slice(0, 40)
    : [];

  const presetInkValues = new Set(DEFAULT_INK_TYPE_OPTIONS.map((o) => o.value));
  const seenInk = new Set<string>();
  const inkTypes = Array.isArray(input.inkTypes)
    ? input.inkTypes
        .map((option) => {
          const label =
            typeof option?.label === "string" ? option.label.trim() : "";
          const value =
            typeof option?.value === "string" && option.value.trim()
              ? option.value.trim()
              : label
                ? slugifySqueegeeValue(label)
                : "";
          if (!label || !value || presetInkValues.has(value) || seenInk.has(value)) {
            return null;
          }
          seenInk.add(value);
          return { value, label: label.slice(0, 80) };
        })
        .filter((option): option is InkTypeOption => option !== null)
        .slice(0, 24)
    : [];

  const seenPrintLocations = new Set<string>();
  const seenPrintLabelTypes = new Set<string>();
  const printLocations = Array.isArray(input.printLocations)
    ? input.printLocations
        .map((option) => {
          const label =
            typeof option?.label === "string" ? option.label.trim().slice(0, 80) : "";
          const decorationType =
            typeof option?.decorationType === "string" &&
            option.decorationType.trim()
              ? option.decorationType.trim().slice(0, 64)
              : undefined;
          const value =
            typeof option?.value === "string" && option.value.trim()
              ? option.value.trim().slice(0, 64)
              : label
                ? slugifySqueegeeValue(
                    decorationType ? `${label} ${decorationType}` : label
                  )
                : "";
          const pairKey = `${label.toLowerCase()}::${decorationType ?? ""}`;
          if (
            !label ||
            !value ||
            seenPrintLocations.has(value) ||
            seenPrintLabelTypes.has(pairKey)
          ) {
            return null;
          }
          seenPrintLocations.add(value);
          seenPrintLabelTypes.add(pairKey);
          return {
            value,
            label,
            ...(decorationType ? { decorationType } : {}),
          };
        })
        .filter((option): option is PrintLocationOption => option !== null)
        .slice(0, 40)
    : [];

  const seenDecorationTypes = new Set<string>();
  const seenDecorationLabels = new Set<string>();
  const decorationTypes = Array.isArray(input.decorationTypes)
    ? input.decorationTypes
        .map((option) => {
          const label =
            typeof option?.label === "string"
              ? option.label.trim().slice(0, 80)
              : "";
          const value =
            typeof option?.value === "string" && option.value.trim()
              ? option.value.trim().slice(0, 64)
              : label
                ? slugifySqueegeeValue(label)
                : "";
          const labelKey = label.toLowerCase();
          if (
            !label ||
            !value ||
            seenDecorationTypes.has(value) ||
            seenDecorationLabels.has(labelKey)
          ) {
            return null;
          }
          seenDecorationTypes.add(value);
          seenDecorationLabels.add(labelKey);
          return { value, label };
        })
        .filter((option): option is DecorationTypeOption => option !== null)
        .slice(0, 24)
    : [];

  const seenFinishing = new Set<string>();
  const finishingSteps = Array.isArray(input.finishingSteps)
    ? input.finishingSteps
        .map((item, index) => normalizeFinishingStepPreset(item, index))
        .filter((item): item is FinishingStepPreset => item !== null)
        .filter((item) => {
          if (seenFinishing.has(item.id)) return false;
          seenFinishing.add(item.id);
          return true;
        })
        .slice(0, 20)
    : [];

  const seenSubcontract = new Set<string>();
  const subcontractServices = Array.isArray(input.subcontractServices)
    ? input.subcontractServices
        .map((item, index) => normalizeSubcontractServicePreset(item, index))
        .filter((item): item is SubcontractServicePreset => item !== null)
        .filter((item) => {
          if (seenSubcontract.has(item.id)) return false;
          seenSubcontract.add(item.id);
          return true;
        })
        .slice(0, 40)
    : [];

  const seenPlacementIds = new Set<string>();
  const designPlacementPresets = Array.isArray(input.designPlacementPresets)
    ? input.designPlacementPresets
        .map((item, index) => {
          const locationKey =
            typeof item?.locationKey === "string"
              ? item.locationKey.trim().slice(0, 64)
              : "";
          const label =
            typeof item?.label === "string"
              ? item.label.trim().slice(0, 80)
              : "";
          if (!locationKey || !label) return null;
          const id =
            typeof item?.id === "string" && item.id.trim()
              ? item.id.trim().slice(0, 64)
              : `placement-${index}`;
          if (seenPlacementIds.has(id)) return null;
          seenPlacementIds.add(id);
          const clamp = (value: unknown, fallback: number) => {
            const n = Number(value);
            if (!Number.isFinite(n)) return fallback;
            return Math.max(0, Math.min(100, Math.round(n * 10) / 10));
          };
          const width = clamp(item?.width, 22);
          const height = clamp(item?.height, 18);
          const maxPrintWidthIn =
            Number.isFinite(Number(item?.maxPrintWidthIn)) &&
            Number(item?.maxPrintWidthIn) > 0
              ? Math.round(Number(item.maxPrintWidthIn) * 10) / 10
              : undefined;
          const maxPrintHeightIn =
            Number.isFinite(Number(item?.maxPrintHeightIn)) &&
            Number(item?.maxPrintHeightIn) > 0
              ? Math.round(Number(item.maxPrintHeightIn) * 10) / 10
              : undefined;
          const preset: DesignPlacementPreset = {
            id,
            locationKey,
            label,
            x: clamp(item?.x, 39),
            y: clamp(item?.y, 28),
            width: Math.max(4, width),
            height: Math.max(4, height),
            enabled: item?.enabled !== false,
          };
          if (maxPrintWidthIn !== undefined) {
            preset.maxPrintWidthIn = maxPrintWidthIn;
          }
          if (maxPrintHeightIn !== undefined) {
            preset.maxPrintHeightIn = maxPrintHeightIn;
          }
          return preset;
        })
        .filter((item): item is DesignPlacementPreset => item !== null)
        .slice(0, 40)
    : [];

  return {
    squeegeeOptions,
    screenSizes,
    dtfImprintAreas,
    dtfTransferTypes,
    embroideryHoopSizes,
    embroideryBackingTypes,
    meshPresets,
    inkTypes,
    decorationTypes,
    printLocations,
    designPlacementPresets,
    finishingSteps,
    subcontractServices,
  };
}

export function normalizeWarehouses(
  raw?: Partial<ShopWarehouse>[] | null
): ShopWarehouse[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const normalized = raw
    .map((item, index) => {
      const name =
        typeof item?.name === "string" ? item.name.trim().slice(0, 80) : "";
      if (!name) return null;
      const key = name.toLowerCase();
      if (seenNames.has(key)) return null;
      seenNames.add(key);
      const id =
        typeof item?.id === "string" && item.id.trim()
          ? item.id.trim().slice(0, 64)
          : `warehouse-${index}`;
      if (seenIds.has(id)) return null;
      seenIds.add(id);
      const addressInput = (
        item?.address && typeof item.address === "object" ? item.address : {}
      ) as Partial<CompanyAddress>;
      return {
        id,
        name,
        code:
          typeof item?.code === "string" ? item.code.trim().slice(0, 12) : "",
        description:
          typeof item?.description === "string"
            ? item.description.trim().slice(0, 280)
            : "",
        isDefault: item?.isDefault === true,
        address: {
          line1: cleanStr(addressInput.line1),
          line2: cleanStr(addressInput.line2),
          city: cleanStr(addressInput.city),
          state: cleanStr(addressInput.state),
          postalCode: cleanStr(addressInput.postalCode),
          country: cleanStr(addressInput.country),
        },
      };
    })
    .filter((item): item is ShopWarehouse => item !== null)
    .slice(0, 20);

  if (normalized.length > 0 && !normalized.some((w) => w.isDefault)) {
    normalized[0] = { ...normalized[0], isDefault: true };
  }
  if (normalized.filter((w) => w.isDefault).length > 1) {
    let foundDefault = false;
    return normalized.map((w) => {
      if (w.isDefault && !foundDefault) {
        foundDefault = true;
        return w;
      }
      return { ...w, isDefault: false };
    });
  }
  return normalized;
}

export const DEFAULT_SQUEEGEE_OPTIONS: SqueegeeOption[] = [
  { value: "soft", label: "Soft" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
];

export const DEFAULT_INK_TYPE_OPTIONS: InkTypeOption[] = [
  { value: "plastisol", label: "Plastisol" },
  { value: "water-based", label: "Water-based" },
  { value: "discharge", label: "Discharge" },
  { value: "silicone", label: "Silicone" },
  { value: "other", label: "Other" },
];

const SHARED_PRINT_LOCATION_LABELS: { key: string; label: string }[] = [
  { key: "front_left_chest", label: "Front left chest" },
  { key: "front_chest", label: "Front chest" },
  { key: "full_front", label: "Full front" },
  { key: "full_back", label: "Full back" },
  { key: "back", label: "Back" },
  { key: "left_sleeve", label: "Left sleeve" },
  { key: "right_sleeve", label: "Right sleeve" },
  { key: "nape", label: "Nape / yoke" },
  { key: "other", label: "Other" },
];

const DEFAULT_LOCATION_DECORATIONS = [
  "screen_print",
  "embroidery",
  "dtf",
  "vinyl",
] as const;

function buildDefaultPrintLocations(): PrintLocationOption[] {
  const locations: PrintLocationOption[] = [];
  for (const decoration of DEFAULT_LOCATION_DECORATIONS) {
    for (const entry of SHARED_PRINT_LOCATION_LABELS) {
      const value =
        decoration === "screen_print"
          ? entry.key
          : `${decoration === "vinyl" ? "ht" : decoration}_${entry.key}`;
      locations.push({
        value,
        label: entry.label,
        decorationType: decoration,
      });
    }
  }
  return locations;
}

export const DEFAULT_PRINT_LOCATIONS: PrintLocationOption[] =
  buildDefaultPrintLocations();

/** Default design editor art boxes — percentages of the blank canvas. */
export const DEFAULT_DESIGN_PLACEMENT_PRESETS: DesignPlacementPreset[] = [
  {
    id: "preset-front-left-chest",
    locationKey: "front_left_chest",
    label: "Front left chest",
    x: 56,
    y: 24,
    width: 18,
    height: 14,
    maxPrintWidthIn: 3.5,
    maxPrintHeightIn: 3.5,
    enabled: true,
  },
  {
    id: "preset-front-chest",
    locationKey: "front_chest",
    label: "Front chest",
    x: 32,
    y: 24,
    width: 36,
    height: 18,
    maxPrintWidthIn: 10,
    maxPrintHeightIn: 5,
    enabled: true,
  },
  {
    id: "preset-full-front",
    locationKey: "full_front",
    label: "Full front",
    x: 26,
    y: 28,
    width: 48,
    height: 48,
    maxPrintWidthIn: 12,
    maxPrintHeightIn: 14,
    enabled: true,
  },
  {
    id: "preset-full-back",
    locationKey: "full_back",
    label: "Full back",
    x: 26,
    y: 22,
    width: 48,
    height: 52,
    maxPrintWidthIn: 12,
    maxPrintHeightIn: 16,
    enabled: true,
  },
  {
    id: "preset-back",
    locationKey: "back",
    label: "Back",
    x: 30,
    y: 24,
    width: 40,
    height: 36,
    maxPrintWidthIn: 11,
    maxPrintHeightIn: 11,
    enabled: true,
  },
  {
    id: "preset-left-sleeve",
    locationKey: "left_sleeve",
    label: "Left sleeve",
    x: 8,
    y: 30,
    width: 14,
    height: 14,
    maxPrintWidthIn: 3,
    maxPrintHeightIn: 3,
    enabled: true,
  },
  {
    id: "preset-right-sleeve",
    locationKey: "right_sleeve",
    label: "Right sleeve",
    x: 78,
    y: 30,
    width: 14,
    height: 14,
    maxPrintWidthIn: 3,
    maxPrintHeightIn: 3,
    enabled: true,
  },
  {
    id: "preset-nape",
    locationKey: "nape",
    label: "Nape / yoke",
    x: 38,
    y: 14,
    width: 24,
    height: 10,
    maxPrintWidthIn: 4,
    maxPrintHeightIn: 2,
    enabled: true,
  },
];

export function getDesignPlacementPresets(
  productionDefaults?: ShopProductionDefaults | null
): DesignPlacementPreset[] {
  const configured =
    normalizeProductionDefaults(productionDefaults).designPlacementPresets ?? [];
  if (configured.length > 0) {
    return configured.filter((preset) => preset.enabled !== false);
  }
  return DEFAULT_DESIGN_PLACEMENT_PRESETS.filter(
    (preset) => preset.enabled !== false
  );
}

export function findDesignPlacementPreset(
  locationKey: string,
  productionDefaults?: ShopProductionDefaults | null
): DesignPlacementPreset | undefined {
  return getDesignPlacementPresets(productionDefaults).find(
    (preset) => preset.locationKey === locationKey
  );
}

/** Default decoration methods shops can offer (finishing stays under warehouse steps) */
export const DEFAULT_DECORATION_TYPES: DecorationTypeOption[] = [
  { value: "screen_print", label: "Screen Print" },
  { value: "embroidery", label: "Embroidery" },
  { value: "dtf", label: "DTF" },
  { value: "vinyl", label: "Vinyl" },
  { value: "subcontract", label: "Subcontract" },
];

export const STARTER_SCREEN_SIZES: ScreenSizePreset[] = [
  {
    id: "20x24",
    label: "20 × 24",
    widthIn: 20,
    heightIn: 24,
    notes: "Small runs / youth",
  },
  {
    id: "23x31",
    label: "23 × 31",
    widthIn: 23,
    heightIn: 31,
    notes: "Standard automatic",
  },
  {
    id: "25x36",
    label: "25 × 36",
    widthIn: 25,
    heightIn: 36,
    notes: "Large format",
  },
];

export const DEFAULT_DTF_TRANSFER_TYPES: DtfTransferTypeOption[] = [
  { value: "cold-peel", label: "Cold peel" },
  { value: "hot-peel", label: "Hot peel" },
];

export const DEFAULT_EMBROIDERY_BACKING_TYPES: EmbroideryBackingTypeOption[] = [
  { value: "cutaway", label: "Cutaway" },
  { value: "tearaway", label: "Tearaway" },
  { value: "washaway", label: "Washaway" },
  { value: "no_backing", label: "No backing" },
];

export const STARTER_EMBROIDERY_HOOP_SIZES: EmbroideryHoopSizePreset[] = [
  {
    id: "hoop-4x4",
    label: "4 × 4",
    widthIn: 4,
    heightIn: 4,
    notes: "Left chest / small logos",
  },
  {
    id: "hoop-5x7",
    label: "5 × 7",
    widthIn: 5,
    heightIn: 7,
    notes: "Standard chest",
  },
  {
    id: "hoop-6x10",
    label: "6 × 10",
    widthIn: 6,
    heightIn: 10,
    notes: "Larger front / jacket",
  },
];

export const STARTER_DTF_IMPRINT_AREAS: DtfImprintAreaPreset[] = [
  {
    id: "5x5",
    label: "5 × 5",
    widthIn: 5,
    heightIn: 5,
    notes: "Small chest / tag",
  },
  {
    id: "12x18",
    label: "12 × 18",
    widthIn: 12,
    heightIn: 18,
    notes: "Large front / back",
  },
];

export const STARTER_MESH_PRESETS: MeshPreset[] = [
  { mesh: 110, label: "110 — Underbase", notes: "" },
  { mesh: 156, label: "156 — General print", notes: "" },
  { mesh: 230, label: "230 — Fine detail", notes: "" },
  { mesh: 305, label: "305 — Halftone / process", notes: "" },
];

export const STARTER_FINISHING_STEPS: FinishingStepPreset[] = [
  {
    id: "folding",
    name: "Folding",
    description: "Fold garments before bagging",
    enabled: true,
    chargeMode: "per_piece",
    unitPrice: 0.6,
    quantityTiers: [
      { minQty: 50, unitPrice: 0.6 },
      { minQty: 100, unitPrice: 0.45 },
      { minQty: 250, unitPrice: 0.35 },
      { minQty: 500, unitPrice: 0.3 },
    ],
  },
  {
    id: "bagging",
    name: "Bagging",
    description: "Individual poly bags per piece or size run",
    enabled: true,
    chargeMode: "per_piece",
    unitPrice: 1.1,
    quantityTiers: [
      { minQty: 50, unitPrice: 1.1 },
      { minQty: 100, unitPrice: 0.9 },
      { minQty: 250, unitPrice: 0.75 },
      { minQty: 500, unitPrice: 0.65 },
    ],
  },
  {
    id: "labeling",
    name: "Labeling",
    description: "Size stickers, UPC, or custom labels",
    enabled: true,
    chargeMode: "per_piece",
    unitPrice: 0.35,
    quantityTiers: [
      { minQty: 50, unitPrice: 0.35 },
      { minQty: 100, unitPrice: 0.28 },
      { minQty: 250, unitPrice: 0.22 },
      { minQty: 500, unitPrice: 0.18 },
    ],
  },
  {
    id: "fold-bag-label",
    name: "Fold, bag & label",
    description: "Retail-ready fold, poly bag, and size sticker",
    enabled: true,
    chargeMode: "per_piece",
    unitPrice: 1.3,
    quantityTiers: [
      { minQty: 50, unitPrice: 1.3 },
      { minQty: 100, unitPrice: 1.1 },
      { minQty: 250, unitPrice: 0.9 },
      { minQty: 500, unitPrice: 0.8 },
    ],
  },
  {
    id: "boxing",
    name: "Boxing & ship prep",
    description: "Carton pack-out for wholesale or bulk ship",
    enabled: false,
    chargeMode: "per_order",
    unitPrice: 25,
    quantityTiers: [],
  },
];

export function normalizeFinishingPriceTiers(
  raw: unknown
): FinishingPriceTier[] {
  if (!Array.isArray(raw)) return [];
  const byMin = new Map<number, number>();
  for (const row of raw) {
    if (!row || typeof row !== "object") continue;
    const minQty = Math.max(
      1,
      Math.floor(Number((row as FinishingPriceTier).minQty) || 0)
    );
    const unitPrice = Math.max(
      0,
      Math.round(Number((row as FinishingPriceTier).unitPrice) * 100) / 100 || 0
    );
    if (!Number.isFinite(minQty) || !Number.isFinite(unitPrice)) continue;
    byMin.set(minQty, unitPrice);
  }
  return [...byMin.entries()]
    .map(([minQty, unitPrice]) => ({ minQty, unitPrice }))
    .sort((a, b) => a.minQty - b.minQty)
    .slice(0, 16);
}

export function normalizeFinishingStepPreset(
  item: Partial<FinishingStepPreset> | null | undefined,
  index = 0
): FinishingStepPreset | null {
  const name =
    typeof item?.name === "string" ? item.name.trim().slice(0, 80) : "";
  if (!name) return null;
  const id =
    typeof item?.id === "string" && item.id.trim()
      ? item.id.trim().slice(0, 64)
      : `finishing-${index}`;
  const chargeMode: FinishingChargeMode =
    item?.chargeMode === "per_order" ? "per_order" : "per_piece";
  const unitPrice = Math.max(
    0,
    Math.round(Number(item?.unitPrice || 0) * 100) / 100
  );
  return {
    id,
    name,
    description:
      typeof item?.description === "string"
        ? item.description.trim().slice(0, 280)
        : "",
    enabled: item?.enabled !== false,
    chargeMode,
    unitPrice,
    quantityTiers: normalizeFinishingPriceTiers(item?.quantityTiers),
  };
}

/** Resolve unit/order price for a finishing step at a given piece count. */
export function resolveFinishingStepPrice(
  step: Pick<
    FinishingStepPreset,
    "chargeMode" | "unitPrice" | "quantityTiers"
  >,
  pieceCount: number
): number {
  const base = Math.max(0, Number(step.unitPrice) || 0);
  if (step.chargeMode === "per_order") return base;
  const tiers = normalizeFinishingPriceTiers(step.quantityTiers);
  if (tiers.length === 0) return base;
  const qty = Math.max(0, Math.floor(Number(pieceCount) || 0));
  const sorted = [...tiers].sort((a, b) => b.minQty - a.minQty);
  for (const tier of sorted) {
    if (qty >= tier.minQty) return tier.unitPrice;
  }
  return base;
}

export function finishingStepContractFeeId(stepId: string): string {
  return `finishing:${String(stepId || "").trim().slice(0, 52)}`;
}

export const STARTER_SUBCONTRACT_SERVICES: SubcontractServicePreset[] = [
  {
    id: "sew-on-patches",
    name: "Sew-on patches",
    description: "Send blanks out for patch application, then receive finished goods back",
    enabled: true,
  },
  {
    id: "specialty-embroidery",
    name: "Specialty embroidery",
    description: "Outside embroidery house for high-stitch or specialty work",
    enabled: true,
  },
  {
    id: "laser-etch",
    name: "Laser etch / engraving",
    description: "Vendor laser or engrave on blanks",
    enabled: true,
  },
  {
    id: "specialty-sew",
    name: "Specialty sew / construction",
    description: "Outside sew work before or after decoration",
    enabled: true,
  },
];

export function normalizeSubcontractServicePreset(
  item: Partial<SubcontractServicePreset> | null | undefined,
  index = 0
): SubcontractServicePreset | null {
  const name =
    typeof item?.name === "string" ? item.name.trim().slice(0, 80) : "";
  if (!name) return null;
  const id =
    typeof item?.id === "string" && item.id.trim()
      ? item.id.trim().slice(0, 64)
      : `subcontract-${index}`;
  const defaultVendorName =
    typeof item?.defaultVendorName === "string"
      ? item.defaultVendorName.trim().slice(0, 120)
      : "";
  return {
    id,
    name,
    description:
      typeof item?.description === "string"
        ? item.description.trim().slice(0, 280)
        : "",
    enabled: item?.enabled !== false,
    ...(defaultVendorName ? { defaultVendorName } : {}),
  };
}

export function getSubcontractServiceOptions(
  productionDefaults?: ShopProductionDefaults | null
): SubcontractServicePreset[] {
  return (
    normalizeProductionDefaults(productionDefaults).subcontractServices ?? []
  ).filter((service) => service.enabled !== false);
}

export function resolveSubcontractService(
  serviceId: string | null | undefined,
  productionDefaults?: ShopProductionDefaults | null
): SubcontractServicePreset | undefined {
  const id = String(serviceId || "").trim();
  if (!id) return undefined;
  return (
    normalizeProductionDefaults(productionDefaults).subcontractServices ?? []
  ).find((service) => service.id === id);
}

export function slugifySubcontractServiceId(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base ? `subcontract-${base}` : `subcontract-${Date.now()}`;
}

export function getMeshPresetOptions(
  productionDefaults?: ShopProductionDefaults | null
): { value: string; label: string; mesh: number }[] {
  return (productionDefaults?.meshPresets ?? []).map((preset) => ({
    value: String(preset.mesh),
    label: preset.label || `${preset.mesh} mesh`,
    mesh: preset.mesh,
  }));
}

export function getScreenSizeOptions(
  productionDefaults?: ShopProductionDefaults | null
): { value: string; label: string }[] {
  return (productionDefaults?.screenSizes ?? []).map((size) => ({
    value: size.id,
    label: size.label || `${size.widthIn} × ${size.heightIn}`,
  }));
}

export function getDtfImprintAreaOptions(
  productionDefaults?: ShopProductionDefaults | null
): { value: string; label: string }[] {
  return (productionDefaults?.dtfImprintAreas ?? []).map((area) => ({
    value: area.id,
    label: area.label || `${area.widthIn} × ${area.heightIn}`,
  }));
}

export function getDtfTransferTypeOptions(
  productionDefaults?: ShopProductionDefaults | null
): DtfTransferTypeOption[] {
  const custom = productionDefaults?.dtfTransferTypes ?? [];
  return [...DEFAULT_DTF_TRANSFER_TYPES, ...custom];
}

export function findDtfImprintArea(
  productionDefaults: ShopProductionDefaults | null | undefined,
  areaId: string | undefined
): DtfImprintAreaPreset | undefined {
  if (!areaId) return undefined;
  return (productionDefaults?.dtfImprintAreas ?? []).find(
    (area) => area.id === areaId
  );
}

export function getSqueegeeOptions(
  productionDefaults?: ShopProductionDefaults | null
): SqueegeeOption[] {
  const custom = productionDefaults?.squeegeeOptions ?? [];
  return [...DEFAULT_SQUEEGEE_OPTIONS, ...custom];
}

export function getInkTypeOptions(
  productionDefaults?: ShopProductionDefaults | null
): InkTypeOption[] {
  const custom = productionDefaults?.inkTypes ?? [];
  return [...DEFAULT_INK_TYPE_OPTIONS, ...custom];
}

export function getPrintLocationOptions(
  productionDefaults?: ShopProductionDefaults | null
): PrintLocationOption[] {
  const configured =
    normalizeProductionDefaults(productionDefaults).printLocations ?? [];
  // Settings can persist an explicit empty list; order UIs still fall back to
  // FloPilot starters when the shop has never customized locations.
  if (configured.length > 0) return configured;
  return DEFAULT_PRINT_LOCATIONS;
}

/**
 * Locations for a decoration method. Prefer shop locations tagged for that
 * method; if none exist yet, fall back to the full list so mixed orders stay editable.
 */
export function getPrintLocationOptionsForDecoration(
  productionDefaults: ShopProductionDefaults | null | undefined,
  decoration: string | null | undefined,
  options?: { includeValue?: string | null }
): PrintLocationOption[] {
  const all = getPrintLocationOptions(productionDefaults);
  const deco = String(decoration || "screen_print").trim() || "screen_print";
  let filtered = all.filter(
    (entry) => resolvePrintLocationDecorationType(entry) === deco
  );
  if (filtered.length === 0) filtered = all;

  const includeValue = options?.includeValue?.trim();
  if (
    includeValue &&
    !filtered.some((entry) => entry.value === includeValue)
  ) {
    const current = all.find((entry) => entry.value === includeValue);
    if (current) filtered = [current, ...filtered];
  }
  return filtered;
}

/** When decoration changes, keep the same placement label when possible. */
export function rematchPrintLocationForDecoration(
  currentKey: string | null | undefined,
  decoration: string | null | undefined,
  productionDefaults?: ShopProductionDefaults | null
): { locationKey: string; label: string } {
  const deco = String(decoration || "screen_print").trim() || "screen_print";
  const options = getPrintLocationOptionsForDecoration(
    productionDefaults,
    deco,
    { includeValue: currentKey }
  );
  const key = String(currentKey || "").trim();
  if (key && options.some((entry) => entry.value === key)) {
    return {
      locationKey: key,
      label: resolvePrintLocationLabel(key, productionDefaults),
    };
  }

  const currentLabel = key
    ? resolvePrintLocationLabel(key, productionDefaults)
    : "";
  const byLabel = currentLabel
    ? options.find(
        (entry) =>
          entry.label.trim().toLowerCase() === currentLabel.trim().toLowerCase()
      )
    : undefined;
  if (byLabel) {
    return { locationKey: byLabel.value, label: byLabel.label };
  }

  const first = options[0];
  if (first) {
    return { locationKey: first.value, label: first.label };
  }

  return {
    locationKey: key || "front_chest",
    label: currentLabel || "Front chest",
  };
}

export function getEmbroideryHoopOptions(
  productionDefaults?: ShopProductionDefaults | null
): { value: string; label: string }[] {
  const configured = productionDefaults?.embroideryHoopSizes ?? [];
  const source =
    configured.length > 0 ? configured : STARTER_EMBROIDERY_HOOP_SIZES;
  return source.map((hoop) => ({
    value: hoop.id,
    label: hoop.label || `${hoop.widthIn} × ${hoop.heightIn}`,
  }));
}

export function getEmbroideryBackingOptions(
  productionDefaults?: ShopProductionDefaults | null
): EmbroideryBackingTypeOption[] {
  const custom = productionDefaults?.embroideryBackingTypes ?? [];
  return [...DEFAULT_EMBROIDERY_BACKING_TYPES, ...custom];
}

export function getDecorationTypeOptions(
  productionDefaults?: ShopProductionDefaults | null
): DecorationTypeOption[] {
  const configured =
    normalizeProductionDefaults(productionDefaults).decorationTypes ?? [];
  if (configured.length > 0) return configured;
  return DEFAULT_DECORATION_TYPES;
}

export function resolveDecorationTypeLabel(
  key: string,
  productionDefaults?: ShopProductionDefaults | null
): string {
  const match = getDecorationTypeOptions(productionDefaults).find(
    (option) => option.value === key
  );
  if (match) return match.label;
  return (
    DEFAULT_DECORATION_TYPES.find((option) => option.value === key)?.label ??
    DECORATION_TYPE_FALLBACK_LABELS[key] ??
    key.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

const DECORATION_TYPE_FALLBACK_LABELS: Record<string, string> = {
  screen_print: "Screen Print",
  embroidery: "Embroidery",
  dtf: "DTF",
  vinyl: "Vinyl",
  finishing: "Finishing",
  subcontract: "Subcontract",
};

export function resolvePrintLocationDecorationType(
  location: PrintLocationOption | undefined | null
): string {
  return location?.decorationType?.trim() || "screen_print";
}

export function resolvePrintLocationLabel(
  key: string,
  productionDefaults?: ShopProductionDefaults | null
): string {
  const match = getPrintLocationOptions(productionDefaults).find(
    (option) => option.value === key
  );
  if (match) return match.label;
  return (
    DEFAULT_PRINT_LOCATIONS.find((option) => option.value === key)?.label ??
    key.replace(/_/g, " ").replace(/^loc-/, "")
  );
}

export function defaultPrintLocationKey(
  productionDefaults?: ShopProductionDefaults | null
): string {
  const options = getPrintLocationOptions(productionDefaults);
  return (
    options.find((option) => option.value === "front_chest")?.value ??
    options[0]?.value ??
    "front_chest"
  );
}

export function getWarehouseNames(warehouses?: ShopWarehouse[] | null): string[] {
  return (warehouses ?? []).map((w) => w.name).filter(Boolean);
}

export function normalizeShopSettings(raw?: Partial<ShopSettings> | null): ShopSettings {
  const input = raw ?? {};
  const hasOnboardingField =
    raw &&
    typeof raw === "object" &&
    Object.prototype.hasOwnProperty.call(raw, "onboarding");

  const modules = { ...DEFAULT_SHOP_MODULES };
  if (input.modules) {
    for (const key of SHOP_MODULE_KEYS) {
      if (typeof input.modules[key] === "boolean") {
        modules[key] = input.modules[key];
      }
    }
  }

  const pricingMatrix = normalizePricingMatrix(input.pricingMatrix);
  const pricingRateSheets = normalizeShopPricingRateSheetList(
    pricingMatrix,
    input.pricingRateSheets
  );
  const defaultSheet =
    pricingRateSheets.find((sheet) => sheet.isDefault) ?? pricingRateSheets[0];
  const syncedMatrix = defaultSheet
    ? matrixFromShopPricingRateSheet(defaultSheet)
    : pricingMatrix;

  return {
    shopName:
      typeof input.shopName === "string"
        ? input.shopName.trim()
        : DEFAULT_SHOP_SETTINGS.shopName,
    email:
      typeof input.email === "string"
        ? input.email.trim()
        : DEFAULT_SHOP_SETTINGS.email,
    phone:
      typeof input.phone === "string"
        ? input.phone.trim()
        : DEFAULT_SHOP_SETTINGS.phone,
    timezone:
      typeof input.timezone === "string" && input.timezone.trim()
        ? input.timezone.trim()
        : DEFAULT_SHOP_SETTINGS.timezone,
    taxRate:
      typeof input.taxRate === "number" && Number.isFinite(input.taxRate)
        ? Math.min(1, Math.max(0, input.taxRate))
        : DEFAULT_SHOP_SETTINGS.taxRate,
    modules,
    branding: normalizeTenantBranding(input.branding),
    companyProfile: normalizeCompanyProfile(input.companyProfile),
    estimateDocument: normalizeEstimateDocument(input.estimateDocument),
    invoiceDocument: normalizeInvoiceDocument(input.invoiceDocument),
    paymentOptions: normalizePaymentOptions(input.paymentOptions),
    pricingMatrix: syncedMatrix,
    pricingRateSheets,
    decorationMethods: normalizeDecorationMethods(input.decorationMethods),
    productionDefaults: normalizeProductionDefaults(input.productionDefaults),
    warehouses: normalizeWarehouses(input.warehouses),
    onboarding: hasOnboardingField
        ? normalizeShopOnboarding(input.onboarding, {
            email: typeof input.email === "string" ? input.email : "",
            phone: typeof input.phone === "string" ? input.phone : "",
            branding: normalizeTenantBranding(input.branding),
          })
        : normalizeShopOnboarding(null, {
            email: typeof input.email === "string" ? input.email : "",
            phone: typeof input.phone === "string" ? input.phone : "",
            branding: normalizeTenantBranding(input.branding),
          }),
    shareEmail: normalizeShareEmailSettings(input.shareEmail),
  };
}

export function normalizeDecorationMethods(
  raw?: Partial<ShopDecorationMethods> | null
): ShopDecorationMethods {
  const normalized = { ...DEFAULT_SHOP_DECORATION_METHODS };
  if (!raw || typeof raw !== "object") return normalized;
  for (const key of SHOP_DECORATION_METHOD_KEYS) {
    if (typeof raw[key] === "boolean") {
      normalized[key] = raw[key];
    }
  }
  return normalized;
}

export function isDecorationMethodEnabled(
  settings: ShopSettings | null | undefined,
  methodKey: ShopDecorationMethodKey
): boolean {
  if (!settings) return DEFAULT_SHOP_DECORATION_METHODS[methodKey];
  return settings.decorationMethods?.[methodKey] !== false;
}

export function isModuleEnabled(
  settings: ShopSettings | null | undefined,
  moduleKey: ShopModuleKey
): boolean {
  if (!settings) return DEFAULT_SHOP_MODULES[moduleKey];
  return settings.modules[moduleKey] !== false;
}

export function countEnabledModules(modules: ShopModules): number {
  return SHOP_MODULE_KEYS.filter((key) => modules[key]).length;
}
