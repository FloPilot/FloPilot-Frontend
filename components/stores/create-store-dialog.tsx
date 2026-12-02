"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Loader2, Plus, Search } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useSchedule } from "@/components/providers/schedule-provider";
import { AddCustomerDialog } from "@/components/customers/add-customer-dialog";
import { CustomerBrandMarkFromRecord } from "@/components/customers/customer-brand-mark";
import { ConnectStripeForSaleStoreDialog } from "@/components/stores/connect-stripe-for-sale-store-dialog";
import { StoreModePicker } from "@/components/stores/store-mode-picker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createClientStore, fetchPaymentIntegrations } from "@/lib/api";
import type { ClientStore, ClientStoreMode } from "@/lib/client-stores";
import {
  applyClientStoreThemePreset,
  CLIENT_STORE_THEME_PRESETS,
} from "@/lib/client-store-theme-presets";
import type { NewCustomerInput } from "@/lib/customers";
import { isStripeConnected } from "@/lib/payment-integrations";
import type { Customer } from "@/types";
import { cn } from "@/lib/utils";

const STEPS = [
  { id: 1, label: "Customer" },
  { id: 2, label: "Store details" },
  { id: 3, label: "Theme" },
] as const;

const DEFAULT_THEME_ID = "clean-modern";

const fieldClassName =
  "h-10 rounded-lg border-[#e3e3e3] bg-white text-[13px] text-[#303030] shadow-none focus-visible:border-brand-primary/40 focus-visible:ring-2 focus-visible:ring-brand-primary/15";

const EMPTY_THEME = {
  pages: [],
  collections: [],
  sections: [],
};

