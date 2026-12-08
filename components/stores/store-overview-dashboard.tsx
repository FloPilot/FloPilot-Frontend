"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CreditCard,
  DollarSign,
  Layers,
  LayoutTemplate,
  ListOrdered,
  Loader2,
  Mail,
  Package,
  Repeat,
  ShoppingBag,
  Users,
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { fetchPaymentIntegrations, getClientStoreAnalytics } from "@/lib/api";
import {
  clientStoreModeLabel,
  clientStoreOrderLabel,
  clientStoreRequestStatusLabel,
  clientStoreStatusLabel,
  clientStoreSubmissionPieces,
  isClientStoreRequestMode,
  isClientStoreReviewMode,
  isClientStoreShowMode,
  type ClientStore,
  type ClientStoreSubmission,
} from "@/lib/client-stores";
import {
  buildClientStoreRequesters,
  daysSince,
  latestRequestAt,
  relativeSince,
  REQUEST_REMINDER_NUDGE_DAYS,
} from "@/lib/client-store-requests";
import type { ClientStoreTheme } from "@/lib/client-store-theme";
import {
  dashboardCardClass,
  dashboardControlClass,
  dashboardPrimaryButtonClass,
} from "@/lib/dashboard-styles";
import { formatCurrency } from "@/lib/format";
import {
  isStripeConnected,
  type PaymentIntegration,
} from "@/lib/payment-integrations";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

function InsightCard({
  label,
  value,
  hint,
  icon: Icon,
  onClick,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: typeof Package;
  onClick?: () => void;
}) {
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(
        dashboardCardClass,
        "p-4 text-left transition-colors",
        onClick && "hover:border-[#c9cccf] hover:bg-white"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12px] font-medium text-[#8a8a8a]">{label}</p>
          <p className="mt-1.5 text-[22px] font-semibold tabular-nums tracking-tight text-[#303030]">
            {value}
          </p>
          {hint ? (
            <p className="mt-1 text-[11px] text-[#8a8a8a]">{hint}</p>
          ) : null}
        </div>
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#f4f4f5] text-[#616161]">
          <Icon className="size-4" />
        </div>
      </div>
    </Comp>
  );
}

