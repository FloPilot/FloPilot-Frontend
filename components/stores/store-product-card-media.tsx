"use client";

import type { CSSProperties } from "react";
import type { PublicClientStoreProduct } from "@/lib/client-stores";
import { getProductCardImages } from "@/lib/client-stores";
import { cn } from "@/lib/utils";

/**
 * Product grid media with a Shopify-style hover: clean crossfade from
 * front mockup to back (when a distinct back image exists). No lift/scale.
 */
export function StoreProductCardMedia({
  product,
  colorName,
  className,
  style,
  paddingClassName = "p-4",
}: {
  product: PublicClientStoreProduct;
  /** Prefer mockups for this color (color-breakout cards). */
  colorName?: string;
  className?: string;
  style?: CSSProperties;
  paddingClassName?: string;
}) {
  const { front, back } = getProductCardImages(product, colorName);
  const hasBack = Boolean(back);

  if (!front) {
    return (
      <div
        data-store-card=""
        className={cn(
          "flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-white text-[12px] text-[#8a8a8a]",
          className
        )}
        style={{ borderRadius: "var(--store-card-radius, 12px)", ...style }}
      >
        No image
      </div>
    );
  }

  return (
    <div
      data-store-card=""
      className={cn(
        "relative aspect-square overflow-hidden rounded-xl bg-white",
        className
      )}
      style={{ borderRadius: "var(--store-card-radius, 12px)", ...style }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={front}
        alt=""
        className={cn(
          "size-full object-contain transition-opacity duration-300 ease-out",
          paddingClassName,
          hasBack && "group-hover:opacity-0"
        )}
      />
      {hasBack ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={back}
          alt=""
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 size-full object-contain opacity-0 transition-opacity duration-300 ease-out group-hover:opacity-100",
            paddingClassName
          )}
        />
      ) : null}
    </div>
  );
}
