"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronDown,
  ExternalLink,
  Layers,
  Loader2,
  Search,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { format, isToday, isYesterday, parseISO, subDays } from "date-fns";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { reviewDecisionKey } from "@/lib/client-store-review";
import {
  clientStoreOrderLabel,
  clientStoreReviewPhase,
  isClientStoreReviewMode,
  type ClientStore,
  type ClientStoreSubmission,
  type ClientStoreVoteSummaryRow,
} from "@/lib/client-stores";
import {
  dashboardCardClass,
  dashboardControlClass,
  dashboardPrimaryButtonClass,
  dashboardSelectContentClass,
  dashboardSelectItemClass,
} from "@/lib/dashboard-styles";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

type StatusFilter =
  | "all"
  | "new"
  | "awaiting_payment"
  | "paid"
  | "converted"
  | "ready_to_ship"
  | "shipped"
  | "cancelled"
  | "reviewed";

function formatOrderWhen(value?: string) {
  if (!value) return "—";
  try {
    const date = parseISO(value);
    const time = format(date, "h:mm a");
    if (isToday(date)) return `Today at ${time}`;
    if (isYesterday(date)) return `Yesterday at ${time}`;
    return format(date, "MMM d 'at' h:mm a");
  } catch {
    return value;
  }
}

function shortOrderLabel(
  submission: ClientStoreSubmission,
  store?: ClientStore | null
) {
  return clientStoreOrderLabel(submission, store);
}

