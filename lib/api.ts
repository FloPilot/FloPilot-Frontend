import { supplierStyleRef } from "@/lib/supplier-integrations";
import type { PlatformTeamMember } from "@/lib/platform-team";
import type { NewCustomerInput } from "@/lib/customers";
import type { NewOrderFormInput } from "@/lib/create-order";
import type { ShopSettings } from "@/lib/shop-settings";
import type { StaffRole } from "@/lib/staff-roles";
import type { StaffAccess } from "@/lib/staff-access";
import type { SupportTicket } from "@/lib/support-tickets";
import type { Customer, DashboardStats, Order, StaffNotification } from "@/types";
import type { ReportDateRange } from "@/lib/reports/report-date-range";
import type { SavedCustomReport } from "@/lib/reports/custom-report-builder";

export function getApiBaseUrl() {
  const base =
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    "https://us-central1-flopilot-499021.cloudfunctions.net";
  return base.replace(/\/$/, "");
}

function resolveFunctionUrl(functionName: string): string {
  if (
    functionName === "askReportAssistant" &&
    process.env.NEXT_PUBLIC_API_ASK_REPORT_ASSISTANT
  ) {
    return process.env.NEXT_PUBLIC_API_ASK_REPORT_ASSISTANT.replace(/\/$/, "");
  }
  return `${getApiBaseUrl()}/${functionName}`;
}

export type ApiError = {
  error: string;
  code?: string;
};

/** Session cache so re-opening Edit blank does not wait on supplier again. */
const styleDetailClientCache = new Map<
  string,
  import("@/lib/supplier-integrations").SupplierStyleDetail
>();

function styleDetailMatchesRequest(
  requested: import("@/lib/supplier-integrations").SupplierStyleSummary,
  loaded: import("@/lib/supplier-integrations").SupplierStyleDetail
): boolean {
  const requestedId =
    requested.styleId != null ? String(requested.styleId) : null;
  const loadedId = loaded.styleId != null ? String(loaded.styleId) : null;
  if (requestedId && loadedId && requestedId !== loadedId) return false;

  if (
    requested.brandName?.trim() &&
    loaded.brandName.trim().toLowerCase() !==
      requested.brandName.trim().toLowerCase()
  ) {
    return false;
  }

  if (
    requested.styleName?.trim() &&
    loaded.styleName.trim().toLowerCase() !==
      requested.styleName.trim().toLowerCase()
  ) {
    return false;
  }

  return true;
}

export async function callApi<T>(
  functionName: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string | null;
    query?: Record<string, string | undefined>;
    /** Abort / fail the request after this many ms (default: no timeout). */
    timeoutMs?: number;
  } = {}
): Promise<T> {
  const { method = "GET", body, token, query, timeoutMs } = options;
  const url = new URL(resolveFunctionUrl(functionName));

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value) url.searchParams.set(key, value);
    }
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const controller =
    timeoutMs && timeoutMs > 0 ? new AbortController() : null;
  const timer =
    controller && timeoutMs
      ? window.setTimeout(() => controller.abort(), timeoutMs)
      : null;

  try {
    const res = await fetch(url.toString(), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: controller?.signal,
    });

    if (res.status === 204) {
      return undefined as T;
    }

    const data = await res.json();

    if (!res.ok) {
      const err = data as ApiError;
      throw new Error(err.error || `API error ${res.status}`);
    }

    return data as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error(
        "Catalog request timed out. Check your connection and try again."
      );
    }
    throw err;
  } finally {
    if (timer != null) window.clearTimeout(timer);
  }
}

// ─── Auth ───────────────────────────────────────────────────────────────────

export type MeResponse = (
  | {
      type: "staff";
      user: {
        id: string;
        name: string;
        email: string;
        role: StaffRole;
        access?: StaffAccess | null;
        /** Departments this staff member works in (for targeted note popups). */
        departments?: import("@/lib/departments").DepartmentSlug[];
      };
      tenant: {
        id: string;
        name: string;
        slug: string;
        settings: ShopSettings;
      };
    }
  | {
      type: "portal";
      customer: {
        id: string;
        name: string;
        company?: string;
        email?: string;
        [key: string]: unknown;
      };
      tenant: {
        id: string;
        name: string;
        slug: string;
        settings: ShopSettings;
      };
    }
  | {
      type: "none";
      needsRegistration: boolean;
      needsPortalClaim?: boolean;
      email: string;
      name?: string;
    }
) & {
  platformTeam?: PlatformTeamMember | null;
};

export async function fetchMe(token: string) {
  return callApi<MeResponse>("getMe", { token });
}

/** Public — emails a Firebase Auth password-reset link via Resend. */
export async function requestPasswordReset(body: {
  email: string;
  continuePath?: string;
  /** Origin of the app UI (e.g. http://localhost:3000) for the email link. */
  appOrigin?: string;
}) {
  return callApi<{
    ok: boolean;
    message: string;
    dev?: boolean;
    resetUrl?: string;
  }>("requestPasswordReset", {
    method: "POST",
    body,
  });
}

export type UserTenantSummary = {
  kind?: "staff";
  tenantId: string;
  userId: string;
  name: string;
  /** Staff member display name on this shop (used to prefill create-shop) */
  memberName?: string;
  slug: string;
  logoUrl: string;
  /** Brand accent for initials avatar when no logo is set */
  primaryColor?: string;
  role: StaffRole;
};

export type UserPortalSummary = {
  kind: "portal";
  tenantId: string;
  customerId: string;
  name: string;
  company?: string;
  memberName?: string;
  slug: string;
  logoUrl: string;
  primaryColor?: string;
  linkedAt?: string | null;
};

export async function listUserTenants(token: string) {
  return callApi<{ tenants: UserTenantSummary[]; portals?: UserPortalSummary[] }>(
    "listUserTenants",
    { token }
  );
}

export async function switchTenant(token: string, tenantId: string) {
  return callApi<{
    user: {
      id: string;
      name: string;
      email: string;
      role: StaffRole;
      access?: StaffAccess | null;
    };
    tenant: {
      id: string;
      name: string;
      slug: string;
      settings: ShopSettings;
    };
    message: string;
  }>("switchTenant", { method: "POST", body: { tenantId }, token });
}

export async function switchPortal(
  token: string,
  payload: { tenantId: string; customerId: string }
) {
  return callApi<{
    ok: boolean;
    membership: UserPortalSummary;
    message: string;
  }>("switchPortal", { method: "POST", body: payload, token });
}

export type CustomerPortalInvite = {
  expired?: boolean;
  reactivateUrl?: string;
  shop?: {
    name: string;
    email: string;
    phone: string;
    logoUrl: string;
    primaryColor: string;
  };
  customer?: {
    name: string;
    company: string;
    email: string;
  };
  hasAccount?: boolean;
  accountEmail?: string | null;
  portalExpiresAt?: string | null;
};

export async function fetchCustomerPortalInvite(inviteToken: string) {
  return callApi<CustomerPortalInvite>("getCustomerPortalInvite", {
    query: { token: inviteToken },
  });
}

export async function claimCustomerPortal(
  authToken: string,
  inviteToken: string,
  body?: { name?: string }
) {
  return callApi<{
    ok: boolean;
    membership: UserPortalSummary;
    message: string;
  }>("claimCustomerPortal", {
    method: "POST",
    token: authToken,
    body: { token: inviteToken, ...(body || {}) },
  });
}

export async function fetchTenantSettings(token: string) {
  return callApi<{ settings: ShopSettings }>("getTenantSettings", { token });
}

export async function updateTenantSettings(
  token: string,
  patch: Partial<ShopSettings> & {
    modules?: Partial<ShopSettings["modules"]>;
    branding?: Partial<ShopSettings["branding"]>;
    onboarding?: Partial<ShopSettings["onboarding"]>;
    pricingMatrix?: Partial<ShopSettings["pricingMatrix"]>;
    shareEmail?: Partial<ShopSettings["shareEmail"]>;
  }
) {
  return callApi<{ settings: ShopSettings }>("updateTenantSettings", {
    method: "PATCH",
    body: patch,
    token,
  });
}

// ─── Supplier integrations ───────────────────────────────────────────────────

export async function fetchSupplierIntegrations(token: string) {
  return callApi<{ integrations: import("@/lib/supplier-integrations").SupplierIntegration[] }>(
    "getSupplierIntegrations",
    { token }
  );
}

export async function verifySsActivewearIntegration(token: string) {
  return callApi<{ integration: import("@/lib/supplier-integrations").SupplierIntegration }>(
    "verifySsActivewearIntegration",
    { method: "POST", body: {}, token }
  );
}

/** @deprecated Use verifySsActivewearIntegration */
export async function verifySupplierIntegration(
  token: string,
  provider: import("@/lib/supplier-integrations").SupplierProviderId = "ssActivewear"
) {
  if (provider === "sanMar") return verifySanMarIntegration(token);
  return verifySsActivewearIntegration(token);
}

export async function verifySanMarIntegration(token: string) {
  return callApi<{ integration: import("@/lib/supplier-integrations").SupplierIntegration }>(
    "verifySanMarIntegration",
    { method: "POST", body: {}, token }
  );
}

export async function connectSsActivewearIntegration(
  token: string,
  payload: { accountNumber: string; apiKey: string }
) {
  return callApi<{ integration: import("@/lib/supplier-integrations").SupplierIntegration }>(
    "connectSsActivewearIntegration",
    {
      method: "POST",
      body: payload,
      token,
    }
  );
}

export async function connectSanMarIntegration(
  token: string,
  payload: {
    customerNumber: string;
    username: string;
    password: string;
    useTest?: boolean;
  }
) {
  return callApi<{ integration: import("@/lib/supplier-integrations").SupplierIntegration }>(
    "connectSanMarIntegration",
    {
      method: "POST",
      body: payload,
      token,
    }
  );
}

export async function disconnectSsActivewearIntegration(token: string) {
  return callApi<{ integration: import("@/lib/supplier-integrations").SupplierIntegration }>(
    "disconnectSsActivewearIntegration",
    { method: "POST", body: {}, token }
  );
}

