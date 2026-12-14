"use client";

import { useEffect, useState } from "react";
import { listClientStores } from "@/lib/api";
import type {
  ClientStore,
  ClientStoreProduct,
  ClientStoreViewArt,
} from "@/lib/client-stores";
import { normalizeDesignLocations } from "@/lib/design-locations";
import { normalizeArtLayers } from "@/lib/design-studio-layers";
import { defaultTransform } from "@/lib/order-design-mockup";
import type { SavedDesign, SavedDesignLocation } from "@/types";

function artworkIdentity(url: string): string {
  const value = url.trim();
  if (!value) return "";
  if (value.startsWith("data:")) return value;
  try {
    const parsed = new URL(value);
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return value;
  }
}

function designArtUrls(design: SavedDesign): string[] {
  const mockup =
    design.designMockup || design.locations?.[0]?.designMockup || undefined;
  const layers = normalizeArtLayers(mockup);
  return [
    ...layers.flatMap((layer) => [layer.cleanUrl, layer.url]),
    design.artwork?.previewUrl,
    mockup?.artworkUrl,
    mockup?.composedPreviewUrl,
  ].filter((url): url is string => Boolean(url?.trim()));
}

function faceLabel(view: "front" | "back"): {
  locationKey: string;
  locationLabel: string;
} {
  if (view === "back") {
    return { locationKey: "full_back", locationLabel: "Full back" };
  }
  return { locationKey: "front_chest", locationLabel: "Front" };
}

function syntheticDesign(args: {
  id: string;
  name: string;
  store: ClientStore;
  locationKey: string;
  locationLabel: string;
  url: string;
  layers?: ClientStoreViewArt["artLayers"];
  blankView?: "front" | "back";
  updatedAt?: string;
}): SavedDesign {
  const layers = normalizeArtLayers({
    artLayers: args.layers,
    artworkUrl: args.url,
    transform: args.layers?.[0]?.transform || defaultTransform(),
  });
  const when = args.updatedAt || new Date().toISOString();
  return {
    id: args.id,
    name: args.name,
    customerId: args.store.customerId,
    customerName: args.store.customerName,
    company: args.store.company || args.store.customerName,
    decoration: "screen_printing",
    locationKey: args.locationKey,
    locationLabel: args.locationLabel,
    artwork: {
      id: `art-${args.id}`,
      name: args.name,
      version: 1,
      status: "pending",
      uploadedAt: when,
      previewUrl: args.url,
    },
    designMockup: {
      id: `dm-${args.id}`,
      blankView: args.blankView,
      artLayers: layers,
      artworkUrl: args.url,
      transform: layers[0]?.transform || defaultTransform(),
      updatedAt: when,
    },
    createdAt: when,
    updatedAt: when,
  };
}

function locationHasArt(location: SavedDesignLocation): boolean {
  const mockup = location.designMockup;
  if (!mockup) return false;
  if (mockup.artLayers?.some((layer) => layer.url?.trim())) return true;
  return Boolean(mockup.artworkUrl?.trim() || mockup.artworkCleanUrl?.trim());
}

/** One card per decorated face, so a back save does not hide the front. */
export function expandDesignFaces(designs: SavedDesign[]): SavedDesign[] {
  const expanded: SavedDesign[] = [];
  for (const design of designs) {
    if (design.archived) continue;
    const faces = normalizeDesignLocations(design).filter(locationHasArt);
    if (faces.length <= 1) {
      expanded.push(design);
      continue;
    }
    for (const face of faces) {
      const url =
        face.designMockup?.artLayers?.find((layer) => layer.url)?.url ||
        face.designMockup?.artworkUrl ||
        design.artwork?.previewUrl ||
        "";
      expanded.push({
        ...design,
        id: `${design.id}::${face.id}`,
        locationKey: face.locationKey,
        locationLabel: face.locationLabel,
        locations: undefined,
        designMockup: face.designMockup,
        artwork: {
          ...design.artwork,
          previewUrl: url || design.artwork.previewUrl,
        },
      });
    }
  }
  return expanded;
}

