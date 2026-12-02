"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, Layers, Loader2, Package, Truck } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { batchConvertClientStoreSubmissions } from "@/lib/api";
import {
  clientStoreOrderLabel,
  type ClientStoreSubmission,
} from "@/lib/client-stores";
import {
  dashboardGhostButtonClass,
  dashboardPrimaryButtonClass,
  dashboardTaskDetailClass,
} from "@/lib/dashboard-styles";
import { formatCurrency } from "@/lib/format";
import type { Order } from "@/types";
import { cn } from "@/lib/utils";

function shortOrderLabel(submission: ClientStoreSubmission) {
  return clientStoreOrderLabel(submission);
}

function itemCount(submission: ClientStoreSubmission) {
  return (submission.items || []).reduce((sum, item) => sum + (item.qty || 0), 0);
}

export function StoreBatchProductionDialog({
  open,
  onOpenChange,
  submissions,
  onBatched,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  submissions: ClientStoreSubmission[];
  onBatched: (result: {
    submissions: ClientStoreSubmission[];
    orders: Order[];
  }) => void;
}) {
  const { getIdToken } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultOrders, setResultOrders] = useState<Order[]>([]);
  const [resultErrors, setResultErrors] = useState<
    Array<{ submissionId: string | null; message: string }>
  >([]);

  const totals = useMemo(() => {
    const pieces = submissions.reduce(
      (sum, row) => sum + itemCount(row),
      0
    );
    const sales = submissions.reduce(
      (sum, row) => sum + (Number(row.subtotal) || 0),
      0
    );
    const alreadyConverted = submissions.filter((row) => row.orderId).length;
    return { pieces, sales, alreadyConverted };
  }, [submissions]);

  async function handleBatch() {
    if (submissions.length === 0) return;
    setSubmitting(true);
    setError(null);
    setResultOrders([]);
    setResultErrors([]);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");
      const result = await batchConvertClientStoreSubmissions(token, {
        submissionIds: submissions.map((row) => row.id),
        readyForProduction: true,
        linkProductionRun: submissions.length >= 2,
      });
      setResultOrders(result.orders || []);
      setResultErrors(result.errors || []);
      onBatched({
        submissions: result.submissions || [],
        orders: result.orders || [],
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not create this production batch."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const done = resultOrders.length > 0;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (submitting) return;
        if (!next) {
          setResultOrders([]);
          setResultErrors([]);
          setError(null);
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-lg gap-0 p-0 sm:max-w-lg">
        <DialogHeader className="border-b border-[#ebebeb] px-5 py-4 text-left">
          <DialogTitle className="flex items-center gap-2 text-[16px] font-semibold text-[#303030]">
            <Layers className="size-4 text-[#616161]" />
            Create production batch
          </DialogTitle>
          <DialogDescription className={cn(dashboardTaskDetailClass, "mt-1")}>
            Combine shopper orders into one production job with blanks, sizes,
            and decoration attached. Schedule it on the calendar, then ship each
            shopper order individually when production is done.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 px-5 py-4">
          <div className="rounded-lg border border-[#ebebeb] bg-[#fafafa] px-3.5 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13px] font-semibold text-[#303030]">
                {submissions.length} shopper{" "}
                {submissions.length === 1 ? "order" : "orders"}
              </p>
              <p className="text-[12px] tabular-nums text-[#616161]">
                {totals.pieces} pcs · {formatCurrency(totals.sales)}
              </p>
            </div>
            {totals.alreadyConverted > 0 ? (
              <p className="mt-1 text-[12px] text-[#8a8a8a]">
                {totals.alreadyConverted} already in production — those will be
                linked into this batch.
              </p>
            ) : null}
            <ul className="mt-3 max-h-40 space-y-1.5 overflow-y-auto border-t border-[#ebebeb] pt-3">
              {submissions.map((row) => (
                <li
                  key={row.id}
                  className="flex items-baseline justify-between gap-3 text-[12px] text-[#616161]"
                >
                  <span className="min-w-0 truncate">
                    <span className="font-medium text-[#303030]">
                      {shortOrderLabel(row)}
                    </span>
                    {" · "}
                    {row.shopper?.name || "Shopper"}
                    {row.orderId ? " · in production" : ""}
                  </span>
                  <span className="shrink-0 tabular-nums text-[#303030]">
                    {itemCount(row)} pcs
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {!done ? (
            <ul className="space-y-2.5 rounded-lg border border-[#ebebeb] px-3.5 py-3">
              <li className="flex items-start gap-2.5 text-[12px] text-[#616161]">
                <Package className="mt-0.5 size-3.5 shrink-0 text-[#8a8a8a]" />
                <span>
                  Pulls blanks, size runs, and decoration from each store
                  product — proofs stay approved.
                </span>
              </li>
              <li className="flex items-start gap-2.5 text-[12px] text-[#616161]">
                <CalendarClock className="mt-0.5 size-3.5 shrink-0 text-[#8a8a8a]" />
                <span>
                  Marks the batch ready for scheduling on the production
                  calendar.
                </span>
              </li>
              <li className="flex items-start gap-2.5 text-[12px] text-[#616161]">
                <Truck className="mt-0.5 size-3.5 shrink-0 text-[#8a8a8a]" />
                <span>
                  After production, each shopper still ships separately to their
                  own address.
                </span>
              </li>
            </ul>
          ) : (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 px-3.5 py-3">
              <p className="text-[13px] font-semibold text-emerald-900">
                Production batch ready
              </p>
              <p className="mt-1 text-[12px] text-emerald-800/90">
                {resultOrders.length}{" "}
                {resultOrders.length === 1 ? "order is" : "orders are"} ready to
                schedule. Open the batch to place it on the calendar.
              </p>
              <ul className="mt-3 space-y-1.5">
                {resultOrders.map((order) => (
                  <li key={order.id}>
                    <Link
                      href={`/app/orders/${order.id}`}
                      className="text-[12px] font-medium text-[#2c6ecb] hover:underline"
                    >
                      {order.number}
                      {order.customLabel ? ` · ${order.customLabel}` : ""}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {resultErrors.length > 0 ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3">
              <p className="text-[12px] font-semibold text-amber-950">
                Some items need attention
              </p>
              <ul className="mt-1.5 space-y-1">
                {resultErrors.map((row, index) => (
                  <li
                    key={`${row.submissionId || "err"}-${index}`}
                    className="text-[12px] text-amber-900/90"
                  >
                    {row.message}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {error ? (
            <p className="text-[13px] text-[#8f1f1f]">{error}</p>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#ebebeb] px-5 py-3">
          <Button
            type="button"
            variant="ghost"
            className={dashboardGhostButtonClass}
            disabled={submitting}
            onClick={() => onOpenChange(false)}
          >
            {done ? "Close" : "Cancel"}
          </Button>
          {!done ? (
            <Button
              type="button"
              className={dashboardPrimaryButtonClass}
              disabled={submissions.length === 0 || submitting}
              onClick={() => void handleBatch()}
            >
              {submitting ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  Creating batch…
                </>
              ) : (
                `Create production batch · ${submissions.length}`
              )}
            </Button>
          ) : resultOrders[0] ? (
            <Link
              href={`/app/orders/${resultOrders[0].id}`}
              className={cn(
                dashboardPrimaryButtonClass,
                "inline-flex h-9 items-center justify-center px-3 text-[13px]"
              )}
            >
              Open production batch
            </Link>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