export async function disconnectSanMarIntegration(token: string) {
  return callApi<{ integration: import("@/lib/supplier-integrations").SupplierIntegration }>(
    "disconnectSanMarIntegration",
    { method: "POST", body: {}, token }
  );
}

export async function disconnectSupplierIntegration(
  token: string,
  provider: import("@/lib/supplier-integrations").SupplierProviderId
) {
  if (provider === "sanMar") return disconnectSanMarIntegration(token);
  return disconnectSsActivewearIntegration(token);
}

// ─── Accounting / QuickBooks ────────────────────────────────────────────────

export async function fetchAccountingIntegrations(token: string) {
  return callApi<{
    integrations: import("@/lib/accounting-integrations").AccountingIntegration[];
    appConfigured: boolean;
    environment: "sandbox" | "production";
  }>("getAccountingIntegrations", { token });
}

export async function startQuickBooksOAuth(token: string) {
  return callApi<{ authorizeUrl: string; redirectUri: string }>(
    "startQuickBooksOAuth",
    { method: "POST", token, body: {} }
  );
}

export async function completeQuickBooksOAuth(
  token: string,
  input: { code: string; state: string; realmId: string }
) {
  return callApi<{
    integration: import("@/lib/accounting-integrations").AccountingIntegration;
  }>("completeQuickBooksOAuth", {
    method: "POST",
    token,
    body: input,
  });
}

export async function verifyQuickBooks(token: string) {
  return callApi<{
    integration: import("@/lib/accounting-integrations").AccountingIntegration;
  }>("verifyQuickBooks", { method: "POST", token, body: {} });
}

export async function disconnectQuickBooks(token: string) {
  return callApi<{
    integration: import("@/lib/accounting-integrations").AccountingIntegration;
  }>("disconnectQuickBooks", { method: "POST", token, body: {} });
}

// ─── Payments / Stripe ──────────────────────────────────────────────────────

export async function fetchPaymentIntegrations(token: string) {
  return callApi<{
    integrations: import("@/lib/payment-integrations").PaymentIntegration[];
    appConfigured: boolean;
    mode: "test" | "live";
    publishableKey?: string | null;
    platformFeePercent?: number;
  }>("getPaymentIntegrations", { token });
}

export async function startStripeConnect(token: string) {
  return callApi<{
    authorizeUrl: string;
    accountId: string;
    integration: import("@/lib/payment-integrations").PaymentIntegration;
  }>("startStripeConnect", { method: "POST", token, body: {} });
}

export async function refreshStripeConnect(token: string) {
  return callApi<{
    integration: import("@/lib/payment-integrations").PaymentIntegration;
  }>("refreshStripeConnect", { method: "POST", token, body: {} });
}

export async function disconnectStripe(token: string) {
  return callApi<{
    integration: import("@/lib/payment-integrations").PaymentIntegration;
  }>("disconnectStripe", { method: "POST", token, body: {} });
}

export async function createOrderPaymentCheckout(
  token: string,
  input: { orderId: string; successUrl?: string; cancelUrl?: string }
) {
  return callApi<{
    payUrl: string;
    sessionId: string;
    balance: number;
    order: import("@/types").Order;
  }>("createOrderPaymentCheckout", {
    method: "POST",
    token,
    body: input,
  });
}

export async function createOrderPayLink(
  token: string,
  input: {
    orderId: string;
    orderIds?: string[];
    provider?: "stripe" | "quickbooks" | "auto";
    successUrl?: string;
    cancelUrl?: string;
  }
) {
  return callApi<{
    provider: "stripe" | "quickbooks";
    payUrl: string;
    sessionId?: string | null;
    invoiceId?: string | null;
    balance?: number | null;
    order: import("@/types").Order;
    orderIds?: string[];
  }>("createOrderPayLink", {
    method: "POST",
    token,
    body: input,
  });
}

export async function recordInvoicePayments(
  token: string,
  input: {
    payments: Array<{ orderId: string; amount?: number }>;
    method: string;
    note?: string;
    syncQuickBooks?: boolean;
  }
) {
  return callApi<{
    orders: import("@/types").Order[];
    quickbooks?: {
      ok?: boolean;
      reason?: string;
      message?: string;
      paymentId?: string | null;
      invoiceCount?: number;
    } | null;
  }>("recordInvoicePayments", {
    method: "POST",
    token,
    body: input,
  });
}

export async function updateQuickBooksSettings(
  token: string,
  settings: Partial<import("@/lib/accounting-integrations").QuickBooksSettings>
) {
  return callApi<{
    integration: import("@/lib/accounting-integrations").AccountingIntegration;
  }>("updateQuickBooksSettings", {
    method: "POST",
    token,
    body: settings,
  });
}

export async function listQuickBooksItems(token: string) {
  return callApi<{
    items: import("@/lib/accounting-integrations").QuickBooksCatalogItem[];
    companyName?: string | null;
    realmId?: string;
  }>("listQuickBooksItems", { token });
}

export async function createQuickBooksItem(
  token: string,
  input: { name: string }
) {
  return callApi<{
    item: import("@/lib/accounting-integrations").QuickBooksCatalogItem;
    companyName?: string | null;
    realmId?: string;
  }>("createQuickBooksItem", {
    method: "POST",
    token,
    body: input,
  });
}

export async function pushOrderToQuickBooks(
  token: string,
  input: {
    orderId: string;
    documentType?: import("@/lib/accounting-integrations").QuickBooksDocumentType;
    documentTypes?: import("@/lib/accounting-integrations").QuickBooksDocumentType[];
  }
) {
  return callApi<{
    order: import("@/types").Order;
    results: Array<{
      documentType: import("@/lib/accounting-integrations").QuickBooksDocumentType;
      action: "created" | "updated";
      quickbooksId: string;
      docNumber: string;
      totalAmt?: number;
    }>;
    documentType: import("@/lib/accounting-integrations").QuickBooksDocumentType;
    action: "created" | "updated";
    quickbooksId: string;
    docNumber: string;
    totalAmt?: number;
    customerName?: string;
  }>("pushOrderToQuickBooks", {
    method: "POST",
    token,
    body: input,
  });
}

export async function searchSupplierCatalog(
  token: string,
  query: string,
  options: {
    provider?: import("@/lib/supplier-integrations").SupplierProviderId;
    brand?: string;
    limit?: number;
  } = {}
) {
  const provider = options.provider ?? "ssActivewear";
  const fn =
    provider === "sanMar" ? "searchSanMarCatalog" : "searchSupplierCatalog";
  return callApi<{
    provider: string;
    query: string;
    brand: string | null;
    results: import("@/lib/supplier-integrations").SupplierStyleSummary[];
  }>(fn, {
    token,
    query: {
      q: query,
      brand: options.brand || undefined,
      limit: options.limit != null ? String(options.limit) : undefined,
    },
  });
}

export async function fetchSupplierBrands(
  token: string,
  provider: import("@/lib/supplier-integrations").SupplierProviderId = "ssActivewear"
) {
  const fn = provider === "sanMar" ? "listSanMarBrands" : "listSupplierBrands";
  return callApi<{
    provider: string;
    brands: import("@/lib/supplier-integrations").SupplierBrand[];
  }>(fn, { token });
}

export async function fetchSupplierStyleDetail(
  token: string,
  style: import("@/lib/supplier-integrations").SupplierStyleSummary,
  provider: import("@/lib/supplier-integrations").SupplierProviderId = "ssActivewear"
) {
  const cacheKey = [
    "v2",
    provider,
    style.partNumber || "",
    style.styleId != null ? String(style.styleId) : "",
    style.brandName || "",
    style.styleName || "",
  ]
    .join(":")
    .toLowerCase();
  const cached = styleDetailClientCache.get(cacheKey);
  if (cached && styleDetailMatchesRequest(style, cached)) {
    return {
      provider,
      style: cached,
    };
  }
  if (cached) {
    styleDetailClientCache.delete(cacheKey);
  }

  const fn =
    provider === "sanMar" ? "getSanMarStyleDetail" : "getSupplierStyleDetail";
  const result = await callApi<{
    provider: string;
    style: import("@/lib/supplier-integrations").SupplierStyleDetail;
  }>(fn, {
    token,
    timeoutMs: 25_000,
    query: {
      styleRef: supplierStyleRef(style),
      styleId: style.styleId != null ? String(style.styleId) : undefined,
      brandName: style.brandName || undefined,
      styleName: style.styleName || undefined,
      partNumber: style.partNumber || undefined,
    },
  });

  if (result.style && !styleDetailMatchesRequest(style, result.style)) {
    throw new Error(
      `Catalog returned ${result.style.brandName} ${result.style.styleName} instead of ${style.brandName} ${style.styleName}. Please try again.`
    );
  }

  if (result.style) {
    styleDetailClientCache.set(cacheKey, result.style);
  }
  return result;
}

// ─── Team ───────────────────────────────────────────────────────────────────

export type TeamMember = {
  id: string;
  name: string;
  email: string;
  /** Direct dial shown on estimates / customer emails */
  phone?: string | null;
  role: StaffRole;
  status?: "active" | "disabled";
  access?: StaffAccess | null;
  tags?: string[];
  /** Shop floor departments this person belongs to. */
  departments?: import("@/lib/departments").DepartmentSlug[];
  createdAt: string;
};

export type TeamInvite = {
  id: string;
  email: string;
  name: string;
  role: StaffRole;
  access?: StaffAccess | null;
  status: "pending" | "accepted" | "cancelled" | "expired";
  invitedByName?: string;
  expiresAt: string;
  createdAt: string;
};

export async function listTeamMembers(token: string) {
  return callApi<{ members: TeamMember[]; invites: TeamInvite[] }>(
    "listTeamMembers",
    { token }
  );
}

export async function inviteTeamMember(
  token: string,
  body: { email: string; name: string; role: StaffRole; access?: StaffAccess | null }
) {
  return callApi<{
    invite: TeamInvite | null;
    inviteUrl: string | null;
    addedDirectly?: boolean;
    member?: TeamMember | null;
    message?: string;
    email: { sent: boolean; dev?: boolean; message?: string; error?: string };
  }>("inviteTeamMember", { method: "POST", body, token });
}