function RequestComebackBanner({
  customerName,
  lastRequest,
  idleDays,
  lastReminderAt,
  onSendReminder,
  onShare,
}: {
  customerName?: string;
  lastRequest?: string;
  idleDays: number | null;
  lastReminderAt?: string;
  onSendReminder?: () => void;
  onShare: () => void;
}) {
  const who = customerName || "your customer";
  const idle = idleDays != null && idleDays >= REQUEST_REMINDER_NUDGE_DAYS;
  const remindedRecently =
    lastReminderAt != null &&
    (daysSince(lastReminderAt) ?? Infinity) < REQUEST_REMINDER_NUDGE_DAYS;

  let title: string;
  let body: string;
  if (!lastRequest) {
    title = `Get ${who}’s first request in`;
    body =
      "Email them the store link — they pick items and sizes, and the request lands here. No payment, no back-and-forth.";
  } else if (idle) {
    title = `It’s been ${relativeSince(lastRequest).replace(/ ago$/, "")} since ${who} last ordered`;
    body =
      "A quick “need anything new?” email with the same link is the easiest way to win the next job.";
  } else {
    title = `This link keeps working for ${who}`;
    body =
      "Whenever they need restocks or new gear, they can send another request from the same link. Send a reminder anytime.";
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-xl border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between",
        idle && !remindedRecently
          ? "border-amber-200 bg-amber-50/70"
          : "border-[#e3e3e3] bg-white"
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        <div
          className={cn(
            "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg",
            idle && !remindedRecently
              ? "bg-amber-100 text-amber-800"
              : "bg-emerald-50 text-emerald-700"
          )}
        >
          <Repeat className="size-4" />
        </div>
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-[#303030]">{title}</p>
          <p className="mt-0.5 text-[12px] leading-relaxed text-[#616161]">
            {body}
            {lastReminderAt ? (
              <span className="text-[#8a8a8a]">
                {" "}
                Last reminder sent {relativeSince(lastReminderAt)}.
              </span>
            ) : null}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button type="button" className={dashboardControlClass} onClick={onShare}>
          Share link
        </Button>
        {onSendReminder ? (
          <Button
            type="button"
            className={dashboardPrimaryButtonClass}
            onClick={onSendReminder}
          >
            <Mail className="size-3.5" />
            Send reminder
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function shortOrderLabel(
  submission: ClientStoreSubmission,
  store?: ClientStore | null
) {
  return clientStoreOrderLabel(submission, store);
}

function formatWhen(value?: string) {
  if (!value) return "—";
  try {
    return format(parseISO(value), "MMM d · h:mm a");
  } catch {
    return value;
  }
}

export function StoreOverviewDashboard({
  store,
  theme,
  submissions,
  getIdToken,
  onOpenTab,
  onEditTheme,
  onSendReminder,
}: {
  store: ClientStore;
  theme: ClientStoreTheme;
  submissions: ClientStoreSubmission[];
  getIdToken: () => Promise<string | null>;
  /** Order request stores: open the "need anything new?" email composer. */
  onSendReminder?: () => void;
  onOpenTab: (
    tab:
      | "products"
      | "collections"
      | "orders"
      | "themes"
      | "analytics"
      | "settings"
      | "share"
  ) => void;
  onEditTheme: () => void;
}) {
  const reviewMode = isClientStoreReviewMode(store);
  const showMode = isClientStoreShowMode(store);
  const requestMode = isClientStoreRequestMode(store);
  const saleMode = !reviewMode && !showMode && !requestMode;
  const lastRequest = useMemo(() => latestRequestAt(submissions), [submissions]);
  const idleDays = daysSince(lastRequest);
  const requesters = useMemo(
    () => buildClientStoreRequesters(submissions),
    [submissions]
  );
  const requestCount = requestMode
    ? submissions.filter((row) => row.kind === "request").length
    : 0;
  const newRequests = requestMode
    ? submissions.filter(
        (row) => row.kind === "request" && row.status === "new" && !row.orderId
      ).length
    : 0;
  const products = useMemo(
    () => (store.products || []).filter((p) => p.enabled),
    [store.products]
  );
  const collections = theme.collections || [];

  const income = useMemo(() => {
    return submissions
      .filter(
        (row) =>
          row.payment?.status === "paid" ||
          row.status === "converted" ||
          Boolean(row.orderId)
      )
      .reduce((sum, row) => sum + (row.subtotal || 0), 0);
  }, [submissions]);

  const openOrders = useMemo(
    () =>
      submissions.filter(
        (row) =>
          !row.orderId &&
          row.status !== "cancelled" &&
          row.status !== "converted" &&
          row.status !== "awaiting_payment" &&
          row.payment?.status !== "pending"
      ).length,
    [submissions]
  );

  const recent = useMemo(
    () =>
      submissions
        .filter(
          (row) =>
            row.status !== "awaiting_payment" &&
            !(row.payment?.status === "pending" && !row.orderId)
        )
        .slice()
        .sort((a, b) =>
          String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
        )
        .slice(0, 6),
    [submissions]
  );

  const [visitors, setVisitors] = useState<number | null>(null);
  const [pageViews, setPageViews] = useState<number | null>(null);
  const [trafficLoading, setTrafficLoading] = useState(true);
  const [stripe, setStripe] = useState<PaymentIntegration | null>(null);
  const [stripeLoading, setStripeLoading] = useState(saleMode);

  const paidOrders = useMemo(
    () =>
      submissions.filter(
        (row) =>
          row.payment?.status === "paid" ||
          row.status === "converted" ||
          Boolean(row.orderId)
      ).length,
    [submissions]
  );

  const stripeReady = isStripeConnected(stripe);
  const platformFee =
    typeof stripe?.platformFeePercent === "number"
      ? stripe.platformFeePercent
      : null;

  useEffect(() => {
    let active = true;
    setTrafficLoading(true);
    void (async () => {
      try {
        const token = await getIdToken();
        if (!token) return;
        const result = await getClientStoreAnalytics(token, store.id, 30);
        if (!active) return;
        setVisitors(result.analytics.totals.visitors);
        setPageViews(result.analytics.totals.pageViews);
      } catch {
        if (active) {
          setVisitors(null);
          setPageViews(null);
        }
      } finally {
        if (active) setTrafficLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [getIdToken, store.id]);

  useEffect(() => {
    if (!saleMode) {
      setStripeLoading(false);
      return;
    }
    let active = true;
    setStripeLoading(true);
    void (async () => {
      try {
        const token = await getIdToken();
        if (!token) return;
        const result = await fetchPaymentIntegrations(token);
        if (!active) return;
        const next =
          result.integrations?.find((entry) => entry.provider === "stripe") ||
          null;
        setStripe(next);
      } catch {
        if (active) setStripe(null);
      } finally {
        if (active) setStripeLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [getIdToken, saleMode]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-[22px] font-semibold tracking-tight text-[#303030]">
            Overview
          </h2>
          <p className="mt-1 text-[13px] text-[#8a8a8a]">
            Snapshot of {store.name}
            {store.company || store.customerName
              ? ` · ${store.company || store.customerName}`
              : ""}
            {" · "}
            {clientStoreModeLabel(store.mode)} store
            {" · "}
            {clientStoreStatusLabel(store.status)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            className={dashboardControlClass}
            onClick={() => onOpenTab("settings")}
          >
            Store settings
          </Button>
          <Button
            type="button"
            className={dashboardPrimaryButtonClass}
            onClick={onEditTheme}
          >
            <LayoutTemplate className="size-3.5" />
            Edit theme
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <InsightCard
          label="Products"
          value={String(products.length)}
          hint={`${(store.products || []).length} total in catalog`}
          icon={Package}
          onClick={() => onOpenTab("products")}
        />
        <InsightCard
          label="Collections"
          value={String(collections.length)}
          hint={`${collections.filter((c) => c.enabled !== false).length} enabled`}
          icon={Layers}
          onClick={() => onOpenTab("collections")}
        />
        {requestMode ? (
          <>
            <InsightCard
              label="Order requests"
              value={String(requestCount)}
              hint={
                newRequests > 0
                  ? `${newRequests} waiting on you`
                  : requestCount > 0
                    ? "All caught up"
                    : "Share the link to get the first one"
              }
              icon={ListOrdered}
              onClick={() => onOpenTab("orders")}
            />
            <InsightCard
              label="Last request"
              value={lastRequest ? relativeSince(lastRequest) : "None yet"}
              hint={
                requesters.length > 0
                  ? `${requesters.length} ${requesters.length === 1 ? "person has" : "people have"} ordered`
                  : "Repeat orders show up here"
              }
              icon={Repeat}
              onClick={() => onOpenTab("orders")}
            />
          </>
        ) : !showMode ? (
          <InsightCard
            label={reviewMode ? "Responses" : "Store orders"}
            value={String(
              reviewMode
                ? submissions.length
                : submissions.filter(
                    (row) =>
                      row.status !== "awaiting_payment" &&
                      !(row.payment?.status === "pending" && !row.orderId)
                  ).length
            )}
            hint={
              reviewMode
                ? `${openOrders} still open`
                : `${openOrders} open`
            }
            icon={ListOrdered}
            onClick={() => onOpenTab("orders")}
          />
        ) : (
          <InsightCard
            label="Store status"
            value={clientStoreStatusLabel(store.status)}
            hint={clientStoreModeLabel(store.mode)}
            icon={ShoppingBag}
            onClick={() => onOpenTab("settings")}
          />
        )}
        {requestMode ? null : (
        <InsightCard
          label={reviewMode || showMode ? "Visitors (30d)" : "Income"}
          value={
            reviewMode || showMode
              ? trafficLoading
                ? "…"
                : String(visitors ?? 0)
              : formatCurrency(income)
          }
          hint={
            reviewMode || showMode
              ? trafficLoading
                ? "Loading traffic…"
                : `${pageViews ?? 0} page views`
              : "Paid + converted storefront orders"
          }
          icon={reviewMode || showMode ? Users : DollarSign}
          onClick={() =>
            onOpenTab(reviewMode || showMode ? "analytics" : "orders")
          }
        />
        )}
      </div>

      {requestMode && store.status === "published" ? (
        <RequestComebackBanner
          customerName={store.company || store.customerName}
          lastRequest={lastRequest}
          idleDays={idleDays}
          lastReminderAt={store.reminders?.[0]?.sentAt}
          onSendReminder={onSendReminder}
          onShare={() => onOpenTab("share")}
        />
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[1.4fr_0.9fr]">
        <div className={cn(dashboardCardClass, "overflow-hidden")}>
          <div className="flex items-center justify-between gap-3 border-b border-[#ebebeb] px-4 py-3 sm:px-5">
            <div>
              <p className="text-[14px] font-semibold text-[#303030]">
                {requestMode
                  ? "Recent order requests"
                  : reviewMode
                    ? "Recent responses"
                    : "Recent store orders"}
              </p>
              <p className="mt-0.5 text-[12px] text-[#8a8a8a]">
                {requestMode
                  ? "Every request your customer sends from this link."
                  : "From this client store only — not the customer’s sales orders."}
              </p>
            </div>
            {!showMode ? (
              <button
                type="button"
                onClick={() => onOpenTab("orders")}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-primary hover:underline"
              >
                View all
                <ArrowRight className="size-3.5" />
              </button>
            ) : null}
          </div>

          {showMode ? (
            <div className="px-5 py-12 text-center text-[13px] text-[#8a8a8a]">
              Promo stores don’t collect orders. Traffic and catalog insights
              still appear above.
            </div>
          ) : recent.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-[14px] font-semibold text-[#303030]">
                {requestMode
                  ? "No order requests yet"
                  : reviewMode
                    ? "No responses yet"
                    : "No storefront orders yet"}
              </p>
              <p className="mt-1 text-[13px] text-[#8a8a8a]">
                {requestMode
                  ? "Send the link to your customer — they pick items and sizes, you get the request."
                  : "Share the store link to start collecting activity."}
              </p>
              <Button
                type="button"
                className={cn(dashboardControlClass, "mt-4")}
                onClick={() => onOpenTab("share")}
              >
                Open share
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-[#ebebeb]">
              {recent.map((row) => (
                <li
                  key={row.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-[#303030]">
                      <span className="text-[#2c6ecb]">
                        {shortOrderLabel(row, store)}
                      </span>
                      {" · "}
                      {row.shopper?.name || "No customer"}
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#8a8a8a]">
                      {formatWhen(row.createdAt)}
                      {" · "}
                      {row.kind === "request"
                        ? clientStoreRequestStatusLabel(row.status, {
                            converted: Boolean(row.orderId),
                          })
                        : row.status}
                    </p>
                  </div>
                  <p className="shrink-0 text-[13px] font-semibold tabular-nums text-[#303030]">
                    {row.kind === "request"
                      ? `${clientStoreSubmissionPieces(row)} pcs`
                      : reviewMode || row.kind === "review"
                        ? `${row.includedCount ?? 0} incl.`
                        : formatCurrency(row.subtotal || 0)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-4">
          {saleMode ? (
            <div className={cn(dashboardCardClass, "p-4 sm:p-5")}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#303030]">
                    <CreditCard className="size-3.5" />
                    Checkout & payouts
                  </p>
                  <p className="mt-1 text-[12px] leading-relaxed text-[#8a8a8a]">
                    Card payments for this sale store settle to your shop Stripe
                    account. FloPilot keeps a platform fee from the payout — not
                    added to the shopper total.
                  </p>
                </div>
                <span
                  className={cn(
                    "inline-flex shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-medium",
                    stripeLoading
                      ? "border-[#e3e3e3] bg-[#f4f4f5] text-[#8a8a8a]"
                      : stripeReady
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-amber-200 bg-amber-50 text-amber-900"
                  )}
                >
                  {stripeLoading
                    ? "…"
                    : stripeReady
                      ? "Ready"
                      : "Connect Stripe"}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#ebebeb] bg-[#fafafa] px-3 py-3">
                  <p className="text-[11px] font-medium text-[#8a8a8a]">
                    Paid orders
                  </p>
                  <p className="mt-1 text-[20px] font-semibold tabular-nums text-[#303030]">
                    {paidOrders}
                  </p>
                </div>
                <div className="rounded-xl border border-[#ebebeb] bg-[#fafafa] px-3 py-3">
                  <p className="text-[11px] font-medium text-[#8a8a8a]">
                    Platform fee
                  </p>
                  <p className="mt-1 text-[20px] font-semibold tabular-nums text-[#303030]">
                    {platformFee != null ? `${platformFee}%` : "—"}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                <button
                  type="button"
                  onClick={() => onOpenTab("orders")}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-primary hover:underline"
                >
                  Review store orders
                  <ArrowRight className="size-3.5" />
                </button>
                {!stripeLoading && !stripeReady ? (
                  <Link
                    href="/app/settings/integrations/payments"
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-primary hover:underline"
                  >
                    Open Payments
                    <ArrowRight className="size-3.5" />
                  </Link>
                ) : null}
                {store.status !== "published" && stripeReady ? (
                  <button
                    type="button"
                    onClick={() => onOpenTab("settings")}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-primary hover:underline"
                  >
                    Publish to take cards
                    <ArrowRight className="size-3.5" />
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className={cn(dashboardCardClass, "p-4 sm:p-5")}>
            <p className="text-[14px] font-semibold text-[#303030]">
              Traffic (30 days)
            </p>
            {trafficLoading ? (
              <div className="mt-6 flex justify-center">
                <Loader2 className="size-5 animate-spin text-[#8a8a8a]" />
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#ebebeb] bg-[#fafafa] px-3 py-3">
                  <p className="text-[11px] font-medium text-[#8a8a8a]">
                    Visitors
                  </p>
                  <p className="mt-1 text-[20px] font-semibold tabular-nums text-[#303030]">
                    {(visitors ?? 0).toLocaleString()}
                  </p>
                </div>
                <div className="rounded-xl border border-[#ebebeb] bg-[#fafafa] px-3 py-3">
                  <p className="text-[11px] font-medium text-[#8a8a8a]">
                    Page views
                  </p>
                  <p className="mt-1 text-[20px] font-semibold tabular-nums text-[#303030]">
                    {(pageViews ?? 0).toLocaleString()}
                  </p>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => onOpenTab("analytics")}
              className="mt-4 inline-flex items-center gap-1 text-[12px] font-medium text-brand-primary hover:underline"
            >
              Open analytics
              <ArrowRight className="size-3.5" />
            </button>
          </div>

          <div className={cn(dashboardCardClass, "p-4 sm:p-5")}>
            <p className="text-[14px] font-semibold text-[#303030]">
              Quick actions
            </p>
            <div className="mt-3 space-y-2">
              {(
                [
                  ["products", "Manage products", Package],
                  ["collections", "Manage collections", Layers],
                  ...(!showMode
                    ? [
                        [
                          "orders",
                          requestMode
                            ? "View order requests"
                            : reviewMode
                              ? "View reviews"
                              : "View orders",
                          ListOrdered,
                        ] as const,
                      ]
                    : []),
                  ["themes", "Online Store themes", LayoutTemplate],
                  ["settings", "Store configuration", ShoppingBag],
                ] as const
              ).map(([tab, label, Icon]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => onOpenTab(tab)}
                  className="flex w-full items-center justify-between rounded-lg border border-[#ebebeb] bg-white px-3 py-2.5 text-left text-[13px] font-medium text-[#303030] transition-colors hover:border-[#c9cccf] hover:bg-[#fafafa]"
                >
                  <span className="inline-flex items-center gap-2">
                    <Icon className="size-4 text-[#8a8a8a]" />
                    {label}
                  </span>
                  <ArrowRight className="size-3.5 text-[#8a8a8a]" />
                </button>
              ))}
            </div>
          </div>

          {store.status !== "published" ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-950">
              This store is {clientStoreStatusLabel(store.status).toLowerCase()}.
              Publish from Settings when you’re ready for shoppers.
              <button
                type="button"
                onClick={() => onOpenTab("settings")}
                className="mt-1 block font-semibold text-amber-950 underline"
              >
                Open store settings
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
