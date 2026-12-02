"use client";

import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import { DesignStudioEditImageDialog } from "@/components/design-studio/design-studio-edit-image-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  STORE_THEME_FONT_OPTIONS,
  type StoreThemeDesign,
} from "@/lib/client-store-theme";
import { dashboardControlClass } from "@/lib/dashboard-styles";
import {
  CUSTOMER_ACCENT_OPTIONS,
  getCustomerAccent,
  type CustomerAccentKey,
} from "@/lib/production-customer-colors";
import { cn } from "@/lib/utils";

const logoCheckerboardStyle = {
  backgroundColor: "#fafafa",
  backgroundImage:
    "linear-gradient(45deg, #ebebeb 25%, transparent 25%), linear-gradient(-45deg, #ebebeb 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ebebeb 75%), linear-gradient(-45deg, transparent 75%, #ebebeb 75%)",
  backgroundSize: "12px 12px",
  backgroundPosition: "0 0, 0 6px, 6px -6px, -6px 0",
} as const;

export type ThemeSettingId =
  | "logo"
  | "colors"
  | "typography"
  | "layout"
  | "animations"
  | "buttons"
  | "variant-pills"
  | "inputs"
  | "product-cards"
  | "collection-cards"
  | "blog-cards"
  | "content-containers"
  | "media"
  | "popups"
  | "drawers"
  | "badges"
  | "brand"
  | "social"
  | "search"
  | "currency"
  | "cart";

const THEME_SETTINGS: { id: ThemeSettingId; label: string }[] = [
  { id: "logo", label: "Logo" },
  { id: "colors", label: "Colors" },
  { id: "typography", label: "Typography" },
  { id: "layout", label: "Layout" },
  { id: "animations", label: "Animations" },
  { id: "buttons", label: "Buttons" },
  { id: "variant-pills", label: "Variant pills" },
  { id: "inputs", label: "Inputs" },
  { id: "product-cards", label: "Product cards" },
  { id: "collection-cards", label: "Collection cards" },
  { id: "blog-cards", label: "Blog cards" },
  { id: "content-containers", label: "Content containers" },
  { id: "media", label: "Media" },
  { id: "popups", label: "Dropdowns and pop-ups" },
  { id: "drawers", label: "Drawers" },
  { id: "badges", label: "Badges" },
  { id: "brand", label: "Brand information" },
  { id: "social", label: "Social media" },
  { id: "search", label: "Search behavior" },
  { id: "currency", label: "Currency format" },
  { id: "cart", label: "Cart & checkout" },
];

const PAGE_BACKGROUND_PRESETS = [
  "#ffffff",
  "#fafafa",
  "#f6f6f7",
  "#f3f1ec",
  "#eef3f8",
  "#111111",
];

function settingLabel(id: ThemeSettingId): string {
  return THEME_SETTINGS.find((entry) => entry.id === id)?.label || "Theme settings";
}