export async function updateTeamMember(
  token: string,
  userId: string,
  body: {
    name?: string;
    phone?: string | null;
    role?: StaffRole;
    access?: StaffAccess | null;
    tags?: string[];
    departments?: import("@/lib/departments").DepartmentSlug[];
  }
) {
  return callApi<{ member: TeamMember }>("updateTeamMember", {
    method: "PATCH",
    body: { userId, ...body },
    token,
  });
}

export async function removeTeamMember(token: string, userId: string) {
  return callApi<{ ok: boolean }>("removeTeamMember", {
    method: "DELETE",
    query: { userId },
    token,
  });
}

export async function cancelTeamInvite(token: string, inviteId: string) {
  return callApi<{ ok: boolean }>("cancelTeamInvite", {
    method: "DELETE",
    query: { inviteId },
    token,
  });
}

export async function fetchTeamInvite(token: string) {
  return callApi<{
    email: string;
    name: string;
    role: StaffRole;
    roleLabel: string;
    shopName: string;
    expiresAt: string;
  }>("getTeamInvite", { query: { token } });
}

export async function acceptTeamInvite(
  firebaseToken: string,
  inviteToken: string
) {
  return callApi<{
    tenantId: string;
    user: TeamMember;
    tenant: { id: string; name: string; slug: string } | null;
    message: string;
  }>("acceptTeamInvite", {
    method: "POST",
    body: { token: inviteToken },
    token: firebaseToken,
  });
}

export async function registerShop(
  token: string,
  body: { shopName: string; slug?: string; adminName?: string }
) {
  return callApi<{
    tenantId: string;
    tenant: unknown;
    user: { id?: string; name?: string; email?: string; role?: StaffRole };
    message?: string;
  }>("registerTenant", {
    method: "POST",
    body,
    token,
  });
}

// ─── Support / feedback tickets ─────────────────────────────────────────────

export type CreateSupportTicketInput = {
  title: string;
  description: string;
  category: SupportTicket["category"];
  priority?: SupportTicket["priority"];
  pageUrl?: string;
  attachmentUrl?: string;
  attachmentName?: string;
};

export async function createSupportTicket(
  token: string,
  body: CreateSupportTicketInput
) {
  return callApi<{ ticket: SupportTicket }>("createSupportTicket", {
    method: "POST",
    body,
    token,
  });
}

export async function listSupportTickets(token: string) {
  return callApi<{ tickets: SupportTicket[] }>("listSupportTickets", { token });
}

export async function listAllSupportTickets(token: string) {
  return callApi<{ tickets: SupportTicket[] }>("listAllSupportTickets", {
    token,
  });
}

export async function updateSupportTicket(
  token: string,
  ticketId: string,
  body: {
    status?: SupportTicket["status"];
    adminNote?: string;
    assignedToMemberId?: string | null;
  }
) {
  return callApi<{ ticket: SupportTicket }>("updateSupportTicket", {
    method: "PATCH",
    body: { ticketId, ...body },
    token,
  });
}

export async function listPlatformTeamMembers(token: string) {
  return callApi<{ members: PlatformTeamMember[] }>("listPlatformTeamMembers", {
    token,
  });
}

export async function createPlatformTeamMember(
  token: string,
  body: {
    email: string;
    name: string;
    role?: PlatformTeamMember["role"];
  }
) {
  return callApi<{ member: PlatformTeamMember }>("createPlatformTeamMember", {
    method: "POST",
    body,
    token,
  });
}

export async function updatePlatformTeamMember(
  token: string,
  memberId: string,
  body: {
    name?: string;
    role?: PlatformTeamMember["role"];
    status?: PlatformTeamMember["status"];
  }
) {
  return callApi<{ member: PlatformTeamMember }>("updatePlatformTeamMember", {
    method: "POST",
    body: { memberId, ...body },
    token,
  });
}

export async function removePlatformTeamMember(token: string, memberId: string) {
  return callApi<{ removed: boolean; id: string }>("removePlatformTeamMember", {
    method: "POST",
    body: { memberId },
    token,
  });
}

// ─── Dashboard ──────────────────────────────────────────────────────────────

export type DashboardStatsResponse = DashboardStats & {
  recentOrders?: Order[];
  generatedAt?: string;
};

export async function fetchDashboardStats(token: string) {
  return callApi<{ stats: DashboardStatsResponse }>("getDashboardStats", {
    token,
  });
}

// ─── Reports AI ─────────────────────────────────────────────────────────────

export type AskReportAssistantResponse = {
  reply: string;
  reportId: string | null;
  customReport: SavedCustomReport | null;
  suggestions: string[];
  contextSummary?: Record<string, number | string>;
  model?: string;
};

export async function askReportAssistant(
  token: string,
  input: {
    message: string;
    dateRange?: ReportDateRange;
    history?: Array<{ role: "user" | "assistant"; content: string }>;
  }
) {
  return callApi<AskReportAssistantResponse>("askReportAssistant", {
    method: "POST",
    token,
    body: input,
  });
}

// ─── Customers ──────────────────────────────────────────────────────────────

export async function listCustomers(token: string, search?: string) {
  return callApi<{ customers: Customer[] }>("listCustomers", {
    token,
    query: search ? { search } : undefined,
  });
}

export async function getCustomer(token: string, customerId: string) {
  return callApi<{ customer: Customer }>("getCustomer", {
    token,
    query: { customerId },
  });
}

export async function createCustomer(token: string, input: NewCustomerInput) {
  return callApi<{ customer: Customer }>("createCustomer", {
    method: "POST",
    body: input,
    token,
  });
}

export type CustomerUpdate = Partial<NewCustomerInput> & {
  /** https URL or inline data URL; null clears the logo */
  logoUrl?: string | null;
  /** Production accent color key; null clears to auto */
  accentColorKey?: string | null;
  /** Structured billing address object (preferred) */
  billingAddress?: import("@/types").CustomerBillingAddress | string;
  shippingLocations?: import("@/types").CustomerShippingLocation[];
  thirdPartyShippingAccounts?: import("@/types").ThirdPartyShippingAccount[];
  contacts?: import("@/types").CustomerContact[];
  accountNotes?: import("@/types").CustomerNote[];
  subCustomers?: import("@/types").SubCustomer[];
  negotiatedPricing?: import("@/types").CustomerNegotiatedPricing;
  salesRepId?: string | null;
  /** Account # for estimates; pass "auto" to allocate the next number */
  customerNumber?: string | null | "auto";
  paymentTermsDays?: number | null;
  paymentTermsLabel?: string | null;
  taxExempt?: boolean;
  taxExemptNumber?: string;
};

export async function updateCustomer(
  token: string,
  customerId: string,
  updates: CustomerUpdate
) {
  return callApi<{ customer: Customer; ordersUpdated?: number }>(
    "updateCustomer",
    {
      method: "PATCH",
      body: { customerId, ...updates },
      token,
    }
  );
}

export async function uploadCustomerTaxDocument(
  token: string,
  customerId: string,
  payload: {
    name: string;
    kind: import("@/types").CustomerTaxDocument["kind"];
    contentBase64?: string;
    contentType?: string;
    inlineDataUrl?: string;
    uploadedBy?: string;
  }
) {
  return callApi<{ customer: Customer }>("uploadCustomerTaxDocument", {
    method: "POST",
    body: { customerId, ...payload },
    token,
  });
}

export async function deleteCustomerTaxDocument(
  token: string,
  customerId: string,
  documentId: string
) {
  return callApi<{ customer: Customer }>("deleteCustomerTaxDocument", {
    method: "POST",
    body: { customerId, documentId },
    token,
  });
}

export async function uploadCustomerFile(
  token: string,
  customerId: string,
  payload: {
    name: string;
    kind?: import("@/types").CustomerFile["kind"];
    contentBase64?: string;
    contentType?: string;
    inlineDataUrl?: string;
    size?: number;
    uploadedBy?: string;
  }
) {
  return callApi<{ customer: Customer }>("uploadCustomerFile", {
    method: "POST",
    body: { customerId, ...payload },
    token,
  });
}

export async function deleteCustomerFile(
  token: string,
  customerId: string,
  fileId: string
) {
  return callApi<{ customer: Customer }>("deleteCustomerFile", {
    method: "POST",
    body: { customerId, fileId },
    token,
  });
}

export async function archiveCustomer(token: string, customerId: string) {
  return callApi<{ customer: Customer; archivedOrders: number }>(
    "archiveCustomer",
    {
      method: "POST",
      body: { customerId },
      token,
    }
  );
}

export async function restoreCustomer(token: string, customerId: string) {
  return callApi<{ customer: Customer; restoredOrders: number }>(
    "restoreCustomer",
    {
      method: "POST",
      body: { customerId },
      token,
    }
  );
}

// ─── Order list views ────────────────────────────────────────────────────────

export async function fetchOrderListViews(token: string) {
  return callApi<import("@/lib/order-list-columns").OrderListViewsState>(
    "getOrderListViews",
    { token }
  );
}

export async function saveOrderListView(
  token: string,
  body: {
    id?: string;
    name: string;
    columns: import("@/lib/order-list-columns").OrdersListColumnId[];
    columnLabels?: Partial<
      Record<import("@/lib/order-list-columns").OrdersListColumnId, string>
    >;
    shared?: boolean;
    scope?: import("@/lib/workspace-scope").WorkspaceScope | null;
  }
) {
  return callApi<{ view: import("@/lib/order-list-columns").OrderListViewRecord }>(
    "saveOrderListView",
    { method: "POST", body, token }
  );
}

export async function deleteOrderListView(token: string, viewId: string) {
  return callApi<{ ok: boolean }>("deleteOrderListView", {
    method: "POST",
    body: { viewId },
    token,
  });
}

export async function setActiveOrderListView(
  token: string,
  viewId: string | null
) {
  return callApi<{
    activeViewId: string | null;
    activeColumns: import("@/lib/order-list-columns").OrdersListColumnId[];
    activeColumnLabels?: Partial<
      Record<import("@/lib/order-list-columns").OrdersListColumnId, string>
    >;
  }>("setActiveOrderListView", {
    method: "POST",
    body: { viewId },
    token,
  });
}

