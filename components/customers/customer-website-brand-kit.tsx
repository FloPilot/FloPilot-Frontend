"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  nearestAccentKey,
  websiteHostLabel,
  type CustomerBrandKit,
} from "@/lib/brand-kit";
import { dashboardControlClass } from "@/lib/dashboard-styles";
import { cn } from "@/lib/utils";

export function CustomerWebsiteBrandKit({
  id,
  website,
  brandKit,
  onWebsiteChange,
  onBrandKitChange,
  onPickLogo,
  onPickAccent,
  className,
}: {
  id: string;
  website: string;
  brandKit?: CustomerBrandKit | null;
  onWebsiteChange: (value: string) => void;
  onBrandKitChange: (kit: CustomerBrandKit | null) => void;
  onPickLogo: (url: string) => void;
  onPickAccent: (accentKey: string) => void;
  className?: string;
}) {
  const [pulling, setPulling] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [selectedLogo, setSelectedLogo] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);

  const pull = async () => {
    const target = website.trim();
    if (!target) {
      setMessage("Enter a website address first.");
      return;
    }
    setPulling(true);
    setMessage(null);
    try {
      const response = await fetch("/api/brand-kit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: target }),
      });
      const payload = (await response.json()) as {
        brandKit?: CustomerBrandKit;
        error?: string;
      };
      if (!response.ok || !payload.brandKit) {
        onBrandKitChange(null);
        setMessage(payload.error || "Could not read that website.");
        return;
      }
      const kit = payload.brandKit;
      onWebsiteChange(kit.sourceUrl);
      onBrandKitChange(kit);
      const logo = kit.logos[0];
      const color = kit.colors[0];
      setSelectedLogo(logo?.url ?? null);
      setSelectedColor(color?.hex ?? null);
      if (logo) onPickLogo(logo.url);
      if (color) onPickAccent(nearestAccentKey(color.hex));
      const parts = [
        kit.logos.length ? `${kit.logos.length} logo${kit.logos.length === 1 ? "" : "s"}` : "",
        kit.colors.length ? `${kit.colors.length} color${kit.colors.length === 1 ? "" : "s"}` : "",
        kit.fonts.length ? `${kit.fonts.length} font${kit.fonts.length === 1 ? "" : "s"}` : "",
      ].filter(Boolean);
      setMessage(`Pulled ${parts.join(", ")} from ${websiteHostLabel(kit.sourceUrl)}.`);
    } catch {
      setMessage("Could not reach that website. Try again in a moment.");
    } finally {
      setPulling(false);
    }
  };

  return (
    <div className={cn("space-y-3", className)}>
      <div>
        <Label htmlFor={id} className="text-sm text-brand-ink">
          Website
          <span className="ml-1 font-normal text-brand-muted">(optional)</span>
        </Label>
        <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
          <Input
            id={id}
            type="url"
            inputMode="url"
            placeholder="https://acme.com"
            value={website}
            onChange={(event) => {
              const next = event.target.value;
              onWebsiteChange(next);
              setMessage(null);
              if (brandKit && next.trim() !== brandKit.sourceUrl) {
                onBrandKitChange(null);
                setSelectedLogo(null);
                setSelectedColor(null);
              }
            }}
            className={cn(dashboardControlClass, "h-10 w-full px-3 text-[13px]")}
          />
          <button
            type="button"
            className={cn(
              dashboardControlClass,
              "h-10 shrink-0 px-3 text-[13px] font-medium"
            )}
            disabled={pulling || !website.trim()}
            onClick={() => void pull()}
          >
            {pulling ? <Loader2 className="size-3.5 animate-spin" /> : null}
            {pulling ? "Reading site…" : "Pull brand kit"}
          </button>
        </div>
        <p className="mt-1.5 text-[11px] text-[#8a8a8a]">
          Reads the public homepage for a logo, the fonts on the page, and brand
          colors. Pages behind a login are not opened.
        </p>
      </div>

      {message ? (
        <p className="text-[12px] text-[#616161]">{message}</p>
      ) : null}

      {brandKit ? (
        <div className="space-y-3 rounded-lg border border-[#ebebeb] bg-white p-3">
          {brandKit.logos.length > 0 ? (
            <div>
              <p className="text-[12px] font-medium text-[#303030]">Logos</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {brandKit.logos.map((logo) => {
                  const selected = selectedLogo === logo.url;
                  return (
                    <button
                      key={logo.url}
                      type="button"
                      title={logo.label}
                      onClick={() => {
                        setSelectedLogo(logo.url);
                        onPickLogo(logo.url);
                      }}
                      className={cn(
                        "flex h-16 w-16 items-center justify-center overflow-hidden rounded-md border bg-[#fafafa] p-1.5",
                        selected
                          ? "border-[#303030] ring-1 ring-[#303030]"
                          : "border-[#ebebeb] hover:border-[#c9c9c9]"
                      )}
                    >
                      {/* Remote brand images are scraped URLs, not files in this app. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={logo.url}
                        alt={logo.label}
                        className="max-h-full max-w-full object-contain"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {brandKit.colors.length > 0 ? (
            <div>
              <p className="text-[12px] font-medium text-[#303030]">Colors</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {brandKit.colors.map((color) => {
                  const selected = selectedColor === color.hex;
                  return (
                    <button
                      key={color.hex}
                      type="button"
                      onClick={() => {
                        setSelectedColor(color.hex);
                        onPickAccent(nearestAccentKey(color.hex));
                      }}
                      className={cn(
                        "flex items-center gap-2 rounded-md border px-2 py-1.5 text-[12px] text-[#303030]",
                        selected
                          ? "border-[#303030] ring-1 ring-[#303030]"
                          : "border-[#ebebeb] hover:border-[#c9c9c9]"
                      )}
                    >
                      <span
                        className="size-4 rounded-sm border border-black/10"
                        style={{ backgroundColor: color.hex }}
                      />
                      <span className="font-mono uppercase">{color.hex}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[11px] text-[#8a8a8a]">
                The closest production color is applied. The exact hex stays on
                the brand kit.
              </p>
            </div>
          ) : null}

          {brandKit.fonts.length > 0 ? (
            <div>
              <p className="text-[12px] font-medium text-[#303030]">Fonts</p>
              <p className="mt-1 text-[13px] text-[#303030]">
                {brandKit.fonts.map((font) => font.family).join(", ")}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