function ChoiceField<T extends string>({
  label,
  hint,
  value,
  options,
  onChange,
  layout = "segmented",
}: {
  label: string;
  hint?: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  layout?: "segmented" | "grid";
}) {
  return (
    <div>
      <p className="text-[12px] font-medium text-[#303030]">{label}</p>
      {hint ? (
        <p className="mt-1 text-[12px] leading-relaxed text-[#8a8a8a]">{hint}</p>
      ) : null}
      <div
        className={cn(
          "mt-2 gap-0.5 rounded-lg border border-[#e3e3e3] p-0.5",
          layout === "grid" ? "grid grid-cols-3" : "flex"
        )}
      >
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onChange(option.value)}
              className={cn(
                "h-8 rounded-md px-1 text-[12px] font-medium",
                layout === "segmented" && "flex-1",
                selected
                  ? "bg-[#f1f1f1] text-[#303030]"
                  : "text-[#616161] hover:text-[#303030]"
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ThemeAccentSwatches({
  value,
  onChange,
  customerId,
  fallbackKey = "",
}: {
  value?: CustomerAccentKey | null;
  onChange: (value: CustomerAccentKey | null) => void;
  customerId?: string;
  fallbackKey?: string;
}) {
  const auto = getCustomerAccent(customerId, fallbackKey);
  const selected = CUSTOMER_ACCENT_OPTIONS.find((accent) => accent.key === value);

  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          title={`Auto · ${auto.label}`}
          aria-label={`Auto, ${auto.label}`}
          aria-pressed={value == null}
          onClick={() => onChange(null)}
          className={cn(
            "size-7 rounded-md border",
            value == null
              ? "ring-2 ring-brand-primary/40"
              : "border-[#e3e3e3]"
          )}
          style={{ background: auto.hex }}
        />
        {CUSTOMER_ACCENT_OPTIONS.map((accent) => {
          const active = value === accent.key;
          return (
            <button
              key={accent.key}
              type="button"
              title={accent.label}
              aria-label={accent.label}
              aria-pressed={active}
              onClick={() => onChange(accent.key)}
              className={cn(
                "size-7 rounded-md border",
                active ? "ring-2 ring-brand-primary/40" : "border-[#e3e3e3]"
              )}
              style={{ background: accent.hex }}
            />
          );
        })}
      </div>
      <p className="mt-2 text-[12px] text-[#8a8a8a]">
        {selected ? selected.label : `Auto · ${auto.label}`}
      </p>
    </div>
  );
}

function Note({ children }: { children: string }) {
  return (
    <p className="text-[12px] leading-relaxed text-[#8a8a8a]">{children}</p>
  );
}

export function ThemeSettingsPanel({
  activeId,
  onOpen,
  onBack,
  design,
  onDesignChange,
  accentColorKey,
  onAccentChange,
  pageBackgroundColor,
  onPageBackgroundColorChange,
  headline,
  description,
  onHeadlineChange,
  onDescriptionChange,
  logoUrl,
  logoOriginalUrl,
  uploadingLogo,
  onUploadLogo,
  onClearLogo,
  onLogoUrlChange,
  customerId,
  storeName,
}: {
  activeId: ThemeSettingId | null;
  onOpen: (id: ThemeSettingId) => void;
  onBack: () => void;
  design: StoreThemeDesign;
  onDesignChange: (patch: Partial<StoreThemeDesign>) => void;
  accentColorKey: CustomerAccentKey | null;
  onAccentChange: (value: CustomerAccentKey | null) => void;
  pageBackgroundColor: string;
  onPageBackgroundColorChange: (value: string) => void;
  headline: string;
  description: string;
  onHeadlineChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  logoUrl?: string;
  logoOriginalUrl?: string;
  uploadingLogo: boolean;
  onUploadLogo: (file: File | null) => void;
  onClearLogo: () => void;
  onLogoUrlChange?: (url: string) => void;
  customerId?: string;
  storeName: string;
}) {
  const [logoEditorOpen, setLogoEditorOpen] = useState(false);

  if (!activeId) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex h-11 shrink-0 items-center border-b border-[#ebebeb] px-4">
          <p className="text-[13px] font-semibold text-[#303030]">
            Theme settings
          </p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {THEME_SETTINGS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => onOpen(entry.id)}
              className="flex h-11 w-full items-center justify-between gap-3 border-b border-[#ebebeb] px-4 text-left text-[13px] text-[#303030] hover:bg-[#f6f6f7]"
            >
              <span className="min-w-0 truncate">{entry.label}</span>
              <ChevronRight className="size-4 shrink-0 text-[#8a8a8a]" />
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <button
        type="button"
        onClick={onBack}
        className="flex h-11 shrink-0 items-center gap-2 border-b border-[#ebebeb] px-3 text-left text-[13px] font-semibold text-[#303030] hover:bg-[#fafafa]"
      >
        <ChevronLeft className="size-3.5" />
        {settingLabel(activeId)}
      </button>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4">
        {activeId === "logo" ? (
          <div>
            <Label className="text-[12px]">Logo</Label>
            <div
              className="mt-2 flex h-24 items-center justify-center overflow-hidden rounded-lg border border-dashed border-[#e3e3e3]"
              style={logoCheckerboardStyle}
            >
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl}
                  alt=""
                  className="max-h-16 max-w-[70%] object-contain"
                />
              ) : (
                <span className="text-[12px] text-[#8a8a8a]">
                  {uploadingLogo ? "Uploading…" : "No logo yet"}
                </span>
              )}
            </div>
            <div className="mt-2 flex gap-2">
              <label
                className={cn(
                  dashboardControlClass,
                  "flex-1 cursor-pointer justify-center"
                )}
              >
                <Upload className="size-3.5" />
                Upload
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp"
                  className="hidden"
                  onChange={(event) => {
                    onUploadLogo(event.target.files?.[0] || null);
                    event.target.value = "";
                  }}
                />
              </label>
              {logoUrl && onLogoUrlChange ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 border-[#e3e3e3] px-2.5 text-[#616161]"
                  onClick={() => setLogoEditorOpen(true)}
                  title="Remove background / edit logo"
                >
                  <Wand2 className="size-3.5" />
                </Button>
              ) : null}
              {logoUrl ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="h-9 px-2.5 text-[12px] text-[#8a8a8a] hover:text-red-700"
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onClearLogo();
                  }}
                >
                  <Trash2 className="size-3.5" />
                  Remove
                </Button>
              ) : null}
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-[#8a8a8a]">
              Shown in the storefront header. Use the wand to remove a white or
              solid background — same tools as Mockup builder.
            </p>
            {logoUrl && onLogoUrlChange ? (
              <DesignStudioEditImageDialog
                open={logoEditorOpen}
                onOpenChange={setLogoEditorOpen}
                originalUrl={logoOriginalUrl || logoUrl}
                workingUrl={logoUrl}
                fileLabel="Store logo"
                onApply={(result) => {
                  onLogoUrlChange(result.cleanUrl);
                  setLogoEditorOpen(false);
                }}
              />
            ) : null}
          </div>
        ) : null}

        {activeId === "colors" ? (
          <>
            <div>
              <Label className="text-[12px]">Accent</Label>
              <p className="mt-1 text-[12px] leading-relaxed text-[#8a8a8a]">
                Buttons, links, and highlights on the live store.
              </p>
              <div className="mt-2">
                <ThemeAccentSwatches
                  value={accentColorKey}
                  onChange={onAccentChange}
                  customerId={customerId}
                  fallbackKey={storeName}
                />
              </div>
            </div>
            <div>
              <Label className="text-[12px]">Page background</Label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {PAGE_BACKGROUND_PRESETS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    title={color}
                    onClick={() => onPageBackgroundColorChange(color)}
                    className={cn(
                      "size-7 rounded-md border",
                      pageBackgroundColor === color
                        ? "ring-2 ring-brand-primary/40"
                        : "border-[#e3e3e3]"
                    )}
                    style={{ background: color }}
                  />
                ))}
              </div>
              <Input
                value={pageBackgroundColor}
                onChange={(event) =>
                  onPageBackgroundColorChange(event.target.value)
                }
                placeholder="#ffffff"
                className="mt-2 h-9 border-[#e3e3e3] text-[12px]"
              />
            </div>
          </>
        ) : null}

        {activeId === "typography" ? (
          <>
            <ChoiceField
              label="Headings"
              hint="Hero titles and section headings."
              value={design.headingFont}
              layout="grid"
              options={STORE_THEME_FONT_OPTIONS}
              onChange={(headingFont) => onDesignChange({ headingFont })}
            />
            <ChoiceField
              label="Body"
              hint="Paragraphs, prices, and product names."
              value={design.bodyFont}
              layout="grid"
              options={STORE_THEME_FONT_OPTIONS}
              onChange={(bodyFont) => onDesignChange({ bodyFont })}
            />
          </>
        ) : null}

        {activeId === "layout" || activeId === "content-containers" ? (
          <ChoiceField
            label="Content width"
            hint="How wide the store preview sits on desktop."
            value={design.contentWidth}
            options={[
              { value: "narrow", label: "Narrow" },
              { value: "standard", label: "Standard" },
              { value: "wide", label: "Wide" },
            ]}
            onChange={(contentWidth) => onDesignChange({ contentWidth })}
          />
        ) : null}

        {activeId === "animations" ? (
          <ChoiceField
            label="Motion"
            hint="Hover fades on product images and other transitions."
            value={design.motion}
            options={[
              { value: "full", label: "On" },
              { value: "reduced", label: "Reduced" },
            ]}
            onChange={(motion) => onDesignChange({ motion })}
          />
        ) : null}

        {activeId === "buttons" ? (
          <ChoiceField
            label="Corner radius"
            hint="Add to cart, hero, and other buttons."
            value={design.buttonRadius}
            options={[
              { value: "square", label: "Square" },
              { value: "rounded", label: "Rounded" },
              { value: "pill", label: "Pill" },
            ]}
            onChange={(buttonRadius) => onDesignChange({ buttonRadius })}
          />
        ) : null}

        {activeId === "variant-pills" ? (
          <ChoiceField
            label="Corner radius"
            hint="Color and size options on the product page."
            value={design.pillRadius}
            options={[
              { value: "square", label: "Square" },
              { value: "rounded", label: "Rounded" },
              { value: "pill", label: "Pill" },
            ]}
            onChange={(pillRadius) => onDesignChange({ pillRadius })}
          />
        ) : null}

        {activeId === "inputs" ? (
          <ChoiceField
            label="Corner radius"
            hint="Text fields shoppers type into."
            value={design.inputRadius}
            options={[
              { value: "square", label: "Square" },
              { value: "rounded", label: "Rounded" },
              { value: "pill", label: "Pill" },
            ]}
            onChange={(inputRadius) => onDesignChange({ inputRadius })}
          />
        ) : null}

        {activeId === "product-cards" ||
        activeId === "collection-cards" ||
        activeId === "media" ? (
          <ChoiceField
            label="Corner radius"
            hint={
              activeId === "collection-cards"
                ? "Collection tiles use the same corners as product images."
                : activeId === "media"
                  ? "Product and collection images."
                  : "The image on each product card."
            }
            value={design.cardRadius}
            options={[
              { value: "square", label: "Square" },
              { value: "rounded", label: "Rounded" },
              { value: "large", label: "Large" },
            ]}
            onChange={(cardRadius) => onDesignChange({ cardRadius })}
          />
        ) : null}

        {activeId === "blog-cards" ? (
          <Note>
            This theme does not include a blog. Product and collection cards
            use the card corner setting.
          </Note>
        ) : null}

        {activeId === "popups" ? (
          <Note>
            Menus use the same type and accent as the rest of the store. Header
            links are edited under Online Store, then Settings.
          </Note>
        ) : null}

        {activeId === "drawers" ? (
          <Note>
            The cart drawer uses the accent color and the button corners from
            this theme.
          </Note>
        ) : null}

        {activeId === "badges" ? (
          <Note>Highlights and badges use the accent color from Colors.</Note>
        ) : null}

        {activeId === "brand" ? (
          <>
            <div>
              <Label className="text-[12px]">Headline</Label>
              <Input
                value={headline}
                onChange={(event) => onHeadlineChange(event.target.value)}
                className="mt-1.5 h-9 border-[#e3e3e3] text-[13px]"
              />
            </div>
            <div>
              <Label className="text-[12px]">Description</Label>
              <Textarea
                value={description}
                onChange={(event) => onDescriptionChange(event.target.value)}
                className="mt-1.5 min-h-[88px] border-[#e3e3e3] text-[13px]"
              />
            </div>
          </>
        ) : null}

        {activeId === "social" ? (
          <Note>
            Social links are not part of this theme. Store name and description
            live under Brand information.
          </Note>
        ) : null}

        {activeId === "search" ? (
          <Note>
            Header links are edited under Online Store, then Settings. Search
            stays with that menu.
          </Note>
        ) : null}

        {activeId === "currency" ? (
          <Note>Prices use the amounts already set on each product.</Note>
        ) : null}

        {activeId === "cart" ? (
          <>
            <Note>
              Cart drawer and the full-page checkout use your accent color and
              button corners. Copy below appears on the checkout page.
            </Note>
            <div>
              <Label className="text-[12px]">Checkout heading</Label>
              <Input
                value={design.checkout.heading}
                onChange={(event) =>
                  onDesignChange({
                    checkout: {
                      ...design.checkout,
                      heading: event.target.value,
                    },
                  })
                }
                className="mt-1.5 h-9 border-[#e3e3e3] text-[13px]"
                placeholder="Almost there"
              />
            </div>
            <div>
              <Label className="text-[12px]">Checkout subheading</Label>
              <Textarea
                value={design.checkout.subheading}
                onChange={(event) =>
                  onDesignChange({
                    checkout: {
                      ...design.checkout,
                      subheading: event.target.value,
                    },
                  })
                }
                className="mt-1.5 min-h-[72px] border-[#e3e3e3] text-[13px]"
              />
            </div>
            <div>
              <Label className="text-[12px]">Pay button label (optional)</Label>
              <Input
                value={design.checkout.payButtonLabel}
                onChange={(event) =>
                  onDesignChange({
                    checkout: {
                      ...design.checkout,
                      payButtonLabel: event.target.value,
                    },
                  })
                }
                className="mt-1.5 h-9 border-[#e3e3e3] text-[13px]"
                placeholder="Leave blank for Pay $…"
              />
            </div>
            <ChoiceField
              label="Order instructions on checkout"
              hint="Shows the note from Online Store → Preferences."
              value={design.checkout.showOrderInstructions ? "show" : "hide"}
              options={[
                { value: "show", label: "Show" },
                { value: "hide", label: "Hide" },
              ]}
              onChange={(value) =>
                onDesignChange({
                  checkout: {
                    ...design.checkout,
                    showOrderInstructions: value === "show",
                  },
                })
              }
            />
            <ChoiceField
              label="Secure badge"
              value={design.checkout.showSecureBadge ? "show" : "hide"}
              options={[
                { value: "show", label: "Show" },
                { value: "hide", label: "Hide" },
              ]}
              onChange={(value) =>
                onDesignChange({
                  checkout: {
                    ...design.checkout,
                    showSecureBadge: value === "show",
                  },
                })
              }
            />
          </>
        ) : null}
      </div>
    </div>
  );
}