// ─── Dashboard views ─────────────────────────────────────────────────────────

export async function fetchDashboardViews(token: string) {
  return callApi<import("@/lib/dashboard-layout").DashboardViewsState>(
    "getDashboardViews",
    { token }
  );
}

export async function saveDashboardView(
  token: string,
  body: {
    id?: string;
    name: string;
    layout: import("@/lib/dashboard-layout").DashboardWidgetId[];
    shared?: boolean;
    scope?: import("@/lib/workspace-scope").WorkspaceScope | null;
  }
) {
  return callApi<{ view: import("@/lib/dashboard-layout").DashboardViewRecord }>(
    "saveDashboardView",
    { method: "POST", body, token }
  );
}

export async function deleteDashboardView(token: string, viewId: string) {
  return callApi<{ ok: boolean }>("deleteDashboardView", {
    method: "POST",
    body: { viewId },
    token,
  });
}

export async function setActiveDashboardView(
  token: string,
  viewId: string | null,
  layout?: import("@/lib/dashboard-layout").DashboardWidgetId[]
) {
  return callApi<{
    activeViewId: string | null;
    activeLayout: import("@/lib/dashboard-layout").DashboardWidgetId[];
  }>("setActiveDashboardView", {
    method: "POST",
    body: { viewId, ...(layout !== undefined ? { layout } : {}) },
    token,
  });
}

// ─── Orders ─────────────────────────────────────────────────────────────────

export type ListOrdersQuery = {
  search?: string;
  status?: string;
  type?: string;
  customerId?: string;
  archived?: "only" | "include";
};

export async function listOrders(token: string, query?: ListOrdersQuery) {
  return callApi<{ orders: Order[] }>("listOrders", {
    token,
    query,
  });
}

export async function getOrder(token: string, orderId: string) {
  return callApi<{ order: Order }>("getOrder", {
    token,
    query: { orderId },
  });
}

export async function createOrderFromForm(token: string, form: NewOrderFormInput) {
  return callApi<{ order: Order }>("createOrder", {
    method: "POST",
    body: { form },
    token,
  });
}

export async function updateOrder(
  token: string,
  orderId: string,
  updates: Partial<
    Omit<Order, "orderDate" | "shipDate" | "inHandsDate">
  > & {
    paymentMethod?: string;
    paymentNote?: string;
    /** Pass null to clear a date field. */
    orderDate?: string | null;
    shipDate?: string | null;
    inHandsDate?: string | null;
  }
) {
  return callApi<{ order: Order }>("updateOrder", {
    method: "PATCH",
    body: { orderId, ...updates },
    token,
  });
}

export async function updateOrderProductionRun(
  token: string,
  orderId: string,
  linkedOrderIds: string[],
  eventGangs?: Array<{
    id?: string;
    members: Array<{
      orderId: string;
      jobId: string;
      imprintId: string;
    }>;
  }>
) {
  return callApi<{ order: Order; orders: Order[] }>(
    "updateOrderProductionRun",
    {
      method: "POST",
      body: {
        orderId,
        linkedOrderIds,
        ...(eventGangs !== undefined ? { eventGangs } : {}),
      },
      token,
    }
  );
}

export async function reorderOrder(token: string, orderId: string) {
  return callApi<{ id: string; number: string; order: Order }>("reorderOrder", {
    method: "POST",
    body: { orderId },
    token,
  });
}

export async function archiveOrder(
  token: string,
  orderId: string,
  options?: { includeOrderData?: boolean }
) {
  return callApi<{ order: Order }>("archiveOrder", {
    method: "POST",
    body: {
      orderId,
      includeOrderData: Boolean(options?.includeOrderData),
    },
    token,
  });
}

export async function bulkArchiveOrders(
  token: string,
  orderIds: string[],
  options?: { includeOrderData?: boolean }
) {
  return callApi<{
    orders: Order[];
    archivedCount: number;
    requestedCount: number;
    includeOrderData: boolean;
    errors: Array<{ orderId: string; error: string }>;
  }>("bulkArchiveOrders", {
    method: "POST",
    body: {
      orderIds,
      includeOrderData: Boolean(options?.includeOrderData),
    },
    token,
  });
}

export async function restoreOrder(token: string, orderId: string) {
  return callApi<{ order: Order }>("restoreOrder", {
    method: "POST",
    body: { orderId },
    token,
  });
}

export async function addProductionJob(
  token: string,
  orderId: string,
  job: import("@/types").Job
) {
  return callApi<{ order: Order }>("addProductionJob", {
    method: "POST",
    body: { orderId, ...job },
    token,
  });
}

export async function removeProductionJob(
  token: string,
  orderId: string,
  jobId: string
) {
  return callApi<{ order: Order }>("removeProductionJob", {
    method: "POST",
    body: { orderId, jobId },
    token,
  });
}

export async function updateProductionJobLineItems(
  token: string,
  orderId: string,
  jobId: string,
  lineItemIds: string[],
  blankAssignments?: Array<{ lineItemId: string; sizes?: string[] }>
) {
  return callApi<{ order: Order }>("updateProductionJobLineItems", {
    method: "PATCH",
    body: {
      orderId,
      jobId,
      lineItemIds,
      ...(blankAssignments !== undefined ? { blankAssignments } : {}),
    },
    token,
  });
}

export async function sendOrderMessage(
  token: string,
  orderId: string,
  content: string,
  author = "Shop"
) {
  return callApi<{ order: Order }>("sendOrderMessage", {
    method: "POST",
    body: { orderId, content, author },
    token,
  });
}

export async function addOrderInternalNote(
  token: string,
  orderId: string,
  content: string,
  author = "Shop",
  options?: {
    targetDepartment?: import("@/lib/departments").DepartmentSlug | null;
  }
) {
  return callApi<{ order: Order }>("addOrderInternalNote", {
    method: "POST",
    body: {
      orderId,
      content,
      author,
      ...(options?.targetDepartment
        ? { targetDepartment: options.targetDepartment }
        : {}),
    },
    token,
  });
}

export async function acknowledgeOrderInternalNotes(
  token: string,
  items: Array<{ orderId: string; noteId: string }>
) {
  return callApi<{ orders: Order[] }>("acknowledgeOrderInternalNotes", {
    method: "POST",
    body: { items },
    token,
  });
}

export async function addOrderFile(
  token: string,
  orderId: string,
  file: Omit<import("@/types").OrderFile, "id" | "uploadedAt">
) {
  return callApi<{ order: Order }>("addOrderFile", {
    method: "POST",
    body: { orderId, ...file },
    token,
  });
}

export async function uploadOrderFile(
  token: string,
  orderId: string,
  payload: {
    name: string;
    kind: import("@/types").OrderFileKind;
    uploadedBy: string;
    contentBase64: string;
    contentType: string;
    notes?: string;
    jobId?: string;
    imprintId?: string;
  }
) {
  return callApi<{ order: Order }>("uploadOrderFile", {
    method: "POST",
    body: { orderId, ...payload },
    token,
  });
}

export async function updateOrderFile(
  token: string,
  orderId: string,
  fileId: string,
  updates: {
    kind?: import("@/types").OrderFileKind;
    kinds?: import("@/types").OrderFileKind[];
    notes?: string | null;
  }
) {
  return callApi<{ order: Order }>("updateOrderFile", {
    method: "POST",
    body: { orderId, fileId, ...updates },
    token,
  });
}

export async function deleteOrderFile(
  token: string,
  orderId: string,
  fileId: string
) {
  return callApi<{ order: Order }>("deleteOrderFile", {
    method: "POST",
    body: { orderId, fileId },
    token,
  });
}

export async function updateOrderLineItem(
  token: string,
  orderId: string,
  lineItemId: string,
  lineItem: import("@/types").LineItem
) {
  return callApi<{ order: Order }>("updateOrderLineItem", {
    method: "PATCH",
    body: { orderId, lineItemId, ...lineItem },
    token,
  });
}

export async function addOrderLineItem(
  token: string,
  orderId: string,
  lineItem?: import("@/types").LineItem
) {
  const payload =
    lineItem !== undefined
      ? {
          orderId,
          lineItem: {
            id: lineItem.id,
            productName: lineItem.productName,
            brand: lineItem.brand,
            color: lineItem.color,
            productKey: lineItem.productKey,
            colorKey: lineItem.colorKey,
            unitCost: lineItem.unitCost,
            supplier: lineItem.supplier,
            supplierPartNumber: lineItem.supplierPartNumber,
            supplierStyleId: lineItem.supplierStyleId,
            imageUrl: lineItem.imageUrl,
            colorHex: lineItem.colorHex,
            sizes: lineItem.sizes.filter((row) => row.quantity > 0),
          },
        }
      : { orderId };

  return callApi<{ order: Order }>("addOrderLineItem", {
    method: "POST",
    body: payload,
    token,
  });
}

export async function removeOrderLineItem(
  token: string,
  orderId: string,
  lineItemId: string
) {
  return callApi<{ order: Order }>("removeOrderLineItem", {
    method: "POST",
    body: { orderId, lineItemId },
    token,
  });
}

export async function updateImprintNotes(
  token: string,
  orderId: string,
  jobId: string,
  imprintId: string,
  notes: import("@/types").ImprintProductionNotes
) {
  return callApi<{ order: Order }>("updateImprintNotes", {
    method: "PATCH",
    body: { orderId, jobId, imprintId, ...notes },
    token,
  });
}

export async function updateImprintCustomLabel(
  token: string,
  orderId: string,
  jobId: string,
  imprintId: string,
  customLabel: string
) {
  return callApi<{ order: Order }>("updateImprintCustomLabel", {
    method: "PATCH",
    body: { orderId, jobId, imprintId, customLabel },
    token,
  });
}

export async function updateImprintInkColors(
  token: string,
  orderId: string,
  jobId: string,
  imprintId: string,
  inkColors: import("@/types").ImprintInkColor[]
) {
  return callApi<{ order: Order }>("updateImprintInkColors", {
    method: "PATCH",
    body: { orderId, jobId, imprintId, inkColors },
    token,
  });
}

