import { createDesign, listDesigns, updateDesign } from "@/lib/api";
import type { CustomerBrandKit } from "@/lib/brand-kit";
import { upsertDesignStudioCache } from "@/lib/design-studio-cache";
import { createArtLayer } from "@/lib/design-studio-layers";
import { defaultTransform } from "@/lib/order-design-mockup";
import type { SavedDesign } from "@/types";

export const CUSTOMER_ARTWORK_TAG = "customer-artwork";

export type CustomerArtworkInput = {
  name: string;
  url: string;
};

type ArtworkCustomer = {
  id: string;
  company?: string;
  logoUrl?: string | null;
  brandKit?: CustomerBrandKit | null;
};

/** Logos worth keeping: the account logo, plus brand-kit wordmarks and icons. */
export function customerArtworkCandidates(
  customer: Pick<ArtworkCustomer, "company" | "logoUrl" | "brandKit">
): CustomerArtworkInput[] {
  const company = customer.company?.trim() || "Customer";
  const items: CustomerArtworkInput[] = [];
  const seen = new Set<string>();
  const push = (name: string, url: string | null | undefined) => {
    const value = url?.trim();
    if (!value || seen.has(artworkIdentity(value))) return;
    if (!/^https?:\/\//i.test(value) && !value.startsWith("data:image/")) return;
    seen.add(artworkIdentity(value));
    items.push({ name, url: value });
  };

  push(`${company} logo`, customer.logoUrl);
  for (const logo of customer.brandKit?.logos || []) {
    if (logo.kind === "social") continue;
    const label = logo.kind === "icon" ? `${company} icon` : `${company} logo`;
    push(label, logo.url);
  }

  const counts = new Map<string, number>();
  return items.map((item) => {
    const count = (counts.get(item.name) || 0) + 1;
    counts.set(item.name, count);
    return count === 1 ? item : { ...item, name: `${item.name} ${count}` };
  });
}

export function artworkPreviewUrl(design: SavedDesign): string {
  const layers = design.designMockup?.artLayers || [];
  const layer = layers[layers.length - 1];
  return (
    layer?.cleanUrl ||
    layer?.url ||
    design.artwork?.previewUrl ||
    design.designMockup?.artworkUrl ||
    design.designMockup?.composedPreviewUrl ||
    ""
  ).trim();
}

function artworkIdentity(url: string): string {
  if (url.startsWith("data:")) return url;
  try {
    const parsed = new URL(url);
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return url;
  }
}

function sourceTag(url: string): string {
  const key = artworkIdentity(url);
  let hash = 0;
  for (let index = 0; index < key.length; index += 1) {
    hash = (hash * 31 + key.charCodeAt(index)) | 0;
  }
  return `artwork-src-${(hash >>> 0).toString(36)}`;
}

function alreadySaved(designs: SavedDesign[], item: CustomerArtworkInput): boolean {
  const tag = sourceTag(item.url);
  return designs.some((design) => {
    if (design.archived) return false;
    if (design.tags?.includes(tag)) return true;
    const preview = artworkPreviewUrl(design);
    return artworkIdentity(preview) === artworkIdentity(item.url);
  });
}

/**
 * File logos on the customer's design-library record so the mockup builder
 * can place them later. Existing files with the same image are left alone.
 */
export async function syncCustomerArtwork(
  token: string,
  customer: ArtworkCustomer,
  extra: CustomerArtworkInput[] = []
): Promise<SavedDesign[]> {
  const items = [
    ...customerArtworkCandidates(customer),
    ...extra.filter((item) => item.url.trim() && item.name.trim()),
  ];
  if (items.length === 0) return [];

  const { designs } = await listDesigns(token, { customerId: customer.id });
  const known = [...designs];
  const saved: SavedDesign[] = [];

  for (const item of items) {
    if (alreadySaved(known, item)) continue;
    const created = await saveOneArtwork(token, customer.id, item);
    known.push(created);
    saved.push(created);
  }
  return saved;
}

async function saveOneArtwork(
  token: string,
  customerId: string,
  item: CustomerArtworkInput
): Promise<SavedDesign> {
  const name = item.name.trim().slice(0, 120) || "Logo";
  const { design: created } = await createDesign(token, {
    name,
    stageMode: "color",
    previewUrl: item.url,
    customerId,
    locationKey: "front_chest",
    locationLabel: "Logo",
    decoration: "screen_printing",
    tags: [CUSTOMER_ARTWORK_TAG, sourceTag(item.url)],
    author: "Shop",
  });

  const preview = created.artwork?.previewUrl?.trim() || item.url;
  const layer = createArtLayer(preview, defaultTransform(), name);
  const { design: saved } = await updateDesign(token, {
    designId: created.id,
    patch: {
      designMockup: {
        ...(created.designMockup || {
          id: `dm-${created.id}`,
          stageMode: "color",
          blankView: "front",
          blankColorHex: "#f6f6f7",
          transform: defaultTransform(),
          updatedAt: new Date().toISOString(),
        }),
        stageMode: "color",
        artLayers: [layer],
        artworkUrl: preview,
        composedPreviewUrl: preview,
        transform: layer.transform,
      },
    },
    changeSummary: "Saved to customer artwork library",
    author: "Shop",
  });
  upsertDesignStudioCache(saved);
  return saved;
}
