"use client";

import { useMemo, useState } from "react";
import {
  CardElement,
  Elements,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import { loadStripe, type StripeElementsOptions } from "@stripe/stripe-js";
import { CreditCard, Loader2, Lock } from "lucide-react";
import { confirmClientStoreCheckout } from "@/lib/api";
import { cn } from "@/lib/utils";

type Props = {
  token: string;
  clientSecret: string;
  publishableKey: string;
  stripeAccountId: string;
  submissionId: string;
  paymentIntentId: string;
  amountLabel: string;
  payButtonLabel?: string;
  accentHex: string;
  buttonRadius?: "square" | "rounded" | "pill";
  onSuccess: () => void;
  onError: (message: string) => void;
};

const CARD_ELEMENT_OPTIONS = {
  hidePostalCode: false,
  style: {
    base: {
      color: "#303030",
      fontFamily: "system-ui, -apple-system, sans-serif",
      fontSize: "15px",
      fontSmoothing: "antialiased",
      "::placeholder": { color: "#b5b5b5" },
      iconColor: "#616161",
    },
    invalid: {
      color: "#b91c1c",
      iconColor: "#b91c1c",
    },
  },
};

function InnerForm({
  token,
  clientSecret,
  submissionId,
  paymentIntentId,
  amountLabel,
  payButtonLabel,
  accentHex,
  buttonRadius = "rounded",
  onSuccess,
  onError,
}: Omit<Props, "publishableKey" | "stripeAccountId">) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);
  const [cardComplete, setCardComplete] = useState(false);

  async function onPay(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    const card = elements.getElement(CardElement);
    if (!card) return;

    setSubmitting(true);
    onError("");

    const result = await stripe.confirmCardPayment(clientSecret, {
      payment_method: { card },
    });

    if (result.error) {
      setSubmitting(false);
      onError(result.error.message || "Payment failed. Please try again.");
      return;
    }

    const intent = result.paymentIntent;
    if (
      intent &&
      (intent.status === "requires_capture" ||
        intent.status === "succeeded" ||
        intent.status === "processing")
    ) {
      try {
        const confirmed = await confirmClientStoreCheckout(token, {
          submissionId,
          paymentIntentId: intent.id || paymentIntentId,
        });
        setSubmitting(false);
        if (!confirmed.paid && !confirmed.ok) {
          onError("Payment went through but order sync failed. Contact the shop.");
          return;
        }
        onSuccess();
      } catch (err) {
        setSubmitting(false);
        onError(
          err instanceof Error
            ? err.message
            : "Payment went through but order sync failed."
        );
      }
      return;
    }

    setSubmitting(false);
    onError("Payment was not completed. Please try again.");
  }

  return (
    <form onSubmit={(e) => void onPay(e)} className="space-y-3">
      <div className="rounded-xl border border-[#e3e3e3] bg-white px-3.5 py-3.5">
        <CardElement
          options={CARD_ELEMENT_OPTIONS}
          onChange={(event) => {
            setCardComplete(event.complete);
            if (event.error) onError(event.error.message);
            else onError("");
          }}
        />
      </div>
      <button
        type="submit"
        disabled={!stripe || !elements || !cardComplete || submitting}
        className={cn(
          "inline-flex h-12 w-full items-center justify-center gap-2 text-[14px] font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-50",
          buttonRadius === "pill"
            ? "rounded-full"
            : buttonRadius === "square"
              ? "rounded-none"
              : "rounded-xl"
        )}
        style={{ background: accentHex }}
      >
        {submitting ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Lock className="size-4" />
        )}
        {submitting
          ? "Placing order…"
          : payButtonLabel?.trim() || `Place order · ${amountLabel}`}
      </button>
      <p className="text-center text-[11px] leading-relaxed text-[#8a8a8a]">
        Charged securely on this page · card details never touch our servers
      </p>
    </form>
  );
}

export function StoreStripePaymentForm(props: Props) {
  const stripePromise = useMemo(
    () =>
      loadStripe(props.publishableKey, {
        stripeAccount: props.stripeAccountId,
      }),
    [props.publishableKey, props.stripeAccountId]
  );

  const options: StripeElementsOptions = {
    clientSecret: props.clientSecret,
    appearance: {
      theme: "stripe",
      variables: {
        colorPrimary: props.accentHex || "#303030",
        colorBackground: "#ffffff",
        colorText: "#303030",
        borderRadius: "10px",
      },
    },
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#303030]">
          <CreditCard className="size-3.5" />
          Credit card
        </p>
        <span className="rounded-full border border-[#e3e3e3] bg-[#fafafa] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
          Stripe
        </span>
      </div>
      <Elements stripe={stripePromise} options={options}>
        <InnerForm
          token={props.token}
          clientSecret={props.clientSecret}
          submissionId={props.submissionId}
          paymentIntentId={props.paymentIntentId}
          amountLabel={props.amountLabel}
          payButtonLabel={props.payButtonLabel}
          accentHex={props.accentHex}
          buttonRadius={props.buttonRadius}
          onSuccess={props.onSuccess}
          onError={props.onError}
        />
      </Elements>
    </div>
  );
}

export function resolveStoreStripePublishableKey(
  fromApi?: string | null
): string {
  const apiKey = typeof fromApi === "string" ? fromApi.trim() : "";
  if (apiKey) return apiKey;
  return String(
    process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || ""
  ).trim();
}

export function StoreStripePaymentPlaceholder({
  message,
}: {
  message: string;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#303030]">
          <CreditCard className="size-3.5" />
          Credit card
        </p>
        <span className="rounded-full border border-[#e3e3e3] bg-[#fafafa] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
          Stripe
        </span>
      </div>
      <div className="rounded-xl border border-dashed border-[#d4d4d8] bg-[#fafafa] px-4 py-8 text-center text-[13px] text-[#8a8a8a]">
        {message}
      </div>
    </div>
  );
}