export async function updateImprintSpecs(
  token: string,
  orderId: string,
  jobId: string,
  imprintId: string,
  patch: {
    decoration?: string;
    locationKey?: string;
    label?: string;
    customLabel?: string | null;
    designCode?: string | null;
    isLegacy?: boolean;
    subcontract?: import("@/types").SubcontractDetails | null;
  }
) {
  return callApi<{ order: Order }>("updateImprintSpecs", {
    method: "PATCH",
    body: { orderId, jobId, imprintId, ...patch },
    token,
  });
}

export async function duplicateOrderImprint(
  token: string,
  orderId: string,
  jobId: string,
  imprintId: string
) {
  return callApi<{ order: Order }>("duplicateOrderImprint", {
    method: "POST",
    body: { orderId, jobId, imprintId },
    token,
  });
}

export async function updateProductionEventWorkflow(
  token: string,
  orderId: string,
  jobId: string,
  imprintId: string,
  workflow: import("@/types").ProductionEventWorkflow
) {
  return callApi<{ order: Order }>("updateProductionEventWorkflow", {
    method: "PATCH",
    body: { orderId, jobId, imprintId, workflow },
    token,
  });
}

export async function setArtworkStatus(
  token: string,
  orderId: string,
  jobId: string,
  imprintId: string,
  status: import("@/types").ArtworkFile["status"],
  options?: {
    message?: string;
    messageRole?: "staff" | "customer";
    notifyOrderMessage?: boolean;
    assigneeId?: string | null;
    clearAssignee?: boolean;
    dueAt?: string | null;
    clearDueAt?: boolean;
  }
) {
  return callApi<{ order: Order }>("setArtworkStatus", {
    method: "PATCH",
    body: {
      orderId,
      jobId,
      imprintId,
      status,
      message: options?.message,
      messageRole: options?.messageRole,
      notifyOrderMessage: options?.notifyOrderMessage,
      assigneeId: options?.assigneeId,
      clearAssignee: options?.clearAssignee,
      dueAt: options?.dueAt,
      clearDueAt: options?.clearDueAt,
    },
    token,
  });
}

export async function addArtworkProofNote(
  token: string,
  orderId: string,
  jobId: string,
  imprintId: string,
  message: string,
  options?: {
    notifyOrderMessage?: boolean;
  }
) {
  return callApi<{ order: Order }>("addArtworkProofNote", {
    method: "POST",
    body: {
      orderId,
      jobId,
      imprintId,
      message,
      notifyOrderMessage: options?.notifyOrderMessage,
    },
    token,
  });
}

export async function approveOrderEstimate(token: string, orderId: string) {
  return callApi<{ order: Order }>("approveOrderEstimate", {
    method: "PATCH",
    body: { orderId },
    token,
  });
}

export async function uploadArtworkVersion(
  token: string,
  orderId: string,
  jobId: string,
  imprintId: string,
  fileName: string,
  mockupLabel?: string,
  kind?: import("@/types").OrderFileKind,
  previewUrl?: string
) {
  return callApi<{ order: Order }>("uploadArtworkVersion", {
    method: "POST",
    body: { orderId, jobId, imprintId, fileName, mockupLabel, kind, previewUrl },
    token,
  });
}

export async function updateImprintDesignMockup(
  token: string,
  orderId: string,
  jobId: string,
  imprintId: string,
  designMockup: import("@/types").OrderDesignMockup,
  options?: {
    attachToProof?: boolean;
    proofLabel?: string;
    /** Clean proof sheet (title + specs). Falls back to composed mockup. */
    proofPreviewUrl?: string;
  }
) {
  return callApi<{ order: Order }>("updateImprintDesignMockup", {
    method: "PATCH",
    body: {
      orderId,
      jobId,
      imprintId,
      designMockup,
      attachToProof: options?.attachToProof === true,
      proofLabel: options?.proofLabel,
      proofPreviewUrl: options?.proofPreviewUrl,
    },
    token,
  });
}

export async function addProofSlide(
  token: string,
  orderId: string,
  jobId: string,
  imprintId: string,
  payload: {
    fileName: string;
    previewUrl?: string;
    label?: string;
  }
) {
  return callApi<{ order: Order }>("addProofSlide", {
    method: "POST",
    body: { orderId, jobId, imprintId, ...payload },
    token,
  });
}

export async function updateProofSlides(
  token: string,
  orderId: string,
  jobId: string,
  imprintId: string,
  payload: {
    orderedIds?: string[];
    slides?: { id: string; label?: string }[];
    removeIds?: string[];
  }
) {
  return callApi<{ order: Order }>("updateProofSlides", {
    method: "PATCH",
    body: { orderId, jobId, imprintId, ...payload },
    token,
  });
}

export async function updateOrderMaterials(
  token: string,
  orderId: string,
  materials: import("@/types").OrderMaterials
) {
  return callApi<{ order: Order }>("updateOrderMaterials", {
    method: "POST",
    body: { orderId, materials },
    token,
  });
}

export async function updateOrderProducedGoods(
  token: string,
  orderId: string,
  producedGoods: import("@/types").OrderProducedGoods
) {
  return callApi<{ order: Order }>("updateOrderProducedGoods", {
    method: "POST",
    body: { orderId, producedGoods },
    token,
  });
}

export async function sendInvoice(
  token: string,
  orderId: string,
  options?: {
    to?: string[];
    cc?: string[];
    subject?: string;
    message?: string;
    recipientName?: string;
    invoiceNotes?: string | null;
    proofs?: Array<{ jobId: string; imprintId: string }>;
    techPacks?: Array<{ fileId: string }>;
    paymentSelection?: {
      includeStripe?: boolean;
      includeQuickBooks?: boolean;
      methodIds?: string[];
    };
  }
) {
  return callApi<{
    order: Order;
    email: { sent: boolean; to: string; cc?: string[] };
  }>("sendInvoice", {
    method: "POST",
    token,
    body: { orderId, ...options },
  });
}

export async function listDesigns(
  token: string,
  query?: {
    customerId?: string;
    search?: string;
    includeArchived?: boolean;
  }
) {
  return callApi<{ designs: import("@/types").SavedDesign[] }>("listDesigns", {
    token,
    query: {
      customerId: query?.customerId,
      search: query?.search,
      includeArchived: query?.includeArchived ? "1" : undefined,
    },
  });
}

export async function getDesign(token: string, designId: string) {
  return callApi<{ design: import("@/types").SavedDesign }>("getDesign", {
    token,
    query: { designId },
  });
}

export async function restoreDesignVersion(
  token: string,
  body: { designId: string; versionId: string; author?: string }
) {
  return callApi<{ design: import("@/types").SavedDesign }>(
    "restoreDesignVersion",
    { method: "POST", body, token }
  );
}

export async function backfillDesignLibrary(token: string) {
  return callApi<{
    result: { designsSynced: number; ordersTouched: number };
  }>("backfillDesignLibrary", {
    method: "POST",
    token,
  });
}

export async function createDesignFromImprint(
  token: string,
  body: {
    orderId: string;
    jobId: string;
    imprintId: string;
    name?: string;
    customerId?: string;
  }
) {
  return callApi<{ design: import("@/types").SavedDesign }>(
    "createDesignFromImprint",
    { method: "POST", body, token }
  );
}

export async function createDesign(
  token: string,
  body: {
    name: string;
    stageMode?: "garment" | "color";
    blankImageUrl?: string;
    blankColorHex?: string;
    blankView?: "front" | "back";
    previewUrl?: string;
    locationKey?: string;
    locationLabel?: string;
    locations?: Array<{
      locationKey: string;
      locationLabel?: string;
      blankImageUrl?: string;
      blankImageFrontUrl?: string;
      blankImageBackUrl?: string;
      blankView?: "front" | "back";
    }>;
    blankImageFrontUrl?: string;
    blankImageBackUrl?: string;
    decoration?: string;
    customerId?: string;
    tags?: string[];
    author?: string;
  }
) {
  return callApi<{ design: import("@/types").SavedDesign }>("createDesign", {
    method: "POST",
    body,
    token,
  });
}

export async function duplicateDesign(
  token: string,
  body: {
    designId: string;
    name?: string;
    blankColorHex?: string;
    author?: string;
  }
) {
  return callApi<{ design: import("@/types").SavedDesign }>("duplicateDesign", {
    method: "POST",
    body,
    token,
  });
}

export async function applyDesignToOrder(
  token: string,
  body: {
    designId: string;
    orderId: string;
    jobId: string;
    imprintId: string;
  }
) {
  return callApi<{ order: Order }>("applyDesignToOrder", {
    method: "POST",
    body,
    token,
  });
}

export async function updateDesign(
  token: string,
  body: {
    designId: string;
    patch: Partial<
      Pick<
        import("@/types").SavedDesign,
        | "name"
        | "designCode"
        | "tags"
        | "notes"
        | "inkColors"
        | "designMockup"
        | "locations"
        | "locationKey"
        | "locationLabel"
      >
    >;
    changeSummary?: string;
    author?: string;
  }
) {
  return callApi<{ design: import("@/types").SavedDesign }>("updateDesign", {
    method: "POST",
    body,
    token,
  });
}

export async function archiveDesign(token: string, designId: string) {
  return callApi<{ design: import("@/types").SavedDesign }>("archiveDesign", {
    method: "POST",
    body: { designId },
    token,
  });
}

export async function restoreDesign(token: string, designId: string) {
  return callApi<{ design: import("@/types").SavedDesign }>("restoreDesign", {
    method: "POST",
    body: { designId },
    token,
  });
}

export async function bulkArchiveDesigns(token: string, designIds: string[]) {
  return callApi<{
    designs: import("@/types").SavedDesign[];
    archivedCount: number;
    requestedCount: number;
    errors: Array<{ designId: string; error: string }>;
  }>("bulkArchiveDesigns", {
    method: "POST",
    body: { designIds },
    token,
  });
}

export async function bulkRestoreDesigns(token: string, designIds: string[]) {
  return callApi<{
    designs: import("@/types").SavedDesign[];
    restoredCount: number;
    requestedCount: number;
    errors: Array<{ designId: string; error: string }>;
  }>("bulkRestoreDesigns", {
    method: "POST",
    body: { designIds },
    token,
  });
}