export function CreateStoreDialog({
  open,
  onOpenChange,
  onCreated,
  presetCustomerId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (store: ClientStore) => void;
  presetCustomerId?: string;
}) {
  const { getIdToken } = useAuth();
  const { customers, addCustomer } = useSchedule();
  const [step, setStep] = useState(1);
  const [customerId, setCustomerId] = useState(presetCustomerId || "");
  const [pinnedCustomer, setPinnedCustomer] = useState<Customer | null>(null);
  const [customerQuery, setCustomerQuery] = useState("");
  const [addCustomerOpen, setAddCustomerOpen] = useState(false);
  const [name, setName] = useState("");
  const [mode, setMode] = useState<ClientStoreMode>("order");
  const [headline, setHeadline] = useState("");
  const [description, setDescription] = useState("");
  const [presetId, setPresetId] = useState(DEFAULT_THEME_ID);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stripeReady, setStripeReady] = useState(false);
  const [stripeStatusKnown, setStripeStatusKnown] = useState(false);
  const [stripePromptOpen, setStripePromptOpen] = useState(false);
  const [stripePromptDismissed, setStripePromptDismissed] = useState(false);
  /** When true, dismissing the Stripe prompt continues to the theme step. */
  const [advanceAfterStripePrompt, setAdvanceAfterStripePrompt] =
    useState(false);

  const maybePromptStripe = useCallback(
    (nextMode: ClientStoreMode) => {
      if (nextMode !== "order") return;
      if (!stripeStatusKnown || stripeReady || stripePromptDismissed) return;
      setAdvanceAfterStripePrompt(false);
      setStripePromptOpen(true);
    },
    [stripePromptDismissed, stripeReady, stripeStatusKnown]
  );

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setCustomerId(presetCustomerId || "");
    setPinnedCustomer(null);
    setCustomerQuery("");
    setAddCustomerOpen(false);
    setName("");
    setMode("order");
    setHeadline("");
    setDescription("");
    setPresetId(DEFAULT_THEME_ID);
    setError(null);
    setStripePromptOpen(false);
    setStripePromptDismissed(false);
    setAdvanceAfterStripePrompt(false);
    setStripeStatusKnown(false);
  }, [open, presetCustomerId]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void (async () => {
      try {
        const token = await getIdToken();
        if (!token || cancelled) return;
        const payments = await fetchPaymentIntegrations(token);
        if (cancelled) return;
        const stripe = payments.integrations?.find(
          (entry) => entry.provider === "stripe"
        );
        setStripeReady(isStripeConnected(stripe));
      } catch {
        if (!cancelled) setStripeReady(false);
      } finally {
        if (!cancelled) setStripeStatusKnown(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [getIdToken, open]);

  const activeCustomers = useMemo(
    () => (customers || []).filter((customer) => !customer.archivedAt),
    [customers]
  );

  useEffect(() => {
    if (!open || pinnedCustomer || !customerId) return;
    const match = activeCustomers.find((customer) => customer.id === customerId);
    if (!match) return;
    setPinnedCustomer(match);
    const company = match.company || match.name || "Client";
    const defaults = storeDefaultsForMode(mode, company);
    setName((current) => current || defaults.name);
    setHeadline((current) => current || defaults.headline);
  }, [open, pinnedCustomer, customerId, activeCustomers, mode]);

  const filteredCustomers = useMemo(() => {
    const q = customerQuery.trim().toLowerCase();
    const list = !q
      ? activeCustomers
      : activeCustomers.filter((customer) => {
          const haystack = [
            customer.company,
            customer.name,
            customer.firstName,
            customer.lastName,
            customer.email,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          return haystack.includes(q);
        });
    return list.slice(0, 12);
  }, [activeCustomers, customerQuery]);

  const selectedCustomer =
    pinnedCustomer?.id === customerId
      ? pinnedCustomer
      : activeCustomers.find((customer) => customer.id === customerId) ||
        pinnedCustomer;

  const applyCustomer = (customer: Customer) => {
    setCustomerId(customer.id);
    setPinnedCustomer(customer);
    setError(null);
    const company = customer.company || customer.name || "Client";
    const defaults = storeDefaultsForMode(mode, company);
    setName(defaults.name);
    setHeadline(defaults.headline);
  };

  const goToDetails = () => {
    if (!customerId) {
      setError("Select a customer, or add one, to continue.");
      return;
    }
    setError(null);
    setStep(2);
    // Default mode is Sale — prompt once when they reach store details.
    maybePromptStripe(mode);
  };

  const goToTheme = () => {
    if (!name.trim()) {
      setError("Give the store a name.");
      return;
    }
    setError(null);
    if (
      mode === "order" &&
      stripeStatusKnown &&
      !stripeReady &&
      !stripePromptDismissed
    ) {
      setAdvanceAfterStripePrompt(true);
      setStripePromptOpen(true);
      return;
    }
    setStep(3);
  };

  const handleCreateCustomer = async (input: NewCustomerInput) => {
    const customer = await addCustomer(input);
    applyCustomer(customer);
    return customer;
  };

  const handleCreate = async () => {
    if (!customerId) {
      setError("Select a customer for this store.");
      setStep(1);
      return;
    }
    if (!name.trim()) {
      setError("Give the store a name.");
      setStep(2);
      return;
    }
    const token = await getIdToken();
    if (!token) return;
    setSaving(true);
    setError(null);
    try {
      const applied = applyClientStoreThemePreset(EMPTY_THEME, presetId, {
        name: name.trim(),
        headline: headline.trim(),
        description: description.trim(),
      });
      const modeSettings =
        mode === "review"
          ? {
              reviewPhase: "voting" as const,
              reviewPrompt:
                "Browse each style and give a thumbs up or down on the colors your team likes.",
              showPrices: false,
            }
          : mode === "show"
            ? { showPrices: true }
            : {};
      const res = await createClientStore(token, {
        customerId,
        name: name.trim(),
        mode,
        headline: headline.trim() || undefined,
        description: description.trim() || undefined,
        ...(applied
          ? {
              accentColorKey: applied.accentColorKey,
              theme: applied.theme,
            }
          : {}),
        settings: {
          ...modeSettings,
          ...(applied
            ? { pageBackgroundColor: applied.pageBackgroundColor }
            : {}),
        },
      });
      if (!res.store?.id) {
        throw new Error("Store was created but no id was returned.");
      }
      onCreated(res.store);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create store");
    } finally {
      setSaving(false);
    }
  };

  const stepCopy =
    step === 1
      ? "Choose the client this store is for, or add them if they aren’t in FloPilot yet."
      : step === 2
        ? "Name the store and choose how their team will use it."
        : "Pick a starting look. You can change sections and colors later from Themes.";

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && addCustomerOpen) return;
          onOpenChange(nextOpen);
        }}
      >
        <DialogContent className="flex max-h-[min(90vh,760px)] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-3xl">
          <DialogHeader className="shrink-0 border-b border-[#ebebeb] px-6 pb-4 pt-6 text-left sm:px-7">
            <DialogTitle className="pr-8 text-xl font-semibold tracking-tight text-[#121a2e]">
              New client store
            </DialogTitle>
            <DialogDescription className="mt-1.5 text-[13px] leading-relaxed text-[#5a6478]">
              {stepCopy}
            </DialogDescription>

            <div className="mt-5 flex items-center gap-2">
              {STEPS.map((item, index) => {
                const active = step === item.id;
                const done = step > item.id;
                return (
                  <div
                    key={item.id}
                    className="flex min-w-0 flex-1 items-center gap-2"
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <div
                        className={cn(
                          "h-1 w-full rounded-full transition-colors",
                          done || active ? "bg-brand-primary" : "bg-[#ebebeb]"
                        )}
                      />
                      <span
                        className={cn(
                          "truncate text-[11px] font-medium",
                          active || done ? "text-[#303030]" : "text-[#8a8a8a]"
                        )}
                      >
                        {index + 1}. {item.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5 sm:px-7">
            {step === 1 ? (
              <CustomerStep
                query={customerQuery}
                onQueryChange={setCustomerQuery}
                customers={filteredCustomers}
                hasCustomers={activeCustomers.length > 0}
                customerId={customerId}
                onSelect={applyCustomer}
                onAddCustomer={() => setAddCustomerOpen(true)}
              />
            ) : null}

            {step === 2 ? (
              <DetailsStep
                customer={selectedCustomer}
                mode={mode}
                name={name}
                headline={headline}
                description={description}
                saving={saving}
                onChangeCustomer={() => {
                  setError(null);
                  setStep(1);
                }}
                onModeChange={(nextMode) => {
                  setMode(nextMode);
                  maybePromptStripe(nextMode);
                  if (!selectedCustomer) return;
                  const company =
                    selectedCustomer.company ||
                    selectedCustomer.name ||
                    "Client";
                  const defaults = storeDefaultsForMode(nextMode, company);
                  setName(defaults.name);
                  setHeadline(defaults.headline);
                }}
                onNameChange={(value) => {
                  setName(value);
                  setError(null);
                }}
                onHeadlineChange={setHeadline}
                onDescriptionChange={setDescription}
              />
            ) : null}

            {step === 3 ? (
              <ThemeStep presetId={presetId} onSelect={setPresetId} />
            ) : null}

            {error ? (
              <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-800">
                {error}
              </p>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[#ebebeb] bg-[#fafafa] px-6 py-4 sm:px-7">
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-lg border-[#e3e3e3] bg-white px-4 text-[13px] font-medium text-[#303030] hover:bg-white hover:text-[#121a2e]"
              disabled={saving}
              onClick={() => {
                if (step > 1) {
                  setError(null);
                  setStep((current) => current - 1);
                  return;
                }
                onOpenChange(false);
              }}
            >
              {step === 1 ? "Cancel" : "Back"}
            </Button>
            {step === 1 ? (
              <Button
                type="button"
                className="h-10 rounded-lg bg-brand-primary px-4 text-[13px] font-medium text-white hover:bg-brand-primary/90 disabled:opacity-40"
                disabled={!customerId}
                onClick={goToDetails}
              >
                Continue
              </Button>
            ) : null}
            {step === 2 ? (
              <Button
                type="button"
                className="h-10 rounded-lg bg-brand-primary px-4 text-[13px] font-medium text-white hover:bg-brand-primary/90 disabled:opacity-40"
                disabled={!name.trim()}
                onClick={goToTheme}
              >
                Continue
              </Button>
            ) : null}
            {step === 3 ? (
              <Button
                type="button"
                className="h-10 rounded-lg bg-brand-primary px-4 text-[13px] font-medium text-white hover:bg-brand-primary/90"
                disabled={saving || !name.trim() || !customerId}
                onClick={() => void handleCreate()}
              >
                {saving ? <Loader2 className="size-4 animate-spin" /> : null}
                Create store
              </Button>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>

      <AddCustomerDialog
        open={addCustomerOpen}
        onOpenChange={setAddCustomerOpen}
        onCreate={handleCreateCustomer}
        title="Add customer for this store"
        description="A company name is enough. We’ll select them on this store as soon as you save."
        submitLabel="Save and select"
        initialCompany={
          filteredCustomers.length === 0 ? customerQuery.trim() : ""
        }
      />

      <ConnectStripeForSaleStoreDialog
        open={stripePromptOpen}
        onOpenChange={(next) => {
          setStripePromptOpen(next);
          if (!next) setAdvanceAfterStripePrompt(false);
        }}
        onContinueWithoutStripe={() => {
          const shouldAdvance = advanceAfterStripePrompt;
          setStripePromptDismissed(true);
          setStripePromptOpen(false);
          setAdvanceAfterStripePrompt(false);
          if (shouldAdvance) setStep(3);
        }}
      />
    </>
  );
}

function storeDefaultsForMode(nextMode: ClientStoreMode, company: string) {
  if (nextMode === "review") {
    return {
      name: `${company} review`,
      headline: `Review ${company} apparel options`,
    };
  }
  if (nextMode === "show") {
    return {
      name: `${company} promo`,
      headline: `Browse the ${company} promo`,
    };
  }
  return {
    name: `${company} gear`,
    headline: `Official ${company} apparel`,
  };
}

function CustomerStep({
  query,
  onQueryChange,
  customers,
  hasCustomers,
  customerId,
  onSelect,
  onAddCustomer,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  customers: Customer[];
  hasCustomers: boolean;
  customerId: string;
  onSelect: (customer: Customer) => void;
  onAddCustomer: () => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0 flex-1">
          <Label
            htmlFor="store-customer-search"
            className="text-[13px] font-medium text-[#303030]"
          >
            Customer
          </Label>
          <div className="relative mt-1.5">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#8a8a8a]" />
            <Input
              id="store-customer-search"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder="Search by company, name, or email…"
              className={cn(fieldClassName, "pl-9")}
              autoFocus
            />
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          className="h-10 shrink-0 rounded-lg border-[#e3e3e3] bg-white px-3 text-[13px] font-medium text-[#303030] hover:bg-[#fafafa]"
          onClick={onAddCustomer}
        >
          <Plus className="size-3.5" />
          New customer
        </Button>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#e3e3e3] bg-[#fafafa]">
        <div className="max-h-[320px] space-y-0.5 overflow-y-auto p-1.5">
          {customers.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-[13px] font-medium text-[#303030]">
                {hasCustomers
                  ? "No customers match that search."
                  : "No customers yet"}
              </p>
              <p className="mx-auto mt-1 max-w-sm text-[12px] leading-relaxed text-[#8a8a8a]">
                {hasCustomers
                  ? "Add them here and they’ll be selected for this store."
                  : "Add the client this store is for. A company name is enough to start."}
              </p>
              <Button
                type="button"
                className="mt-4 h-9 rounded-lg bg-brand-primary px-3 text-[13px] font-medium text-white hover:bg-brand-primary/90"
                onClick={onAddCustomer}
              >
                <Plus className="size-3.5" />
                Add customer
              </Button>
            </div>
          ) : (
            customers.map((customer) => {
              const selected = customer.id === customerId;
              return (
                <button
                  key={customer.id}
                  type="button"
                  onClick={() => onSelect(customer)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors",
                    selected
                      ? "bg-white shadow-[0_1px_2px_rgba(26,26,26,0.06)] ring-1 ring-brand-primary/25"
                      : "hover:bg-white/90"
                  )}
                >
                  <CustomerBrandMarkFromRecord customer={customer} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-[#303030]">
                      {customer.company || customer.name}
                    </p>
                    <p className="truncate text-[12px] text-[#8a8a8a]">
                      {[customer.name, customer.email]
                        .filter(Boolean)
                        .join(" · ") || "No contact"}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                      selected
                        ? "border-brand-primary bg-brand-primary text-white"
                        : "border-[#d4d4d8] bg-white"
                    )}
                  >
                    {selected ? (
                      <Check className="size-3" strokeWidth={3} />
                    ) : null}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

function DetailsStep({
  customer,
  mode,
  name,
  headline,
  description,
  saving,
  onChangeCustomer,
  onModeChange,
  onNameChange,
  onHeadlineChange,
  onDescriptionChange,
}: {
  customer: Customer | null;
  mode: ClientStoreMode;
  name: string;
  headline: string;
  description: string;
  saving: boolean;
  onChangeCustomer: () => void;
  onModeChange: (mode: ClientStoreMode) => void;
  onNameChange: (value: string) => void;
  onHeadlineChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
}) {
  return (
    <div className="space-y-4">
      {customer ? (
        <div className="flex items-center gap-3 rounded-xl border border-[#e3e3e3] bg-[#fafafa] px-3.5 py-3">
          <CustomerBrandMarkFromRecord customer={customer} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-[#303030]">
              {customer.company || customer.name}
            </p>
            <p className="text-[12px] text-[#8a8a8a]">
              Logo and contact details come from this customer
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            className="h-8 shrink-0 px-2 text-[12px] font-medium text-[#616161] hover:bg-white hover:text-[#303030]"
            onClick={onChangeCustomer}
            disabled={saving}
          >
            Change
          </Button>
        </div>
      ) : null}

      <div>
        <Label className="text-[13px] font-medium text-[#303030]">
          Store type
        </Label>
        <div className="mt-1.5">
          <StoreModePicker mode={mode} onChange={onModeChange} />
        </div>
      </div>

      <div>
        <Label
          htmlFor="store-name"
          className="text-[13px] font-medium text-[#303030]"
        >
          Store name
        </Label>
        <Input
          id="store-name"
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
          placeholder="Grace Church spring gear"
          className={cn(fieldClassName, "mt-1.5")}
          autoFocus
        />
      </div>
      <div>
        <Label
          htmlFor="store-headline"
          className="text-[13px] font-medium text-[#303030]"
        >
          Headline
        </Label>
        <Input
          id="store-headline"
          value={headline}
          onChange={(event) => onHeadlineChange(event.target.value)}
          placeholder="Order your team apparel"
          className={cn(fieldClassName, "mt-1.5")}
        />
      </div>
      <div>
        <Label
          htmlFor="store-description"
          className="text-[13px] font-medium text-[#303030]"
        >
          Short description
          <span className="ml-1 font-normal text-[#8a8a8a]">Optional</span>
        </Label>
        <Textarea
          id="store-description"
          value={description}
          onChange={(event) => onDescriptionChange(event.target.value)}
          placeholder="Dates, sizing notes, or how fulfillment works."
          className="mt-1.5 min-h-[96px] rounded-lg border-[#e3e3e3] bg-white text-[13px] text-[#303030] shadow-none focus-visible:border-brand-primary/40 focus-visible:ring-2 focus-visible:ring-brand-primary/15"
        />
      </div>
    </div>
  );
}

function ThemeStep({
  presetId,
  onSelect,
}: {
  presetId: string;
  onSelect: (presetId: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {CLIENT_STORE_THEME_PRESETS.map((preset) => {
        const selected = preset.id === presetId;
        return (
          <button
            key={preset.id}
            type="button"
            onClick={() => onSelect(preset.id)}
            className={cn(
              "overflow-hidden rounded-xl border bg-white text-left transition-colors",
              selected
                ? "border-[#303030] ring-2 ring-[#303030]"
                : "border-[#e3e3e3] hover:border-[#c9cccf]"
            )}
          >
            <div className="relative aspect-[16/10] overflow-hidden bg-[#f3f3f4]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={preset.previewImage}
                alt=""
                className="size-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
              {selected ? (
                <span className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full bg-white text-[#303030]">
                  <Check className="size-3" strokeWidth={3} />
                </span>
              ) : null}
              <p className="absolute bottom-2 left-2.5 right-2 truncate text-[13px] font-semibold text-white">
                {preset.name}
              </p>
            </div>
            <p className="px-2.5 py-2 text-[12px] leading-snug text-[#616161]">
              {preset.description}
            </p>
          </button>
        );
      })}
    </div>
  );
}
