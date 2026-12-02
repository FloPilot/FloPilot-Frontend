"use client";

import { Check } from "lucide-react";
import { dashboardCardClass, dashboardControlClass } from "@/lib/dashboard-styles";
import {
  STORE_THEME_FONT_OPTIONS,
  themeDesignStyle,
} from "@/lib/client-store-theme";
import type { ClientStoreThemePreset } from "@/lib/client-store-theme-presets";
import { storeThemeFontClassName } from "@/lib/store-theme-fonts";
import { cn } from "@/lib/utils";

function fontLabel(value: string): string {
  return (
    STORE_THEME_FONT_OPTIONS.find((option) => option.value === value)?.label ||
    "Sans"
  );
}

function buttonRadius(radius: ClientStoreThemePreset["design"]["buttonRadius"]) {
  if (radius === "pill") return "999px";
  if (radius === "square") return "0px";
  return "8px";
}

export function StoreThemePresetCard({
  preset,
  active,
  onUse,
}: {
  preset: ClientStoreThemePreset;
  active: boolean;
  onUse: () => void;
}) {
  const dark = preset.preview.tone === "dark";
  const accent = preset.swatches[2];
  const headingFont =
    preset.design.headingFont === preset.design.bodyFont
      ? fontLabel(preset.design.headingFont)
      : `${fontLabel(preset.design.headingFont)} headings`;

  return (
    <article
      className={cn(
        dashboardCardClass,
        "flex h-full flex-col",
        active && "ring-2 ring-[#303030]"
      )}
    >
      <div
        className={cn(
          "relative aspect-[16/10] overflow-hidden border-b border-[#ebebeb]",
          storeThemeFontClassName
        )}
        style={{
          background: preset.pageBackgroundColor,
          ...themeDesignStyle(preset.design),
        }}
      >
        <div className="flex h-full flex-col">
        <div className="flex h-7 shrink-0 items-center justify-between bg-white/95 px-3">
          <span className="text-[10px] font-semibold tracking-tight text-[#303030]">
            Store
          </span>
          <span className="flex gap-2 text-[9px] text-[#8a8a8a]">
            <span>Home</span>
            <span>Shop</span>
          </span>
        </div>
        <div className="relative min-h-0 flex-[1.35] overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={preset.previewImage}
            alt=""
            className="absolute inset-0 size-full object-cover"
          />
          <div
            className="absolute inset-0"
            style={{
              background: dark
                ? "linear-gradient(to top, rgba(10,10,12,0.82) 0%, rgba(10,10,12,0.45) 42%, rgba(10,10,12,0.12) 100%)"
                : "linear-gradient(to top, rgba(255,252,248,0.94) 0%, rgba(255,252,248,0.72) 46%, rgba(255,252,248,0.15) 100%)",
            }}
          />
          <div
            className={cn(
              "relative flex h-full flex-col justify-end px-3.5 pb-3",
              preset.preview.align === "center"
                ? "items-center text-center"
                : "items-start text-left"
            )}
            style={{ color: dark ? "#f7f7f7" : "#1c1917" }}
          >
            {preset.preview.eyebrow ? (
              <p className="text-[9px] font-medium uppercase tracking-[0.16em] opacity-70">
                {preset.preview.eyebrow}
              </p>
            ) : null}
            <h3
              className="mt-1 text-[18px] font-semibold leading-none tracking-tight"
              style={{ fontFamily: "var(--store-heading-font)" }}
            >
              {preset.preview.heading}
            </h3>
            <span
              className="mt-2 inline-flex h-6 w-fit items-center px-2.5 text-[10px] font-semibold"
              style={{
                borderRadius: buttonRadius(preset.design.buttonRadius),
                background: dark ? "#ffffff" : accent,
                color: dark ? "#1a1a1a" : "#ffffff",
              }}
            >
              {preset.preview.button}
            </span>
          </div>
        </div>
        <div
          className="grid min-h-0 flex-[0.78] shrink-0 grid-cols-3 gap-2 px-3 py-2"
          style={{ background: preset.pageBackgroundColor }}
        >
          {preset.preview.products.map((label) => (
            <div key={label} className="flex min-w-0 flex-col">
              <div
                className="min-h-0 flex-1 bg-white"
                style={{
                  borderRadius: "var(--store-card-radius, 12px)",
                  background: "#ffffff",
                  boxShadow:
                    preset.design.cardRadius === "square"
                      ? "none"
                      : "0 4px 12px rgba(26,26,26,0.06)",
                }}
              />
              <p className="mt-1 shrink-0 truncate text-[10px] font-medium text-[#303030]">
                {label}
              </p>
            </div>
          ))}
        </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-[14px] font-semibold tracking-tight text-[#303030]">
              {preset.name}
            </h3>
            <p className="mt-1 text-[12px] leading-relaxed text-[#8a8a8a]">
              {preset.description}
            </p>
          </div>
          {active ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#f1f1f1] px-2 py-1 text-[11px] font-medium text-[#303030]">
              <Check className="size-3" />
              In use
            </span>
          ) : null}
        </div>
        <div className="mt-3 flex items-center gap-1.5">
          {preset.swatches.map((swatch) => (
            <span
              key={swatch}
              className="size-3.5 rounded-full border border-black/10"
              style={{ background: swatch }}
            />
          ))}
          <span className="ml-1 text-[11px] text-[#8a8a8a]">{headingFont}</span>
        </div>
        <div className="mt-4">
          <button
            type="button"
            className={cn(
              dashboardControlClass,
              "h-8 px-2.5",
              active &&
                "cursor-default bg-[#fafafa] text-[#8a8a8a] hover:bg-[#fafafa]"
            )}
            onClick={onUse}
            disabled={active}
          >
            {active ? "Current theme" : "Use theme"}
          </button>
        </div>
      </div>
    </article>
  );
}