export async function updateOrderGarments(
  token: string,
  orderId: string,
  garments: import("@/types").OrderGarments
) {
  return callApi<{ order: Order }>("updateOrderGarments", {
    method: "POST",
    body: { orderId, garments },
    token,
  });
}

export async function sendProofToCustomer(
  token: string,
  orderId: string,
  jobId: string,
  imprintId: string
) {
  return callApi<{ order: Order; email: { sent: boolean; to: string } }>(
    "sendProofToCustomer",
    {
      method: "POST",
      body: { orderId, jobId, imprintId },
      token,
    }
  );
}

export async function sendProofsAndEstimate(
  token: string,
  orderId: string,
  options?: {
    includeEstimate?: boolean;
    proofs?: Array<{ jobId: string; imprintId: string }>;
    techPacks?: Array<{ fileId: string }>;
    estimateNotes?: string | null;
    to?: string[];
    cc?: string[];
    subject?: string;
    message?: string;
    recipientName?: string;
  }
) {
  return callApi<{
    order: Order;
    email: { sent: boolean; to: string; cc?: string[] };
  }>("sendProofsAndEstimate", {
    method: "POST",
    body: { orderId, ...options },
    token,
  });
}

export async function getOrderCustomerPortalLink(
  token: string,
  orderId: string
) {
  return callApi<{
    portalToken: string;
    portalHomeUrl: string;
    portalOrderUrl: string;
    previewHomeUrl: string;
    previewOrderUrl: string;
    customer: { name: string; email: string | null };
  }>("getOrderCustomerPortalLink", {
    method: "POST",
    token,
    body: { orderId },
  });
}

export async function listOrderRequests(
  token: string,
  options: { status?: string; customerId?: string } = {}
) {
  return callApi<{
    requests: import("@/lib/order-requests").OrderRequestSummary[];
    counts: Record<string, number>;
  }>("listOrderRequests", {
    token,
    query: {
      status: options.status,
      customerId: options.customerId,
    },
  });
}

export async function getOrderRequest(token: string, requestId: string) {
  return callApi<{ request: import("@/lib/order-requests").OrderRequestDetail }>(
    "getOrderRequest",
    {
      token,
      query: { requestId },
    }
  );
}

export async function updateOrderRequestStatus(
  token: string,
  requestId: string,
  status: import("@/lib/order-requests").OrderRequestStatus,
  reason?: string
) {
  return callApi<{ request: import("@/lib/order-requests").OrderRequestDetail }>(
    "updateOrderRequestStatus",
    {
      method: "POST",
      token,
      body: { requestId, status, reason },
    }
  );
}

export async function updateOrderRequest(
  token: string,
  requestId: string,
  payload: {
    blankSource?: "shop_orders" | "customer_supplies";
    subCustomerId?: string | null;
    newEndBusinessName?: string;
    lineItems?: import("@/lib/order-requests").OrderRequestLineItem[];
    events?: import("@/lib/order-requests").OrderRequestEvent[];
    inHandsDate?: string | null;
    rush?: boolean;
    customLabel?: string;
    notes?: string;
    vendorPurchaseOrder?: import("@/lib/order-requests").OrderRequestVendorPurchaseOrder | null;
    estimateAdjustments?: {
      id: string;
      label: string;
      detail?: string;
      qty: number;
      unitPrice: number;
      source?: string;
      category?: string;
      contractFeeId?: string;
    }[];
    excludedContractFeeIds?: string[];
    selectedRateSheetId?: string | null;
    estimateOneTimeRateSheet?: import("@/types").OrderOneTimeRateSheet | null;
  }
) {
  return callApi<{ request: import("@/lib/order-requests").OrderRequestDetail }>(
    "updateOrderRequest",
    {
      method: "POST",
      token,
      body: { requestId, ...payload },
    }
  );
}

export async function convertOrderRequest(token: string, requestId: string) {
  return callApi<{
    request: import("@/lib/order-requests").OrderRequestDetail;
    order: import("@/types").Order;
  }>("convertOrderRequest", {
    method: "POST",
    token,
    body: { requestId },
  });
}

export async function sendOrderRequestMessage(
  token: string,
  requestId: string,
  content: string
) {
  return callApi<{ request: import("@/lib/order-requests").OrderRequestDetail }>(
    "sendOrderRequestMessage",
    {
      method: "POST",
      token,
      body: { requestId, content },
    }
  );
}

export async function addOrderRequestInternalNote(
  token: string,
  requestId: string,
  content: string
) {
  return callApi<{ request: import("@/lib/order-requests").OrderRequestDetail }>(
    "addOrderRequestInternalNote",
    {
      method: "POST",
      token,
      body: { requestId, content },
    }
  );
}

export type OrderDocumentScope = "all" | "estimate" | "proofs" | "invoice";

export type ProofsEstimateSelection = {
  includeEstimate?: boolean;
  proofs?: Array<{ jobId: string; imprintId: string }>;
  techPacks?: Array<{ fileId: string }>;
  invoiceNotes?: string | null;
  estimateNotes?: string | null;
  paymentSelection?: {
    includeStripe?: boolean;
    includeQuickBooks?: boolean;
    methodIds?: string[];
  };
};

export async function previewOrderDocument(
  token: string,
  orderId: string,
  scope: OrderDocumentScope = "all",
  selection?: ProofsEstimateSelection
) {
  return callApi<{ pdfBase64: string; filename: string }>(
    "previewOrderDocument",
    {
      method: "POST",
      body: { orderId, scope, ...selection },
      token,
    }
  );
}

export type OrderEmailPreviewVariant = "estimate" | "invoice";

export type OrderEmailPreview = {
  subject: string;
  message: string;
  html: string;
  text: string;
  defaultSubject: string;
  defaultMessage: string;
};

export async function previewOrderEmail(
  token: string,
  orderId: string,
  options: {
    variant: OrderEmailPreviewVariant;
    includeEstimate?: boolean;
    proofs?: Array<{ jobId: string; imprintId: string }>;
    techPacks?: Array<{ fileId: string }>;
    estimateNotes?: string | null;
    invoiceNotes?: string | null;
    subject?: string;
    message?: string;
    recipientName?: string;
  }
) {
  return callApi<OrderEmailPreview>("previewOrderEmail", {
    method: "POST",
    body: { orderId, ...options },
    token,
  });
}

// ─── Machines ───────────────────────────────────────────────────────────────

export async function listMachines(token: string) {
  return callApi<{ machines: import("@/types").Machine[] }>("listMachines", {
    token,
  });
}

export async function createMachine(
  token: string,
  machine: Omit<import("@/types").Machine, "id">
) {
  return callApi<{ machine: import("@/types").Machine }>("createMachine", {
    method: "POST",
    body: machine,
    token,
  });
}

export async function updateMachine(
  token: string,
  machineId: string,
  machine: Omit<import("@/types").Machine, "id">
) {
  return callApi<{ machine: import("@/types").Machine }>("updateMachine", {
    method: "PATCH",
    body: { machineId, ...machine },
    token,
  });
}

export async function deleteMachine(token: string, machineId: string) {
  return callApi<void>("deleteMachine", {
    method: "DELETE",
    body: { machineId },
    token,
  });
}

// ─── Schedule ───────────────────────────────────────────────────────────────

export async function listScheduleBlocks(token: string) {
  return callApi<{ blocks: import("@/types").ScheduleBlock[] }>(
    "listScheduleBlocks",
    { token }
  );
}

export async function createScheduleBlock(
  token: string,
  block: Omit<import("@/types").ScheduleBlock, "id">
) {
  return callApi<{
    block: import("@/types").ScheduleBlock;
    order: import("@/types").Order | null;
  }>("createScheduleBlock", {
    method: "POST",
    body: block,
    token,
  });
}

export async function updateScheduleBlock(
  token: string,
  blockId: string,
  block: Omit<import("@/types").ScheduleBlock, "id">
) {
  return callApi<{
    block: import("@/types").ScheduleBlock;
    order: import("@/types").Order | null;
  }>(
    "updateScheduleBlock",
    {
      method: "PATCH",
      body: { blockId, ...block },
      token,
    }
  );
}

export async function deleteScheduleBlock(token: string, blockId: string) {
  return callApi<{ order: import("@/types").Order | null }>(
    "deleteScheduleBlock",
    {
      method: "POST",
      body: { blockId },
      token,
    }
  );
}

export async function listJobRuns(token: string) {
  return callApi<{ runs: import("@/types").StationJobRun[] }>("listJobRuns", {
    token,
  });
}

export async function scanAndStartJob(
  token: string,
  body: { machineId: string; barcode: string }
) {
  return callApi<{
    run: import("@/types").StationJobRun;
    block: import("@/types").ScheduleBlock;
  }>("scanAndStartJob", {
    method: "POST",
    body,
    token,
  });
}

export async function updateJobRunStatus(
  token: string,
  runId: string,
  status: import("@/types").StationJobRun["status"]
) {
  return callApi<{ run: import("@/types").StationJobRun }>("updateJobRunStatus", {
    method: "PATCH",
    body: { runId, status },
    token,
  });
}

export async function addJobRunNote(
  token: string,
  runId: string,
  content: string,
  author = "Floor"
) {
  return callApi<{ run: import("@/types").StationJobRun }>("addJobRunNote", {
    method: "POST",
    body: { runId, content, author },
    token,
  });
}

export async function reportMachineIssue(
  token: string,
  body: {
    machineId: string;
    issueType: import("@/types").MachineIssueType;
    message: string;
    takeOffline: boolean;
  }
) {
  return callApi<{ machine: import("@/types").Machine }>("reportMachineIssue", {
    method: "POST",
    body,
    token,
  });
}

export async function setMachineOnline(
  token: string,
  machineId: string,
  note?: string
) {
  return callApi<{ machine: import("@/types").Machine }>("setMachineOnline", {
    method: "POST",
    body: { machineId, note },
    token,
  });
}

// ─── Inventory ──────────────────────────────────────────────────────────────

export type InventoryItem = {
  id: string;
  name: string;
  sku: string;
  warehouse: string;
  onHand: number;
  reorderAt: number;
};

