"use client";

import { useMemo, useState, type ReactNode } from "react";
import { addDays, format } from "date-fns";
import {
  ArrowLeft,
  Check,
  ClipboardList,
  Copy,
  Loader2,
  Repeat,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { StoreProductMediaThumb } from "@/components/stores/store-product-detail";
import { StoreQtyStepper } from "@/components/stores/store-qty-stepper";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ClientStoreTheme } from "@/lib/client-store-theme";
import type {
  PublicClientStore,
  PublicClientStoreProduct,
} from "@/lib/client-stores";
import { relativeSince, type RememberedRequest } from "@/lib/client-store-requests";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

export type StoreRequestLine = {
  key: string;
  productId: string;
  productName: string;
  size: string;
  color?: string;
  qty: number;
  unitPrice: number;
  mockupUrl?: string;
};

type MediaSettings = {
  cardBackgroundMode?: "auto" | "custom";
  cardBackgroundColor?: string;
  cardShadow?: "none" | "soft" | "medium" | "strong";
};

export type StoreRequestGroup = {
  id: string;
  productId: string;
  productName: string;
  color?: string;
  mockupUrl?: string;
  pieces: number;
  lines: StoreRequestLine[];
};

/** One row per product + color, with its sizes underneath. */
export function groupRequestLines(lines: StoreRequestLine[]): StoreRequestGroup[] {
  const groups = new Map<string, StoreRequestGroup>();
  for (const line of lines) {
    const id = `${line.productId}:${line.color || ""}`;
    const existing = groups.get(id);
    if (existing) {
      existing.lines.push(line);
      existing.pieces += line.qty;
      continue;
    }
    groups.set(id, {
      id,
      productId: line.productId,
      productName: line.productName,
      color: line.color,
      mockupUrl: line.mockupUrl,
      pieces: line.qty,
      lines: [line],
    });
  }
  return [...groups.values()];
}

export type RequestMinimumHint = {
  productId: string;
  productName: string;
  minOrderQty: number;
  qty: number;
};

export function requestMinimumHints(
  lines: StoreRequestLine[],
  products: PublicClientStoreProduct[]
): RequestMinimumHint[] {
  const qtyByProduct = new Map<string, number>();
  for (const line of lines) {
    qtyByProduct.set(line.productId, (qtyByProduct.get(line.productId) || 0) + line.qty);
  }
  const hints: RequestMinimumHint[] = [];
  for (const [productId, qty] of qtyByProduct) {
    const product = products.find((row) => row.id === productId);
    const moq = Math.max(0, Math.floor(Number(product?.minOrderQty) || 0));
    if (product && moq > 0 && qty < moq) {
      hints.push({ productId, productName: product.name, minOrderQty: moq, qty });
    }
  }
  return hints;
}

function radiusClass(radius?: string, fallback = "rounded-lg") {
  if (radius === "pill") return "rounded-full";
  if (radius === "square") return "rounded-none";
  return fallback;
}