function viewArtUrl(art: ClientStoreViewArt | undefined): string {
  const layers = art?.artLayers || [];
  for (let index = layers.length - 1; index >= 0; index -= 1) {
    const url = layers[index]?.url?.trim();
    if (url) return url;
  }
  return art?.artworkUrl?.trim() || art?.artworkCleanUrl?.trim() || "";
}

function pushProductFaces(
  rows: SavedDesign[],
  store: ClientStore,
  product: ClientStoreProduct,
  seen: Set<string>
) {
  const remember = (url: string) => {
    const key = artworkIdentity(url);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  };

  for (const view of ["front", "back"] as const) {
    const art = product.design?.viewArt?.[view];
    const url = viewArtUrl(art);
    if (!url || !remember(url)) continue;
    const place = faceLabel(view);
    rows.push(
      syntheticDesign({
        id: `product-${product.id}-${view}`,
        name: product.name,
        store,
        locationKey: place.locationKey,
        locationLabel: place.locationLabel,
        url,
        layers: art?.artLayers,
        blankView: view,
        updatedAt: product.design?.updatedAt,
      })
    );
  }

  for (const location of product.decorationLocations || []) {
    const url = location.imageUrl?.trim();
    if (!url || !remember(url)) continue;
    rows.push(
      syntheticDesign({
        id: `hit-${product.id}-${location.id}`,
        name: product.name,
        store,
        locationKey: location.locationKey || "front_chest",
        locationLabel: location.locationLabel || "Front",
        url,
        updatedAt: product.design?.updatedAt,
      })
    );
  }

  const variant = (product.colorVariants || []).find(
    (row) => row.enabled !== false && row.mockupUrls?.length
  );
  const slots: Array<["front" | "back", number]> = [
    ["front", 0],
    ["back", 1],
  ];
  for (const [view, index] of slots) {
    if (viewArtUrl(product.design?.viewArt?.[view])) continue;
    const url = variant?.mockupUrls?.[index]?.trim();
    const blank = variant?.blankMockupUrls?.[index]?.trim();
    if (!url || url === blank || !remember(url)) continue;
    const place = faceLabel(view);
    rows.push(
      syntheticDesign({
        id: `mockup-${product.id}-${view}`,
        name: product.name,
        store,
        locationKey: place.locationKey,
        locationLabel: place.locationLabel,
        url,
        blankView: view,
        updatedAt: product.design?.updatedAt,
      })
    );
  }
}

/** Front and back art that still lives on this customer's store products. */
export function artworkFromStoreProducts(stores: ClientStore[]): SavedDesign[] {
  const rows: SavedDesign[] = [];
  const seen = new Set<string>();
  for (const store of stores) {
    for (const product of store.products || []) {
      pushProductFaces(rows, store, product, seen);
    }
  }
  return rows;
}

export function mergeArtworkChoices(
  library: SavedDesign[],
  fromProducts: SavedDesign[]
): SavedDesign[] {
  const expanded = expandDesignFaces(library);
  const seen = new Set<string>();
  for (const design of expanded) {
    for (const url of designArtUrls(design)) {
      const key = artworkIdentity(url);
      if (key) seen.add(key);
    }
  }
  const extra = fromProducts.filter((design) => {
    const urls = designArtUrls(design);
    if (urls.some((url) => seen.has(artworkIdentity(url)))) return false;
    for (const url of urls) {
      const key = artworkIdentity(url);
      if (key) seen.add(key);
    }
    return true;
  });
  return [...expanded, ...extra];
}

export function useCustomerProductArtwork(
  customerId: string | null | undefined,
  enabled: boolean,
  getIdToken: () => Promise<string | null>
): SavedDesign[] {
  const [artwork, setArtwork] = useState<SavedDesign[]>([]);

  useEffect(() => {
    if (!enabled || !customerId) {
      setArtwork([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const token = await getIdToken();
        if (!token || cancelled) return;
        const { stores } = await listClientStores(token, { customerId });
        if (!cancelled) setArtwork(artworkFromStoreProducts(stores));
      } catch {
        if (!cancelled) setArtwork([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [customerId, enabled, getIdToken]);

  return artwork;
}
