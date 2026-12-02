"use client";

import { useState } from "react";
import { CreditCard, Loader2, Wallet } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { startStripeConnect } from "@/lib/api";

export type ConnectStripeForSaleStoreReason = "create" | "publish";

/**
 * Prompt shown when creating or publishing a Sale store without Stripe.
 * Uses the same Express Connect onboarding as Settings → Payments, so the
 * account syncs back to the shop payment integration automatically.
 */
export function ConnectStripeForSaleStoreDialog({
  open,
  onOpenChange,
  onContinueWithoutStripe,
  reason = "create",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onContinueWithoutStripe: () => void;
  reason?: ConnectStripeForSaleStoreReason;
}) {
  const { getIdToken } = useAuth();
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isPublish = reason === "publish";

  const handleConnect = async () => {
    setConnecting(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("You must be signed in.");
      const result = await startStripeConnect(token);
      if (result.authorizeUrl) {
        // Same Express account as Settings → Payments; Stripe returns there
        // and refreshStripeConnect syncs charges/payouts status.
        window.location.href = result.authorizeUrl;
        return;
      }
      setError("Stripe did not return an onboarding link.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not start Stripe Connect."
      );
    } finally {
      setConnecting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (connecting) return;
        onOpenChange(next);
      }}
    >
      <DialogContent className="gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-lg">
        <DialogHeader className="border-b border-[#ebebeb] px-6 pb-4 pt-6 text-left sm:px-7">
          <div className="mb-3 flex size-10 items-center justify-center rounded-xl bg-[#f1faf1] text-[#0c5132]">
            <CreditCard className="size-5" />
          </div>
          <DialogTitle className="pr-8 text-xl font-semibold tracking-tight text-[#121a2e]">
            {isPublish
              ? "Connect Stripe to go live"
              : "Connect Stripe for sale stores"}
          </DialogTitle>
          <DialogDescription className="mt-2 text-[13px] leading-relaxed text-[#5a6478]">
            {isPublish
              ? "Sale stores can’t be published until Stripe is connected. Card checkout and payouts run through your shop account."
              : "Sale stores take card payments through your shop. Connect Stripe so checkout can charge shoppers and deposit funds to your business."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 px-6 py-5 sm:px-7">
          <div className="rounded-xl border border-[#ebebeb] bg-[#fafafa] px-3.5 py-3">
            <p className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#303030]">
              <Wallet className="size-3.5" />
              Your promo business · your payouts
            </p>
            <p className="mt-1.5 text-[12px] leading-relaxed text-[#616161]">
              FloPilot client stores sell under your print shop. Card payouts go
              to your Stripe account — you’re responsible for fulfilling orders
              and settling with each customer (client) however you normally
              bill them. FloPilot takes a small platform fee from your payout,
              not from the shopper’s total.
            </p>
          </div>

          <ul className="space-y-2 text-[12px] leading-relaxed text-[#616161]">
            <li className="flex gap-2">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand-primary" />
              Same Connect flow as Settings → Payments — one shop Stripe account
              powers every sale store.
            </li>
            <li className="flex gap-2">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand-primary" />
              After Stripe onboarding you’ll land back in Payments; status syncs
              automatically for all client stores.
            </li>
            <li className="flex gap-2">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand-primary" />
              {isPublish
                ? "Until Stripe is connected, this store stays a draft and shoppers can’t check out."
                : "You can create the store as a draft now — it stays draft until Stripe is connected and you publish."}
            </li>
          </ul>

          {error ? (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-800">
              {error}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-[#ebebeb] bg-[#fafafa] px-6 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <Button
            type="button"
            variant="outline"
            className="h-10 rounded-lg border-[#e3e3e3] bg-white px-4 text-[13px] font-medium text-[#303030] hover:bg-white"
            disabled={connecting}
            onClick={() => {
              onOpenChange(false);
              onContinueWithoutStripe();
            }}
          >
            {isPublish ? "Keep as draft" : "Continue without Stripe"}
          </Button>
          <Button
            type="button"
            className="h-10 rounded-lg bg-brand-primary px-4 text-[13px] font-medium text-white hover:bg-brand-primary/90"
            disabled={connecting}
            onClick={() => void handleConnect()}
          >
            {connecting ? <Loader2 className="size-4 animate-spin" /> : null}
            {connecting ? "Opening Stripe…" : "Connect Stripe"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
