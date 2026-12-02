"use client";

import type { ReactNode } from "react";
import {
  ArrowLeft,
  Check,
  Lock,
  Loader2,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { StoreQtyStepper } from "@/components/stores/store-qty-stepper";
import { StoreProductMediaThumb } from "@/components/stores/store-product-detail";
import {
  StoreStripePaymentForm,
  StoreStripePaymentPlaceholder,
} from "@/components/stores/store-stripe-payment-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  normalizeThemeCheckout,
  type ClientStoreTheme,
  type StoreThemeCheckout,
} from "@/lib/client-store-theme";
import type { PublicClientStore } from "@/lib/client-stores";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

export type StoreCheckoutCartLine = {
  key: string;
  productId: string;
  productName: string;
  size: string;
  color?: string;
  qty: number;
  unitPrice: number;
  mockupUrl?: string;
};

export type StoreCheckoutSetupFee = {
  productId: string;
  productName: string;
  amount: number;
};

function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-[#e3e3e3] bg-white p-4 sm:p-5">
      <h2 className="text-[13px] font-semibold tracking-tight text-[#303030]">
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function fieldClass(radius: "square" | "rounded" | "pill") {
  return cn(
    "mt-1 h-10 w-full border border-[#e3e3e3] bg-white px-3 text-[13px] text-[#303030] outline-none transition-colors placeholder:text-[#b5b5b5] focus:border-[#303030]",
    radius === "pill"
      ? "rounded-full"
      : radius === "square"
        ? "rounded-none"
        : "rounded-lg"
  );
}

export function StoreSecureCheckout({
  store,
  theme,
  accentHex,
  cart,
  cartCount,
  merchandiseTotal,
  setupFees,
  cartTotal,
  creditApplied,
  amountDue,
  creditsEnabled,
  employeeCode,
  onEmployeeCodeChange,
  onReloadEmployee,
  name,
  email,
  phone,
  notes,
  shipLine1,
  shipLine2,
  shipCity,
  shipState,
  shipPostal,
  onNameChange,
  onEmailChange,
  onPhoneChange,
  onNotesChange,
  onShipLine1Change,
  onShipLine2Change,
  onShipCityChange,
  onShipStateChange,
  onShipPostalChange,
  onQtyChange,
  onRemoveLine,
  onBackToCart,
  onContinueShopping,
  onSubmit,
  submitting,
  error,
  previewMode,
  productMediaSettings,
  storeToken,
  cardPayment,
  preparingPayment,
  onCardPaymentSuccess,
  onCardPaymentError,
  onClearCardPayment,
}: {
  store: PublicClientStore;
  theme: ClientStoreTheme;
  accentHex: string;
  cart: StoreCheckoutCartLine[];
  cartCount: number;
  merchandiseTotal: number;
  setupFees: StoreCheckoutSetupFee[];
  cartTotal: number;
  creditApplied: number;
  amountDue: number;
  creditsEnabled: boolean;
  employeeCode: string;
  onEmployeeCodeChange: (value: string) => void;
  onReloadEmployee: () => void;
  name: string;
  email: string;
  phone: string;
  notes: string;
  shipLine1: string;
  shipLine2: string;
  shipCity: string;
  shipState: string;
  shipPostal: string;
  onNameChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  onPhoneChange: (value: string) => void;
  onNotesChange: (value: string) => void;
  onShipLine1Change: (value: string) => void;
  onShipLine2Change: (value: string) => void;
  onShipCityChange: (value: string) => void;
  onShipStateChange: (value: string) => void;
  onShipPostalChange: (value: string) => void;
  onQtyChange: (lineKey: string, qty: number) => void;
  onRemoveLine: (lineKey: string) => void;
  onBackToCart: () => void;
  onContinueShopping: () => void;
  onSubmit: () => void;
  submitting: boolean;
  error: string | null;
  previewMode?: boolean;
  productMediaSettings?: {
    cardBackgroundMode?: "auto" | "custom";
    cardBackgroundColor?: string;
    cardShadow?: "none" | "soft" | "medium" | "strong";
  };
  storeToken?: string;
  cardPayment?: {
    clientSecret: string;
    paymentIntentId: string;
    publishableKey: string;
    stripeAccountId: string;
    submissionId: string;
    amount: number;
  } | null;
  preparingPayment?: boolean;
  onCardPaymentSuccess?: () => void;
  onCardPaymentError?: (message: string) => void;
  onClearCardPayment?: () => void;
}) {
  const checkout: StoreThemeCheckout = normalizeThemeCheckout(
    theme.design?.checkout
  );
  const inputRadius = theme.design?.inputRadius || "rounded";
  const buttonRadius = theme.design?.buttonRadius || "rounded";
  const collectEmail = store.settings.collectEmail !== false;
  const collectPhone = store.settings.collectPhone === true;
  const shippingMode =
    store.settings.shippingMode === "direct_to_customer" ||
    store.settings.collectShippingAddress === true
      ? "direct_to_customer"
      : "bulk_ship_pickup";
  const collectShipping = shippingMode === "direct_to_customer";
  const needsOnPageCard =
    Boolean(store.paymentsEnabled) && amountDue > 0 && !previewMode;
  const canSubmit =
    store.isOpen &&
    Boolean(name.trim()) &&
    (!collectEmail || Boolean(email.trim())) &&
    (!collectPhone || Boolean(phone.trim())) &&
    (!collectShipping ||
      (Boolean(shipLine1.trim()) &&
        Boolean(shipCity.trim()) &&
        Boolean(shipState.trim()) &&
        Boolean(shipPostal.trim())));

  const placeOrderLabel =
    checkout.payButtonLabel?.trim() ||
    `Place order · ${formatCurrency(
      cardPayment?.amount || amountDue || cartTotal
    )}`;

  const payLabel =
    amountDue <= 0 && creditApplied > 0
      ? `Place order · ${formatCurrency(creditApplied)} credit`
      : needsOnPageCard
        ? placeOrderLabel
        : creditsEnabled && employeeCode.trim()
          ? `Place order · ${formatCurrency(cartTotal)}`
          : "Place order";

  if (cart.length === 0) {
    return (
      <div className="flex h-full min-h-0 flex-1 flex-col bg-white">
        <CheckoutChrome
          store={store}
          accentHex={accentHex}
          onBack={onContinueShopping}
          showSecure={checkout.showSecureBadge}
        />
        <div className="flex flex-1 flex-col items-center justify-center px-5 py-16 text-center">
          <ShoppingBag className="size-7 text-[#303030]" />
          <h1 className="mt-4 text-[28px] font-semibold tracking-tight text-[#303030]">
            Nothing to check out
          </h1>
          <p className="mt-2 max-w-sm text-[14px] text-[#8a8a8a]">
            Add styles to your cart first, then come back to finish checkout.
          </p>
          <Button
            type="button"
            onClick={onContinueShopping}
            className={cn(
              "mt-6 h-11 px-6 text-[13px] font-semibold text-white",
              buttonRadius === "pill"
                ? "rounded-full"
                : buttonRadius === "square"
                  ? "rounded-none"
                  : "rounded-lg"
            )}
            style={{ background: accentHex }}
          >
            Continue shopping
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-white">
      <CheckoutChrome
        store={store}
        accentHex={accentHex}
        onBack={onBackToCart}
        showSecure={checkout.showSecureBadge}
      />

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto grid max-w-6xl lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          <div className="px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
            <div className="mx-auto max-w-xl space-y-5">
              <div>
                {checkout.showSecureBadge ? (
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8a8a8a]">
                    <Lock className="size-3" />
                    Secure checkout
                  </p>
                ) : null}
                <h1 className="mt-1.5 text-[26px] font-semibold tracking-tight text-[#303030] sm:text-[32px]">
                  {checkout.heading}
                </h1>
                <p className="mt-1.5 text-[14px] leading-relaxed text-[#8a8a8a]">
                  {checkout.subheading}
                </p>
              </div>

              {previewMode ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-[12px] leading-relaxed text-amber-950">
                  Preview mode — you can walk the full checkout flow. Card
                  charges stay off until this store is published and Stripe is
                  connected.
                </div>
              ) : null}

              {checkout.showOrderInstructions &&
              store.settings.orderInstructions ? (
                <p className="rounded-xl border border-[#ebebeb] bg-[#fafafa] px-3.5 py-3 text-[13px] leading-relaxed text-[#616161]">
                  {store.settings.orderInstructions}
                </p>
              ) : null}

              <Section title="Contact">
                <div className="space-y-3">
                  <div>
                    <Label className="text-[12px] text-[#616161]">
                      Full name
                    </Label>
                    <Input
                      value={name}
                      onChange={(e) => {
                        onClearCardPayment?.();
                        onNameChange(e.target.value);
                      }}
                      autoComplete="name"
                      className={fieldClass(inputRadius)}
                    />
                  </div>
                  {collectEmail ? (
                    <div>
                      <Label className="text-[12px] text-[#616161]">Email</Label>
                      <Input
                        type="email"
                        value={email}
                        onChange={(e) => {
                          onClearCardPayment?.();
                          onEmailChange(e.target.value);
                        }}
                        autoComplete="email"
                        className={fieldClass(inputRadius)}
                        placeholder="you@company.com"
                      />
                    </div>
                  ) : null}
                  {collectPhone ? (
                    <div>
                      <Label className="text-[12px] text-[#616161]">Phone</Label>
                      <Input
                        value={phone}
                        onChange={(e) => {
                          onClearCardPayment?.();
                          onPhoneChange(e.target.value);
                        }}
                        autoComplete="tel"
                        className={fieldClass(inputRadius)}
                      />
                    </div>
                  ) : null}
                </div>
              </Section>

              {collectShipping ? (
                <Section title="Ship to">
                  <p className="mb-3 text-[12px] leading-relaxed text-[#8a8a8a]">
                    Direct to customer — enter where this order should ship.
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <Label className="text-[12px] text-[#616161]">
                        Address
                      </Label>
                      <Input
                        value={shipLine1}
                        onChange={(e) => {
                          onClearCardPayment?.();
                          onShipLine1Change(e.target.value);
                        }}
                        autoComplete="shipping address-line1"
                        className={fieldClass(inputRadius)}
                        placeholder="Street address"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Label className="text-[12px] text-[#616161]">
                        Apartment, suite, etc. (optional)
                      </Label>
                      <Input
                        value={shipLine2}
                        onChange={(e) => {
                          onClearCardPayment?.();
                          onShipLine2Change(e.target.value);
                        }}
                        autoComplete="shipping address-line2"
                        className={fieldClass(inputRadius)}
                      />
                    </div>
                    <div>
                      <Label className="text-[12px] text-[#616161]">City</Label>
                      <Input
                        value={shipCity}
                        onChange={(e) => {
                          onClearCardPayment?.();
                          onShipCityChange(e.target.value);
                        }}
                        autoComplete="shipping address-level2"
                        className={fieldClass(inputRadius)}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label className="text-[12px] text-[#616161]">
                          State
                        </Label>
                        <Input
                          value={shipState}
                          onChange={(e) => {
                            onClearCardPayment?.();
                            onShipStateChange(e.target.value.toUpperCase());
                          }}
                          autoComplete="shipping address-level1"
                          maxLength={2}
                          className={fieldClass(inputRadius)}
                        />
                      </div>
                      <div>
                        <Label className="text-[12px] text-[#616161]">ZIP</Label>
                        <Input
                          value={shipPostal}
                          onChange={(e) => {
                            onClearCardPayment?.();
                            onShipPostalChange(e.target.value);
                          }}
                          autoComplete="shipping postal-code"
                          className={fieldClass(inputRadius)}
                        />
                      </div>
                    </div>
                  </div>
                </Section>
              ) : (
                <Section title="Shipping">
                  <p className="rounded-xl border border-[#ebebeb] bg-[#fafafa] px-3.5 py-3 text-[13px] leading-relaxed text-[#616161]">
                    Bulk ship / pickup — no personal address needed. The shop
                    will fulfill this order to the client pickup or bulk
                    delivery location.
                  </p>
                </Section>
              )}

              {creditsEnabled ? (
                <Section title="Store credit">
                  <Label className="text-[12px] text-[#616161]">
                    Employee access code
                  </Label>
                  <Input
                    value={employeeCode}
                    onChange={(e) =>
                      onEmployeeCodeChange(e.target.value.toUpperCase())
                    }
                    onBlur={() => {
                      if (employeeCode.trim()) onReloadEmployee();
                    }}
                    className={cn(
                      fieldClass(inputRadius),
                      "font-mono tracking-wide"
                    )}
                    placeholder="FLO-XXXX-XXXX"
                    autoComplete="off"
                  />
                  {store.employee ? (
                    <p className="mt-2 text-[12px] text-emerald-800">
                      {formatCurrency(store.employee.creditBalance)} credit
                      available
                      {store.employee.name ? ` · ${store.employee.name}` : ""}
                    </p>
                  ) : (
                    <p className="mt-2 text-[12px] text-[#8a8a8a]">
                      Enter the code from your invite email to apply credit.
                    </p>
                  )}
                </Section>
              ) : null}

              <Section title="Notes">
                <Textarea
                  value={notes}
                  onChange={(e) => onNotesChange(e.target.value)}
                  placeholder="Sizing notes, delivery timing, etc."
                  className={cn(
                    "min-h-[88px] border-[#e3e3e3] text-[13px]",
                    inputRadius === "pill"
                      ? "rounded-2xl"
                      : inputRadius === "square"
                        ? "rounded-none"
                        : "rounded-lg"
                  )}
                />
              </Section>

              {error ? (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-[13px] text-red-800">
                  {error}
                </p>
              ) : null}

              <div className="lg:hidden">
                <OrderSummaryCard
                  cart={cart}
                  cartCount={cartCount}
                  merchandiseTotal={merchandiseTotal}
                  setupFees={setupFees}
                  cartTotal={cartTotal}
                  creditApplied={creditApplied}
                  amountDue={amountDue}
                  productMediaSettings={productMediaSettings}
                  onQtyChange={(lineKey, qty) => {
                    onClearCardPayment?.();
                    onQtyChange(lineKey, qty);
                  }}
                  onRemoveLine={(lineKey) => {
                    onClearCardPayment?.();
                    onRemoveLine(lineKey);
                  }}
                  accentHex={accentHex}
                />
              </div>

              {needsOnPageCard ||
              (previewMode && store.paymentsEnabled && amountDue > 0) ? (
                <section className="rounded-2xl border border-[#e3e3e3] bg-white p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-[13px] font-semibold tracking-tight text-[#303030]">
                        Payment
                      </h2>
                      <p className="mt-1 text-[12px] leading-relaxed text-[#8a8a8a]">
                        {cardPayment
                          ? "Enter your card and place your order. The balance due is charged today."
                          : canSubmit
                            ? "Loading secure card fields…"
                            : "Complete contact and shipping above to enter your card here."}
                      </p>
                    </div>
                    {checkout.showSecureBadge ? (
                      <p className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#8a8a8a]">
                        <Lock className="size-3" />
                        Secure
                      </p>
                    ) : null}
                  </div>
                  <div className="mt-4">
                    {previewMode ? (
                      <StoreStripePaymentPlaceholder message="Preview mode — card fields appear on the live published store." />
                    ) : cardPayment && storeToken ? (
                      <StoreStripePaymentForm
                        token={storeToken}
                        clientSecret={cardPayment.clientSecret}
                        publishableKey={cardPayment.publishableKey}
                        stripeAccountId={cardPayment.stripeAccountId}
                        submissionId={cardPayment.submissionId}
                        paymentIntentId={cardPayment.paymentIntentId}
                        amountLabel={formatCurrency(
                          cardPayment.amount || amountDue
                        )}
                        payButtonLabel={placeOrderLabel}
                        accentHex={accentHex}
                        buttonRadius={buttonRadius}
                        onSuccess={() => onCardPaymentSuccess?.()}
                        onError={(message) => onCardPaymentError?.(message)}
                      />
                    ) : preparingPayment || (canSubmit && needsOnPageCard) ? (
                      <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#d4d4d8] bg-[#fafafa] px-4 py-10 text-center">
                        <Loader2 className="size-4 animate-spin text-[#8a8a8a]" />
                        <p className="text-[13px] text-[#8a8a8a]">
                          Loading card fields…
                        </p>
                      </div>
                    ) : (
                      <StoreStripePaymentPlaceholder message="Card fields appear when your details are complete." />
                    )}
                  </div>
                </section>
              ) : null}

              {/* Card path: Place order lives on the Stripe form. Unpaid/credit-only uses this CTA. */}
              {!needsOnPageCard &&
              !(previewMode && store.paymentsEnabled && amountDue > 0) ? (
                <>
                  <Button
                    type="button"
                    disabled={submitting || !canSubmit}
                    onClick={onSubmit}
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
                      <Check className="size-4" />
                    )}
                    {submitting ? "Placing order…" : payLabel}
                  </Button>
                  <p className="text-center text-[11px] leading-relaxed text-[#8a8a8a]">
                    {amountDue <= 0 && creditApplied > 0
                      ? "Your store credit covers this order — no card needed."
                      : "No payment collected here — the shop will follow up."}
                  </p>
                </>
              ) : null}
            </div>
          </div>

          <aside className="hidden border-l border-[#ebebeb] bg-[#fafafa] lg:block">
            <div className="sticky top-0 px-6 py-10 lg:px-8">
              <OrderSummaryCard
                cart={cart}
                cartCount={cartCount}
                merchandiseTotal={merchandiseTotal}
                setupFees={setupFees}
                cartTotal={cartTotal}
                creditApplied={creditApplied}
                amountDue={amountDue}
                productMediaSettings={productMediaSettings}
                onQtyChange={(lineKey, qty) => {
                  onClearCardPayment?.();
                  onQtyChange(lineKey, qty);
                }}
                onRemoveLine={(lineKey) => {
                  onClearCardPayment?.();
                  onRemoveLine(lineKey);
                }}
                accentHex={accentHex}
              />
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

