"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  AlertTriangle,
  CalendarClock,
  ExternalLink,
  Loader2,
  Mail,
  MapPin,
  Package,
  Pencil,
  RefreshCw,
  RotateCcw,
  StickyNote,
  Truck,
  XCircle,
} from "lucide-react";
import { format, formatDistanceToNow, isToday, parseISO } from "date-fns";
import { useAuth } from "@/components/providers/auth-provider";
import { StoreBatchProductionDialog } from "@/components/stores/store-batch-production-dialog";
import { StoreOrderRefundDialog } from "@/components/stores/store-order-refund-dialog";
import {
  buildStoreEditorNavTabs,
  useStoreEditorNav,
  type StoreEditorTab,
} from "@/components/stores/store-editor-nav-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  addClientStoreSubmissionNote,
  convertClientStoreSubmission,
  getClientStore,
  getClientStoreSubmission,
  updateClientStoreSubmission,
  updateClientStoreSubmissionShopper,
} from "@/lib/api";
import {
  clientStoreOrderLabel,
  clientStoreRequestStatusLabel,
  isClientStoreReviewMode,
  resolveClientStoreShareUrl,
  type ClientStore,
  type ClientStoreSubmission,
  type ClientStoreSubmissionActivity,
} from "@/lib/client-stores";
import {
  dashboardCardClass,
  dashboardControlClass,
  dashboardGhostButtonClass,
  dashboardPrimaryButtonClass,
  dashboardTaskDetailClass,
} from "@/lib/dashboard-styles";
import { formatCurrency } from "@/lib/format";
import { formatNeededBy, requestStatusKeyFor, requestStatusTone } from "@/components/stores/store-requests-panel";
import { cn } from "@/lib/utils";

function shortOrderLabel(
  submission: ClientStoreSubmission,
  store?: ClientStore | null
) {
  return clientStoreOrderLabel(submission, store);
}

function paymentLabel(submission: ClientStoreSubmission) {
  if (submission.payment?.status === "refunded") return "Refunded";
  if (submission.payment?.status === "partially_refunded") {
    return "Partially refunded";
  }
  if (submission.payment?.status === "paid") return "Paid";
  if (submission.status === "awaiting_payment") return "Pending";
  if (submission.status === "cancelled") return "Cancelled";
  if (submission.payment?.status === "failed") return "Failed";
  if (submission.kind === "review") return "—";
  return "Unpaid";
}

function canRefundSubmission(submission: ClientStoreSubmission) {
  if (submission.kind === "review") return false;
  const status = submission.payment?.status;
  if (status !== "paid" && status !== "partially_refunded") return false;
  const cardPaid = Number(submission.payment?.amount) || 0;
  const creditApplied = Number(submission.payment?.creditApplied) || 0;
  const refunded = Number(submission.payment?.refundedAmount) || 0;
  return cardPaid + creditApplied - refunded > 0.001;
}

function fulfillmentLabel(submission: ClientStoreSubmission) {
  if (submission.status === "cancelled") return "Cancelled";
  if (submission.status === "awaiting_payment") return "Awaiting payment";
  if (submission.status === "reviewed") return "Reviewed";

  const fulfillment = submission.orderFulfillmentStatus;
  if (fulfillment === "ready_to_ship") return "Ready to ship";
  if (fulfillment === "shipped") return "Shipped";
  if (fulfillment === "in_production") return "In production";
  if (fulfillment === "approved") return "Queued for production";
  if (submission.orderId || submission.status === "converted") {
    return "In production";
  }
  return "Unfulfilled";
}

function paymentTone(label: string) {
  if (label === "Paid") return "bg-[#e3e3e3] text-[#303030]";
  if (label === "Refunded" || label === "Partially refunded") {
    return "bg-[#fdf2f2] text-[#8f1f1f] border border-[#f0c9c9]";
  }
  if (label === "Pending") {
    return "bg-[#fff8eb] text-[#8a6116] border border-[#f1d9a5]";
  }
  return "bg-white text-[#616161] border border-[#e3e3e3]";
}

function fulfillmentTone(label: string) {
  if (label === "Ready to ship") {
    return "bg-[#e8f5ee] text-[#0d5c2e] border border-[#b7e0c6]";
  }
  if (label === "Shipped") return "bg-[#e3e3e3] text-[#303030]";
  if (label === "In production" || label === "Queued for production") {
    return "bg-[#eef3fb] text-[#2c6ecb] border border-[#c9daf0]";
  }
  if (label === "Unfulfilled" || label === "Awaiting payment") {
    return "bg-[#ffea8a] text-[#4a4108]";
  }
  if (label === "Reviewed") {
    return "bg-amber-50 text-amber-900 border border-amber-200";
  }
  if (label === "Cancelled") {
    return "bg-[#fdf2f2] text-[#8f1f1f] border border-[#f0c9c9]";
  }
  return "bg-white text-[#616161] border border-[#e3e3e3]";
}

function formatOrderWhen(value?: string) {
  if (!value) return "—";
  try {
    return format(parseISO(value), "MMMM d, yyyy 'at' h:mm a");
  } catch {
    return value;
  }
}

function formatRelative(value?: string) {
  if (!value) return "";
  try {
    return formatDistanceToNow(parseISO(value), { addSuffix: true });
  } catch {
    return value;
  }
}

function formatShipAddress(
  address?: ClientStoreSubmission["shopper"]["shippingAddress"]
) {
  if (!address?.line1) return null;
  return [
    address.line1,
    address.line2,
    [address.city, address.state, address.postalCode].filter(Boolean).join(" "),
  ]
    .filter(Boolean)
    .join(", ");
}