export async function listInventory(token: string) {
  return callApi<{ items: InventoryItem[] }>("listInventory", { token });
}

export async function createInventoryItem(
  token: string,
  data: Omit<InventoryItem, "id">
) {
  return callApi<{ item: InventoryItem }>("createInventoryItem", {
    method: "POST",
    body: data,
    token,
  });
}

export async function updateInventoryItem(
  token: string,
  itemId: string,
  updates: Partial<Omit<InventoryItem, "id">>
) {
  return callApi<{ item: InventoryItem }>("updateInventoryItem", {
    method: "PATCH",
    body: { itemId, ...updates },
    token,
  });
}

// ─── Purchase orders ─────────────────────────────────────────────────────────

export type PurchaseOrderStatus = "draft" | "ordered" | "received" | "cancelled";

export type PurchaseOrderLineItem = {
  id: string;
  inventoryItemId: string | null;
  name: string;
  sku: string;
  quantity: number;
  unitCost: number;
};

export type PurchaseOrder = {
  id: string;
  number: string;
  status: PurchaseOrderStatus;
  supplier: string;
  warehouse: string;
  notes: string;
  lineItems: PurchaseOrderLineItem[];
  total: number;
  createdAt: string;
  updatedAt: string;
  orderedAt: string | null;
  receivedAt: string | null;
  createdByName: string;
};

export type PurchaseOrderInput = {
  supplier?: string;
  warehouse?: string;
  notes?: string;
  status?: PurchaseOrderStatus;
  lineItems: {
    inventoryItemId?: string | null;
    name: string;
    sku?: string;
    quantity: number;
    unitCost?: number;
  }[];
};

export async function listPurchaseOrders(token: string) {
  return callApi<{ purchaseOrders: PurchaseOrder[] }>("listPurchaseOrders", {
    token,
  });
}

export async function createPurchaseOrder(
  token: string,
  data: PurchaseOrderInput
) {
  return callApi<{ purchaseOrder: PurchaseOrder }>("createPurchaseOrder", {
    method: "POST",
    body: data,
    token,
  });
}

export async function updatePurchaseOrder(
  token: string,
  purchaseOrderId: string,
  updates: Partial<PurchaseOrderInput> & { status?: PurchaseOrderStatus }
) {
  return callApi<{ purchaseOrder: PurchaseOrder }>("updatePurchaseOrder", {
    method: "PATCH",
    body: { purchaseOrderId, ...updates },
    token,
  });
}

export async function deletePurchaseOrder(
  token: string,
  purchaseOrderId: string
) {
  return callApi<{ ok: boolean }>("deletePurchaseOrder", {
    method: "POST",
    body: { purchaseOrderId },
    token,
  });
}

// ─── Manual tasks ───────────────────────────────────────────────────────────

export type ManualTaskStatus = "todo" | "in_progress" | "blocked" | "done";
export type ManualTaskPriority = "low" | "normal" | "high" | "urgent";

export type ManualTaskComment = {
  id: string;
  body: string;
  authorId: string | null;
  authorName: string;
  createdAt: string;
};

export type ManualTask = {
  id: string;
  title: string;
  description: string;
  status: ManualTaskStatus;
  priority: ManualTaskPriority;
  assigneeId: string | null;
  assigneeName: string;
  dueDate: string | null;
  comments: ManualTaskComment[];
  createdAt: string;
  updatedAt: string;
  createdById: string | null;
  createdByName: string;
  completedAt: string | null;
};

export type ManualTaskInput = {
  title: string;
  description?: string;
  status?: ManualTaskStatus;
  priority?: ManualTaskPriority;
  assigneeId?: string | null;
  assigneeName?: string;
  dueDate?: string | null;
};

export type AssignableStaffMember = {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  tags?: string[];
};

export async function listTasks(token: string) {
  return callApi<{ tasks: ManualTask[] }>("listTasks", { token });
}

export async function createTask(token: string, data: ManualTaskInput) {
  return callApi<{ task: ManualTask }>("createTask", {
    method: "POST",
    body: data,
    token,
  });
}

export async function updateTask(
  token: string,
  taskId: string,
  updates: Partial<ManualTaskInput>
) {
  return callApi<{ task: ManualTask }>("updateTask", {
    method: "PATCH",
    body: { taskId, ...updates },
    token,
  });
}

export async function addTaskComment(
  token: string,
  taskId: string,
  body: string
) {
  return callApi<{ task: ManualTask }>("addTaskComment", {
    method: "POST",
    body: { taskId, body },
    token,
  });
}

export async function deleteTask(token: string, taskId: string) {
  return callApi<{ ok: boolean }>("deleteTask", {
    method: "POST",
    body: { taskId },
    token,
  });
}

export async function listStaffMembers(token: string) {
  return callApi<{ members: AssignableStaffMember[] }>("listStaffMembers", {
    token,
  });
}

// ─── Staff notifications ────────────────────────────────────────────────────

export async function listNotifications(token: string, limit = 30) {
  return callApi<{ notifications: StaffNotification[]; unreadCount: number }>(
    "listNotifications",
    { token, query: { limit: String(limit) } }
  );
}

export async function markNotificationRead(
  token: string,
  notificationId: string
) {
  return callApi<{ notification: StaffNotification }>("markNotificationRead", {
    method: "PATCH",
    body: { notificationId },
    token,
  });
}

export async function markAllNotificationsRead(token: string) {
  return callApi<{ updated: number }>("markAllNotificationsRead", {
    method: "POST",
    token,
  });
}

/* ─── Client Stores ─────────────────────────────────────────────── */

export async function listClientStores(
  token: string,
  options: { customerId?: string; status?: string; search?: string } = {}
) {
  return callApi<{ stores: import("@/lib/client-stores").ClientStore[] }>(
    "listClientStores",
    {
      token,
      query: {
        customerId: options.customerId,
        status: options.status,
        search: options.search,
      },
    }
  );
}

export async function getClientStore(token: string, storeId: string) {
  return callApi<{ store: import("@/lib/client-stores").ClientStore }>(
    "getClientStore",
    {
      token,
      query: { storeId },
    }
  );
}

export async function createClientStore(
  token: string,
  body: {
    customerId: string;
    name?: string;
    mode?: import("@/lib/client-stores").ClientStoreMode;
    headline?: string;
    description?: string;
    accentColorKey?: string | null;
    theme?: import("@/lib/client-store-theme").ClientStoreTheme;
    opensAt?: string | null;
    closesAt?: string | null;
    password?: string;
    settings?: Partial<import("@/lib/client-stores").ClientStoreSettings>;
  }
) {
  return callApi<{ store: import("@/lib/client-stores").ClientStore }>(
    "createClientStore",
    {
      method: "POST",
      token,
      body,
    }
  );
}

export async function updateClientStore(
  token: string,
  storeId: string,
  updates: Omit<
    Partial<import("@/lib/client-stores").ClientStore>,
    | "accentColorKey"
    | "logoUrl"
    | "heroImageUrl"
    | "shareTitle"
    | "shareDescription"
    | "shareImageUrl"
    | "settings"
  > & {
    password?: string | null;
    clearPassword?: boolean;
    accentColorKey?: string | null;
    logoUrl?: string | null;
    heroImageUrl?: string | null;
    shareTitle?: string | null;
    shareDescription?: string | null;
    shareImageUrl?: string | null;
    settings?: Partial<import("@/lib/client-stores").ClientStoreSettings>;
  }
) {
  return callApi<{ store: import("@/lib/client-stores").ClientStore }>(
    "updateClientStore",
    {
      method: "POST",
      token,
      body: { storeId, ...updates },
    }
  );
}

export async function deleteClientStore(token: string, storeId: string) {
  return callApi<{ ok: boolean }>("deleteClientStore", {
    method: "POST",
    token,
    body: { storeId },
  });
}

export async function listClientStoreSubmissions(
  token: string,
  options: { storeId?: string; status?: string } = {}
) {
  return callApi<{
    submissions: import("@/lib/client-stores").ClientStoreSubmission[];
  }>("listClientStoreSubmissions", {
    token,
    query: {
      storeId: options.storeId,
      status: options.status,
    },
  });
}

export async function getClientStoreSubmission(
  token: string,
  submissionId: string
) {
  return callApi<{
    submission: import("@/lib/client-stores").ClientStoreSubmission;
  }>("getClientStoreSubmission", {
    token,
    query: { submissionId },
  });
}

export async function updateClientStoreSubmission(
  token: string,
  submissionId: string,
  status: import("@/lib/client-stores").ClientStoreSubmissionStatus
) {
  return callApi<{
    submission: import("@/lib/client-stores").ClientStoreSubmission;
  }>("updateClientStoreSubmission", {
    method: "POST",
    token,
    body: { submissionId, status },
  });
}

export async function addClientStoreSubmissionNote(
  token: string,
  submissionId: string,
  note: string
) {
  return callApi<{
    submission: import("@/lib/client-stores").ClientStoreSubmission;
  }>("updateClientStoreSubmission", {
    method: "POST",
    token,
    body: { submissionId, note },
  });
}

export async function updateClientStoreSubmissionShopper(
  token: string,
  submissionId: string,
  shopper: {
    name?: string;
    email?: string | null;
    phone?: string | null;
    shippingAddress?: {
      line1?: string;
      line2?: string;
      city?: string;
      state?: string;
      postalCode?: string;
    } | null;
  }
) {
  return callApi<{
    submission: import("@/lib/client-stores").ClientStoreSubmission;
  }>("updateClientStoreSubmission", {
    method: "POST",
    token,
    body: { submissionId, shopper },
  });
}

export async function refundClientStoreSubmission(
  token: string,
  input: {
    submissionId: string;
    /** Dollars. Omit for a full remaining refund. */
    amount?: number;
    reason?: string;
  }
) {
  return callApi<{
    submission: import("@/lib/client-stores").ClientStoreSubmission;
    refund: {
      amount: number;
      stripeAmount: number;
      creditAmount: number;
      fullyRefunded: boolean;
      stripeRefundId: string | null;
    };
  }>("refundClientStoreSubmission", {
    method: "POST",
    token,
    body: {
      submissionId: input.submissionId,
      ...(input.amount != null ? { amount: input.amount } : {}),
      ...(input.reason ? { reason: input.reason } : {}),
    },
  });
}

