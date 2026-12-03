"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, RotateCcw } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { refundClientStoreSubmission } from "@/lib/api";
import type { ClientStoreSubmission } from "@/lib/client-stores";
import {
  dashboardControlClass,
  dashboardPrimaryButtonClass,
} from "@/lib/dashboard-styles";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

function refundableBreakdown(submission: ClientStoreSubmission) {
  const payment = submission.payment || {};
  const cardPaid = roundMoney(Number(payment.amount) || 0);
  const creditApplied = roundMoney(Number(payment.creditApplied) || 0);
  const cardRefunded = roundMoney(Number(payment.stripeRefundedAmount) || 0);
  const creditRefunded = roundMoney(Number(payment.creditRefundedAmount) || 0);
  const cardRemaining = roundMoney(Math.max(0, cardPaid - cardRefunded));
  const creditRemaining = roundMoney(
    Math.max(0, creditApplied - creditRefunded)
  );
  return {
    cardRemaining,
    creditRemaining,
    totalRemaining: roundMoney(cardRemaining + creditRemaining),
    alreadyRefunded: roundMoney(cardRefunded + creditRefunded),
  };
}

export function StoreOrderRefundDialog({
  open,
  onOpenChange,
  submission,
  onRefunded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  submission: ClientStoreSubmission;
  onRefunded: (submission: ClientStoreSubmission) => void;
}) {
  const { getIdToken } = useAuth();
  const breakdown = useMemo(
    () => refundableBreakdown(submission),
    [submission]
  );
  const [mode, setMode] = useState<"full" | "partial">("full");
  const [amountDraft, setAmountDraft] = useState(
    breakdown.totalRemaining.toFixed(2)
  );
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode("full");
    setAmountDraft(breakdown.totalRemaining.toFixed(2));
    setReason("");
    setError(null);
    setBusy(false);
  }, [open, breakdown.totalRemaining, submission.id]);

  const refundAmount =
    mode === "full"
      ? breakdown.totalRemaining
      : roundMoney(Number(amountDraft) || 0);

  const canSubmit =
    !busy &&
    refundAmount > 0 &&
    refundAmount <= breakdown.totalRemaining + 0.001;

  const handleRefund = async () => {
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("You must be signed in.");
      const result = await refundClientStoreSubmission(token, {
        submissionId: submission.id,
        ...(mode === "partial" ? { amount: refundAmount } : {}),
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      });
      onRefunded(result.submission);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Refund failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (busy) return;
        onOpenChange(next);
      }}
    >
      <DialogContent className="gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-md">
        <DialogHeader className="border-b border-[#ebebeb] px-6 pb-4 pt-6 text-left sm:px-7">
          <div className="mb-3 flex size-10 items-center justify-center rounded-xl bg-[#fdf2f2] text-[#8f1f1f]">
            <RotateCcw className="size-5" />
          </div>
          <DialogTitle className="pr-8 text-xl font-semibold tracking-tight text-[#121a2e]">
            Refund order
          </DialogTitle>
          <DialogDescription className="mt-2 text-[13px] leading-relaxed text-[#5a6478]">
            Money goes back to the shopper’s card through Stripe
            {breakdown.creditRemaining > 0
              ? ", and unused store credit is restored"
              : ""}
            . This cannot be undone from FloPilot.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 px-6 py-5 sm:px-7">
          <div className="rounded-xl border border-[#ebebeb] bg-[#fafafa] px-3.5 py-3 text-[13px]">
            <div className="flex justify-between gap-3 text-[#616161]">
              <span>Refundable now</span>
              <span className="font-semibold tabular-nums text-[#303030]">
                {formatCurrency(breakdown.totalRemaining)}
              </span>
            </div>
            {breakdown.cardRemaining > 0 ? (
              <div className="mt-1.5 flex justify-between gap-3 text-[#8a8a8a]">
                <span>Card</span>
                <span className="tabular-nums">
                  {formatCurrency(breakdown.cardRemaining)}
                </span>
              </div>
            ) : null}
            {breakdown.creditRemaining > 0 ? (
              <div className="mt-1 flex justify-between gap-3 text-[#8a8a8a]">
                <span>Store credit</span>
                <span className="tabular-nums">
                  {formatCurrency(breakdown.creditRemaining)}
                </span>
              </div>
            ) : null}
            {breakdown.alreadyRefunded > 0 ? (
              <div className="mt-1.5 flex justify-between gap-3 border-t border-[#ebebeb] pt-1.5 text-[#8a8a8a]">
                <span>Already refunded</span>
                <span className="tabular-nums">
                  {formatCurrency(breakdown.alreadyRefunded)}
                </span>
              </div>
            ) : null}
          </div>

          <div className="flex gap-2">
            <Button
              type="button"
              className={cn(
                dashboardControlClass,
                "h-9 flex-1",
                mode === "full" && "border-[#303030] bg-[#303030] text-white"
              )}
              onClick={() => setMode("full")}
              disabled={busy}
            >
              Full refund
            </Button>
            <Button
              type="button"
              className={cn(
                dashboardControlClass,
                "h-9 flex-1",
                mode === "partial" && "border-[#303030] bg-[#303030] text-white"
              )}
              onClick={() => setMode("partial")}
              disabled={busy}
            >
              Partial
            </Button>
          </div>

          {mode === "partial" ? (
            <div className="space-y-1.5">
              <Label htmlFor="refund-amount" className="text-[13px]">
                Amount
              </Label>
              <Input
                id="refund-amount"
                inputMode="decimal"
                value={amountDraft}
                onChange={(event) => setAmountDraft(event.target.value)}
                disabled={busy}
                className="h-10"
              />
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="refund-reason" className="text-[13px]">
              Reason <span className="font-normal text-[#8a8a8a]">optional</span>
            </Label>
            <Textarea
              id="refund-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Wrong size, cancelled by shopper…"
              disabled={busy}
              className="min-h-[72px] resize-none"
            />
          </div>

          {error ? (
            <p className="rounded-lg border border-[#f0c9c9] bg-[#fdf2f2] px-3 py-2 text-[13px] text-[#8f1f1f]">
              {error}
            </p>
          ) : null}
        </div>

        <DialogFooter className="border-t border-[#ebebeb] bg-[#fafafa] px-6 py-4 sm:px-7">
          <Button
            type="button"
            className={cn(dashboardControlClass, "h-9")}
            onClick={() => onOpenChange(false)}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className={cn(
              dashboardPrimaryButtonClass,
              "h-9 bg-[#8f1f1f] hover:bg-[#7a1a1a]"
            )}
            disabled={!canSubmit}
            onClick={() => void handleRefund()}
          >
            {busy ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                Refunding…
              </>
            ) : (
              <>Refund {formatCurrency(refundAmount)}</>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