function buildTimeline(
  submission: ClientStoreSubmission
): ClientStoreSubmissionActivity[] {
  const events: ClientStoreSubmissionActivity[] = [
    ...(submission.activity || []),
  ];

  const hasCreated = events.some(
    (event) =>
      event.title.toLowerCase().includes("placed") ||
      event.title.toLowerCase().includes("received")
  );
  if (!hasCreated) {
    events.push({
      id: `synth-created-${submission.id}`,
      type: "status",
      title:
        submission.kind === "request"
          ? `${submission.shopper?.name || "Customer"} sent this order request`
          : `${submission.shopper?.name || "Shopper"} placed this order on Online Store`,
      timestamp: submission.createdAt,
      author: "System",
    });
  }

  if (
    submission.payment?.status === "paid" &&
    !events.some((event) => event.type === "payment")
  ) {
    events.push({
      id: `synth-paid-${submission.id}`,
      type: "payment",
      title: `${formatCurrency(
        submission.payment.amount ?? submission.subtotal
      )} was captured`,
      detail: submission.payment.provider
        ? `via ${submission.payment.provider}`
        : undefined,
      timestamp: submission.payment.paidAt || submission.createdAt,
      author: "System",
    });
  }

  if (
    submission.convertedAt &&
    !events.some(
      (event) =>
        event.title.toLowerCase().includes("converted") ||
        event.title.toLowerCase().includes("batched") ||
        event.title.toLowerCase().includes("queued for production")
    )
  ) {
    events.push({
      id: `synth-converted-${submission.id}`,
      type: "status",
      title:
        submission.kind === "request"
          ? "Converted to sales order"
          : "Batched for production",
      detail: submission.orderNumber || undefined,
      timestamp: submission.convertedAt,
      author: "Shop",
    });
  }

  if (
    submission.orderFulfillmentStatus === "ready_to_ship" &&
    !events.some((event) =>
      event.title.toLowerCase().includes("ready to ship")
    )
  ) {
    events.push({
      id: `synth-ready-ship-${submission.id}`,
      type: "fulfillment",
      title: "Ready to ship",
      detail: "Production finished — pack and ship this shopper order",
      timestamp:
        submission.orderFulfillmentUpdatedAt ||
        submission.updatedAt ||
        submission.convertedAt ||
        submission.createdAt,
      author: "System",
    });
  }

  if (
    submission.orderFulfillmentStatus === "shipped" &&
    !events.some((event) => event.title.toLowerCase().includes("shipped"))
  ) {
    events.push({
      id: `synth-shipped-${submission.id}`,
      type: "fulfillment",
      title: "Shipped",
      detail: submission.orderNumber || undefined,
      timestamp:
        submission.orderFulfillmentUpdatedAt ||
        submission.updatedAt ||
        submission.createdAt,
      author: "System",
    });
  }

  return events.sort((a, b) =>
    String(b.timestamp || "").localeCompare(String(a.timestamp || ""))
  );
}

function TimelineIcon({ type }: { type: string }) {
  if (type === "payment") {
    return (
      <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#e8f5ee] text-[#0d5c2e]">
        <CreditCard className="size-3.5" />
      </div>
    );
  }
  if (type === "note") {
    return (
      <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#f3f0ff] text-[#5b4b8a]">
        <StickyNote className="size-3.5" />
      </div>
    );
  }
  if (type === "cancelled") {
    return (
      <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#fdf2f2] text-[#8f1f1f]">
        <XCircle className="size-3.5" />
      </div>
    );
  }
  if (type === "fulfillment") {
    return (
      <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#e8f5ee] text-[#0d5c2e]">
        <Truck className="size-3.5" />
      </div>
    );
  }
  return (
    <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#f3f3f3] text-[#616161]">
      <RefreshCw className="size-3.5" />
    </div>
  );
}