function fieldClass(radius?: string) {
  return cn(
    "mt-1 h-10 w-full border border-[#e3e3e3] bg-white px-3 text-[13px] text-[#303030] outline-none transition-colors placeholder:text-[#b5b5b5] focus:border-[#303030]",
    radiusClass(radius)
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-[#e3e3e3] bg-white p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[13px] font-semibold tracking-tight text-[#303030]">
          {title}
        </h2>
        {hint ? <span className="text-[11px] text-[#8a8a8a]">{hint}</span> : null}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function firstName(name?: string) {
  return (name || "").trim().split(/\s+/)[0] || "";
}

/* ------------------------------------------------------------------ */
/* Storefront welcome strip                                            */
/* ------------------------------------------------------------------ */

export function StoreRequestWelcome({
  store,
  accentHex,
  remembered,
  cartPieces,
  onReorder,
  onOpenRequest,
  onDismissRemembered,
}: {
  store: PublicClientStore;
  accentHex: string;
  remembered: RememberedRequest | null;
  cartPieces: number;
  onReorder: () => void;
  onOpenRequest: () => void;
  onDismissRemembered: () => void;
}) {
  const message = store.settings.reviewPrompt?.trim();
  const name = firstName(remembered?.contact?.name);
  return (
    <div className="border-b border-[#ebebeb] bg-[#fafafa]">
      <div className="mx-auto max-w-[var(--store-content-max,1200px)] px-4 py-4 sm:px-6">
        {remembered ? (
          <div className="mb-3 flex flex-col gap-3 rounded-xl border border-[#e3e3e3] bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <span
                className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full text-white"
                style={{ background: accentHex }}
              >
                <Repeat className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-[#303030]">
                  Welcome back{name ? `, ${name}` : ""}!
                </p>
                <p className="mt-0.5 text-[13px] text-[#616161]">
                  Your last request
                  {remembered.orderNumber ? ` (${remembered.orderNumber})` : ""}{" "}
                  was {relativeSince(remembered.submittedAt)} —{" "}
                  {remembered.pieces} {remembered.pieces === 1 ? "piece" : "pieces"}
                  . Start from it and tweak sizes, or pick something new.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                className="h-9 rounded-lg px-3.5 text-[13px] font-semibold text-white hover:opacity-95"
                style={{ background: accentHex }}
                onClick={onReorder}
              >
                <Repeat className="size-3.5" />
                Start from last request
              </Button>
              <button
                type="button"
                aria-label="Dismiss"
                className="rounded-md p-1.5 text-[#8a8a8a] hover:bg-[#f1f1f1] hover:text-[#303030]"
                onClick={onDismissRemembered}
              >
                <X className="size-4" />
              </button>
            </div>
          </div>
        ) : null}

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8a8a8a]">
              Order request store
            </p>
            {message ? (
              <p className="mt-1 max-w-2xl text-[14px] leading-relaxed text-[#303030]">
                {message}
              </p>
            ) : null}
          </div>
          <ol className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-[#616161]">
            {["Pick items & sizes", "Send your request", "We confirm & get started"].map(
              (step, index) => (
                <li key={step} className="inline-flex items-center gap-1.5">
                  <span
                    className="flex size-5 items-center justify-center rounded-full text-[11px] font-semibold text-white"
                    style={{ background: accentHex }}
                  >
                    {index + 1}
                  </span>
                  {step}
                </li>
              )
            )}
            {cartPieces > 0 ? (
              <li>
                <button
                  type="button"
                  onClick={onOpenRequest}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e3e3] bg-white px-2.5 py-1 font-medium text-[#303030] hover:border-[#c9cccf]"
                >
                  <ClipboardList className="size-3.5" />
                  {cartPieces} in your request
                </button>
              </li>
            ) : null}
          </ol>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Review & send                                                       */
/* ------------------------------------------------------------------ */

export function StoreRequestCheckout({
  store,
  theme,
  accentHex,
  lines,
  showPrices,
  estTotal,
  minimumHints,
  name,
  email,
  phone,
  company,
  neededBy,
  notes,
  shipLine1,
  shipLine2,
  shipCity,
  shipState,
  shipPostal,
  onNameChange,
  onEmailChange,
  onPhoneChange,
  onCompanyChange,
  onNeededByChange,
  onNotesChange,
  onShipLine1Change,
  onShipLine2Change,
  onShipCityChange,
  onShipStateChange,
  onShipPostalChange,
  onQtyChange,
  onRemoveLine,
  onBack,
  onSubmit,
  submitting,
  error,
  previewMode,
  productMediaSettings,
}: {
  store: PublicClientStore;
  theme: ClientStoreTheme;
  accentHex: string;
  lines: StoreRequestLine[];
  showPrices: boolean;
  estTotal: number;
  minimumHints: RequestMinimumHint[];
  name: string;
  email: string;
  phone: string;
  company: string;
  neededBy: string;
  notes: string;
  shipLine1: string;
  shipLine2: string;
  shipCity: string;
  shipState: string;
  shipPostal: string;
  onNameChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  onPhoneChange: (value: string) => void;
  onCompanyChange: (value: string) => void;
  onNeededByChange: (value: string) => void;
  onNotesChange: (value: string) => void;
  onShipLine1Change: (value: string) => void;
  onShipLine2Change: (value: string) => void;
  onShipCityChange: (value: string) => void;
  onShipStateChange: (value: string) => void;
  onShipPostalChange: (value: string) => void;
  onQtyChange: (lineKey: string, qty: number) => void;
  onRemoveLine: (lineKey: string) => void;
  onBack: () => void;
  onSubmit: () => void;
  submitting: boolean;
  error: string | null;
  previewMode?: boolean;
  productMediaSettings?: MediaSettings;
}) {
  const inputRadius = theme.design?.inputRadius || "rounded";
  const buttonRadius = theme.design?.buttonRadius || "rounded";
  const collectEmail = store.settings.collectEmail !== false;
  const collectPhone = store.settings.collectPhone === true;
  const collectShipping =
    store.settings.shippingMode === "direct_to_customer" ||
    store.settings.collectShippingAddress === true;
  const pieces = lines.reduce((sum, line) => sum + line.qty, 0);
  const groups = useMemo(() => groupRequestLines(lines), [lines]);
  const today = format(new Date(), "yyyy-MM-dd");

  const missing: string[] = [];
  if (!name.trim()) missing.push("your name");
  if (collectEmail && !email.trim()) missing.push("email");
  if (collectPhone && !phone.trim()) missing.push("phone");
  if (
    collectShipping &&
    (!shipLine1.trim() || !shipCity.trim() || !shipState.trim() || !shipPostal.trim())
  ) {
    missing.push("shipping address");
  }
  const canSubmit = store.isOpen && lines.length > 0 && missing.length === 0;

  const quickDates: { label: string; value: string }[] = [
    { label: "No rush", value: "" },
    { label: "2 weeks", value: format(addDays(new Date(), 14), "yyyy-MM-dd") },
    { label: "1 month", value: format(addDays(new Date(), 30), "yyyy-MM-dd") },
  ];

  if (lines.length === 0) {
    return (
      <div className="flex h-full min-h-0 flex-1 flex-col bg-white">
        <RequestChrome store={store} accentHex={accentHex} onBack={onBack} />
        <div className="flex flex-1 flex-col items-center justify-center px-5 py-16 text-center">
          <ClipboardList className="size-7 text-[#303030]" />
          <h1 className="mt-4 text-[26px] font-semibold tracking-tight text-[#303030]">
            Your request is empty
          </h1>
          <p className="mt-2 max-w-sm text-[14px] text-[#8a8a8a]">
            Pick the items and sizes you need, then come back here to send it.
          </p>
          <Button
            type="button"
            onClick={onBack}
            className={cn(
              "mt-6 h-11 px-6 text-[13px] font-semibold text-white",
              radiusClass(buttonRadius)
            )}
            style={{ background: accentHex }}
          >
            Browse items
          </Button>
        </div>
      </div>
    );
  }

  const summary = (
    <RequestSummaryCard
      groups={groups}
      pieces={pieces}
      showPrices={showPrices}
      estTotal={estTotal}
      minimumHints={minimumHints}
      productMediaSettings={productMediaSettings}
      onQtyChange={onQtyChange}
      onRemoveLine={onRemoveLine}
      onAddMore={onBack}
    />
  );

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-white">
      <RequestChrome store={store} accentHex={accentHex} onBack={onBack} />

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto grid max-w-6xl lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          <div className="px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
            <div className="mx-auto max-w-xl space-y-5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8a8a8a]">
                  Almost done
                </p>
                <h1 className="mt-1.5 text-[26px] font-semibold tracking-tight text-[#303030] sm:text-[30px]">
                  Send your order request
                </h1>
                <p className="mt-1.5 text-[14px] leading-relaxed text-[#8a8a8a]">
                  {store.company ? `${store.company} — ` : ""}tell us who you are
                  and when you need it. Nothing is charged — the shop reviews your
                  request and follows up to confirm pricing and timing.
                </p>
              </div>

              {previewMode ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-[12px] leading-relaxed text-amber-950">
                  Preview mode — you can walk the whole request flow. Nothing is
                  sent until the store is published.
                </div>
              ) : null}

              {store.settings.orderInstructions ? (
                <p className="whitespace-pre-line rounded-xl border border-[#ebebeb] bg-[#fafafa] px-3.5 py-3 text-[13px] leading-relaxed text-[#616161]">
                  {store.settings.orderInstructions}
                </p>
              ) : null}

              <Section title="Your details">
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label className="text-[12px] text-[#616161]">Full name</Label>
                      <Input
                        value={name}
                        onChange={(e) => onNameChange(e.target.value)}
                        autoComplete="name"
                        className={fieldClass(inputRadius)}
                      />
                    </div>
                    <div>
                      <Label className="text-[12px] text-[#616161]">
                        Team / organization{" "}
                        <span className="text-[#b5b5b5]">(optional)</span>
                      </Label>
                      <Input
                        value={company}
                        onChange={(e) => onCompanyChange(e.target.value)}
                        autoComplete="organization"
                        placeholder={store.company || "e.g. Varsity soccer"}
                        className={fieldClass(inputRadius)}
                      />
                    </div>
                  </div>
                  {collectEmail ? (
                    <div>
                      <Label className="text-[12px] text-[#616161]">Email</Label>
                      <Input
                        type="email"
                        value={email}
                        onChange={(e) => onEmailChange(e.target.value)}
                        autoComplete="email"
                        className={fieldClass(inputRadius)}
                        placeholder="you@company.com"
                      />
                      <p className="mt-1 text-[11px] text-[#8a8a8a]">
                        The shop will reply here to confirm your request.
                      </p>
                    </div>
                  ) : null}
                  {collectPhone ? (
                    <div>
                      <Label className="text-[12px] text-[#616161]">Phone</Label>
                      <Input
                        value={phone}
                        onChange={(e) => onPhoneChange(e.target.value)}
                        autoComplete="tel"
                        className={fieldClass(inputRadius)}
                      />
                    </div>
                  ) : null}
                </div>
              </Section>

              <Section title="When do you need it?" hint="Optional">
                <div className="flex flex-wrap gap-2">
                  {quickDates.map((option) => {
                    const active = neededBy === option.value;
                    return (
                      <button
                        key={option.label}
                        type="button"
                        onClick={() => onNeededByChange(option.value)}
                        className={cn(
                          "border px-3 py-1.5 text-[12px] font-medium transition-colors",
                          radiusClass(buttonRadius, "rounded-full"),
                          active
                            ? "border-transparent text-white"
                            : "border-[#e3e3e3] text-[#616161] hover:border-[#c9cccf]"
                        )}
                        style={active ? { background: accentHex } : undefined}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3">
                  <Label className="text-[12px] text-[#616161]">In-hands date</Label>
                  <Input
                    type="date"
                    min={today}
                    value={neededBy}
                    onChange={(e) => onNeededByChange(e.target.value)}
                    className={cn(fieldClass(inputRadius), "sm:max-w-[220px]")}
                  />
                </div>
              </Section>

              {collectShipping ? (
                <Section title="Ship to">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <Label className="text-[12px] text-[#616161]">Address</Label>
                      <Input
                        value={shipLine1}
                        onChange={(e) => onShipLine1Change(e.target.value)}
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
                        onChange={(e) => onShipLine2Change(e.target.value)}
                        autoComplete="shipping address-line2"
                        className={fieldClass(inputRadius)}
                      />
                    </div>
                    <div>
                      <Label className="text-[12px] text-[#616161]">City</Label>
                      <Input
                        value={shipCity}
                        onChange={(e) => onShipCityChange(e.target.value)}
                        autoComplete="shipping address-level2"
                        className={fieldClass(inputRadius)}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label className="text-[12px] text-[#616161]">State</Label>
                        <Input
                          value={shipState}
                          onChange={(e) =>
                            onShipStateChange(e.target.value.toUpperCase())
                          }
                          autoComplete="shipping address-level1"
                          maxLength={2}
                          className={fieldClass(inputRadius)}
                        />
                      </div>
                      <div>
                        <Label className="text-[12px] text-[#616161]">ZIP</Label>
                        <Input
                          value={shipPostal}
                          onChange={(e) => onShipPostalChange(e.target.value)}
                          autoComplete="shipping postal-code"
                          className={fieldClass(inputRadius)}
                        />
                      </div>
                    </div>
                  </div>
                </Section>
              ) : null}

              <Section title="Anything else?" hint="Optional">
                <Textarea
                  value={notes}
                  onChange={(e) => onNotesChange(e.target.value)}
                  placeholder="Names & numbers, logo or color changes, delivery details, budget…"
                  className={cn(
                    "min-h-[96px] border-[#e3e3e3] text-[13px]",
                    inputRadius === "pill"
                      ? "rounded-2xl"
                      : inputRadius === "square"
                        ? "rounded-none"
                        : "rounded-lg"
                  )}
                />
              </Section>

              <div className="lg:hidden">{summary}</div>

              {error ? (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-[13px] text-red-800">
                  {error}
                </p>
              ) : null}

              <div>
                <Button
                  type="button"
                  disabled={submitting || !canSubmit}
                  onClick={onSubmit}
                  className={cn(
                    "inline-flex h-12 w-full items-center justify-center gap-2 text-[14px] font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-50",
                    radiusClass(buttonRadius, "rounded-xl")
                  )}
                  style={{ background: accentHex }}
                >
                  {submitting ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Send className="size-4" />
                  )}
                  {submitting
                    ? "Sending request…"
                    : `Send request · ${pieces} ${pieces === 1 ? "piece" : "pieces"}`}
                </Button>
                <p className="mt-2 text-center text-[11px] leading-relaxed text-[#8a8a8a]">
                  {!store.isOpen
                    ? "This store isn’t taking requests right now."
                    : missing.length > 0
                      ? `Add ${missing.join(", ")} to send your request.`
                      : "No payment now — the shop confirms everything with you first."}
                </p>
              </div>
            </div>
          </div>

          <aside className="hidden border-l border-[#ebebeb] bg-[#fafafa] lg:block">
            <div className="sticky top-0 px-6 py-10 lg:px-8">{summary}</div>
          </aside>
        </div>
      </div>
    </div>
  );
}

function RequestChrome({
  store,
  accentHex,
  onBack,
}: {
  store: PublicClientStore;
  accentHex: string;
  onBack: () => void;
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
          Keep browsing
        </button>
        <p className="min-w-0 truncate text-center text-[13px] font-semibold tracking-tight text-[#303030]">
          {store.name}
        </p>
        <span
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white"
          style={{ background: accentHex }}
        >
          No payment
        </span>
      </div>
    </header>
  );
}

function RequestSummaryCard({
  groups,
  pieces,
  showPrices,
  estTotal,
  minimumHints,
  productMediaSettings,
  onQtyChange,
  onRemoveLine,
  onAddMore,
}: {
  groups: StoreRequestGroup[];
  pieces: number;
  showPrices: boolean;
  estTotal: number;
  minimumHints: RequestMinimumHint[];
  productMediaSettings?: MediaSettings;
  onQtyChange: (lineKey: string, qty: number) => void;
  onRemoveLine: (lineKey: string) => void;
  onAddMore: () => void;
}) {
  return (
    <div className="rounded-2xl border border-[#e3e3e3] bg-white p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
            Your request
          </p>
          <p className="mt-1 text-[13px] text-[#616161]">
            {pieces} {pieces === 1 ? "piece" : "pieces"} · {groups.length}{" "}
            {groups.length === 1 ? "item" : "items"}
          </p>
        </div>
        <button
          type="button"
          onClick={onAddMore}
          className="text-[12px] font-medium text-[#303030] underline-offset-2 hover:underline"
        >
          + Add more items
        </button>
      </div>

      <ul className="mt-4 space-y-4 border-t border-[#ebebeb] pt-4">
        {groups.map((group) => (
          <li key={group.id} className="flex gap-3">
            <StoreProductMediaThumb
              imageUrl={group.mockupUrl}
              settings={productMediaSettings}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="truncate text-[13px] font-medium text-[#303030]">
                  {group.productName}
                </p>
                <span className="shrink-0 text-[12px] tabular-nums text-[#8a8a8a]">
                  {group.pieces} pcs
                </span>
              </div>
              {group.color ? (
                <p className="mt-0.5 text-[12px] text-[#8a8a8a]">{group.color}</p>
              ) : null}
              <ul className="mt-2 space-y-1.5">
                {group.lines.map((line) => (
                  <li key={line.key} className="flex items-center gap-2">
                    <span className="w-12 shrink-0 text-[12px] font-semibold text-[#303030]">
                      {line.size}
                    </span>
                    <StoreQtyStepper
                      size="sm"
                      value={line.qty}
                      min={1}
                      inputAriaLabel={`${group.productName} ${line.size} quantity`}
                      onChange={(next) => onQtyChange(line.key, next)}
                    />
                    <button
                      type="button"
                      aria-label={`Remove ${line.size}`}
                      className="p-1 text-[#8a8a8a] transition-colors hover:text-red-700"
                      onClick={() => onRemoveLine(line.key)}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                    {showPrices && line.unitPrice > 0 ? (
                      <span className="ml-auto text-[12px] tabular-nums text-[#8a8a8a]">
                        {formatCurrency(line.unitPrice * line.qty)}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ul>

      {minimumHints.length > 0 ? (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12px] leading-relaxed text-amber-950">
          {minimumHints.map((hint) => (
            <p key={hint.productId}>
              {hint.productName} usually has a {hint.minOrderQty}-piece minimum
              (you have {hint.qty}).
            </p>
          ))}
          <p className="mt-1 text-amber-900/80">
            You can still send it — the shop will let you know the options.
          </p>
        </div>
      ) : null}

      <div className="mt-4 space-y-1.5 border-t border-[#ebebeb] pt-4 text-[13px]">
        <div className="flex justify-between text-[#616161]">
          <span>Total pieces</span>
          <span className="tabular-nums font-medium text-[#303030]">{pieces}</span>
        </div>
        {showPrices && estTotal > 0 ? (
          <div className="flex justify-between text-[#616161]">
            <span>Estimated total</span>
            <span className="tabular-nums font-medium text-[#303030]">
              {formatCurrency(estTotal)}
            </span>
          </div>
        ) : null}
        <div className="flex justify-between pt-1 text-[14px] font-semibold text-[#303030]">
          <span>Due today</span>
          <span className="tabular-nums">{formatCurrency(0)}</span>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sent                                                                */
/* ------------------------------------------------------------------ */

export type SentRequestSummary = {
  orderNumber?: string;
  name: string;
  email?: string;
  pieces: number;
  lines: StoreRequestLine[];
  neededBy?: string;
  preview?: boolean;
};

export function StoreRequestSuccess({
  store,
  accentHex,
  sent,
  shareUrl,
  onStartAnother,
}: {
  store: PublicClientStore;
  accentHex: string;
  sent: SentRequestSummary;
  shareUrl?: string;
  onStartAnother: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const groups = groupRequestLines(sent.lines);
  const shopName = "the shop";
  const steps = [
    {
      title: "The shop reviews your request",
      body: "They’ll check sizes, quantities, and artwork.",
    },
    {
      title: "They confirm pricing & timing",
      body: sent.email
        ? `Watch for a reply at ${sent.email}.`
        : "They’ll reach out with the details.",
    },
    {
      title: "Production starts once you approve",
      body: "Nothing is charged until you’ve agreed on the details.",
    },
  ];

  return (
    <div className="mx-auto w-full max-w-xl px-4 py-12 sm:py-16">
      <div className="text-center">
        <div
          className="mx-auto flex size-12 items-center justify-center rounded-full text-white"
          style={{ background: accentHex }}
        >
          <Check className="size-5" />
        </div>
        <p className="mt-5 text-[24px] font-semibold tracking-tight text-[#303030]">
          {sent.preview ? "Preview: request ready" : "Request sent!"}
        </p>
        {sent.orderNumber ? (
          <p className="mt-1 text-[13px] font-medium text-[#8a8a8a]">
            Request {sent.orderNumber}
          </p>
        ) : null}
        <p className="mt-3 text-[14px] leading-relaxed text-[#616161]">
          {sent.preview
            ? "This is how the confirmation looks. Nothing was sent because the store is in preview."
            : `Thanks${firstName(sent.name) ? `, ${firstName(sent.name)}` : ""} — ${shopName} has your request for ${sent.pieces} ${sent.pieces === 1 ? "piece" : "pieces"}. No payment was taken.`}
        </p>
      </div>

      <div className="mt-8 rounded-2xl border border-[#e3e3e3] bg-white p-5">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
          What happens next
        </p>
        <ol className="mt-3 space-y-3">
          {steps.map((step, index) => (
            <li key={step.title} className="flex gap-3">
              <span
                className="flex size-6 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold text-white"
                style={{ background: accentHex }}
              >
                {index + 1}
              </span>
              <div>
                <p className="text-[13px] font-semibold text-[#303030]">
                  {step.title}
                </p>
                <p className="text-[12px] text-[#8a8a8a]">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-4 rounded-2xl border border-[#e3e3e3] bg-white p-5">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
            You requested
          </p>
          {sent.neededBy ? (
            <p className="text-[12px] text-[#616161]">
              Needed by{" "}
              {format(new Date(`${sent.neededBy}T12:00:00`), "MMM d, yyyy")}
            </p>
          ) : null}
        </div>
        <ul className="mt-3 space-y-2">
          {groups.map((group) => (
            <li key={group.id} className="text-[13px]">
              <p className="font-medium text-[#303030]">
                {group.productName}
                {group.color ? (
                  <span className="font-normal text-[#8a8a8a]"> · {group.color}</span>
                ) : null}
              </p>
              <p className="mt-0.5 text-[12px] text-[#616161]">
                {group.lines.map((line) => `${line.size} × ${line.qty}`).join("   ·   ")}
              </p>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6 flex flex-col items-center gap-3">
        <Button
          type="button"
          className="h-11 rounded-lg px-6 text-[13px] font-semibold text-white hover:opacity-95"
          style={{ background: accentHex }}
          onClick={onStartAnother}
        >
          Start another request
        </Button>
        {shareUrl ? (
          <div className="flex flex-col items-center gap-1.5 text-center">
            <p className="max-w-sm text-[12px] leading-relaxed text-[#8a8a8a]">
              Bookmark {store.name} — use the same link anytime your team
              needs more gear.
            </p>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#303030] hover:underline"
              onClick={() => {
                void navigator.clipboard?.writeText(shareUrl).then(() => {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1800);
                });
              }}
            >
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copied ? "Link copied" : "Copy store link"}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
