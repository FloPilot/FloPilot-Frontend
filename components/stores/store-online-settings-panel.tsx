"use client";

import type { ReactNode } from "react";
import { StoreNavigationPanel } from "@/components/stores/store-navigation-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ClientStoreTheme } from "@/lib/client-store-theme";
import type { ClientStoreShippingMode } from "@/lib/client-stores";
import {
  dashboardCardClass,
  dashboardControlClass,
} from "@/lib/dashboard-styles";
import { cn } from "@/lib/utils";
import {
  ImagePlus,
  KeyRound,
  Loader2,
  Mail,
  MapPin,
  Package,
  Phone,
  Truck,
  Trash2,
  Upload,
  Users,
} from "lucide-react";

function PreferenceToggle({
  on,
  onChange,
  disabled,
}: {
  on: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={cn(
        "relative h-6 w-10 shrink-0 rounded-full transition-colors disabled:opacity-50",
        on ? "bg-[#303030]" : "bg-[#d4d4d4]"
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-sm transition-transform",
          on && "translate-x-4"
        )}
      />
    </button>
  );
}

function PreferenceRow({
  icon: Icon,
  title,
  description,
  on,
  onChange,
  children,
}: {
  icon?: typeof KeyRound;
  title: string;
  description?: string;
  on: boolean;
  onChange: (next: boolean) => void;
  children?: ReactNode;
}) {
  return (
    <div className="border-b border-[#ebebeb] last:border-b-0">
      <div className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
        {Icon ? (
          <Icon className="mt-0.5 size-4 shrink-0 text-[#616161]" strokeWidth={1.75} />
        ) : null}
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium text-[#303030]">{title}</p>
          {description ? (
            <p className="mt-0.5 text-[12px] leading-relaxed text-[#8a8a8a]">
              {description}
            </p>
          ) : null}
        </div>
        <PreferenceToggle on={on} onChange={onChange} />
      </div>
      {on && children ? (
        <div className="border-t border-[#f1f1f1] bg-[#fafafa] px-4 py-3 sm:px-5">
          {children}
        </div>
      ) : null}
    </div>
  );
}

export function StoreOnlineSettingsPanel({
  theme,
  storeName,
  logoUrl,
  shareTitle,
  shareDescription,
  shareImageUrl,
  uploadingShareImage,
  privateMode,
  hasPassword,
  password,
  collectEmail,
  collectPhone,
  shippingMode,
  requireEmployeeAccess,
  onThemeChange,
  onShareTitleChange,
  onShareDescriptionChange,
  onShareImageChange,
  onUploadShareImage,
  onClearShareImage,
  onPrivateModeChange,
  onPasswordChange,
  onCollectEmailChange,
  onCollectPhoneChange,
  onShippingModeChange,
  onRequireEmployeeAccessChange,
}: {
  theme: ClientStoreTheme;
  storeName: string;
  logoUrl?: string;
  shareTitle: string;
  shareDescription: string;
  shareImageUrl: string;
  uploadingShareImage: boolean;
  privateMode: boolean;
  hasPassword: boolean;
  password: string;
  collectEmail: boolean;
  collectPhone: boolean;
  shippingMode: ClientStoreShippingMode;
  requireEmployeeAccess: boolean;
  onThemeChange: (theme: ClientStoreTheme) => void;
  onShareTitleChange: (value: string) => void;
  onShareDescriptionChange: (value: string) => void;
  onShareImageChange: (value: string) => void;
  onUploadShareImage: (file: File | null) => void;
  onClearShareImage: () => void;
  onPrivateModeChange: (value: boolean) => void;
  onPasswordChange: (value: string) => void;
  onCollectEmailChange: (value: boolean) => void;
  onCollectPhoneChange: (value: boolean) => void;
  onShippingModeChange: (value: ClientStoreShippingMode) => void;
  onRequireEmployeeAccessChange: (value: boolean) => void;
}) {
  const previewTitle =
    (shareTitle || "").trim() || storeName || "Client store";
  const previewDescription =
    (shareDescription || "").trim() ||
    "Order branded apparel from your print shop.";
  const previewImage = shareImageUrl || logoUrl;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[22px] font-semibold tracking-tight text-[#303030]">
          Preferences
        </h2>
        <p className="mt-1 max-w-3xl text-[13px] text-[#8a8a8a]">
          Access, sharing, and checkout for this Online Store. Colors, type, and
          layout stay in the theme editor.
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="space-y-2">
          <h3 className="px-0.5 text-[13px] font-semibold text-[#303030]">
            Store access
          </h3>
          <div className={cn(dashboardCardClass, "overflow-hidden p-0")}>
            <PreferenceRow
              icon={KeyRound}
              title="Private mode"
              description="Show a landing page that requires a password before shoppers can enter the store."
              on={privateMode}
              onChange={onPrivateModeChange}
            >
              <div>
                <Label className="text-[12px] text-[#616161]">Password</Label>
                <Input
                  type="password"
                  value={password}
                  onChange={(event) => onPasswordChange(event.target.value)}
                  placeholder={
                    hasPassword
                      ? "Leave blank to keep the current password"
                      : "Choose a store password"
                  }
                  className="mt-1.5 h-9 border-[#e3e3e3] bg-white text-[13px]"
                />
                <p className="mt-1.5 text-[12px] text-[#8a8a8a]">
                  {hasPassword && !password.trim()
                    ? "A password is already set. Enter a new one only if you want to replace it."
                    : "Share this password with the people who should shop the store."}
                </p>
              </div>
            </PreferenceRow>
            <PreferenceRow
              icon={Users}
              title="Require employee access code"
              description="Lock the catalog until a valid employee code is entered. Useful for gift and credit programs."
              on={requireEmployeeAccess}
              onChange={onRequireEmployeeAccessChange}
            />
          </div>
        </section>

        <section className="space-y-2">
          <h3 className="px-0.5 text-[13px] font-semibold text-[#303030]">
            Checkout details
          </h3>
          <div className={cn(dashboardCardClass, "overflow-hidden p-0")}>
            <PreferenceRow
              icon={Mail}
              title="Collect email"
              description="Ask shoppers for an email when they submit an order."
              on={collectEmail}
              onChange={onCollectEmailChange}
            />
            <PreferenceRow
              icon={Phone}
              title="Collect phone"
              description="Ask shoppers for a phone number at checkout."
              on={collectPhone}
              onChange={onCollectPhoneChange}
            />
          </div>
        </section>
      </div>

      <section className="space-y-2">
        <div>
          <h3 className="px-0.5 text-[13px] font-semibold text-[#303030]">
            Fulfillment shipping
          </h3>
          <p className="mt-0.5 px-0.5 text-[12px] leading-relaxed text-[#8a8a8a]">
            Controls whether checkout asks shoppers for a ship-to address.
          </p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {(
            [
              {
                value: "direct_to_customer" as const,
                icon: Truck,
                title: "Direct to customer",
                body: "Each shopper enters a shipping address. Best when you ship individual orders.",
              },
              {
                value: "bulk_ship_pickup" as const,
                icon: Package,
                title: "Bulk ship / pickup",
                body: "No address at checkout. You fulfill to a pickup point or bulk delivery for the client.",
              },
            ] as const
          ).map((option) => {
            const active = shippingMode === option.value;
            const Icon = option.icon;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onShippingModeChange(option.value)}
                className={cn(
                  "rounded-xl border px-3.5 py-3 text-left transition-colors",
                  active
                    ? "border-brand-primary/40 bg-[#f4f7ff]"
                    : "border-[#e3e3e3] bg-white hover:border-[#c9cccf]"
                )}
              >
                <p className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#303030]">
                  <Icon className="size-3.5 text-[#616161]" />
                  {option.title}
                </p>
                <p className="mt-1 text-[12px] leading-relaxed text-[#8a8a8a]">
                  {option.body}
                </p>
              </button>
            );
          })}
        </div>
        {shippingMode === "direct_to_customer" ? (
          <p className="inline-flex items-start gap-1.5 px-0.5 text-[12px] text-[#616161]">
            <MapPin className="mt-0.5 size-3.5 shrink-0" />
            Checkout will require street, city, state, and ZIP.
          </p>
        ) : null}
      </section>

      <section className="space-y-2">
        <div>
          <h3 className="px-0.5 text-[13px] font-semibold text-[#303030]">
            Social sharing image and SEO
          </h3>
          <p className="mt-0.5 px-0.5 text-[12px] leading-relaxed text-[#8a8a8a]">
            What people see when this store link is shared in texts, Slack,
            email, or social apps.
          </p>
        </div>
        <div className={cn(dashboardCardClass, "p-4 sm:p-5")}>
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,360px)] lg:items-start">
            <div className="space-y-4">
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <Label className="text-[12px] text-[#616161]">
                    Home page title
                  </Label>
                  <span className="text-[11px] tabular-nums text-[#8a8a8a]">
                    {(shareTitle || "").length}/70
                  </span>
                </div>
                <Input
                  value={shareTitle || ""}
                  onChange={(event) =>
                    onShareTitleChange(event.target.value.slice(0, 70))
                  }
                  placeholder={storeName || "Your store name"}
                  className="mt-1.5 h-9 border-[#e3e3e3] text-[13px]"
                  maxLength={70}
                />
              </div>
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <Label className="text-[12px] text-[#616161]">
                    Meta description
                  </Label>
                  <span className="text-[11px] tabular-nums text-[#8a8a8a]">
                    {(shareDescription || "").length}/160
                  </span>
                </div>
                <Textarea
                  value={shareDescription || ""}
                  onChange={(event) =>
                    onShareDescriptionChange(event.target.value.slice(0, 160))
                  }
                  placeholder="Review the apparel options and pick your sizes."
                  className="mt-1.5 min-h-[104px] border-[#e3e3e3] text-[13px]"
                  maxLength={160}
                />
              </div>
              <div>
                <Label className="text-[12px] text-[#616161]">
                  Social sharing image
                </Label>
                <div className="mt-1.5 flex flex-wrap items-center gap-3">
                  <div className="flex h-20 w-[152px] items-center justify-center overflow-hidden rounded-lg border border-[#e3e3e3] bg-[#fafafa]">
                    {uploadingShareImage ? (
                      <Loader2 className="size-4 animate-spin text-[#8a8a8a]" />
                    ) : shareImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={shareImageUrl}
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : (
                      <ImagePlus className="size-5 text-[#c0c0c4]" />
                    )}
                  </div>
                  <div className="flex gap-2">
                    <label
                      className={cn(
                        dashboardControlClass,
                        "cursor-pointer justify-center"
                      )}
                    >
                      <Upload className="size-3.5" />
                      Upload
                      <input
                        type="file"
                        accept=".png,.jpg,.jpeg,.webp"
                        className="hidden"
                        onChange={(event) => {
                          onUploadShareImage(event.target.files?.[0] || null);
                          event.target.value = "";
                        }}
                      />
                    </label>
                    {shareImageUrl ? (
                      <Button
                        type="button"
                        variant="ghost"
                        className="h-9 px-2.5 text-[#8a8a8a] hover:text-red-700"
                        onClick={onClearShareImage}
                      >
                        <Trash2 className="size-3.5" />
                        Remove
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>

            <div>
              <p className="mb-2 text-[12px] font-medium text-[#616161]">
                Link preview
              </p>
              <div className="overflow-hidden rounded-xl border border-[#e3e3e3] bg-white shadow-sm">
                {previewImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewImage}
                    alt=""
                    className="aspect-[1.91/1] w-full object-cover"
                  />
                ) : (
                  <div className="flex aspect-[1.91/1] w-full items-center justify-center bg-[#f1f1f2] text-[11px] text-[#8a8a8a]">
                    Preview image
                  </div>
                )}
                <div className="space-y-0.5 px-3.5 py-3">
                  <p className="truncate text-[11px] uppercase tracking-wide text-[#8a8a8a]">
                    flopilot.io
                  </p>
                  <p className="truncate text-[14px] font-semibold text-[#121a2e]">
                    {previewTitle}
                  </p>
                  <p className="line-clamp-2 text-[13px] leading-relaxed text-[#616161]">
                    {previewDescription}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section>
        <StoreNavigationPanel
          theme={theme}
          storeName={storeName}
          logoUrl={logoUrl}
          onThemeChange={onThemeChange}
          onSave={() => undefined}
          saving={false}
          showSave={false}
        />
      </section>
    </div>
  );
}