export function StoreOrderDetailView({
  storeId,
  submissionId,
}: {
  storeId: string;
  submissionId: string;
}) {
  const router = useRouter();
  const { getIdToken, profile } = useAuth();
  const { setSession: setStoreNavSession } = useStoreEditorNav();
  const tenantSlug =
    profile?.type === "staff" || profile?.type === "portal"
      ? profile.tenant.slug
      : "";
  const [store, setStore] = useState<ClientStore | null>(null);
  const [submission, setSubmission] = useState<ClientStoreSubmission | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [batchOpen, setBatchOpen] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [converting, setConverting] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(false);
  const [savingCustomer, setSavingCustomer] = useState(false);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editLine1, setEditLine1] = useState("");
  const [editLine2, setEditLine2] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editState, setEditState] = useState("");
  const [editPostal, setEditPostal] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");
      const [storeRes, submissionRes] = await Promise.all([
        getClientStore(token, storeId),
        getClientStoreSubmission(token, submissionId),
      ]);
      if (submissionRes.submission.storeId !== storeId) {
        throw new Error("This order does not belong to this store.");
      }
      setStore(storeRes.store);
      setSubmission(submissionRes.submission);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load this store order."
      );
    } finally {
      setLoading(false);
    }
  }, [getIdToken, storeId, submissionId]);

  useEffect(() => {
    void load();
  }, [load]);

  const navTabs = useMemo(
    () => (store ? buildStoreEditorNavTabs(store) : []),
    [store]
  );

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

  const requestTabChange = useCallback(
    (nextTab: StoreEditorTab) => {
      if (nextTab === "customize") {
        router.push(`/app/stores/${storeId}/theme`);
        return;
      }
      const resolved: StoreEditorTab =
        nextTab === "navigation" ? "online-settings" : nextTab;
      router.push(`/app/stores/${storeId}?tab=${resolved}`);
    },
    [router, storeId]
  );

  const openThemeEditor = useCallback(() => {
    router.push(`/app/stores/${storeId}/theme`);
  }, [router, storeId]);

  const closeThemeEditor = useCallback(() => {
    router.push(`/app/stores/${storeId}?tab=themes`);
  }, [router, storeId]);

  useEffect(() => {
    if (!store) {
      setStoreNavSession(null);
      return;
    }

    setStoreNavSession({
      storeId: store.id,
      name: store.name || "Untitled store",
      company: store.company,
      customerName: store.customerName,
      logoUrl: store.logoUrl,
      mode: store.mode || "order",
      status: store.status,
      tab: "orders",
      tabs: navTabs,
      themeEditorOpen: false,
      shareUrl: shareUrl || undefined,
      requestTabChange,
      openThemeEditor,
      closeThemeEditor,
    });
  }, [
    store,
    navTabs,
    shareUrl,
    requestTabChange,
    openThemeEditor,
    closeThemeEditor,
    setStoreNavSession,
  ]);

  useEffect(() => {
    return () => {
      setStoreNavSession(null);
    };
  }, [setStoreNavSession]);
  useEffect(() => {
    if (!submission) return;
    setEditName(submission.shopper?.name || "");
    setEditEmail(submission.shopper?.email || "");
    setEditPhone(submission.shopper?.phone || "");
    setEditLine1(submission.shopper?.shippingAddress?.line1 || "");
    setEditLine2(submission.shopper?.shippingAddress?.line2 || "");
    setEditCity(submission.shopper?.shippingAddress?.city || "");
    setEditState(submission.shopper?.shippingAddress?.state || "");
    setEditPostal(submission.shopper?.shippingAddress?.postalCode || "");
  }, [submission]);

  const timeline = useMemo(
    () => (submission ? buildTimeline(submission) : []),
    [submission]
  );

  const productById = useMemo(() => {
    const map = new Map(
      (store?.products || []).map((product) => [product.id, product])
    );
    return map;
  }, [store]);

  const itemCount = useMemo(() => {
    if (!submission) return 0;
    if (submission.kind === "review" || (submission.decisions || []).length > 0) {
      return (submission.includedCount || 0) + (submission.excludedCount || 0);
    }
    return (submission.items || []).reduce((sum, item) => sum + (item.qty || 0), 0);
  }, [submission]);

  const authorName =
    profile?.type === "staff"
      ? profile.user.name?.trim() || profile.user.email || "Shop"
      : "Shop";

  async function handleStatus(
    status: ClientStoreSubmission["status"]
  ) {
    if (!submission || updatingStatus) return;
    setUpdatingStatus(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");
      const res = await updateClientStoreSubmission(
        token,
        submission.id,
        status
      );
      setSubmission(res.submission);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update status."
      );
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleConvertRequest() {
    if (!submission || converting) return;
    setConverting(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");
      const res = await convertClientStoreSubmission(token, {
        submissionId: submission.id,
      });
      setSubmission(res.submission);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create the sales order."
      );
    } finally {
      setConverting(false);
    }
  }

  async function handleAddNote() {
    const content = noteDraft.trim();
    if (!content || !submission || savingNote) return;
    setSavingNote(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");
      const res = await addClientStoreSubmissionNote(
        token,
        submission.id,
        content
      );
      setSubmission(res.submission);
      setNoteDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save note.");
    } finally {
      setSavingNote(false);
    }
  }

  async function handleSaveCustomer() {
    if (!submission || savingCustomer) return;
    setSavingCustomer(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");
      const shippingAddress = editLine1.trim()
        ? {
            line1: editLine1.trim(),
            line2: editLine2.trim() || undefined,
            city: editCity.trim(),
            state: editState.trim(),
            postalCode: editPostal.trim(),
          }
        : null;
      const res = await updateClientStoreSubmissionShopper(
        token,
        submission.id,
        {
          name: editName.trim(),
          email: editEmail.trim() || null,
          phone: editPhone.trim() || null,
          shippingAddress,
        }
      );
      setSubmission(res.submission);
      setEditingCustomer(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update customer details."
      );
    } finally {
      setSavingCustomer(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-[13px] text-[#616161]">
        <Loader2 className="size-4 animate-spin" />
        Loading order…
      </div>
    );
  }

  if (error && !submission) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <p className="text-[16px] font-semibold text-[#303030]">
          Couldn’t load this order
        </p>
        <p className="mt-2 text-[13px] text-[#8a8a8a]">{error}</p>
        <div className="mt-5 flex justify-center gap-2">
          <Button
            type="button"
            className={dashboardControlClass}
            onClick={() => void load()}
          >
            Retry
          </Button>
          <Link
            href={`/app/stores/${storeId}?tab=orders`}
            className={cn(
              dashboardPrimaryButtonClass,
              "inline-flex h-9 items-center px-3 text-[13px]"
            )}
          >
            Back to orders
          </Link>
        </div>
      </div>
    );
  }

  if (!submission || !store) return null;

  const pay = paymentLabel(submission);
  const fulfill = fulfillmentLabel(submission);
  const isReview =
    isClientStoreReviewMode(store) ||
    submission.kind === "review" ||
    (submission.decisions || []).length > 0;
  const isRequest = submission.kind === "request";
  const requestKey = isRequest ? requestStatusKeyFor(submission) : null;
  const requestLabel = isRequest
    ? clientStoreRequestStatusLabel(submission.status, {
        converted: Boolean(submission.orderId),
      })
    : "";
  const neededByLabel = formatNeededBy(submission.neededBy);
  const showRequestPrices =
    isRequest && store.settings?.showPrices !== false && (submission.subtotal || 0) > 0;
  const minimumWarnings = submission.minimumWarnings || [];
  const replyHref = submission.shopper?.email
    ? `mailto:${encodeURIComponent(submission.shopper.email)}?subject=${encodeURIComponent(
        `Your order request ${shortOrderLabel(submission, store)}`
      )}&body=${encodeURIComponent(
        `Hi ${submission.shopper?.name?.split(" ")[0] || "there"},\n\nThanks for your order request! `
      )}`
    : null;
  const ordersCrumb = isRequest ? "Requests" : "Orders";
  const canEditCustomer =
    !submission.orderId && submission.status !== "cancelled";
  const canBatch =
    !isReview &&
    submission.kind !== "request" &&
    !submission.orderId &&
    submission.status !== "cancelled";
  const canCancel =
    !submission.orderId && submission.status !== "cancelled";
  const canRefund = canRefundSubmission(submission);
  const shipLine = formatShipAddress(submission.shopper?.shippingAddress);

  const timelineGroups = timeline.reduce<
    { label: string; events: ClientStoreSubmissionActivity[] }[]
  >((groups, event) => {
    let label = "Earlier";
    try {
      const date = parseISO(event.timestamp);
      label = isToday(date) ? "Today" : format(date, "MMMM d, yyyy");
    } catch {
      /* keep Earlier */
    }
    const existing = groups.find((group) => group.label === label);
    if (existing) existing.events.push(event);
    else groups.push({ label, events: [event] });
    return groups;
  }, []);

  return (
    <div className="min-h-full bg-[#f1f1f1]">
      <div className="mx-auto w-full max-w-[1480px] space-y-5 px-4 py-5 sm:px-6 lg:px-8 xl:px-10">
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={`/app/stores/${storeId}?tab=orders`}
          className={cn(
            dashboardGhostButtonClass,
            "h-8 gap-1.5 px-2 text-[13px]"
          )}
        >
          <ArrowLeft className="size-3.5" />
          {ordersCrumb}
        </Link>
        <span className="text-[12px] text-[#c0c0c4]">/</span>
        <span className="text-[12px] text-[#8a8a8a]">{store.name}</span>
        <span className="text-[12px] text-[#c0c0c4]">/</span>
        <span className="text-[12px] font-medium text-[#303030]">
          {shortOrderLabel(submission, store)}
        </span>
      </div>

      <div className="flex flex-col gap-4 rounded-xl border border-[#e3e3e3] bg-white px-5 py-5 shadow-[0_1px_0_rgba(26,26,26,0.05)] sm:flex-row sm:items-start sm:justify-between sm:px-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[28px] font-semibold tracking-tight text-[#303030]">
              {shortOrderLabel(submission, store)}
            </h1>
            {isRequest && requestKey ? (
              <span
                className={cn(
                  "inline-flex rounded-md px-2 py-1 text-[12px] font-medium",
                  requestStatusTone(requestKey)
                )}
              >
                {requestLabel}
              </span>
            ) : (
              <>
                <span
                  className={cn(
                    "inline-flex rounded-md px-2 py-1 text-[12px] font-medium",
                    paymentTone(pay)
                  )}
                >
                  {pay}
                </span>
                <span
                  className={cn(
                    "inline-flex rounded-md px-2 py-1 text-[12px] font-medium",
                    fulfillmentTone(fulfill)
                  )}
                >
                  {fulfill}
                </span>
              </>
            )}
          </div>
          <p className="mt-1.5 text-[13px] text-[#8a8a8a]">
            {isRequest ? "Order request · " : ""}
            {formatOrderWhen(submission.createdAt)}
            {isRequest ? "" : " from Online Store"}
            {store.company || store.customerName
              ? ` · ${store.company || store.customerName}`
              : ""}
          </p>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-[13px]">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wide text-[#8a8a8a]">
                {isRequest ? "Requested by" : "Shopper"}
              </p>
              <p className="mt-0.5 font-medium text-[#303030]">
                {submission.shopper?.name || "—"}
              </p>
            </div>
            {isRequest && submission.shopper?.company ? (
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-[#8a8a8a]">
                  Team / org
                </p>
                <p className="mt-0.5 font-medium text-[#303030]">
                  {submission.shopper.company}
                </p>
              </div>
            ) : null}
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wide text-[#8a8a8a]">
                {isRequest ? "Pieces" : "Items"}
              </p>
              <p className="mt-0.5 font-medium tabular-nums text-[#303030]">
                {itemCount}
              </p>
            </div>
            {isRequest ? (
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-[#8a8a8a]">
                  Needed by
                </p>
                <p className="mt-0.5 font-medium text-[#303030]">
                  {neededByLabel || "Flexible"}
                </p>
              </div>
            ) : null}
            {!isRequest || showRequestPrices ? (
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-[#8a8a8a]">
                  {isRequest ? "Est. value" : "Total"}
                </p>
                <p className="mt-0.5 font-medium tabular-nums text-[#303030]">
                  {formatCurrency(
                    submission.payment?.amount ?? submission.subtotal ?? 0
                  )}
                </p>
              </div>
            ) : null}
            {shipLine ? (
              <div className="min-w-0 max-w-[280px]">
                <p className="text-[11px] font-medium uppercase tracking-wide text-[#8a8a8a]">
                  Ship to
                </p>
                <p className="mt-0.5 truncate text-[#303030]">{shipLine}</p>
              </div>
            ) : null}
          </div>
        </div>

        {isRequest ? (
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            {replyHref ? (
              <a
                href={replyHref}
                className={cn(
                  dashboardControlClass,
                  "inline-flex h-9 items-center gap-1.5 px-3 text-[13px]"
                )}
              >
                <Mail className="size-3.5" />
                Reply
              </a>
            ) : null}
            {submission.orderId ? (
              <Link
                href={`/app/orders/${submission.orderId}`}
                className={cn(
                  dashboardPrimaryButtonClass,
                  "inline-flex h-9 items-center gap-1.5 px-3 text-[13px]"
                )}
              >
                Open sales order
                <ExternalLink className="size-3.5" />
              </Link>
            ) : submission.status === "cancelled" ? (
              <Button
                type="button"
                className={cn(dashboardControlClass, "h-9")}
                disabled={updatingStatus}
                onClick={() => void handleStatus("new")}
              >
                Reopen request
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  className={cn(dashboardControlClass, "h-9 text-[#8f1f1f]")}
                  disabled={updatingStatus || converting}
                  onClick={() => void handleStatus("cancelled")}
                >
                  Decline
                </Button>
                {submission.status === "new" ? (
                  <Button
                    type="button"
                    className={cn(dashboardControlClass, "h-9")}
                    disabled={updatingStatus || converting}
                    onClick={() => void handleStatus("reviewed")}
                  >
                    Mark in review
                  </Button>
                ) : null}
                <Button
                  type="button"
                  className={cn(dashboardPrimaryButtonClass, "h-9 gap-1.5")}
                  disabled={converting || updatingStatus}
                  onClick={() => void handleConvertRequest()}
                >
                  {converting ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : null}
                  Convert to sales order
                </Button>
              </>
            )}
          </div>
        ) : (
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {submission.orderId ? (
            <Link
              href={`/app/orders/${submission.orderId}`}
              className={cn(
                dashboardControlClass,
                "h-9 gap-1.5 px-3 text-[13px] text-[#2c6ecb]"
              )}
            >
              Open production order
              <ExternalLink className="size-3.5" />
            </Link>
          ) : null}
          {canBatch ? (
            <Button
              type="button"
              className={cn(dashboardPrimaryButtonClass, "h-9")}
              onClick={() => setBatchOpen(true)}
            >
              Create production batch
            </Button>
          ) : null}
          {!isReview && !submission.orderId && submission.status === "new" ? (
            <Button
              type="button"
              className={cn(dashboardControlClass, "h-9")}
              disabled={updatingStatus}
              onClick={() => void handleStatus("reviewed")}
            >
              Mark reviewed
            </Button>
          ) : null}
          {canRefund ? (
            <Button
              type="button"
              className={cn(dashboardControlClass, "h-9 gap-1.5")}
              onClick={() => setRefundOpen(true)}
            >
              <RotateCcw className="size-3.5" />
              Refund
            </Button>
          ) : null}
          {canCancel ? (
            <Button
              type="button"
              className={cn(dashboardControlClass, "h-9 text-[#8f1f1f]")}
              disabled={updatingStatus}
              onClick={() => void handleStatus("cancelled")}
            >
              Cancel order
            </Button>
          ) : null}
        </div>
        )}
      </div>

      {error ? (
        <p className="rounded-lg border border-[#f0c9c9] bg-[#fdf2f2] px-3 py-2 text-[13px] text-[#8f1f1f]">
          {error}
        </p>
      ) : null}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-5">
          <section className={cn(dashboardCardClass, "overflow-hidden")}>
            {isRequest ? (
              <div className="border-b border-[#ebebeb] px-5 py-4 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex size-8 items-center justify-center rounded-full bg-[#e8f5ee] text-[#0d5c2e]">
                      <Package className="size-4" />
                    </span>
                    <div>
                      <p className="text-[15px] font-semibold text-[#303030]">
                        Requested items
                      </p>
                      <p className="text-[13px] text-[#8a8a8a]">
                        {itemCount} {itemCount === 1 ? "piece" : "pieces"}
                        {showRequestPrices
                          ? ` · est. ${formatCurrency(submission.subtotal || 0)}`
                          : ""}
                        {" · No payment collected"}
                      </p>
                    </div>
                  </div>
                  {neededByLabel ? (
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-[#e3e3e3] bg-[#fafafa] px-2.5 py-1 text-[12px] font-medium text-[#303030]">
                      <CalendarClock className="size-3.5 text-[#8a8a8a]" />
                      Needed by {neededByLabel}
                    </span>
                  ) : null}
                </div>
                {minimumWarnings.length > 0 ? (
                  <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12px] text-amber-950">
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                    <div>
                      <p className="font-semibold">Below your minimums</p>
                      <ul className="mt-0.5 space-y-0.5">
                        {minimumWarnings.map((warning) => (
                          <li key={warning.productId}>
                            {warning.productName}: {warning.qty} requested ·
                            minimum {warning.minOrderQty}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ebebeb] px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                {fulfill === "Unfulfilled" || fulfill === "Awaiting payment" ? (
                  <span className="inline-flex size-8 items-center justify-center rounded-full bg-[#ffea8a] text-[#4a4108]">
                    <Package className="size-4" />
                  </span>
                ) : fulfill === "Ready to ship" ? (
                  <span className="inline-flex size-8 items-center justify-center rounded-full bg-[#e8f5ee] text-[#0d5c2e]">
                    <Truck className="size-4" />
                  </span>
                ) : fulfill === "Shipped" ? (
                  <span className="inline-flex size-8 items-center justify-center rounded-full bg-[#e3e3e3] text-[#303030]">
                    <CheckCircle2 className="size-4" />
                  </span>
                ) : fulfill === "In production" ||
                  fulfill === "Queued for production" ? (
                  <span className="inline-flex size-8 items-center justify-center rounded-full bg-[#eef3fb] text-[#2c6ecb]">
                    <Package className="size-4" />
                  </span>
                ) : (
                  <span className="inline-flex size-8 items-center justify-center rounded-full bg-[#f3f3f3] text-[#616161]">
                    <Package className="size-4" />
                  </span>
                )}
                <div>
                  <p className="text-[15px] font-semibold text-[#303030]">
                    {fulfill}
                  </p>
                  <p className="text-[13px] text-[#8a8a8a]">
                    {itemCount} {itemCount === 1 ? "item" : "items"}
                    {!isReview
                      ? ` · ${formatCurrency(submission.subtotal || 0)}`
                      : ""}
                    {canBatch
                      ? " · Select more from Orders to batch together"
                      : ""}
                    {fulfill === "Ready to ship"
                      ? " · Production finished — ship to this shopper"
                      : ""}
                  </p>
                </div>
              </div>
              {canBatch ? (
                <Button
                  type="button"
                  className={cn(dashboardPrimaryButtonClass, "h-9 px-3")}
                  onClick={() => setBatchOpen(true)}
                >
                  Create production batch
                </Button>
              ) : fulfill === "Ready to ship" && submission.orderId ? (
                <Link
                  href={`/app/orders/${submission.orderId}`}
                  className={cn(
                    dashboardPrimaryButtonClass,
                    "inline-flex h-9 items-center px-3 text-[13px]"
                  )}
                >
                  Open to ship
                </Link>
              ) : null}
            </div>
            )}

            {!isReview ? (
              <div className="hidden grid-cols-[minmax(0,1fr)_110px_72px_110px] gap-3 border-b border-[#ebebeb] bg-[#fafafa] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a] sm:grid sm:px-6">
                <span>Item</span>
                <span className="text-right">
                  {isRequest ? "Est. price" : "Price"}
                </span>
                <span className="text-right">Qty</span>
                <span className="text-right">
                  {isRequest ? "Est. total" : "Total"}
                </span>
              </div>
            ) : null}

            <div className="divide-y divide-[#ebebeb]">
              {isReview
                ? (submission.decisions || []).map((row) => {
                    const product = productById.get(row.productId);
                    return (
                      <div
                        key={`${row.productId}-${row.color || ""}`}
                        className="flex items-start gap-4 px-5 py-4 sm:px-6"
                      >
                        <div className="size-16 shrink-0 overflow-hidden rounded-lg border border-[#ebebeb] bg-[#fafafa]">
                          {row.mockupUrl || product?.mockupUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={row.mockupUrl || product?.mockupUrl}
                              alt=""
                              className="size-full object-cover"
                            />
                          ) : (
                            <div className="flex size-full items-center justify-center text-[#c0c0c4]">
                              <Package className="size-5" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[14px] font-medium text-[#303030]">
                            {row.productName}
                          </p>
                          <p className="mt-1 text-[13px] text-[#8a8a8a]">
                            {row.color || "—"} ·{" "}
                            {row.decision === "included" ? "Included" : "Passed"}
                          </p>
                        </div>
                      </div>
                    );
                  })
                : (submission.items || []).map((item, index) => {
                    const product = productById.get(item.productId);
                    return (
                      <div
                        key={`${item.productId}-${item.size}-${item.color || ""}-${index}`}
                        className="grid grid-cols-1 items-start gap-3 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_110px_72px_110px] sm:gap-3 sm:px-6"
                      >
                        <div className="flex min-w-0 items-start gap-4">
                          <div className="size-16 shrink-0 overflow-hidden rounded-lg border border-[#ebebeb] bg-[#fafafa]">
                            {item.mockupUrl || product?.mockupUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.mockupUrl || product?.mockupUrl}
                                alt=""
                                className="size-full object-cover"
                              />
                            ) : (
                              <div className="flex size-full items-center justify-center text-[#c0c0c4]">
                                <Package className="size-5" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-[14px] font-medium text-[#303030]">
                              {item.productName}
                            </p>
                            <p className="mt-1 text-[13px] text-[#8a8a8a]">
                              {[item.color, item.size]
                                .filter(Boolean)
                                .join(" · ") || "—"}
                            </p>
                          </div>
                        </div>
                        <p className="text-[13px] tabular-nums text-[#303030] sm:pt-1 sm:text-right">
                          <span className="mr-2 text-[#8a8a8a] sm:hidden">
                            Price
                          </span>
                          {isRequest && !showRequestPrices
                            ? "—"
                            : formatCurrency(item.unitPrice)}
                        </p>
                        <p className="text-[13px] tabular-nums text-[#303030] sm:pt-1 sm:text-right">
                          <span className="mr-2 text-[#8a8a8a] sm:hidden">
                            Qty
                          </span>
                          {item.qty}
                        </p>
                        <p className="text-[14px] font-medium tabular-nums text-[#303030] sm:pt-1 sm:text-right">
                          <span className="mr-2 text-[13px] font-normal text-[#8a8a8a] sm:hidden">
                            Total
                          </span>
                          {isRequest && !showRequestPrices
                            ? "—"
                            : formatCurrency(item.lineTotal)}
                        </p>
                      </div>
                    );
                  })}
            </div>
          </section>

          {!isReview && !isRequest ? (
            <section className={cn(dashboardCardClass, "overflow-hidden")}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ebebeb] px-5 py-4 sm:px-6">
                <div className="flex items-center gap-2.5">
                  {pay === "Paid" ? (
                    <CheckCircle2 className="size-4 text-[#0d5c2e]" />
                  ) : pay === "Refunded" || pay === "Partially refunded" ? (
                    <RotateCcw className="size-4 text-[#8f1f1f]" />
                  ) : (
                    <CreditCard className="size-4 text-[#8a8a8a]" />
                  )}
                  <p className="text-[15px] font-semibold text-[#303030]">
                    {pay === "Paid" ||
                    pay === "Refunded" ||
                    pay === "Partially refunded"
                      ? pay
                      : "Payment"}
                  </p>
                </div>
                {canRefund ? (
                  <Button
                    type="button"
                    className={cn(dashboardControlClass, "h-8 gap-1.5 text-[13px]")}
                    onClick={() => setRefundOpen(true)}
                  >
                    <RotateCcw className="size-3.5" />
                    Refund
                  </Button>
                ) : null}
              </div>
              <div className="grid gap-6 px-5 py-5 sm:grid-cols-[minmax(0,1fr)_280px] sm:px-6">
                <div className="space-y-3 text-[14px]">
                  <div className="flex justify-between gap-3 text-[#616161]">
                    <span>
                      Subtotal
                      <span className="text-[#8a8a8a]">
                        {" "}
                        · {itemCount} {itemCount === 1 ? "item" : "items"}
                      </span>
                    </span>
                    <span className="tabular-nums text-[#303030]">
                      {formatCurrency(submission.subtotal || 0)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 border-t border-[#ebebeb] pt-3 text-[15px] font-semibold text-[#303030]">
                    <span>Total</span>
                    <span className="tabular-nums">
                      {formatCurrency(
                        submission.payment?.cartSubtotal ??
                          submission.payment?.amount ??
                          submission.subtotal ??
                          0
                      )}
                    </span>
                  </div>
                  {pay === "Paid" ||
                  pay === "Partially refunded" ||
                  pay === "Refunded" ? (
                    <div className="flex justify-between gap-3 text-[#0d5c2e]">
                      <span>Paid</span>
                      <span className="tabular-nums">
                        {formatCurrency(
                          Math.max(
                            0,
                            (Number(submission.payment?.amount) || 0) +
                              (Number(submission.payment?.creditApplied) ||
                                0) -
                              (Number(submission.payment?.refundedAmount) || 0)
                          )
                        )}
                      </span>
                    </div>
                  ) : null}
                  {(Number(submission.payment?.refundedAmount) || 0) > 0 ? (
                    <div className="flex justify-between gap-3 text-[#8f1f1f]">
                      <span>Refunded</span>
                      <span className="tabular-nums">
                        {formatCurrency(submission.payment?.refundedAmount || 0)}
                      </span>
                    </div>
                  ) : null}
                </div>
                <div className="rounded-xl border border-[#ebebeb] bg-[#fafafa] px-4 py-3.5">
                  <p className="text-[12px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
                    Payment status
                  </p>
                  <p className="mt-1.5 text-[14px] font-medium text-[#303030]">
                    {pay}
                  </p>
                  <p className={cn(dashboardTaskDetailClass, "mt-1.5")}>
                    {pay === "Paid"
                      ? submission.payment?.provider
                        ? `Collected via ${submission.payment.provider}.`
                        : "Payment captured for this storefront order."
                      : pay === "Partially refunded"
                        ? "Part of this payment was returned to the shopper."
                        : pay === "Refunded"
                          ? "This payment was fully refunded."
                          : pay === "Pending"
                            ? "Waiting for shopper payment."
                            : "No payment collected on the storefront yet."}
                  </p>
                </div>
              </div>
            </section>
          ) : null}

          <section className="space-y-3">
            <div className="flex items-end justify-between gap-3">
              <h2 className="text-[18px] font-semibold text-[#303030]">
                Timeline
              </h2>
              <p className="text-[12px] text-[#8a8a8a]">
                {isRequest
                  ? "Staff-only activity on this order request"
                  : "Staff-only activity on this storefront order"}
              </p>
            </div>
            <div className={cn(dashboardCardClass, "p-5 sm:p-6")}>
              <div className="rounded-xl border border-[#ebebeb] bg-[#fafafa] px-4 py-4">
                <div className="flex items-start gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#2c6ecb] text-[12px] font-semibold text-white">
                    {(authorName || "S").slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Textarea
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Leave a comment for your team…"
                      className="min-h-[96px] resize-none border-[#e3e3e3] bg-white text-[14px]"
                    />
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <p className="text-[12px] text-[#8a8a8a]">
                        Only you and other staff can see comments.
                      </p>
                      <Button
                        type="button"
                        className={cn(
                          dashboardPrimaryButtonClass,
                          "h-9 px-4 text-[13px]"
                        )}
                        disabled={!noteDraft.trim() || savingNote}
                        onClick={() => void handleAddNote()}
                      >
                        {savingNote ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : null}
                        Post
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="relative mt-6 space-y-6 pl-1">
                <div className="absolute top-2 bottom-2 left-[18px] w-px bg-[#e3e3e3]" />
                {timelineGroups.map((group) => (
                  <div key={group.label}>
                    <p className="mb-3 pl-11 text-[12px] font-semibold text-[#8a8a8a]">
                      {group.label}
                    </p>
                    <ul className="space-y-4">
                      {group.events.map((event) => (
                        <li
                          key={event.id}
                          className="relative flex items-start gap-3"
                        >
                          <div className="relative z-10 rounded-full bg-white p-0.5">
                            <TimelineIcon type={event.type} />
                          </div>
                          <div className="min-w-0 flex-1 rounded-xl border border-transparent px-1 pt-0.5 hover:border-[#ebebeb] hover:bg-[#fafafa]">
                            <div className="flex items-start justify-between gap-3 px-2 py-1.5">
                              <div className="min-w-0">
                                <p className="text-[14px] text-[#303030]">
                                  {event.title}
                                </p>
                                {event.detail ? (
                                  <p className="mt-0.5 text-[13px] text-[#8a8a8a]">
                                    {event.detail}
                                  </p>
                                ) : null}
                              </div>
                              <p className="shrink-0 text-[12px] text-[#8a8a8a]">
                                {formatRelative(event.timestamp)}
                              </p>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        <aside className="space-y-5 xl:sticky xl:top-4">
          <section className={cn(dashboardCardClass, "p-5")}>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[14px] font-semibold text-[#303030]">Notes</p>
              <StickyNote className="size-3.5 text-[#8a8a8a]" />
            </div>
            {submission.shopper?.notes ? (
              <p className="mt-3 rounded-lg bg-[#fafafa] px-3.5 py-3 text-[13px] leading-relaxed text-[#616161]">
                <span className="font-medium text-[#303030]">
                  {isRequest ? "Customer: " : "Shopper: "}
                </span>
                <span className="whitespace-pre-line">
                  {submission.shopper.notes}
                </span>
              </p>
            ) : (
              <p className="mt-3 text-[13px] text-[#8a8a8a]">
                {isRequest
                  ? "No notes on this request."
                  : "No shopper note on this order."}
              </p>
            )}
            {(submission.staffNotes || []).length > 0 ? (
              <ul className="mt-3 max-h-[280px] space-y-3 overflow-y-auto border-t border-[#ebebeb] pt-3">
                {[...(submission.staffNotes || [])]
                  .slice()
                  .reverse()
                  .map((note) => (
                    <li key={note.id} className="text-[13px] text-[#616161]">
                      <p className="leading-relaxed text-[#303030]">
                        {note.content}
                      </p>
                      <p className="mt-1 text-[12px] text-[#8a8a8a]">
                        {note.author} · {formatRelative(note.timestamp)}
                      </p>
                    </li>
                  ))}
              </ul>
            ) : null}
          </section>

          <section className={cn(dashboardCardClass, "p-5")}>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[14px] font-semibold text-[#303030]">
                Customer
              </p>
              {canEditCustomer ? (
                <button
                  type="button"
                  className="inline-flex size-8 items-center justify-center rounded-md text-[#8a8a8a] hover:bg-[#f1f1f1] hover:text-[#303030]"
                  onClick={() => setEditingCustomer((open) => !open)}
                  aria-label="Edit customer"
                >
                  <Pencil className="size-3.5" />
                </button>
              ) : null}
            </div>

            {editingCustomer ? (
              <div className="mt-3 space-y-2.5">
                <div>
                  <Label className="text-[12px] text-[#8a8a8a]">Name</Label>
                  <Input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="mt-1 h-9 border-[#e3e3e3] text-[13px]"
                  />
                </div>
                <div>
                  <Label className="text-[12px] text-[#8a8a8a]">Email</Label>
                  <Input
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="mt-1 h-9 border-[#e3e3e3] text-[13px]"
                  />
                </div>
                <div>
                  <Label className="text-[12px] text-[#8a8a8a]">Phone</Label>
                  <Input
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="mt-1 h-9 border-[#e3e3e3] text-[13px]"
                  />
                </div>
                <div className="border-t border-[#ebebeb] pt-2.5">
                  <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-[#8a8a8a]">
                    Shipping
                  </p>
                  <Input
                    value={editLine1}
                    onChange={(e) => setEditLine1(e.target.value)}
                    placeholder="Address"
                    className="mb-2 h-8 border-[#e3e3e3] text-[13px]"
                  />
                  <Input
                    value={editLine2}
                    onChange={(e) => setEditLine2(e.target.value)}
                    placeholder="Apt, suite…"
                    className="mb-2 h-8 border-[#e3e3e3] text-[13px]"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <Input
                      value={editCity}
                      onChange={(e) => setEditCity(e.target.value)}
                      placeholder="City"
                      className="h-8 border-[#e3e3e3] text-[13px]"
                    />
                    <Input
                      value={editState}
                      onChange={(e) => setEditState(e.target.value)}
                      placeholder="State"
                      className="h-8 border-[#e3e3e3] text-[13px]"
                    />
                    <Input
                      value={editPostal}
                      onChange={(e) => setEditPostal(e.target.value)}
                      placeholder="ZIP"
                      className="h-8 border-[#e3e3e3] text-[13px]"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    className={cn(dashboardGhostButtonClass, "h-8 px-2.5")}
                    disabled={savingCustomer}
                    onClick={() => setEditingCustomer(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    className={cn(dashboardPrimaryButtonClass, "h-8 px-2.5")}
                    disabled={savingCustomer || !editName.trim()}
                    onClick={() => void handleSaveCustomer()}
                  >
                    {savingCustomer ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : null}
                    Save
                  </Button>
                </div>
              </div>
            ) : (
              <div className="mt-3 space-y-1.5">
                <p className="text-[14px] font-medium text-[#2c6ecb]">
                  {submission.shopper?.name || "No customer"}
                </p>
                {submission.shopper?.company ? (
                  <p className="text-[13px] text-[#303030]">
                    {submission.shopper.company}
                  </p>
                ) : null}
                {submission.shopper?.email ? (
                  <a
                    href={replyHref || `mailto:${submission.shopper.email}`}
                    className="block text-[13px] text-[#616161] hover:text-[#2c6ecb] hover:underline"
                  >
                    {submission.shopper.email}
                  </a>
                ) : null}
                {submission.shopper?.phone ? (
                  <p className="text-[13px] text-[#616161]">
                    {submission.shopper.phone}
                  </p>
                ) : null}
              </div>
            )}
          </section>

          <section className={cn(dashboardCardClass, "p-5")}>
            <div className="flex items-center gap-2">
              <Truck className="size-4 text-[#8a8a8a]" />
              <p className="text-[14px] font-semibold text-[#303030]">
                Shipping address
              </p>
            </div>
            {shipLine ? (
              <div className="mt-3 space-y-1 text-[13px] leading-relaxed text-[#616161]">
                <p className="font-medium text-[#303030]">
                  {submission.shopper?.name}
                </p>
                <p>{submission.shopper?.shippingAddress?.line1}</p>
                {submission.shopper?.shippingAddress?.line2 ? (
                  <p>{submission.shopper.shippingAddress.line2}</p>
                ) : null}
                <p>
                  {[
                    submission.shopper?.shippingAddress?.city,
                    submission.shopper?.shippingAddress?.state,
                    submission.shopper?.shippingAddress?.postalCode,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>
                {submission.shopper?.phone ? (
                  <p className="pt-1.5">{submission.shopper.phone}</p>
                ) : null}
              </div>
            ) : (
              <p className="mt-3 flex items-start gap-2 text-[13px] text-[#8a8a8a]">
                <MapPin className="mt-0.5 size-3.5 shrink-0" />
                {isRequest
                  ? "No shipping address — delivery is arranged with the shop."
                  : "No shipping address collected for this order."}
              </p>
            )}
          </section>

          <section className={cn(dashboardCardClass, "p-5")}>
            <p className="text-[14px] font-semibold text-[#303030]">
              Store account
            </p>
            <p className="mt-2.5 text-[13px] text-[#616161]">
              Billed to{" "}
              <span className="font-medium text-[#303030]">
                {store.company || store.customerName || "Customer"}
              </span>
            </p>
            <p className="mt-1 text-[13px] text-[#8a8a8a]">
              Online Store · {store.name}
            </p>
            {submission.orderId ? (
              <Link
                href={`/app/orders/${submission.orderId}`}
                className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#2c6ecb] hover:underline"
              >
                {submission.productionOrderNumber ||
                  (isRequest ? "Open sales order" : "Open production order")}
                <ExternalLink className="size-3.5" />
              </Link>
            ) : null}
          </section>
        </aside>
      </div>

      <StoreBatchProductionDialog
        open={batchOpen}
        onOpenChange={setBatchOpen}
        submissions={[submission]}
        onBatched={({ submissions: nextRows }) => {
          const next = nextRows.find((row) => row.id === submission.id);
          if (next) setSubmission(next);
        }}
      />
      <StoreOrderRefundDialog
        open={refundOpen}
        onOpenChange={setRefundOpen}
        submission={submission}
        onRefunded={(next) => setSubmission(next)}
      />
      </div>
    </div>
  );
}