export async function convertClientStoreSubmission(
  token: string,
  input: {
    submissionId: string;
    subCustomerId?: string;
    createSubCustomerFromShopper?: boolean;
  }
) {
  return callApi<{
    submission: import("@/lib/client-stores").ClientStoreSubmission;
    order: Order;
  }>("convertClientStoreSubmission", {
    method: "POST",
    token,
    body: input,
  });
}

export async function batchConvertClientStoreSubmissions(
  token: string,
  input: {
    submissionIds: string[];
    subCustomerId?: string;
    createSubCustomerFromShopper?: boolean;
    readyForProduction?: boolean;
    linkProductionRun?: boolean;
  }
) {
  return callApi<{
    submissions: import("@/lib/client-stores").ClientStoreSubmission[];
    orders: Order[];
    productionRun?: Order["productionRun"] | null;
    errors?: Array<{ submissionId: string | null; message: string }>;
  }>("batchConvertClientStoreSubmissions", {
    method: "POST",
    token,
    body: input,
  });
}

export async function getPublicClientStore(
  token: string,
  options: { password?: string; employeeCode?: string } = {}
) {
  const needsPost = Boolean(options.password || options.employeeCode);
  return callApi<{ store: import("@/lib/client-stores").PublicClientStore }>(
    "getPublicClientStore",
    {
      method: needsPost ? "POST" : "GET",
      body: needsPost
        ? {
            token,
            password: options.password,
            employeeCode: options.employeeCode,
          }
        : undefined,
      query: needsPost ? undefined : { token },
    }
  );
}

export async function trackClientStoreVisit(input: {
  token: string;
  visitorId: string;
  referrer?: string;
  locale?: string;
}) {
  return callApi<{ tracked: boolean }>("trackClientStoreVisit", {
    method: "POST",
    body: input,
  });
}

export type ClientStoreAnalytics = {
  rangeDays: number;
  totals: { visitors: number; pageViews: number };
  daily: { day: string; visitors: number; pageViews: number }[];
  referrers: ClientStoreAnalyticsRow[];
  regions: ClientStoreAnalyticsRow[];
  devices: ClientStoreAnalyticsRow[];
  browsers: ClientStoreAnalyticsRow[];
  operatingSystems: ClientStoreAnalyticsRow[];
};

export type ClientStoreAnalyticsRow = {
  label: string;
  visitors: number;
  pageViews: number;
};

export async function getClientStoreAnalytics(
  token: string,
  storeId: string,
  days = 7
) {
  return callApi<{ analytics: ClientStoreAnalytics }>("getClientStoreAnalytics", {
    method: "GET",
    token,
    query: { storeId, days: String(days) },
  });
}

export async function submitClientStoreOrder(
  token: string,
  body: {
    name: string;
    email?: string;
    phone?: string;
    notes?: string;
    /** Order request stores: team / organization. */
    company?: string;
    /** Order request stores: in-hands date (YYYY-MM-DD). */
    neededBy?: string;
    password?: string;
    employeeCode?: string;
    shippingAddress?: {
      line1?: string;
      line2?: string;
      city?: string;
      state?: string;
      postalCode?: string;
    };
    items?: {
      productId: string;
      size: string;
      color?: string;
      qty: number;
    }[];
    decisions?: {
      productId: string;
      color?: string;
      decision: import("@/lib/client-stores").ClientStoreReviewDecision;
      note?: string;
    }[];
  }
) {
  return callApi<{
    submission: import("@/lib/client-stores").ClientStoreSubmission;
  }>("submitClientStoreOrder", {
    method: "POST",
    body: { token, ...body },
  });
}

export async function createClientStoreCheckout(
  token: string,
  body: {
    name: string;
    email?: string;
    phone?: string;
    notes?: string;
    password?: string;
    employeeCode?: string;
    shippingAddress?: {
      line1?: string;
      line2?: string;
      city?: string;
      state?: string;
      postalCode?: string;
    };
    items: {
      productId: string;
      size: string;
      color?: string;
      qty: number;
    }[];
  }
) {
  return callApi<{
    paid?: boolean;
    payUrl: string | null;
    clientSecret?: string | null;
    paymentIntentId?: string | null;
    publishableKey?: string | null;
    stripeAccountId?: string | null;
    sessionId?: string;
    submissionId: string;
    amount: number;
    creditApplied?: number;
    orderId?: string | null;
  }>("createClientStoreCheckout", {
    method: "POST",
    body: { token, ...body },
  });
}

export async function confirmClientStoreCheckout(
  token: string,
  body: {
    submissionId: string;
    paymentIntentId: string;
  }
) {
  return callApi<{
    ok: boolean;
    paid: boolean;
    submissionId: string;
    orderId?: string | null;
    alreadyPaid?: boolean;
  }>("confirmClientStoreCheckout", {
    method: "POST",
    body: { token, ...body },
  });
}

export async function listClientStoreEmployees(
  token: string,
  storeId: string,
  options: { status?: string } = {}
) {
  return callApi<{
    employees: import("@/lib/client-stores").ClientStoreEmployee[];
    summary: import("@/lib/client-stores").ClientStoreEmployeeSummary;
  }>("listClientStoreEmployees", {
    token,
    query: { storeId, status: options.status },
  });
}

export async function importClientStoreEmployees(
  token: string,
  storeId: string,
  body: {
    csvText?: string;
    rows?: {
      email: string;
      name?: string;
      creditBalance?: number;
      initialCredit?: number;
      code?: string;
    }[];
    defaultCreditAmount?: number;
    resetBalances?: boolean;
    topUp?: boolean;
  }
) {
  return callApi<{
    created: number;
    updated: number;
    errors: { email: string | null; line: number | null; message: string }[];
    employees: import("@/lib/client-stores").ClientStoreEmployee[];
  }>("importClientStoreEmployees", {
    method: "POST",
    token,
    body: { storeId, ...body },
  });
}

export async function updateClientStoreEmployee(
  token: string,
  storeId: string,
  employeeId: string,
  updates: Partial<{
    name: string;
    email: string;
    creditBalance: number;
    initialCredit: number;
    status: "active" | "revoked";
    code: string;
  }>
) {
  return callApi<{
    employee: import("@/lib/client-stores").ClientStoreEmployee;
  }>("updateClientStoreEmployee", {
    method: "POST",
    token,
    body: { storeId, employeeId, ...updates },
  });
}

export async function emailClientStoreEmployees(
  token: string,
  storeId: string,
  body: {
    employeeIds?: string[];
    onlyUnsent?: boolean;
  } = {}
) {
  return callApi<{
    sent: number;
    failed: number;
    storeUrl?: string;
    message?: string;
    results: {
      employeeId: string;
      email: string;
      sent: boolean;
      dev?: boolean;
      error?: string | null;
      message?: string | null;
    }[];
  }>("emailClientStoreEmployees", {
    method: "POST",
    token,
    body: { storeId, ...body },
  });
}

export async function emailClientStoreRequestReminder(
  token: string,
  storeId: string,
  body: {
    recipients: { email: string; name?: string }[];
    subject?: string;
    message: string;
  }
) {
  return callApi<{
    sent: number;
    failed: number;
    devMode?: boolean;
    storeUrl?: string;
    results: {
      email: string;
      sent: boolean;
      dev?: boolean;
      error?: string | null;
    }[];
    reminder: import("@/lib/client-stores").ClientStoreReminder | null;
    reminders: import("@/lib/client-stores").ClientStoreReminder[];
  }>("emailClientStoreRequestReminder", {
    method: "POST",
    token,
    body: { storeId, ...body },
  });
}

export type ClientStoreShareBrandingLogo = "shop" | "store" | "none";

export type ClientStoreShareEmailPreview = {
  html: string;
  text: string;
  subject: string;
  message: string;
  defaultSubject: string;
  defaultMessage: string;
  ctaLabel: string;
  storeUrl: string;
  storeName: string;
  shopName: string;
  mode: string;
  brandingLogo?: ClientStoreShareBrandingLogo;
  accentColor?: string;
  shopLogoUrl?: string | null;
  storeLogoUrl?: string | null;
};

export async function previewClientStoreShareEmail(
  token: string,
  storeId: string,
  body?: {
    subject?: string;
    message?: string;
    recipientName?: string;
    brandingLogo?: ClientStoreShareBrandingLogo;
  }
) {
  return callApi<ClientStoreShareEmailPreview>("previewClientStoreShareEmail", {
    method: "POST",
    token,
    body: { storeId, ...(body || {}) },
  });
}

export async function emailClientStoreShare(
  token: string,
  storeId: string,
  body: {
    recipients: { email: string; name?: string }[];
    subject?: string;
    message: string;
    kind?: "share" | "reminder";
    brandingLogo?: ClientStoreShareBrandingLogo;
  }
) {
  return callApi<{
    sent: number;
    failed: number;
    devMode?: boolean;
    storeUrl?: string;
    results: {
      email: string;
      sent: boolean;
      dev?: boolean;
      error?: string | null;
    }[];
    reminder: import("@/lib/client-stores").ClientStoreReminder | null;
    reminders: import("@/lib/client-stores").ClientStoreReminder[];
    shareRecipients?: import("@/lib/client-stores").ClientStoreShareRecipient[];
    customerContactsAdded?: number;
  }>("emailClientStoreShare", {
    method: "POST",
    token,
    body: { storeId, ...body },
  });
}

export async function submitClientStoreVote(
  token: string,
  body: {
    voterId: string;
    voterName?: string;
    productId: string;
    color?: string;
    vote: import("@/lib/client-stores").ClientStoreReviewVote;
    password?: string;
  }
) {
  return callApi<{
    vote: {
      id: string;
      productId: string;
      color?: string;
      vote: import("@/lib/client-stores").ClientStoreReviewVote;
      voterId: string;
      voterName?: string;
    };
    voteSummary: import("@/lib/client-stores").ClientStoreVoteSummaryRow[];
  }>("submitClientStoreVote", {
    method: "POST",
    body: { token, ...body },
  });
}