function itemCount(submission: ClientStoreSubmission) {
  if (submission.kind === "review" || (submission.decisions || []).length > 0) {
    return (submission.includedCount || 0) + (submission.excludedCount || 0);
  }
  return (submission.items || []).reduce((sum, item) => sum + (item.qty || 0), 0);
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
  if (label === "Pending") return "bg-[#fff8eb] text-[#8a6116] border border-[#f1d9a5]";
  if (label === "Failed" || label === "Cancelled") {
    return "bg-white text-[#616161] border border-[#e3e3e3]";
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
  if (label === "Reviewed") return "bg-amber-50 text-amber-900 border border-amber-200";
  return "bg-white text-[#616161] border border-[#e3e3e3]";
}

function Sparkline({
  values,
  className,
}: {
  values: number[];
  className?: string;
}) {
  const width = 72;
  const height = 28;
  const max = Math.max(...values, 1);
  const points = values
    .map((value, index) => {
      const x = values.length <= 1 ? 0 : (index / (values.length - 1)) * width;
      const y = height - (value / max) * (height - 4) - 2;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={cn("h-7 w-[72px] shrink-0 text-[#8a8a8a]", className)}
      aria-hidden
    >
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
        points={points}
      />
    </svg>
  );
}

function MetricCard({
  label,
  value,
  hint,
  series,
}: {
  label: string;
  value: string;
  hint?: string;
  series: number[];
}) {
  return (
    <div className="min-w-[140px] flex-1 rounded-xl border border-[#ebebeb] bg-white px-3.5 py-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[12px] font-medium text-[#8a8a8a]">{label}</p>
          <p className="mt-1 text-[20px] font-semibold tabular-nums tracking-tight text-[#303030]">
            {value}
          </p>
          {hint ? (
            <p className="mt-1 text-[11px] tabular-nums text-[#8a8a8a]">{hint}</p>
          ) : null}
        </div>
        <Sparkline values={series} />
      </div>
    </div>
  );
}

function dailySeries(
  submissions: ClientStoreSubmission[],
  days: number,
  metric: (submission: ClientStoreSubmission) => number
) {
  const today = new Date();
  return Array.from({ length: days }, (_, index) => {
    const day = subDays(today, days - 1 - index);
    const key = format(day, "yyyy-MM-dd");
    return submissions.reduce((sum, submission) => {
      if (!submission.createdAt) return sum;
      try {
        if (format(parseISO(submission.createdAt), "yyyy-MM-dd") !== key) {
          return sum;
        }
      } catch {
        return sum;
      }
      return sum + metric(submission);
    }, 0);
  });
}

function statusMenuValue(
  status: ClientStoreSubmission["status"]
): "new" | "reviewed" | "awaiting_payment" {
  if (status === "reviewed") return "reviewed";
  if (status === "awaiting_payment") return "awaiting_payment";
  return "new";
}

function StoreOrderActionsMenu({
  submission,
  storeId,
  isReview,
  updating,
  onUpdateStatus,
}: {
  submission: ClientStoreSubmission;
  storeId: string;
  isReview: boolean;
  updating: boolean;
  onUpdateStatus: (
    status: ClientStoreSubmission["status"]
  ) => Promise<void>;
}) {
  const router = useRouter();
  const current = statusMenuValue(submission.status);
  const statusOptions: {
    value: "new" | "reviewed" | "awaiting_payment";
    label: string;
  }[] = [
    { value: "new", label: isReview ? "New response" : "Unfulfilled" },
    { value: "reviewed", label: "Reviewed" },
    ...(submission.status === "awaiting_payment"
      ? [
          {
            value: "awaiting_payment" as const,
            label: "Awaiting payment",
          },
        ]
      : []),
  ];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={updating}
        className={cn(
          dashboardControlClass,
          "h-7 gap-1 px-2 text-[12px] outline-none focus-visible:border-[#c9cccf] data-popup-open:bg-[#fafafa]",
          updating && "pointer-events-none opacity-60"
        )}
      >
        {updating ? (
          <Loader2 className="size-3 animate-spin text-[#8a8a8a]" />
        ) : null}
        Actions
        <ChevronDown className="size-3 text-[#8a8a8a]" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className={cn(dashboardSelectContentClass, "min-w-[200px]")}
      >
        <DropdownMenuGroup>
          <DropdownMenuItem
            className={cn(dashboardSelectItemClass, "font-medium")}
            onClick={() =>
              router.push(`/app/stores/${storeId}/orders/${submission.id}`)
            }
          >
            View order
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator className="mx-1 my-1 bg-[#ebebeb]" />
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-wide text-[#8a8a8a]">
            Status
          </DropdownMenuLabel>
          {statusOptions.map((option) => {
            const selected = option.value === current;
            return (
              <DropdownMenuItem
                key={option.value}
                disabled={selected || updating}
                className={cn(
                  dashboardSelectItemClass,
                  "justify-between gap-3",
                  selected && "font-semibold"
                )}
                onClick={() => void onUpdateStatus(option.value)}
              >
                <span>{option.label}</span>
                {selected ? (
                  <Check className="size-3.5 text-[#303030]" />
                ) : (
                  <span className="size-3.5" />
                )}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuGroup>
        <DropdownMenuSeparator className="mx-1 my-1 bg-[#ebebeb]" />
        <DropdownMenuGroup>
          <DropdownMenuItem
            disabled={updating}
            className={cn(
              dashboardSelectItemClass,
              "text-[#8f1f1f] data-highlighted:bg-[#fdf2f2] data-highlighted:text-[#8f1f1f]"
            )}
            onClick={() => void onUpdateStatus("cancelled")}
          >
            {isReview ? "Cancel response" : "Cancel order"}
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function StoreOrdersPanel({
  store,
  submissions,
  onUpdateStatus,
  onBatchForProduction,
}: {
  store: ClientStore;
  submissions: ClientStoreSubmission[];
  onUpdateStatus: (
    submissionId: string,
    status: ClientStoreSubmission["status"]
  ) => Promise<void>;
  onBatchForProduction?: (submissions: ClientStoreSubmission[]) => void;
}) {
  const router = useRouter();
  const reviewMode = isClientStoreReviewMode(store);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);

  const orderSubmissions = useMemo(
    () =>
      reviewMode
        ? submissions
        : submissions.filter((row) => {
            // Incomplete Stripe checkouts are drafts until payment — not orders.
            if (row.status === "awaiting_payment") return false;
            if (row.payment?.status === "pending" && !row.orderId) return false;
            return row.kind !== "review" || (row.items || []).length > 0;
          }),
    [submissions, reviewMode]
  );

  const metrics = useMemo(() => {
    const orders = orderSubmissions.length;
    const items = orderSubmissions.reduce(
      (sum, row) => sum + itemCount(row),
      0
    );
    const sales = orderSubmissions
      .filter(
        (row) =>
          row.payment?.status === "paid" ||
          row.status === "converted" ||
          Boolean(row.orderId)
      )
      .reduce((sum, row) => sum + (row.subtotal || 0), 0);
    const converted = orderSubmissions.filter(
      (row) => row.status === "converted" || Boolean(row.orderId)
    ).length;
    const readyToShip = orderSubmissions.filter(
      (row) => row.orderFulfillmentStatus === "ready_to_ship"
    ).length;
    const cancelled = orderSubmissions.filter(
      (row) => row.status === "cancelled"
    ).length;

    return {
      orders,
      items,
      sales,
      converted,
      readyToShip,
      cancelled,
      orderSeries: dailySeries(orderSubmissions, 14, () => 1),
      itemSeries: dailySeries(orderSubmissions, 14, itemCount),
      salesSeries: dailySeries(orderSubmissions, 14, (row) =>
        row.payment?.status === "paid" ||
        row.status === "converted" ||
        Boolean(row.orderId)
          ? row.subtotal || 0
          : 0
      ),
      convertedSeries: dailySeries(orderSubmissions, 14, (row) =>
        row.status === "converted" || Boolean(row.orderId) ? 1 : 0
      ),
      readyToShipSeries: dailySeries(orderSubmissions, 14, (row) =>
        row.orderFulfillmentStatus === "ready_to_ship" ? 1 : 0
      ),
      cancelledSeries: dailySeries(orderSubmissions, 14, (row) =>
        row.status === "cancelled" ? 1 : 0
      ),
    };
  }, [orderSubmissions]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orderSubmissions
      .filter((row) => {
        if (statusFilter === "all") return true;
        if (statusFilter === "paid") return row.payment?.status === "paid";
        if (statusFilter === "ready_to_ship") {
          return row.orderFulfillmentStatus === "ready_to_ship";
        }
        if (statusFilter === "shipped") {
          return row.orderFulfillmentStatus === "shipped";
        }
        if (statusFilter === "converted") {
          return (
            (row.status === "converted" || Boolean(row.orderId)) &&
            row.orderFulfillmentStatus !== "ready_to_ship" &&
            row.orderFulfillmentStatus !== "shipped"
          );
        }
        return row.status === statusFilter;
      })
      .filter((row) => {
        if (!q) return true;
        const haystack = [
          shortOrderLabel(row, store),
          row.orderNumber,
          row.productionOrderNumber,
          row.shopper?.name,
          row.shopper?.email,
          row.shopper?.phone,
          ...(row.items || []).map((item) => item.productName),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      })
      .slice()
      .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  }, [orderSubmissions, statusFilter, query]);

  const filters: { id: StatusFilter; label: string }[] = reviewMode
    ? [
        { id: "all", label: "All" },
        { id: "new", label: "New" },
        { id: "reviewed", label: "Reviewed" },
        { id: "converted", label: "Converted" },
        { id: "cancelled", label: "Cancelled" },
      ]
    : [
        { id: "all", label: "All" },
        { id: "new", label: "Unfulfilled" },
        { id: "paid", label: "Paid" },
        { id: "converted", label: "In production" },
        { id: "ready_to_ship", label: "Ready to ship" },
        { id: "shipped", label: "Shipped" },
        { id: "cancelled", label: "Cancelled" },
      ];

  const batchableIds = useMemo(
    () =>
      filtered
        .filter(
          (row) =>
            !reviewMode &&
            row.kind !== "review" &&
            row.status !== "cancelled" &&
            (row.decisions || []).length === 0
        )
        .map((row) => row.id),
    [filtered, reviewMode]
  );

  const checkedSet = useMemo(() => new Set(checkedIds), [checkedIds]);
  const checkedSubmissions = useMemo(
    () => filtered.filter((row) => checkedSet.has(row.id)),
    [filtered, checkedSet]
  );
  const allBatchableChecked =
    batchableIds.length > 0 &&
    batchableIds.every((id) => checkedSet.has(id));

  function toggleChecked(id: string) {
    setCheckedIds((current) =>
      current.includes(id)
        ? current.filter((entry) => entry !== id)
        : [...current, id]
    );
  }

  function toggleAllBatchable() {
    setCheckedIds((current) => {
      if (allBatchableChecked) {
        return current.filter((id) => !batchableIds.includes(id));
      }
      return [...new Set([...current, ...batchableIds])];
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-[22px] font-semibold tracking-tight text-[#303030]">
            {reviewMode ? "Reviews" : "Orders"}
          </h2>
          <p className="mt-1 max-w-2xl text-[13px] text-[#8a8a8a]">
            {reviewMode
              ? "Responses from this customer’s review storefront."
              : `Shopper orders${
                  store.company || store.customerName
                    ? ` for ${store.company || store.customerName}`
                    : ""
                }. Select orders, then create a production batch to schedule — ship each shopper separately after production.`}
          </p>
        </div>
        {!reviewMode ? (
          <div className="flex flex-wrap items-center gap-2">
            {checkedSubmissions.length > 0 ? (
              <>
                <p className="text-[12px] text-[#616161]">
                  {checkedSubmissions.length} selected
                </p>
                <Button
                  type="button"
                  className={cn(dashboardControlClass, "h-8 px-2.5 text-[12px]")}
                  onClick={() => setCheckedIds([])}
                >
                  Clear
                </Button>
                <Button
                  type="button"
                  className={cn(
                    dashboardPrimaryButtonClass,
                    "h-8 gap-1.5 px-3 text-[12px]"
                  )}
                  onClick={() => onBatchForProduction?.(checkedSubmissions)}
                  disabled={!onBatchForProduction}
                >
                  <Layers className="size-3.5" />
                  Create production batch
                </Button>
              </>
            ) : (
              <p className="text-[12px] text-[#8a8a8a]">
                Select one or more orders to batch
              </p>
            )}
          </div>
        ) : null}
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        <MetricCard
          label={reviewMode ? "Responses" : "Orders"}
          value={String(metrics.orders)}
          series={metrics.orderSeries}
        />
        <MetricCard
          label={reviewMode ? "Decisions" : "Items ordered"}
          value={String(metrics.items)}
          series={metrics.itemSeries}
        />
        {!reviewMode ? (
          <MetricCard
            label="Sales"
            value={formatCurrency(metrics.sales)}
            series={metrics.salesSeries}
          />
        ) : null}
        <MetricCard
          label="In production"
          value={String(metrics.converted)}
          series={metrics.convertedSeries}
        />
        {!reviewMode ? (
          <MetricCard
            label="Ready to ship"
            value={String(metrics.readyToShip)}
            series={metrics.readyToShipSeries}
          />
        ) : null}
        <MetricCard
          label="Cancelled"
          value={String(metrics.cancelled)}
          series={metrics.cancelledSeries}
        />
      </div>

      {reviewMode ? (
        <div className={cn(dashboardCardClass, "overflow-hidden")}>
          <div className="border-b border-[#ebebeb] px-4 py-3 sm:px-5">
            <p className="text-[14px] font-semibold text-[#303030]">Team votes</p>
            <p className="mt-0.5 text-[12px] text-[#8a8a8a]">
              Live thumbs from everyone who opened the share link
              {clientStoreReviewPhase(store) === "voting"
                ? " · Voting mode"
                : " · Selection mode"}
              .
            </p>
          </div>
          {(store.voteSummary || []).length === 0 ? (
            <div className="px-4 py-10 text-center text-[13px] text-[#8a8a8a] sm:px-5">
              No votes yet.
            </div>
          ) : (
            <ul className="divide-y divide-[#ebebeb]">
              {[...(store.voteSummary || [])]
                .sort(
                  (a, b) => b.up + b.down - (a.up + a.down) || b.up - a.up
                )
                .map((row: ClientStoreVoteSummaryRow) => {
                  const product = (store.products || []).find(
                    (p) => p.id === row.productId
                  );
                  return (
                    <li
                      key={row.key || reviewDecisionKey(row.productId, row.color)}
                      className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-[#303030]">
                          {product?.name || row.productId}
                          {row.color ? (
                            <span className="font-normal text-[#8a8a8a]">
                              {" "}
                              · {row.color}
                            </span>
                          ) : null}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3 text-[12px] font-semibold tabular-nums">
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <ThumbsUp className="size-3.5" />
                          {row.up}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#8a8a8a]">
                          <ThumbsDown className="size-3.5" />
                          {row.down}
                        </span>
                      </div>
                    </li>
                  );
                })}
            </ul>
          )}
        </div>
      ) : null}

      <div className={cn(dashboardCardClass, "overflow-hidden")}>
        <div className="flex flex-col gap-3 border-b border-[#ebebeb] px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <div className="flex gap-1 overflow-x-auto">
            {filters.map((filter) => (
              <button
                key={filter.id}
                type="button"
                onClick={() => setStatusFilter(filter.id)}
                className={cn(
                  "shrink-0 rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition-colors",
                  statusFilter === filter.id
                    ? "bg-[#e3e3e3] text-[#303030]"
                    : "text-[#616161] hover:bg-[#f1f1f1] hover:text-[#303030]"
                )}
              >
                {filter.label}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:max-w-[280px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[#8a8a8a]" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search and filter"
              className="h-8 border-[#e3e3e3] bg-white pl-8 text-[13px]"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-[15px] font-semibold text-[#303030]">
              {reviewMode ? "No reviews yet" : "No orders yet"}
            </p>
            <p className="mt-1 text-[13px] text-[#8a8a8a]">
              {reviewMode
                ? "Selection responses will appear here once shoppers submit."
                : "When shoppers check out on this Online Store, orders show up here."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-[#ebebeb] hover:bg-transparent">
                  {!reviewMode ? (
                    <TableHead className="w-10 pr-0">
                      <input
                        type="checkbox"
                        className="size-3.5 rounded border-[#c9c9c9]"
                        checked={allBatchableChecked}
                        disabled={batchableIds.length === 0}
                        onChange={toggleAllBatchable}
                        aria-label="Select all batchable orders"
                      />
                    </TableHead>
                  ) : null}
                  <TableHead className="min-w-[110px] text-[12px] font-semibold text-[#616161]">
                    {reviewMode ? "Response" : "Order"}
                  </TableHead>
                  <TableHead className="min-w-[140px] text-[12px] font-semibold text-[#616161]">
                    Date
                  </TableHead>
                  <TableHead className="min-w-[140px] text-[12px] font-semibold text-[#616161]">
                    Customer
                  </TableHead>
                  <TableHead className="min-w-[110px] text-[12px] font-semibold text-[#616161]">
                    Channel
                  </TableHead>
                  <TableHead className="min-w-[90px] text-right text-[12px] font-semibold text-[#616161]">
                    Total
                  </TableHead>
                  <TableHead className="min-w-[100px] text-[12px] font-semibold text-[#616161]">
                    Payment
                  </TableHead>
                  <TableHead className="min-w-[120px] text-[12px] font-semibold text-[#616161]">
                    Status
                  </TableHead>
                  <TableHead className="min-w-[80px] text-[12px] font-semibold text-[#616161]">
                    Items
                  </TableHead>
                  <TableHead className="min-w-[160px] text-[12px] font-semibold text-[#616161]">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((submission) => {
                  const pay = paymentLabel(submission);
                  const fulfill = fulfillmentLabel(submission);
                  const count = itemCount(submission);
                  const isReview =
                    reviewMode ||
                    submission.kind === "review" ||
                    (submission.decisions || []).length > 0;
                  const canBatch =
                    !reviewMode &&
                    !isReview &&
                    submission.status !== "cancelled";
                  return (
                    <TableRow
                      key={submission.id}
                      className={cn(
                        "border-[#ebebeb] cursor-pointer",
                        checkedSet.has(submission.id)
                          ? "bg-[#f6f6f7]"
                          : "hover:bg-[#fafafa]"
                      )}
                      onClick={() =>
                        router.push(
                          `/app/stores/${store.id}/orders/${submission.id}`
                        )
                      }
                    >
                      {!reviewMode ? (
                        <TableCell
                          className="pr-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            className="size-3.5 rounded border-[#c9c9c9]"
                            checked={checkedSet.has(submission.id)}
                            disabled={!canBatch}
                            onChange={() => toggleChecked(submission.id)}
                            aria-label={`Select ${shortOrderLabel(submission, store)}`}
                          />
                        </TableCell>
                      ) : null}
                      <TableCell className="text-[13px] font-semibold text-[#2c6ecb]">
                        {shortOrderLabel(submission, store)}
                      </TableCell>
                      <TableCell className="text-[13px] text-[#303030]">
                        {formatOrderWhen(submission.createdAt)}
                      </TableCell>
                      <TableCell className="text-[13px] text-[#303030]">
                        {submission.shopper?.name || "No customer"}
                      </TableCell>
                      <TableCell className="text-[13px] text-[#303030]">
                        Online Store
                      </TableCell>
                      <TableCell className="text-right text-[13px] tabular-nums text-[#303030]">
                        {isReview
                          ? `${submission.includedCount ?? 0} incl.`
                          : formatCurrency(submission.subtotal || 0)}
                      </TableCell>
                      <TableCell>
                        <span
                          className={cn(
                            "inline-flex rounded-md px-1.5 py-0.5 text-[11px] font-medium",
                            paymentTone(pay)
                          )}
                        >
                          {pay}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span
                          className={cn(
                            "inline-flex rounded-md px-1.5 py-0.5 text-[11px] font-medium",
                            fulfillmentTone(fulfill)
                          )}
                        >
                          {fulfill}
                        </span>
                      </TableCell>
                      <TableCell className="text-[13px] text-[#303030]">
                        {count} {count === 1 ? "item" : "items"}
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {submission.orderId ? (
                            <Link
                              href={`/app/orders/${submission.orderId}`}
                              className={cn(
                                dashboardControlClass,
                                "h-7 gap-1 px-2 text-[12px] text-[#2c6ecb] hover:bg-[#f4f7fd]"
                              )}
                              title="Open production order"
                            >
                              {submission.productionOrderNumber ||
                                "Production"}
                              <ExternalLink className="size-3" />
                            </Link>
                          ) : submission.status !== "cancelled" ? (
                            <StoreOrderActionsMenu
                              submission={submission}
                              storeId={store.id}
                              isReview={isReview}
                              updating={updatingId === submission.id}
                              onUpdateStatus={async (next) => {
                                setUpdatingId(submission.id);
                                try {
                                  await onUpdateStatus(submission.id, next);
                                } finally {
                                  setUpdatingId(null);
                                }
                              }}
                            />
                          ) : (
                            <span className="text-[12px] text-[#8a8a8a]">—</span>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}

      </div>
    </div>
  );
}