function CheckoutChrome({
  store,
  accentHex,
  onBack,
  showSecure,
}: {
  store: PublicClientStore;
  accentHex: string;
  onBack: () => void;
  showSecure: boolean;
}) {
  return (
    <header className="shrink-0 border-b border-[#ebebeb] bg-white">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-5 sm:px-8 lg:px-12">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#616161] transition-colors hover:text-[#303030]"
        >
          <ArrowLeft className="size-3.5" />
          Cart
        </button>
        <div className="min-w-0 text-center">
          <p className="truncate text-[13px] font-semibold tracking-tight text-[#303030]">
            {store.name}
          </p>
        </div>
        {showSecure ? (
          <span
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white"
            style={{ background: accentHex }}
          >
            <Lock className="size-3" />
            Secure
          </span>
        ) : (
          <span className="w-16" />
        )}
      </div>
    </header>
  );
}

function OrderSummaryCard({
  cart,
  cartCount,
  merchandiseTotal,
  setupFees,
  cartTotal,
  creditApplied,
  amountDue,
  productMediaSettings,
  onQtyChange,
  onRemoveLine,
  accentHex,
}: {
  cart: StoreCheckoutCartLine[];
  cartCount: number;
  merchandiseTotal: number;
  setupFees: StoreCheckoutSetupFee[];
  cartTotal: number;
  creditApplied: number;
  amountDue: number;
  productMediaSettings?: StoreSecureCheckoutPropsMedia;
  onQtyChange: (lineKey: string, qty: number) => void;
  onRemoveLine: (lineKey: string) => void;
  accentHex: string;
}) {
  return (
    <div className="rounded-2xl border border-[#e3e3e3] bg-white p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
            Order summary
          </p>
          <p className="mt-1 text-[13px] text-[#616161]">
            {cartCount} {cartCount === 1 ? "item" : "items"}
          </p>
        </div>
        <p className="text-[15px] font-semibold tabular-nums text-[#303030]">
          {formatCurrency(cartTotal)}
        </p>
      </div>

      <ul className="mt-4 space-y-4 border-t border-[#ebebeb] pt-4">
        {cart.map((line) => (
          <li key={line.key} className="flex gap-3">
            <StoreProductMediaThumb
              imageUrl={line.mockupUrl}
              settings={productMediaSettings}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-[#303030]">
                {line.productName}
              </p>
              <p className="mt-0.5 text-[12px] text-[#8a8a8a]">
                {line.color ? `${line.color} / ` : ""}
                {line.size}
              </p>
              <p className="mt-1 text-[13px] font-semibold tabular-nums">
                {formatCurrency(line.unitPrice * line.qty)}
              </p>
              <div className="mt-2 flex items-center gap-2">
                <StoreQtyStepper
                  size="sm"
                  value={line.qty}
                  min={1}
                  onChange={(nextQty) => onQtyChange(line.key, nextQty)}
                />
                <button
                  type="button"
                  className="p-1 text-[#8a8a8a] transition-colors hover:text-red-700"
                  onClick={() => onRemoveLine(line.key)}
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-4 space-y-1.5 border-t border-[#ebebeb] pt-4 text-[13px]">
        <div className="flex justify-between text-[#616161]">
          <span>Merchandise</span>
          <span className="tabular-nums text-[#303030]">
            {formatCurrency(merchandiseTotal)}
          </span>
        </div>
        {setupFees.map((fee) => (
          <div
            key={fee.productId}
            className="flex justify-between gap-3 text-[#616161]"
          >
            <span className="min-w-0 truncate">Setup · {fee.productName}</span>
            <span className="shrink-0 tabular-nums text-[#303030]">
              {formatCurrency(fee.amount)}
            </span>
          </div>
        ))}
        {creditApplied > 0 ? (
          <div className="flex justify-between text-emerald-800">
            <span>Store credit</span>
            <span className="tabular-nums">−{formatCurrency(creditApplied)}</span>
          </div>
        ) : null}
        <div className="flex justify-between pt-1 text-[14px] font-semibold text-[#303030]">
          <span>Amount due</span>
          <span className="tabular-nums" style={{ color: accentHex }}>
            {formatCurrency(amountDue)}
          </span>
        </div>
      </div>
    </div>
  );
}

type StoreSecureCheckoutPropsMedia = {
  cardBackgroundMode?: "auto" | "custom";
  cardBackgroundColor?: string;
  cardShadow?: "none" | "soft" | "medium" | "strong";
};
