"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useGuardedRouter } from "@/hooks/use-guarded-router";
import {
  Copy,
  CreditCard,
  ExternalLink,
  Loader2,
  Plus,
  Search,
  Store,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { CreateStoreDialog } from "@/components/stores/create-store-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  LabeledSelectValue,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fetchPaymentIntegrations, listClientStores } from "@/lib/api";
import {
  clientStoreModeLabel,
  clientStoreStatusLabel,
  isClientStoreSaleMode,
  resolveClientStoreShareUrl,
  type ClientStore,
  type ClientStoreStatus,
} from "@/lib/client-stores";
import { isStripeConnected } from "@/lib/payment-integrations";

function storeCheckoutLabel(
  store: ClientStore,
  stripeReady: boolean
): { label: string; tone: string } {
  if (store.mode === "request") {
    return {
      label: "No payment",
      tone: "bg-[#f4f4f5] text-[#616161] border-[#e3e3e3]",
    };
  }
  if (!isClientStoreSaleMode(store)) {
    return {
      label: "N/A",
      tone: "bg-[#f4f4f5] text-[#8a8a8a] border-[#e3e3e3]",
    };
  }
  if (!stripeReady) {
    return {
      label: "Needs Stripe",
      tone: "bg-amber-50 text-amber-900 border-amber-200",
    };
  }
  if (store.status !== "published") {
    return {
      label: "Draft only",
      tone: "bg-[#eef3fb] text-[#2c6ecb] border-[#c9daf0]",
    };
  }
  return {
    label: "Live",
    tone: "bg-emerald-50 text-emerald-800 border-emerald-200",
  };
}
import {
  dashboardCardClass,
  dashboardControlClass,
  dashboardPrimaryButtonClass,
  dashboardSectionTitleClass,
  dashboardSelectContentClass,
  dashboardSelectItemClass,
  dashboardTaskDetailClass,
} from "@/lib/dashboard-styles";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const STATUS_FILTERS: { value: "all" | ClientStoreStatus; label: string }[] = [
  { value: "all", label: "All stores" },
  { value: "draft", label: "Drafts" },
  { value: "published", label: "Live" },
  { value: "closed", label: "Closed" },
];

function statusTone(status: ClientStoreStatus) {
  if (status === "published") {
    return "bg-emerald-50 text-emerald-800 border-emerald-200";
  }
  if (status === "closed") {
    return "bg-[#f4f4f5] text-[#616161] border-[#e3e3e3]";
  }
  return "bg-amber-50 text-amber-900 border-amber-200";
}

function modeTone(mode?: ClientStore["mode"]) {
  if (mode === "request") {
    return "bg-[#ecfdf3] text-[#0d5c2e] border-[#b7e0c6]";
  }
  if (mode === "review") {
    return "bg-[#f3f0ff] text-[#5b4b8a] border-[#ddd6fe]";
  }
  if (mode === "show") {
    return "bg-[#eef3fb] text-[#2c6ecb] border-[#c9daf0]";
  }
  return "bg-[#f4f4f5] text-[#616161] border-[#e3e3e3]";
}

export function StoresListView() {
  const router = useGuardedRouter();
  const { getIdToken } = useAuth();
  const [stores, setStores] = useState<ClientStore[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | ClientStoreStatus>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pendingStoreId, setPendingStoreId] = useState<string | null>(null);
  const [stripeReady, setStripeReady] = useState(false);

  const load = useCallback(async () => {
    const token = await getIdToken();
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const [res, payments] = await Promise.all([
        listClientStores(token, {
          status: status === "all" ? undefined : status,
          search: search.trim() || undefined,
        }),
        fetchPaymentIntegrations(token).catch(() => null),
      ]);
      setStores(res.stores);
      const stripe = payments?.integrations?.find(
        (entry) => entry.provider === "stripe"
      );
      setStripeReady(isStripeConnected(stripe));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load stores");
    } finally {
      setLoading(false);
    }
  }, [getIdToken, search, status]);

  useEffect(() => {
    void load();
  }, [load]);

  // Navigate after the create dialog has fully closed — otherwise the dialog
  // teardown can cancel the App Router transition and leave an empty list.
  useEffect(() => {
    if (createOpen || !pendingStoreId) return;
    const id = pendingStoreId;
    setPendingStoreId(null);
    router.replace(`/app/stores/${id}`);
  }, [createOpen, pendingStoreId, router]);

  const counts = useMemo(() => {
    const saleStores = stores.filter((s) => isClientStoreSaleMode(s));
    return {
      total: stores.length,
      live: stores.filter((s) => s.status === "published").length,
      draft: stores.filter((s) => s.status === "draft").length,
      saleLive: saleStores.filter((s) => s.status === "published").length,
    };
  }, [stores]);

  const copyLink = async (store: ClientStore) => {
    const url = resolveClientStoreShareUrl(store);
    if (!url) return;
    await navigator.clipboard.writeText(url);
    setCopiedId(store.id);
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <main className="flex w-full flex-1 flex-col gap-4 p-4 sm:gap-5 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className={dashboardSectionTitleClass}>Client Stores</h1>
          <p className={cn(dashboardTaskDetailClass, "mt-1 max-w-xl")}>
            Run branded client stores from one shop. Sale stores take Stripe
            checkout; orders and payouts land under each store so you can manage
            every client cleanly.
          </p>
        </div>
        <Button
          type="button"
          className={dashboardPrimaryButtonClass}
          onClick={() => setCreateOpen(true)}
        >
          <Plus className="size-4" />
          New store
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Stores", value: String(counts.total) },
          { label: "Live", value: String(counts.live) },
          { label: "Drafts", value: String(counts.draft) },
          {
            label: "Card checkout",
            value: stripeReady ? "Ready" : "Connect Stripe",
            hint: stripeReady
              ? `${counts.saleLive} live sale store${counts.saleLive === 1 ? "" : "s"}`
              : "Settings → Payments",
          },
        ].map((item) => (
          <div
            key={item.label}
            className={cn(dashboardCardClass, "px-4 py-3")}
          >
            <p className="text-[12px] font-medium text-[#616161]">{item.label}</p>
            <p className="mt-1 text-[1.5rem] font-semibold tabular-nums text-[#303030]">
              {item.value}
            </p>
            {"hint" in item && item.hint ? (
              <p className="mt-1 text-[11px] text-[#8a8a8a]">{item.hint}</p>
            ) : null}
          </div>
        ))}
      </div>

      {!stripeReady ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#ebebeb] bg-[#fafafa] px-4 py-3">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#303030]">
              <CreditCard className="size-3.5" />
              Connect Stripe for sale-store checkout
            </p>
            <p className="mt-1 text-[12px] text-[#616161]">
              One shop Stripe account powers card checkout across every client
              store. FloPilot takes a small platform fee from your payout.
            </p>
          </div>
          <Link
            href="/app/settings/integrations/payments"
            className={cn(
              dashboardPrimaryButtonClass,
              "inline-flex h-8 shrink-0 items-center px-3 text-[13px]"
            )}
          >
            Open Payments
          </Link>
        </div>
      ) : null}

      <div className={cn(dashboardCardClass, "p-3 sm:p-4")}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#8a8a8a]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search stores or clients"
              className="h-9 border-[#e3e3e3] bg-white pl-9 text-[13px]"
            />
          </div>
          <Select
            value={status}
            onValueChange={(value) =>
              setStatus(value as "all" | ClientStoreStatus)
            }
          >
            <SelectTrigger
              className={cn(
                dashboardControlClass,
                "h-9 w-full justify-between text-[13px] sm:w-44"
              )}
            >
              <LabeledSelectValue value={status} options={STATUS_FILTERS} />
            </SelectTrigger>
            <SelectContent
              align="end"
              alignItemWithTrigger={false}
              className={cn(dashboardSelectContentClass, "min-w-[180px]")}
            >
              {STATUS_FILTERS.map((filter) => (
                <SelectItem
                  key={filter.value}
                  value={filter.value}
                  className={dashboardSelectItemClass}
                >
                  {filter.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800">
          {error}
        </div>
      ) : null}

      <div className={dashboardCardClass}>
        {loading ? (
          <div className="flex items-center justify-center gap-2 px-4 py-16 text-[13px] text-[#616161]">
            <Loader2 className="size-4 animate-spin" />
            Loading stores…
          </div>
        ) : stores.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-[#f4f4f5]">
              <Store className="size-5 text-[#616161]" />
            </div>
            <h2 className="mt-4 text-[15px] font-semibold text-[#303030]">
              No client stores yet
            </h2>
            <p className="mt-1 max-w-sm text-[13px] text-[#616161]">
              Create a store for a church, team, or company — pick products,
              set markup, and share a link.
            </p>
            <Button
              type="button"
              className={cn(dashboardPrimaryButtonClass, "mt-5")}
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="size-4" />
              Create your first store
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Store</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Checkout</TableHead>
                <TableHead>Products</TableHead>
                <TableHead>Updated</TableHead>
                <TableHead className="text-right">Share</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stores.map((store) => {
                const checkout = storeCheckoutLabel(store, stripeReady);
                return (
                  <TableRow
                    key={store.id}
                    className="cursor-pointer"
                    onClick={() => router.push(`/app/stores/${store.id}`)}
                  >
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#ebebeb] bg-[#fafafa]">
                          {store.logoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={store.logoUrl}
                              alt=""
                              className="size-full object-contain"
                            />
                          ) : (
                            <Store className="size-4 text-[#8a8a8a]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-semibold text-[#303030]">
                            {store.name}
                          </p>
                          {store.headline ? (
                            <p className="truncate text-[12px] text-[#8a8a8a]">
                              {store.headline}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-[13px] text-[#303030]">
                      {store.company || store.customerName || "—"}
                    </TableCell>
                    <TableCell>
                      <span
                        className={cn(
                          "inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium",
                          modeTone(store.mode)
                        )}
                      >
                        {clientStoreModeLabel(store.mode)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span
                        className={cn(
                          "inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium",
                          statusTone(store.status)
                        )}
                      >
                        {clientStoreStatusLabel(store.status)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span
                        className={cn(
                          "inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium",
                          checkout.tone
                        )}
                      >
                        {checkout.label}
                      </span>
                    </TableCell>
                    <TableCell className="tabular-nums text-[13px] text-[#616161]">
                      {(store.products || []).filter((p) => p.enabled).length}
                    </TableCell>
                    <TableCell className="text-[13px] text-[#616161]">
                      {formatDate(store.updatedAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div
                        className="inline-flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {store.status === "published" &&
                        (store.shareToken || store.shareUrl) ? (
                          <>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-8 px-2 text-[#616161]"
                              onClick={() => void copyLink(store)}
                            >
                              <Copy className="size-3.5" />
                              {copiedId === store.id ? "Copied" : "Copy"}
                            </Button>
                            <Link
                              href={resolveClientStoreShareUrl(store)}
                              target="_blank"
                              className="inline-flex h-8 items-center px-2 text-[#616161] hover:text-[#303030]"
                            >
                              <ExternalLink className="size-3.5" />
                            </Link>
                          </>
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
        )}
      </div>

      <CreateStoreDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={(store) => {
          if (!store?.id) {
            void load();
            setCreateOpen(false);
            return;
          }
          // Close first, then navigate once the dialog is gone.
          setPendingStoreId(store.id);
          setCreateOpen(false);
        }}
      />
    </main>
  );
}
