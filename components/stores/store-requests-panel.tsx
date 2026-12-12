"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format, isToday, isYesterday, parseISO } from "date-fns";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Inbox,
  Loader2,
  Mail,
  Search,
  Send,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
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
import { StoreRequestReminderDialog } from "@/components/stores/store-request-reminder-dialog";
import {
  buildClientStoreRequesters,
  daysSince,
  latestRequestAt,
  relativeSince,
  REQUEST_REMINDER_NUDGE_DAYS,
} from "@/lib/client-store-requests";
import {
  clientStoreOrderLabel,
  clientStoreRequestStatusLabel,
  clientStoreSubmissionPieces,
  type ClientStore,
  type ClientStoreReminder,
  type ClientStoreSubmission,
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

type RequestStatusKey = "new" | "reviewed" | "converted" | "cancelled";
type RequestFilter = "all" | RequestStatusKey;

function formatWhen(value?: string) {
  if (!value) return "—";
  try {
    const date = parseISO(value);
    const time = format(date, "h:mm a");
    if (isToday(date)) return `Today at ${time}`;
    if (isYesterday(date)) return `Yesterday at ${time}`;
    return format(date, "MMM d, yyyy");
  } catch {
    return value;
  }
}

export function formatNeededBy(value?: string) {
  if (!value) return null;
  try {
    return format(parseISO(`${value}T12:00:00`), "MMM d, yyyy");
  } catch {
    return value;
  }
}

function requestStatusKey(row: ClientStoreSubmission): RequestStatusKey {
  if (row.orderId || row.status === "converted") return "converted";
  if (row.status === "cancelled") return "cancelled";
  if (row.status === "reviewed") return "reviewed";
  return "new";
}

export function requestStatusTone(key: RequestFilter) {
  if (key === "new") return "bg-[#ffea8a] text-[#4a4108]";
  if (key === "reviewed") return "bg-[#eef3fb] text-[#2c6ecb] border border-[#c9daf0]";
  if (key === "converted") return "bg-[#e8f5ee] text-[#0d5c2e] border border-[#b7e0c6]";
  return "bg-white text-[#616161] border border-[#e3e3e3]";
}

export function requestStatusKeyFor(row: ClientStoreSubmission) {
  return requestStatusKey(row);
}

function styleCount(row: ClientStoreSubmission) {
  return new Set((row.items || []).map((item) => `${item.productId}:${item.color || ""}`))
    .size;
}

function RequestActionsMenu({
  submission,
  storeId,
  busy,
  onUpdateStatus,
  onConvert,
}: {
  submission: ClientStoreSubmission;
  storeId: string;
  busy: boolean;
  onUpdateStatus: (status: ClientStoreSubmission["status"]) => Promise<void>;
  onConvert: () => Promise<void>;
}) {
  const router = useRouter();
  const key = requestStatusKey(submission);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={busy}
        className={cn(
          dashboardControlClass,
          "h-7 gap-1 px-2 text-[12px] outline-none data-popup-open:bg-[#fafafa]",
          busy && "pointer-events-none opacity-60"
        )}
      >
        {busy ? <Loader2 className="size-3 animate-spin text-[#8a8a8a]" /> : null}
        Actions
        <ChevronDown className="size-3 text-[#8a8a8a]" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className={cn(dashboardSelectContentClass, "min-w-[210px]")}
      >
        <DropdownMenuGroup>
          <DropdownMenuItem
            className={cn(dashboardSelectItemClass, "font-medium")}
            onClick={() =>
              router.push(`/app/stores/${storeId}/orders/${submission.id}`)
            }
          >
            View request
          </DropdownMenuItem>
          {key !== "cancelled" ? (
            <DropdownMenuItem
              className={dashboardSelectItemClass}
              onClick={() => void onConvert()}
            >
              Convert to sales order
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuGroup>
        <DropdownMenuSeparator className="mx-1 my-1 bg-[#ebebeb]" />
        <DropdownMenuGroup>
          {key === "new" ? (
            <DropdownMenuItem
              className={dashboardSelectItemClass}
              onClick={() => void onUpdateStatus("reviewed")}
            >
              Mark in review
            </DropdownMenuItem>
          ) : null}
          {key === "reviewed" || key === "cancelled" ? (
            <DropdownMenuItem
              className={dashboardSelectItemClass}
              onClick={() => void onUpdateStatus("new")}
            >
              {key === "cancelled" ? "Reopen request" : "Move back to new"}
            </DropdownMenuItem>
          ) : null}
          {key !== "cancelled" ? (
            <DropdownMenuItem
              className={cn(
                dashboardSelectItemClass,
                "text-[#8f1f1f] data-highlighted:bg-[#fdf2f2] data-highlighted:text-[#8f1f1f]"
              )}
              onClick={() => void onUpdateStatus("cancelled")}
            >
              Decline request
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function StoreRequestsPanel({
  store,
  shareUrl,
  submissions,
  onUpdateStatus,
  onConvert,
  onRemindersChange,
  onEmailStore,
}: {
  store: ClientStore;
  shareUrl: string;
  submissions: ClientStoreSubmission[];
  onUpdateStatus: (
    submissionId: string,
    status: ClientStoreSubmission["status"]
  ) => Promise<void>;
  onConvert: (submissionId: string) => Promise<void>;
  onRemindersChange?: (reminders: ClientStoreReminder[]) => void;
  /** Prefer opening the Share tab email builder when provided. */
  onEmailStore?: () => void;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<RequestFilter>("all");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const requests = useMemo(
    () =>
      submissions
        .filter((row) => row.kind === "request" || (row.items || []).length > 0)
        .slice()
        .sort((a, b) =>
          String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
        ),
    [submissions]
  );
  const requesters = useMemo(
    () => buildClientStoreRequesters(requests),
    [requests]
  );
  const lastRequest = latestRequestAt(requests);
  const idleDays = daysSince(lastRequest);
  const lastReminder = store.reminders?.[0];
  const client = store.company || store.customerName || "your client";

  const counts = useMemo(() => {
    const byKey = { new: 0, reviewed: 0, converted: 0, cancelled: 0 };
    for (const row of requests) byKey[requestStatusKey(row)] += 1;
    return byKey;
  }, [requests]);
  const pieces = useMemo(
    () => requests.reduce((sum, row) => sum + clientStoreSubmissionPieces(row), 0),
    [requests]
  );
  const estValue = useMemo(
    () =>
      requests
        .filter((row) => row.status !== "cancelled")
        .reduce((sum, row) => sum + (row.subtotal || 0), 0),
    [requests]
  );
  const repeatRequesters = requesters.filter((row) => row.requestCount > 1).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return requests
      .filter((row) => filter === "all" || requestStatusKey(row) === filter)
      .filter((row) => {
        if (!q) return true;
        return [
          clientStoreOrderLabel(row, store),
          row.shopper?.name,
          row.shopper?.email,
          row.shopper?.company,
          row.shopper?.phone,
          ...(row.items || []).map((item) => item.productName),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q);
      });
  }, [requests, filter, query, store]);

  const filters: { id: RequestFilter; label: string; count?: number }[] = [
    { id: "all", label: "All", count: requests.length },
    { id: "new", label: "New", count: counts.new },
    { id: "reviewed", label: "In review", count: counts.reviewed },
    { id: "converted", label: "Order created", count: counts.converted },
    { id: "cancelled", label: "Declined", count: counts.cancelled },
  ];

  const copyLink = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const runAction = async (id: string, action: () => Promise<void>) => {
    setBusyId(id);
    setActionError(null);
    try {
      await action();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusyId(null);
    }
  };

  const nudge =
    store.status !== "published"
      ? null
      : requests.length === 0
        ? {
            tone: "neutral" as const,
            title: `Ready for ${client}’s first request`,
            body: "Send them the store link. Every request they submit lands here — and they can reuse the same link for every future order.",
          }
        : idleDays !== null && idleDays >= REQUEST_REMINDER_NUDGE_DAYS
          ? {
              tone: "warm" as const,
              title: `It’s been ${relativeSince(lastRequest).replace(/ ago$/, "")} since ${client}’s last request`,
              body: "A quick “need anything new?” email is the easiest way to win the next job. It links straight back to this store.",
            }
          : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-[22px] font-semibold tracking-tight text-[#303030]">
            Order requests
          </h2>
          <p className="mt-1 max-w-2xl text-[13px] text-[#8a8a8a]">
            Every request {client} sends from this store’s link lands here and
            emails your shop admins. Confirm sizes and pricing with them, then
            convert it to a sales order in one click — company, needed-by date,
            and notes come along.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            className={dashboardControlClass}
            disabled={!shareUrl || store.status !== "published"}
            onClick={() => void copyLink()}
          >
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copied ? "Copied" : "Copy store link"}
          </Button>
          <Button
            type="button"
            className={dashboardPrimaryButtonClass}
            onClick={() => (onEmailStore ? onEmailStore() : setReminderOpen(true))}
          >
            <Send className="size-3.5" />
            Email store
          </Button>
        </div>
      </div>

      {nudge ? (
        <div
          className={cn(
            "flex flex-col gap-3 rounded-xl border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between",
            nudge.tone === "warm"
              ? "border-[#f1d9a5] bg-[#fff8eb]"
              : "border-[#c9daf0] bg-[#f4f7fd]"
          )}
        >
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-[#303030]">{nudge.title}</p>
            <p className="mt-0.5 text-[12px] leading-relaxed text-[#616161]">
              {nudge.body}
              {lastReminder
                ? ` Last reminder: ${relativeSince(lastReminder.sentAt)} to ${lastReminder.sentCount} ${
                    lastReminder.sentCount === 1 ? "person" : "people"
                  }.`
                : ""}
            </p>
          </div>
          <Button
            type="button"
            className={cn(dashboardPrimaryButtonClass, "shrink-0")}
            onClick={() => (onEmailStore ? onEmailStore() : setReminderOpen(true))}
          >
            <Mail className="size-3.5" />
            {requests.length === 0 ? "Email the link" : "Email store"}
          </Button>
        </div>
      ) : null}

      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
        {[
          {
            label: "Requests",
            value: String(requests.length),
            hint: lastRequest ? `Last one ${relativeSince(lastRequest)}` : "None yet",
          },
          {
            label: "Needs a reply",
            value: String(counts.new),
            hint: counts.reviewed ? `${counts.reviewed} in review` : "All caught up",
          },
          {
            label: "Pieces requested",
            value: pieces.toLocaleString(),
            hint: `${requesters.length} ${requesters.length === 1 ? "person" : "people"} requesting`,
          },
          {
            label: "Turned into orders",
            value: String(counts.converted),
            hint: requests.length
              ? `${Math.round((counts.converted / requests.length) * 100)}% of requests`
              : "—",
          },
          {
            label: "Est. request value",
            value: estValue > 0 ? formatCurrency(estValue) : "—",
            hint: repeatRequesters
              ? `${repeatRequesters} repeat ${repeatRequesters === 1 ? "requester" : "requesters"}`
              : "From store pricing",
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-[#ebebeb] bg-white px-3.5 py-3"
          >
            <p className="text-[12px] font-medium text-[#8a8a8a]">{card.label}</p>
            <p className="mt-1 text-[20px] font-semibold tabular-nums tracking-tight text-[#303030]">
              {card.value}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-[#8a8a8a]">{card.hint}</p>
          </div>
        ))}
      </div>

      {actionError ? (
        <p className="rounded-lg border border-[#f0c9c9] bg-[#fdf2f2] px-3 py-2 text-[13px] text-[#8f1f1f]">
          {actionError}
        </p>
      ) : null}

      <div className={cn(dashboardCardClass, "overflow-hidden")}>
        <div className="flex flex-col gap-3 border-b border-[#ebebeb] px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <div className="flex gap-1 overflow-x-auto">
            {filters.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setFilter(entry.id)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition-colors",
                  filter === entry.id
                    ? "bg-[#e3e3e3] text-[#303030]"
                    : "text-[#616161] hover:bg-[#f1f1f1] hover:text-[#303030]"
                )}
              >
                {entry.label}
                {entry.count ? (
                  <span className="rounded-full bg-white/80 px-1.5 text-[11px] tabular-nums text-[#616161]">
                    {entry.count}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:max-w-[280px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[#8a8a8a]" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, email, product…"
              className="h-8 border-[#e3e3e3] bg-white pl-8 text-[13px]"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <span className="flex size-11 items-center justify-center rounded-full bg-[#f4f4f5] text-[#8a8a8a]">
              <Inbox className="size-5" />
            </span>
            <p className="mt-3 text-[15px] font-semibold text-[#303030]">
              {requests.length === 0 ? "No requests yet" : "Nothing matches"}
            </p>
            <p className="mt-1 max-w-sm text-[13px] text-[#8a8a8a]">
              {requests.length === 0
                ? "When your customer picks items and sizes on the store and hits submit, the request shows up here."
                : "Try a different filter or search."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-[#ebebeb] hover:bg-transparent">
                  <TableHead className="min-w-[110px] text-[12px] font-semibold text-[#616161]">
                    Request
                  </TableHead>
                  <TableHead className="min-w-[130px] text-[12px] font-semibold text-[#616161]">
                    Received
                  </TableHead>
                  <TableHead className="min-w-[180px] text-[12px] font-semibold text-[#616161]">
                    From
                  </TableHead>
                  <TableHead className="min-w-[130px] text-[12px] font-semibold text-[#616161]">
                    Items
                  </TableHead>
                  <TableHead className="min-w-[110px] text-[12px] font-semibold text-[#616161]">
                    Needed by
                  </TableHead>
                  <TableHead className="min-w-[90px] text-right text-[12px] font-semibold text-[#616161]">
                    Est. value
                  </TableHead>
                  <TableHead className="min-w-[110px] text-[12px] font-semibold text-[#616161]">
                    Status
                  </TableHead>
                  <TableHead className="min-w-[150px] text-[12px] font-semibold text-[#616161]">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((row) => {
                  const key = requestStatusKey(row);
                  const rowPieces = clientStoreSubmissionPieces(row);
                  const styles = styleCount(row);
                  const neededBy = formatNeededBy(row.neededBy);
                  return (
                    <TableRow
                      key={row.id}
                      className="cursor-pointer border-[#ebebeb] hover:bg-[#fafafa]"
                      onClick={() =>
                        router.push(`/app/stores/${store.id}/orders/${row.id}`)
                      }
                    >
                      <TableCell className="text-[13px] font-semibold text-[#2c6ecb]">
                        {clientStoreOrderLabel(row, store)}
                      </TableCell>
                      <TableCell className="text-[13px] text-[#303030]">
                        {formatWhen(row.createdAt)}
                      </TableCell>
                      <TableCell className="text-[13px]">
                        <p className="font-medium text-[#303030]">
                          {row.shopper?.name || "—"}
                        </p>
                        <p className="max-w-[220px] truncate text-[12px] text-[#8a8a8a]">
                          {[row.shopper?.company, row.shopper?.email]
                            .filter(Boolean)
                            .join(" · ") || "No contact info"}
                        </p>
                      </TableCell>
                      <TableCell className="text-[13px] text-[#303030]">
                        {rowPieces} {rowPieces === 1 ? "piece" : "pieces"}
                        <span className="block text-[12px] text-[#8a8a8a]">
                          {styles} {styles === 1 ? "style" : "styles"}
                        </span>
                      </TableCell>
                      <TableCell className="text-[13px] text-[#303030]">
                        {neededBy || <span className="text-[#8a8a8a]">Flexible</span>}
                      </TableCell>
                      <TableCell className="text-right text-[13px] tabular-nums text-[#303030]">
                        {row.subtotal > 0 ? formatCurrency(row.subtotal) : "—"}
                      </TableCell>
                      <TableCell>
                        <span
                          className={cn(
                            "inline-flex rounded-md px-1.5 py-0.5 text-[11px] font-medium",
                            requestStatusTone(key)
                          )}
                        >
                          {clientStoreRequestStatusLabel(row.status, {
                            converted: Boolean(row.orderId),
                          })}
                        </span>
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        {row.orderId ? (
                          <Link
                            href={`/app/orders/${row.orderId}`}
                            className={cn(
                              dashboardControlClass,
                              "h-7 gap-1 px-2 text-[12px] text-[#2c6ecb] hover:bg-[#f4f7fd]"
                            )}
                          >
                            {row.productionOrderNumber || "Sales order"}
                            <ExternalLink className="size-3" />
                          </Link>
                        ) : (
                          <RequestActionsMenu
                            submission={row}
                            storeId={store.id}
                            busy={busyId === row.id}
                            onUpdateStatus={(status) =>
                              runAction(row.id, () => onUpdateStatus(row.id, status))
                            }
                            onConvert={() =>
                              runAction(row.id, () => onConvert(row.id))
                            }
                          />
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {requesters.length > 0 ? (
        <div className={cn(dashboardCardClass, "overflow-hidden")}>
          <div className="flex items-center justify-between gap-3 border-b border-[#ebebeb] px-4 py-3 sm:px-5">
            <div>
              <p className="text-[14px] font-semibold text-[#303030]">
                People who request from this store
              </p>
              <p className="mt-0.5 text-[12px] text-[#8a8a8a]">
                Your warm list — remind them when it’s been a while.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onEmailStore ? onEmailStore() : setReminderOpen(true)
              }
              className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-primary hover:underline"
            >
              Email them
              <ArrowRight className="size-3.5" />
            </button>
          </div>
          <ul className="divide-y divide-[#ebebeb]">
            {requesters.slice(0, 8).map((row) => (
              <li
                key={row.email}
                className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-5"
              >
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-[#303030]">
                    {row.name || row.email}
                    {row.company ? (
                      <span className="font-normal text-[#8a8a8a]"> · {row.company}</span>
                    ) : null}
                  </p>
                  <p className="truncate text-[12px] text-[#8a8a8a]">{row.email}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[12px] font-medium tabular-nums text-[#303030]">
                    {row.requestCount} {row.requestCount === 1 ? "request" : "requests"}
                  </p>
                  <p className="text-[11px] text-[#8a8a8a]">
                    Last {relativeSince(row.lastRequestAt)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <StoreRequestReminderDialog
        open={reminderOpen}
        onOpenChange={setReminderOpen}
        store={store}
        shareUrl={shareUrl}
        submissions={requests}
        onSent={onRemindersChange}
      />
    </div>
  );
}
