"use client";

import { useEffect, useState } from "react";
import { AddressAutocompleteInput } from "@/components/address/address-autocomplete-input";
import { Button } from "@/components/ui/button";
import { CustomerBrandingFields } from "@/components/customers/customer-branding-fields";
import { CustomerWebsiteBrandKit } from "@/components/customers/customer-website-brand-kit";
import type { CustomerAccentKey } from "@/lib/production-customer-colors";
import {
  CUSTOMER_ACCENT_OPTIONS,
  getCustomerAccent,
} from "@/lib/production-customer-colors";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  EMPTY_NEW_CUSTOMER,
  US_STATES,
  validateNewCustomer,
  type NewCustomerInput,
} from "@/lib/customers";
import type { Customer } from "@/types";
import { cn } from "@/lib/utils";

const inputClassName = "h-10 rounded-lg";

function randomAccentKey(): CustomerAccentKey {
  const index = Math.floor(Math.random() * CUSTOMER_ACCENT_OPTIONS.length);
  return CUSTOMER_ACCENT_OPTIONS[index]!.key;
}

function newAccentSeed() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `accent-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function AddCustomerDialog({
  open,
  onOpenChange,
  onCreate,
  title = "Add customer",
  description = "Only a company name is required — add contact and billing details whenever you’re ready.",
  submitLabel = "Add customer",
  initialCompany = "",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (input: NewCustomerInput) => Customer | Promise<Customer>;
  title?: string;
  description?: string;
  submitLabel?: string;
  /** Prefill company when the parent already has a name, such as a search. */
  initialCompany?: string;
}) {
  const [form, setForm] = useState<NewCustomerInput>(EMPTY_NEW_CUSTOMER);
  const [logo, setLogo] = useState<string | null>(null);
  const [accentColorKey, setAccentColorKey] = useState<CustomerAccentKey | null>(
    null
  );
  const [accentSeed, setAccentSeed] = useState(newAccentSeed);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setForm({
        ...EMPTY_NEW_CUSTOMER,
        company: initialCompany.trim(),
      });
      setLogo(null);
      setAccentColorKey(randomAccentKey());
      setAccentSeed(newAccentSeed());
      setError(null);
    }
  }, [open, initialCompany]);

  const updateField = <K extends keyof NewCustomerInput>(
    key: K,
    value: NewCustomerInput[K]
  ) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (error) setError(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const validationError = validateNewCustomer(form);
    if (validationError) {
      setError(validationError);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onCreate({
        ...form,
        ...(logo ? { logoUrl: logo } : {}),
        accentColorKey:
          accentColorKey ?? getCustomerAccent(undefined, accentSeed).key,
      });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create customer");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl rounded-2xl p-0 gap-0 overflow-hidden max-h-[min(90vh,720px)] !flex min-h-0 flex-col">
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogHeader className="px-8 pt-7 pb-5 border-b border-border shrink-0 text-left">
            <DialogTitle className="text-xl font-semibold text-brand-ink">
              {title}
            </DialogTitle>
            <DialogDescription className="text-sm leading-relaxed">
              {description}
            </DialogDescription>
          </DialogHeader>

          <div className="overflow-y-auto flex-1 px-8 py-6 space-y-5">
            <p className="text-xs text-brand-muted">
              <span className="font-medium text-brand-ink">*</span> Required —
              everything else is optional for now.
            </p>

            <FormSection title="Brand identity" optional>
              <div className="space-y-4">
                <CustomerWebsiteBrandKit
                  id="customer-website"
                  website={form.website ?? ""}
                  brandKit={form.brandKit}
                  onWebsiteChange={(value) => updateField("website", value)}
                  onBrandKitChange={(kit) => updateField("brandKit", kit)}
                  onPickLogo={setLogo}
                  onPickAccent={(key) =>
                    setAccentColorKey(key as CustomerAccentKey)
                  }
                />
                <CustomerBrandingFields
                  company={form.company}
                  logo={logo}
                  onLogoChange={setLogo}
                  accentColorKey={accentColorKey}
                  onAccentColorKeyChange={setAccentColorKey}
                  accentFallbackKey={accentSeed}
                  accentHint="Used on production boards and customer lists. A random color is picked when you open this form — it stays put while you type."
                  onError={setError}
                />
              </div>
            </FormSection>

            <FormSection title="Account">
              <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                <Field
                  label="Company"
                  htmlFor="customer-company"
                  required
                  className="sm:col-span-2"
                >
                  <Input
                    id="customer-company"
                    value={form.company}
                    onChange={(event) =>
                      updateField("company", event.target.value)
                    }
                    className={inputClassName}
                    autoFocus
                  />
                </Field>
                <Field label="First name" htmlFor="customer-first-name" optional>
                  <Input
                    id="customer-first-name"
                    value={form.firstName}
                    onChange={(event) =>
                      updateField("firstName", event.target.value)
                    }
                    className={inputClassName}
                  />
                </Field>
                <Field label="Last name" htmlFor="customer-last-name" optional>
                  <Input
                    id="customer-last-name"
                    value={form.lastName}
                    onChange={(event) =>
                      updateField("lastName", event.target.value)
                    }
                    className={inputClassName}
                  />
                </Field>
              </div>
            </FormSection>

            <FormSection title="Contact" optional>
              <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                <Field label="Email" htmlFor="customer-email" optional>
                  <Input
                    id="customer-email"
                    type="email"
                    value={form.email}
                    onChange={(event) =>
                      updateField("email", event.target.value)
                    }
                    className={inputClassName}
                  />
                </Field>
                <Field label="Phone" htmlFor="customer-phone" optional>
                  <Input
                    id="customer-phone"
                    type="tel"
                    value={form.phone}
                    onChange={(event) =>
                      updateField("phone", event.target.value)
                    }
                    className={inputClassName}
                  />
                </Field>
              </div>
            </FormSection>

            <FormSection title="Billing address" optional>
              <div className="grid gap-y-4">
                <Field label="Address" htmlFor="customer-address-line1" optional>
                  <AddressAutocompleteInput
                    id="customer-address-line1"
                    value={form.addressLine1}
                    onChange={(next) => updateField("addressLine1", next)}
                    onAddressSelect={(address) => {
                      setForm((current) => ({
                        ...current,
                        addressLine1: address.line1,
                        addressLine2: address.line2 || current.addressLine2 || "",
                        city: address.city,
                        state: address.state,
                        postalCode: address.postalCode,
                      }));
                      if (error) setError(null);
                    }}
                    className={inputClassName}
                  />
                </Field>
                <Field
                  label="Apartment, suite, etc"
                  htmlFor="customer-address-line2"
                  optional
                >
                  <Input
                    id="customer-address-line2"
                    value={form.addressLine2 ?? ""}
                    onChange={(event) =>
                      updateField("addressLine2", event.target.value)
                    }
                    className={inputClassName}
                  />
                </Field>
                <div className="grid gap-x-4 gap-y-4 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,0.9fr)]">
                  <Field label="City" htmlFor="customer-city" optional>
                    <Input
                      id="customer-city"
                      value={form.city}
                      onChange={(event) =>
                        updateField("city", event.target.value)
                      }
                      className={inputClassName}
                    />
                  </Field>
                  <Field label="State" optional>
                    <Select
                      value={form.state || null}
                      onValueChange={(value) =>
                        updateField("state", value ?? "")
                      }
                    >
                      <SelectTrigger className={cn(inputClassName, "w-full")}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {US_STATES.map((state) => (
                          <SelectItem key={state.value} value={state.value}>
                            {state.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="ZIP code" htmlFor="customer-postal" optional>
                    <Input
                      id="customer-postal"
                      value={form.postalCode}
                      onChange={(event) =>
                        updateField("postalCode", event.target.value)
                      }
                      className={inputClassName}
                    />
                  </Field>
                </div>
              </div>
            </FormSection>

            <FormSection title="Internal notes" optional>
              <Textarea
                id="customer-notes"
                value={form.notes ?? ""}
                onChange={(event) => updateField("notes", event.target.value)}
                rows={3}
                className="rounded-lg resize-none min-h-[88px]"
              />
            </FormSection>

            {error && (
              <p className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
                {error}
              </p>
            )}
          </div>

          <div className="shrink-0 border-t border-border px-8 py-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end bg-muted/15">
            <Button
              type="button"
              variant="ghost"
              className="rounded-full"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="rounded-full min-w-[132px]"
              disabled={submitting}
            >
              {submitting ? "Saving…" : submitLabel}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function FormSection({
  title,
  optional,
  children,
}: {
  title: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-wide text-brand-muted">
          {title}
        </h3>
        {optional && (
          <span className="text-[11px] text-brand-muted/80">Optional</span>
        )}
      </div>
      {children}
    </section>
  );
}

function Field({
  label,
  htmlFor,
  required,
  optional,
  className,
  children,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  optional?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <Label htmlFor={htmlFor} className="text-sm text-brand-ink">
        {label}
        {required ? (
          <span className="ml-0.5 text-brand-ink" aria-hidden>
            *
          </span>
        ) : null}
        {optional && (
          <span className="ml-1 font-normal text-brand-muted">(optional)</span>
        )}
      </Label>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}
