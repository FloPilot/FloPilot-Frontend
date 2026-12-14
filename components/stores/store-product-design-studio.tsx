"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  BookMarked,
  Check,
  Loader2,
  Pencil,
  Sparkles,
  Upload,
} from "lucide-react";
import { DesignStudioArtStage } from "@/components/design-studio/design-studio-art-stage";
import {
  DesignStudioEditImageDialog,
  formatSelectedPmsForNotes,
} from "@/components/design-studio/design-studio-edit-image-dialog";
import {
  DesignStudioLayersPanel,
  type DesignStudioLayerRow,
} from "@/components/design-studio/design-studio-layers-panel";
import { DesignStudioPickArtworkDialog } from "@/components/design-studio/design-studio-pick-artwork-dialog";
import { useAuth } from "@/components/providers/auth-provider";
import { useShopSettings } from "@/components/providers/shop-settings-provider";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useArtworkClipboardPaste } from "@/hooks/use-artwork-clipboard-paste";
import {
  compressStoreMockupDataUrl,
  isImageUpload,
  readImagePreviewDataUrl,
} from "@/lib/artwork-preview";
import { enhanceMockupClarity } from "@/lib/mockup-clarity";
import type {
  ClientStoreColorVariant,
  ClientStoreDesignArtLayer,
  ClientStoreDesignTransform,
  ClientStoreProductDesign,
  ClientStoreViewArt,
} from "@/lib/client-stores";
import type { DetectedArtworkColor } from "@/lib/artwork-color-tools";
import {
  dashboardCardClass,
  dashboardControlClass,
  dashboardPrimaryButtonClass,
  dashboardTaskDetailClass,
  dashboardTaskTitleClass,
} from "@/lib/dashboard-styles";
import {
  activeLayerUrl,
  artLayersForCompose,
  createArtLayer,
  normalizeArtLayers,
  syncPrimaryFromLayers,
  updateLayerTransform,
  type DesignMockupArtLayer,
} from "@/lib/design-studio-layers";
import {
  composeDesignMockup,
  defaultColorStageTransform,
  defaultTransform,
  garmentBlankViewLabel,
  isApproxDefaultTransform,
  STORE_MOCKUP_EXPORT_SIZE,
  transformFromPreset,
  type GarmentBlankView,
} from "@/lib/order-design-mockup";
import { getDesignPlacementPresets } from "@/lib/shop-settings";
import { upsertStoreDesignToLibrary } from "@/lib/store-design-library";
import { useImageBackgroundColor } from "@/lib/use-image-background-color";
import { cn } from "@/lib/utils";

type BlankView = GarmentBlankView;

const VIEW_SLOT: Record<BlankView, number> = { front: 0, back: 1 };
const BLANK_VIEWS: BlankView[] = ["front", "back"];

function resolveVariantHex(variant?: ClientStoreColorVariant | null): string {
  return variant?.colorHex?.trim() || "#9CA3AF";
}

/** True when a stashed front/back face has composable artwork layers. */
function viewArtComposable(art?: ClientStoreViewArt | null): boolean {
  return artLayersForCompose(normalizeArtLayers(art || undefined)).length > 0;
}

function describeAppliedViews(views: BlankView[]): string {
  if (views.length === 0) return "mockup";
  if (views.length === 1) return `${views[0]} mockup`;
  return "front and back mockups";
}

function blankSourceFor(
  variant: ClientStoreColorVariant | undefined,
  slot: number
): string | undefined {
  if (!variant) return undefined;
  // Once the studio has decorated this variant, mockupUrls hold composed art —
  // always compose from the recorded pristine blank to avoid stacking artwork.
  if (Array.isArray(variant.blankMockupUrls)) {
    return variant.blankMockupUrls[slot]?.trim() || undefined;
  }
  return variant.mockupUrls?.[slot]?.trim() || undefined;
}

/**
 * Capture the pristine blank sources before mockups get overwritten with
 * composed art, so re-opening the studio never stacks artwork.
 */
function recordBlank(variant: ClientStoreColorVariant, slot: number): string[] {
  const hadBlanks = Array.isArray(variant.blankMockupUrls);
  const blanks = [...(variant.blankMockupUrls || [])];
  while (blanks.length <= slot) blanks.push("");
  if (!hadBlanks) {
    (variant.mockupUrls || []).forEach((url, index) => {
      if (!blanks[index]) blanks[index] = url || "";
    });
  }
  return blanks;
}

function setMockupSlot(urls: string[], slot: number, value: string): string[] {
  const next = [...(urls || [])];
  while (next.length <= slot) next.push("");
  next[slot] = value;
  return next;
}

function toStoreArtLayers(
  layers: DesignMockupArtLayer[]
): ClientStoreDesignArtLayer[] {
  return layers.map((layer) => ({
    id: layer.id,
    url: layer.url,
    cleanUrl: layer.cleanUrl,
    backgroundRemoved: layer.backgroundRemoved,
    transform: layer.transform,
    label: layer.label,
  }));
}

function emptyViewArt(
  stageMode: "garment" | "color" = "garment"
): ClientStoreViewArt {
  return {
    artLayers: [],
    artworkUrl: undefined,
    artworkCleanUrl: undefined,
    backgroundRemoved: false,
    transform: stageMode === "color" ? defaultColorStageTransform() : defaultTransform(),
    stageMode,
  };
}

function snapshotViewArt(design: ClientStoreProductDesign): ClientStoreViewArt {
  const layers = normalizeArtLayers(design);
  const primary = syncPrimaryFromLayers(layers);
  return {
    artLayers: toStoreArtLayers(layers),
    artworkUrl: primary.artworkUrl,
    artworkCleanUrl: primary.artworkCleanUrl,
    backgroundRemoved: primary.backgroundRemoved,
    transform: primary.transform || design.transform || defaultTransform(),
    placementPresetId: design.placementPresetId,
    stageMode: design.stageMode === "color" ? "color" : "garment",
  };
}

function designFromViewArt(
  base: ClientStoreProductDesign,
  view: BlankView,
  art: ClientStoreViewArt | undefined
): ClientStoreProductDesign {
  const stageMode = art?.stageMode === "color" ? "color" : "garment";
  const seed: ClientStoreProductDesign = {
    ...base,
    blankView: view,
    stageMode,
    artLayers: art?.artLayers || [],
    artworkUrl: art?.artworkUrl,
    artworkCleanUrl: art?.artworkCleanUrl,
    backgroundRemoved: art?.backgroundRemoved,
    transform:
      art?.transform ||
      (stageMode === "color" ? defaultColorStageTransform() : defaultTransform()),
    placementPresetId: art?.placementPresetId,
  };
  const layers = normalizeArtLayers(seed);
  const primary = syncPrimaryFromLayers(layers);
  return {
    ...seed,
    artLayers: toStoreArtLayers(layers),
    artworkUrl: primary.artworkUrl,
    artworkCleanUrl: primary.artworkCleanUrl,
    backgroundRemoved: primary.backgroundRemoved,
    transform: primary.transform || seed.transform,
  };
}

function withSyncedViewArt(
  design: ClientStoreProductDesign
): ClientStoreProductDesign {
  const view: BlankView = design.blankView === "back" ? "back" : "front";
  const other: BlankView = view === "front" ? "back" : "front";
  return {
    ...design,
    viewArt: {
      [other]: design.viewArt?.[other] || emptyViewArt(design.stageMode),
      [view]: snapshotViewArt(design),
    },
  };
}

function initialDesign(
  design: ClientStoreProductDesign | undefined
): ClientStoreProductDesign {
  const view: BlankView = design?.blankView === "back" ? "back" : "front";
  const other: BlankView = view === "front" ? "back" : "front";
  const hasViewArt = Boolean(design?.viewArt?.front || design?.viewArt?.back);

  // Prefer explicit per-view stacks. Legacy designs only had one shared stack —
  // assign that stack to the last-edited view and leave the other face empty.
  const activeArt = hasViewArt
    ? design?.viewArt?.[view]
    : {
        artLayers: design?.artLayers,
        artworkUrl: design?.artworkUrl,
        artworkCleanUrl: design?.artworkCleanUrl,
        backgroundRemoved: design?.backgroundRemoved,
        transform: design?.transform,
        placementPresetId: design?.placementPresetId,
        stageMode: design?.stageMode,
      };

  const seeded = designFromViewArt(
    {
      stageMode: design?.stageMode ?? "garment",
      blankView: view,
      libraryDesignId: design?.libraryDesignId,
      updatedAt: design?.updatedAt,
      transform: design?.transform ?? defaultTransform(),
      viewArt: design?.viewArt,
    },
    view,
    activeArt
  );

  return withSyncedViewArt({
    ...seeded,
    viewArt: {
      [view]: snapshotViewArt(seeded),
      [other]:
        design?.viewArt?.[other] ||
        (hasViewArt ? emptyViewArt(seeded.stageMode) : emptyViewArt(seeded.stageMode)),
    },
  });
}

function designWithLayers(
  design: ClientStoreProductDesign,
  layers: DesignMockupArtLayer[],
  patch: Partial<ClientStoreProductDesign> = {}
): ClientStoreProductDesign {
  const primary = syncPrimaryFromLayers(layers);
  const next: ClientStoreProductDesign = {
    ...design,
    ...patch,
    artLayers: toStoreArtLayers(layers),
    artworkUrl: primary.artworkUrl,
    artworkCleanUrl: primary.artworkCleanUrl,
    backgroundRemoved: primary.backgroundRemoved,
    transform: primary.transform || design.transform || defaultTransform(),
    updatedAt: new Date().toISOString(),
  };
  return withSyncedViewArt(next);
}

export type StoreProductDesignStudioHandle = {
  /** Prompt (if multi-color) then save/apply and close via onComplete. */
  saveAndApply: () => void;
  canSave: boolean;
  busy: boolean;
};

export const StoreProductDesignStudio = forwardRef<
  StoreProductDesignStudioHandle,
  {
    variants: ClientStoreColorVariant[];
    design?: ClientStoreProductDesign;
    /** Used as the Design Studio library name when creating a new file. */
    productName?: string;
    /** Client-store customer. Their artwork library is offered first. */
    customerId?: string | null;
    customerLabel?: string | null;
    onVariantsChange: (next: ClientStoreColorVariant[]) => void;
    onDesignChange: (next: ClientStoreProductDesign) => void;
    onError: (message: string | null) => void;
    /** Called after a successful save/apply so the host can close the modal. */
    onComplete?: () => void;
    /** Keeps the dialog header Save button in sync with studio readiness. */
    onSaveStateChange?: (state: { canSave: boolean; busy: boolean }) => void;
  }
>(function StoreProductDesignStudio(
  {
    variants,
    design: designProp,
    productName,
    customerId,
    customerLabel,
    onVariantsChange,
    onDesignChange,
    onError,
    onComplete,
    onSaveStateChange,
  },
  ref
) {
  const { getIdToken } = useAuth();
  const { settings } = useShopSettings();
  const placements = useMemo(
    () => getDesignPlacementPresets(settings.productionDefaults),
    [settings.productionDefaults]
  );

  const enabledVariants = useMemo(
    () => variants.filter((variant) => variant.enabled !== false && variant.name),
    [variants]
  );

  const [design, setDesign] = useState<ClientStoreProductDesign>(() =>
    initialDesign(designProp)
  );
  const designRef = useRef(design);
  designRef.current = design;
  const variantsRef = useRef(variants);
  variantsRef.current = variants;
  const clarifyTokenRef = useRef(0);

  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(() => {
    const layers = normalizeArtLayers(designProp);
    return layers[layers.length - 1]?.id ?? null;
  });
  const [activeVariantId, setActiveVariantId] = useState(
    enabledVariants[0]?.id || ""
  );
  const activeVariantIdRef = useRef(activeVariantId);
  activeVariantIdRef.current = activeVariantId;
  const [blankView, setBlankView] = useState<BlankView>(
    designProp?.blankView === "back" ? "back" : "front"
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [editImageOpen, setEditImageOpen] = useState(false);
  const [pickArtworkOpen, setPickArtworkOpen] = useState(false);
  const [detectedPmsNote, setDetectedPmsNote] = useState<string | null>(null);
  /** When set, show apply-scope confirm before saving/closing. */
  const [pendingApplyPrompt, setPendingApplyPrompt] = useState<
    "header" | "save-color" | null
  >(null);

  const artInputRef = useRef<HTMLInputElement>(null);

  const artLayers = useMemo(() => normalizeArtLayers(design), [design]);
  const selectedLayer =
    artLayers.find((layer) => layer.id === selectedLayerId) ||
    artLayers[artLayers.length - 1] ||
    null;
  const hasArtwork = artLayersForCompose(artLayers).length > 0;
  // Save/apply must cover every face with art on this color — not only the
  // Front/Back toggle currently on screen.
  const otherBlankView: BlankView = blankView === "front" ? "back" : "front";
  const hasAnyViewArtwork =
    hasArtwork || viewArtComposable(design.viewArt?.[otherBlankView]);

  const activeVariant =
    enabledVariants.find((variant) => variant.id === activeVariantId) ||
    enabledVariants[0];
  const slot = VIEW_SLOT[blankView];
  const isColorStage = design.stageMode === "color";
  const activePreset =
    placements.find((entry) => entry.id === design.placementPresetId) ||
    placements[0];
  const blankColorHex = resolveVariantHex(activeVariant);
  const blankSource = blankSourceFor(activeVariant, slot);
  const stageBg = useImageBackgroundColor(isColorStage ? null : blankSource);

  const layerRows: DesignStudioLayerRow[] = [
    {
      id: "blank-base",
      kind: "blank",
      label: activeVariant?.name || "Blank",
      detail: isColorStage ? "Color backdrop" : `${blankView} garment`,
      thumbUrl: isColorStage ? undefined : blankSource,
      thumbColor: blankColorHex,
      locked: true,
    },
    ...artLayers.map((layer, index) => ({
      id: layer.id,
      kind: "artwork" as const,
      label: layer.label || `Artwork ${index + 1}`,
      detail: layer.backgroundRemoved ? "Background removed" : "Artwork layer",
      thumbUrl: activeLayerUrl(layer),
    })),
  ];

  useEffect(() => {
    if (!activeVariant && enabledVariants[0]) {
      setActiveVariantId(enabledVariants[0].id);
    }
  }, [activeVariant, enabledVariants]);

  /** Never call parent setters inside a React state updater. */
  const commitDesign = (next: ClientStoreProductDesign) => {
    const synced = withSyncedViewArt(next);
    designRef.current = synced;
    setDesign(synced);
    onDesignChange(synced);
  };

  const patchDesign = (patch: Partial<ClientStoreProductDesign>) => {
    commitDesign({
      ...designRef.current,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  };

  const patchLayers = (
    layers: DesignMockupArtLayer[],
    patch: Partial<ClientStoreProductDesign> = {}
  ) => {
    commitDesign(designWithLayers(designRef.current, layers, patch));
  };

  const resolvePlacementTransform = (): ClientStoreDesignTransform => {
    if (isColorStage) return defaultColorStageTransform();
    if (activePreset) return transformFromPreset(activePreset);
    return defaultTransform();
  };

  const handleChangeLayerTransform = (
    layerId: string,
    partial: Partial<ClientStoreDesignTransform>
  ) => {
    // Always read from designRef so rapid drag / preset changes don't apply
    // against a stale artLayers closure and lose the latest x/y.
    const layers = normalizeArtLayers(designRef.current);
    const layer = layers.find((row) => row.id === layerId);
    if (!layer) return;
    patchLayers(
      updateLayerTransform(layers, layerId, {
        ...layer.transform,
        ...partial,
      })
    );
  };

  const handleArtUpload = async (file: File | null) => {
    if (!file) return;
    if (!isImageUpload(file)) {
      onError("Upload a PNG, JPG, WebP, or SVG artwork file.");
      return;
    }
    onError(null);
    const dataUrl = await readImagePreviewDataUrl(file);
    if (!dataUrl.previewUrl) {
      onError(dataUrl.error || "Could not read that artwork.");
      return;
    }
    // Honor the Placement dropdown currently shown (e.g. Front left chest)
    // instead of silently dropping art in the center.
    const placementTransform = resolvePlacementTransform();
    const pasted = /^pasted-artwork/i.test(file.name);
    const layer = createArtLayer(
      dataUrl.previewUrl,
      placementTransform,
      pasted
        ? "Pasted artwork"
        : file.name.replace(/\.[^.]+$/, "") || "Artwork"
    );
    const currentLayers = normalizeArtLayers(designRef.current);
    const next = [...currentLayers, layer];
    const presetPatch =
      !isColorStage && activePreset && !designRef.current.placementPresetId
        ? { placementPresetId: activePreset.id }
        : {};
    patchLayers(next, presetPatch);
    setSelectedLayerId(layer.id);
    setEditImageOpen(true);
    setMessage(
      pasted
        ? "Artwork pasted onto the mockup. Adjust size and placement, then save."
        : null
    );
  };

  useArtworkClipboardPaste({
    enabled: !editImageOpen && !pickArtworkOpen && !pendingApplyPrompt,
    onImageFile: (file) => handleArtUpload(file),
    onNoImage: (message) => onError(message),
  });

  const handlePickLibraryArtwork = (
    layers: DesignMockupArtLayer[],
    source: { name?: string }
  ) => {
    if (!layers.length) {
      onError("That library item has no artwork to add.");
      return;
    }
    // Stamp library art onto the active placement (left chest, etc.) so store
    // mockups don't inherit a previous design's coordinates.
    const placementTransform = resolvePlacementTransform();
    const existingCount = normalizeArtLayers(designRef.current).length;
    const added = layers.map((layer, index) => {
      const created = createArtLayer(
        activeLayerUrl(layer) || layer.url,
        placementTransform,
        layer.label || source.name || `Artwork ${existingCount + index + 1}`
      );
      return {
        ...created,
        url: layer.url || created.url,
        cleanUrl: layer.cleanUrl,
        backgroundRemoved: layer.backgroundRemoved,
      };
    });
    const next = [...normalizeArtLayers(designRef.current), ...added];
    const presetPatch =
      !isColorStage && activePreset && !designRef.current.placementPresetId
        ? { placementPresetId: activePreset.id }
        : {};
    patchLayers(next, presetPatch);
    setSelectedLayerId(added[added.length - 1]?.id ?? null);
    setMessage(`Added artwork from “${source.name || "library"}”.`);
    onError(null);
  };

  const handleApplyArtworkEdit = (result: {
    cleanUrl: string;
    backgroundRemoved: boolean;
    detectedColors: DetectedArtworkColor[];
  }) => {
    if (!selectedLayer) return;
    const isOriginal = result.cleanUrl === selectedLayer.url;
    patchLayers(
      artLayers.map((layer) =>
        layer.id === selectedLayer.id
          ? {
              ...layer,
              cleanUrl: isOriginal ? undefined : result.cleanUrl,
              backgroundRemoved: result.backgroundRemoved && !isOriginal,
            }
          : layer
      )
    );
    const pmsNote = formatSelectedPmsForNotes(result.detectedColors);
    if (pmsNote) setDetectedPmsNote(pmsNote);
    setMessage(
      isOriginal
        ? "Using original artwork."
        : pmsNote
          ? `Artwork updated · ${pmsNote}`
          : "Artwork updated on the mockup."
    );
  };

  const handleDeleteLayer = (layerId: string) => {
    const next = artLayers.filter((layer) => layer.id !== layerId);
    patchLayers(next);
    if (selectedLayerId === layerId) {
      setSelectedLayerId(next[next.length - 1]?.id ?? null);
    }
    setMessage("Artwork layer removed.");
  };

  const applyPreset = (presetId: string) => {
    const preset = placements.find((entry) => entry.id === presetId);
    if (!preset) return;
    patchDesign({ placementPresetId: presetId });
    // Apply to the selected layer, or the top artwork layer if none selected.
    const targetId =
      selectedLayer?.id ||
      normalizeArtLayers(designRef.current).at(-1)?.id ||
      null;
    if (!isColorStage && targetId) {
      handleChangeLayerTransform(targetId, transformFromPreset(preset));
    }
  };

  // Persist the visible default placement so the Select value matches reality.
  // If artwork is still on the stock centered default, snap it to that placement
  // so "Front left chest" never labels a centered logo.
  useEffect(() => {
    if (design.placementPresetId || !placements[0]?.id) return;
    const preset = placements[0];
    const layers = normalizeArtLayers(designRef.current);
    if (!isColorStage && layers.length > 0) {
      const presetTransform = transformFromPreset(preset);
      const snapped = layers.map((layer) =>
        isApproxDefaultTransform(layer.transform)
          ? { ...layer, transform: presetTransform }
          : layer
      );
      patchLayers(snapped, { placementPresetId: preset.id });
      return;
    }
    patchDesign({ placementPresetId: preset.id });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only seed once when unset
  }, [design.placementPresetId, placements, isColorStage]);

  const switchStageMode = (mode: "garment" | "color") => {
    if (mode === (design.stageMode || "garment")) return;
    patchDesign({ stageMode: mode });
    if (selectedLayer) {
      if (mode === "color" && !hasArtwork) {
        handleChangeLayerTransform(
          selectedLayer.id,
          defaultColorStageTransform()
        );
      } else if (mode === "garment" && activePreset && !hasArtwork) {
        handleChangeLayerTransform(
          selectedLayer.id,
          transformFromPreset(activePreset)
        );
      }
    }
  };

  const switchBlankView = (view: BlankView) => {
    if (view === blankView) return;
    // Stash the current face's artwork, then load the other face's stack so
    // front and back stay independent (Canva-style separate artboards).
    const current = withSyncedViewArt({
      ...designRef.current,
      blankView,
    });
    const nextArt =
      current.viewArt?.[view] || emptyViewArt(current.stageMode);
    const next = designFromViewArt(current, view, nextArt);
    const nextLayers = normalizeArtLayers(next);
    setBlankView(view);
    setSelectedLayerId(nextLayers[nextLayers.length - 1]?.id ?? null);
    setEditImageOpen(false);
    setMessage(
      view === "back"
        ? "Editing the back — artwork here is separate from the front."
        : "Editing the front — artwork here is separate from the back."
    );
    commitDesign(withSyncedViewArt(next));
  };

  /** Stash the on-screen face into viewArt before multi-face export. */
  const syncActiveViewArt = (): ClientStoreProductDesign => {
    const synced = withSyncedViewArt({
      ...designRef.current,
      blankView,
    });
    designRef.current = synced;
    setDesign(synced);
    onDesignChange(synced);
    return synced;
  };

  /**
   * Flatten live layer transforms onto the blank. Always uses the on-canvas
   * positions — never silently remaps to a placement preset at export time
   * (that caused logos to jump when saving while art was still selected).
   */
  const composeViewForVariant = async (
    variant: ClientStoreColorVariant,
    view: BlankView,
    art: ClientStoreViewArt,
    options?: { compress?: boolean }
  ): Promise<string> => {
    const viewSlot = VIEW_SLOT[view];
    const stageMode = art.stageMode === "color" ? "color" : "garment";
    const layers = normalizeArtLayers(art);
    const composedLayers = artLayersForCompose(layers);
    const top = composedLayers[composedLayers.length - 1];
    const transform =
      top?.transform ||
      art.transform ||
      (stageMode === "color"
        ? defaultColorStageTransform()
        : defaultTransform());
    const composed = await composeDesignMockup({
      blankImageUrl:
        stageMode === "color"
          ? undefined
          : blankSourceFor(variant, viewSlot),
      blankColorHex: resolveVariantHex(variant),
      stageMode,
      applyColorOverlay: false,
      artworkUrl: top?.url || art.artworkUrl,
      transform,
      artworkLayers: composedLayers,
      // Export sharper than the live 720 stage so storefront logos stay clear.
      size: STORE_MOCKUP_EXPORT_SIZE,
    });
    if (options?.compress === false) return composed;
    return compressStoreMockupDataUrl(composed);
  };

  /**
   * Compose at export resolution, then sharpen once. Skip the pre-enhance
   * compress pass so we don't soft-encode and re-upscale mush.
   */
  const composeAndClarifyView = async (
    variant: ClientStoreColorVariant,
    view: BlankView,
    art: ClientStoreViewArt
  ): Promise<string> => {
    const raw = await composeViewForVariant(variant, view, art, {
      compress: false,
    });
    try {
      const enhanced = await enhanceMockupClarity(raw, {
        maxEdge: STORE_MOCKUP_EXPORT_SIZE,
        amount: 0.95,
      });
      return enhanced.dataUrl;
    } catch {
      return compressStoreMockupDataUrl(raw);
    }
  };

  /**
   * Deselect commits the live overlay into a crisp mockup slot so placement
   * matches what the customer sees — no separate "Make clearer" step.
   */
  const commitClarifiedActiveView = async (
    reason: "deselect" | "save"
  ): Promise<string | null> => {
    const variantId = activeVariantIdRef.current;
    const currentVariants = variantsRef.current;
    const variant =
      currentVariants.find((entry) => entry.id === variantId) || null;
    if (!variant) return null;
    const token = ++clarifyTokenRef.current;
    const snapshot = syncActiveViewArt();
    const art = snapshot.viewArt?.[blankView];
    if (!viewArtComposable(art)) return null;
    const enhancedUrl = await composeAndClarifyView(variant, blankView, art!);
    if (token !== clarifyTokenRef.current) return enhancedUrl;
    if (activeVariantIdRef.current !== variantId) return enhancedUrl;
    const viewSlot = VIEW_SLOT[blankView];
    const latest = variantsRef.current;
    const latestVariant =
      latest.find((entry) => entry.id === variantId) || variant;
    const nextVariant: ClientStoreColorVariant = {
      ...latestVariant,
      blankMockupUrls: recordBlank(latestVariant, viewSlot),
      mockupUrls: setMockupSlot(
        latestVariant.mockupUrls || [],
        viewSlot,
        enhancedUrl
      ),
    };
    onVariantsChange(
      latest.map((entry) =>
        entry.id === variantId ? nextVariant : entry
      )
    );
    if (reason === "deselect") {
      setMessage(
        `Locked ${blankView} art in place for ${nextVariant.name} — crisp & ready.`
      );
    }
    return enhancedUrl;
  };

  const handleSelectLayer = (id: string | null) => {
    const wasSelected = Boolean(selectedLayerId);
    setSelectedLayerId(id);
    // Clicking off selected art: bake + clarify at the live position.
    if (id === null && wasSelected && hasArtwork && !busy) {
      void (async () => {
        try {
          await commitClarifiedActiveView("deselect");
        } catch {
          // Preview deselect still works; Save will retry clarity.
        }
      })();
    }
  };

  const applyToVariant = async (
    variant: ClientStoreColorVariant,
    designSnapshot: ClientStoreProductDesign
  ): Promise<{
    variant: ClientStoreColorVariant;
    composedPreviewUrl: string;
    appliedViews: BlankView[];
  }> => {
    let mockupUrls = [...(variant.mockupUrls || [])];
    let blankMockupUrls = variant.blankMockupUrls
      ? [...variant.blankMockupUrls]
      : undefined;
    const appliedViews: BlankView[] = [];
    let preview = "";

    for (const view of BLANK_VIEWS) {
      const art = designSnapshot.viewArt?.[view];
      if (!viewArtComposable(art)) continue;
      const composed = await composeAndClarifyView(variant, view, art!);
      const viewSlot = VIEW_SLOT[view];
      blankMockupUrls = recordBlank(
        {
          ...variant,
          blankMockupUrls,
          mockupUrls,
        },
        viewSlot
      );
      mockupUrls = setMockupSlot(mockupUrls, viewSlot, composed);
      appliedViews.push(view);
      if (view === blankView || !preview) preview = composed;
    }

    if (!appliedViews.length) {
      throw new Error("No artwork to apply on front or back.");
    }

    return {
      composedPreviewUrl: preview,
      appliedViews,
      variant: {
        ...variant,
        blankMockupUrls,
        mockupUrls,
      },
    };
  };

  const syncToDesignLibrary = async (
    composedPreviewUrl?: string
  ): Promise<ClientStoreProductDesign> => {
    const token = await getIdToken();
    if (!token) throw new Error("Not signed in");
    const current = designRef.current;
    const front = blankSourceFor(activeVariant, 0);
    const back = blankSourceFor(activeVariant, 1);
    const { design: next } = await upsertStoreDesignToLibrary({
      token,
      design: current,
      productName,
      blankView,
      blankColorHex: resolveVariantHex(activeVariant),
      blankFrontUrl: front,
      blankBackUrl: back,
      composedPreviewUrl,
    });
    setDesign(next);
    onDesignChange(next);
    return next;
  };

  const finishAndClose = () => {
    setPendingApplyPrompt(null);
    onComplete?.();
  };

  const handleSaveActive = async (options?: { closeAfter?: boolean }) => {
    if (!activeVariant) return false;
    if (!hasAnyViewArtwork) {
      onError("Upload artwork before saving.");
      return false;
    }
    // Flush selection + cancel any in-flight click-off clarify so Save owns
    // the mockup write and uses the live on-canvas transforms.
    clarifyTokenRef.current += 1;
    setSelectedLayerId(null);
    setBusy("Saving mockup…");
    onError(null);
    setMessage(null);
    try {
      const snapshot = syncActiveViewArt();
      const { variant: updated, composedPreviewUrl, appliedViews } =
        await applyToVariant(activeVariant, snapshot);
      onVariantsChange(
        variants.map((variant) =>
          variant.id === activeVariant.id ? updated : variant
        )
      );
      const viewsLabel = describeAppliedViews(appliedViews);
      try {
        await syncToDesignLibrary(composedPreviewUrl);
        setMessage(
          `Saved the ${viewsLabel} for ${activeVariant.name} and Design Studio.`
        );
      } catch (err) {
        setMessage(`Saved the ${viewsLabel} for ${activeVariant.name}.`);
        onError(
          err instanceof Error
            ? err.message
            : "Mockup saved, but Design Studio library update failed."
        );
      }
      if (options?.closeAfter) finishAndClose();
      return true;
    } catch {
      onError("Could not save this mockup.");
      return false;
    } finally {
      setBusy(null);
    }
  };

  const handleApplyAll = async (options?: { closeAfter?: boolean }) => {
    if (!hasAnyViewArtwork) {
      onError("Upload artwork before applying.");
      return false;
    }
    clarifyTokenRef.current += 1;
    setSelectedLayerId(null);
    setBusy("Applying to all colors…");
    onError(null);
    setMessage(null);
    try {
      const snapshot = syncActiveViewArt();
      const enabledIds = new Set(enabledVariants.map((variant) => variant.id));
      const updates = new Map<string, ClientStoreColorVariant>();
      let preview: string | undefined;
      let appliedViews: BlankView[] = [];
      for (const variant of enabledVariants) {
        const result = await applyToVariant(variant, snapshot);
        updates.set(variant.id, result.variant);
        appliedViews = result.appliedViews;
        if (variant.id === activeVariant?.id || !preview) {
          preview = result.composedPreviewUrl;
        }
      }
      onVariantsChange(
        variants.map((variant) =>
          enabledIds.has(variant.id)
            ? updates.get(variant.id) || variant
            : variant
        )
      );
      const viewsLabel = describeAppliedViews(appliedViews);
      try {
        await syncToDesignLibrary(preview);
        setMessage(
          `Applied ${viewsLabel} to ${enabledVariants.length} color${
            enabledVariants.length === 1 ? "" : "s"
          } and saved to Design Studio.`
        );
      } catch (err) {
        setMessage(
          `Applied ${viewsLabel} to ${enabledVariants.length} color${
            enabledVariants.length === 1 ? "" : "s"
          }.`
        );
        onError(
          err instanceof Error
            ? err.message
            : "Colors updated, but Design Studio library update failed."
        );
      }
      if (options?.closeAfter) finishAndClose();
      return true;
    } catch {
      onError("Could not apply to all colors.");
      return false;
    } finally {
      setBusy(null);
    }
  };

  const requestSaveWithScopePrompt = (source: "header" | "save-color") => {
    if (!hasAnyViewArtwork) {
      onError("Upload artwork before saving.");
      return;
    }
    if (enabledVariants.length > 1) {
      setPendingApplyPrompt(source);
      return;
    }
    void handleSaveActive({ closeAfter: true });
  };

  useImperativeHandle(
    ref,
    () => ({
      saveAndApply: () => requestSaveWithScopePrompt("header"),
      canSave: hasAnyViewArtwork && !busy,
      busy: Boolean(busy),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- handlers close over latest state
    [hasAnyViewArtwork, busy, enabledVariants.length, activeVariant?.id, blankView]
  );

  const onSaveStateChangeRef = useRef(onSaveStateChange);
  onSaveStateChangeRef.current = onSaveStateChange;
  useEffect(() => {
    onSaveStateChangeRef.current?.({
      canSave: hasAnyViewArtwork && !busy,
      busy: Boolean(busy),
    });
  }, [hasAnyViewArtwork, busy]);

  if (enabledVariants.length === 0) {
    return (
      <section className={dashboardCardClass}>
        <div className="px-4 py-10 text-center sm:px-5">
          <p className="text-[13px] font-medium text-[#303030]">
            No colors to design yet
          </p>
          <p className={cn("mx-auto mt-1 max-w-md", dashboardTaskDetailClass)}>
            Add at least one color on this product first to open Mockup builder.
            Each color gets its own decorated mockup here.
          </p>
        </div>
      </section>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[180px_minmax(0,1fr)]">
      <aside className={cn(dashboardCardClass, "h-fit overflow-hidden")}>
        <div className="border-b border-[#ebebeb] px-4 py-3">
          <p className="text-[13px] font-semibold text-[#303030]">Colors</p>
          <p className={cn("mt-0.5", dashboardTaskDetailClass)}>
            Build a mockup per color
          </p>
        </div>
        <div className="max-h-[420px] divide-y divide-[#ebebeb] overflow-y-auto">
          {enabledVariants.map((variant) => {
            const active = variant.id === activeVariant?.id;
            const hasArt = (variant.mockupUrls || []).some(Boolean);
            return (
              <button
                key={variant.id}
                type="button"
                onClick={() => setActiveVariantId(variant.id)}
                className={cn(
                  "flex w-full items-center gap-2.5 px-4 py-2.5 text-left transition-colors",
                  active ? "bg-[#f4f7fd]" : "bg-white hover:bg-[#fafafa]"
                )}
              >
                <span
                  className="size-4 shrink-0 rounded-full border border-[#d4d4d4]"
                  style={{ backgroundColor: variant.colorHex || "#e5e5e5" }}
                />
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[#303030]">
                  {variant.name}
                </span>
                {hasArt ? (
                  <span className="inline-flex size-5 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                    <Check className="size-3" />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </aside>

      <section className={dashboardCardClass}>
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#ebebeb] px-4 py-3.5 sm:px-5">
          <div>
            <h2 className={dashboardTaskTitleClass}>
              {activeVariant?.name || "Design"}
            </h2>
            <p className={cn("mt-0.5", dashboardTaskDetailClass)}>
              Paste artwork from Illustrator or Canva (⌘V / Ctrl+V), upload a
              file, clean the background, position it, then save or apply to all
              colors.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className={cn(dashboardControlClass, "h-9")}
              disabled={Boolean(busy) || !hasAnyViewArtwork}
              onClick={() => requestSaveWithScopePrompt("save-color")}
            >
              {busy === "Saving mockup…" ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : null}
              Save this color
            </Button>
            <Button
              type="button"
              className={cn(dashboardPrimaryButtonClass, "h-9")}
              disabled={Boolean(busy) || !hasAnyViewArtwork}
              onClick={() => void handleApplyAll({ closeAfter: true })}
            >
              {busy === "Applying to all colors…" ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Sparkles className="size-3.5" />
              )}
              Apply to all colors
            </Button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row">
          <div className="flex flex-col items-center justify-center gap-3 border-b border-[#ebebeb] p-4 sm:p-6 lg:min-w-0 lg:flex-1 lg:border-b-0 lg:border-r lg:px-6 lg:py-8">
            <DesignStudioArtStage
              blankImageUrl={isColorStage ? undefined : blankSource}
              blankColorHex={blankColorHex}
              stageMode={isColorStage ? "color" : "garment"}
              stageBg={stageBg}
              layers={artLayers}
              selectedLayerId={selectedLayerId}
              onSelectLayer={handleSelectLayer}
              onChangeTransform={handleChangeLayerTransform}
              onArtworkFile={(file) => handleArtUpload(file)}
              className="max-w-[min(100%,720px)]"
            />
          </div>

          <div className="min-w-0 space-y-4 p-4 sm:p-5 lg:w-[280px] lg:shrink-0">
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
                Backdrop
              </Label>
              <div
                className="grid h-9 w-full grid-cols-2 gap-0.5 rounded-lg border border-[#e3e3e3] bg-[#f6f6f7] p-0.5"
                role="group"
                aria-label="Mockup backdrop"
              >
                {(["garment", "color"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => switchStageMode(mode)}
                    className={cn(
                      "rounded-md text-[12px] font-semibold capitalize transition-colors",
                      (design.stageMode || "garment") === mode
                        ? "bg-white text-[#303030] shadow-sm"
                        : "text-[#8a8a8a] hover:text-[#616161]"
                    )}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            {!isColorStage ? (
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
                  View
                </Label>
                <div
                  className="grid h-9 w-full grid-cols-2 gap-0.5 rounded-lg border border-[#e3e3e3] bg-[#f6f6f7] p-0.5"
                  role="group"
                  aria-label="Garment view"
                >
                  {(["front", "back"] as BlankView[]).map((view) => (
                    <button
                      key={view}
                      type="button"
                      onClick={() => switchBlankView(view)}
                      className={cn(
                        "rounded-md text-[12px] font-semibold transition-colors",
                        blankView === view
                          ? "bg-white text-[#303030] shadow-sm"
                          : "text-[#8a8a8a] hover:text-[#616161]"
                      )}
                    >
                      {garmentBlankViewLabel(view)}
                    </button>
                  ))}
                </div>
                <p className={dashboardTaskDetailClass}>
                  Front and back are separate designs. Art on the front stays on
                  the front; the back has its own artwork.
                </p>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
                Placement
              </Label>
              <div className="flex gap-2">
                <Select
                  value={activePreset?.id}
                  onValueChange={(value) => {
                    if (value) applyPreset(value);
                  }}
                >
                  <SelectTrigger
                    className={cn(
                      dashboardControlClass,
                      "h-10 min-w-0 flex-1 justify-between"
                    )}
                  >
                    <SelectValue>
                      {activePreset?.label ?? "Select placement"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {placements.map((entry) => (
                      <SelectItem key={entry.id} value={entry.id}>
                        {entry.label}
                        {entry.maxPrintWidthIn
                          ? ` · ${entry.maxPrintWidthIn}"`
                          : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="outline"
                  className={cn(dashboardControlClass, "h-10 shrink-0 px-3")}
                  disabled={!hasArtwork || !activePreset || isColorStage}
                  title="Snap artwork to the selected placement"
                  onClick={() => {
                    if (activePreset) applyPreset(activePreset.id);
                  }}
                >
                  Snap
                </Button>
              </div>
              <p className={dashboardTaskDetailClass}>
                New artwork starts on this placement. Drag to fine-tune, or Snap
                to reset.
              </p>
            </div>

            <div className="space-y-2">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
                Artwork
              </Label>
              <input
                ref={artInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                onChange={(event) => {
                  void handleArtUpload(event.target.files?.[0] ?? null);
                  event.target.value = "";
                }}
              />
              <Button
                type="button"
                className={cn(
                  dashboardPrimaryButtonClass,
                  "h-10 w-full justify-center"
                )}
                onClick={() => artInputRef.current?.click()}
              >
                <Upload className="size-3.5" />
                {hasArtwork ? "Add artwork layer" : "Upload artwork"}
              </Button>
              <p className={dashboardTaskDetailClass}>
                Tip: copy art in Illustrator/Canva, then press ⌘V / Ctrl+V here
                — no need to save a file first.
              </p>
              <Button
                type="button"
                variant="outline"
                className={cn(
                  dashboardControlClass,
                  "h-10 w-full justify-center"
                )}
                onClick={() => setPickArtworkOpen(true)}
              >
                <BookMarked className="size-3.5" />
                {customerLabel ? `${customerLabel} artwork` : "From artwork library"}
              </Button>
              {selectedLayer ? (
                <Button
                  type="button"
                  variant="outline"
                  className={cn(
                    dashboardControlClass,
                    "h-10 w-full justify-center"
                  )}
                  onClick={() => setEditImageOpen(true)}
                >
                  <Pencil className="size-3.5" />
                  Edit image
                </Button>
              ) : null}
              {hasArtwork ? (
                <p className={dashboardTaskDetailClass}>
                  Click off the logo to lock placement. Save and apply exports
                  the crisp, high-quality mockup automatically.
                </p>
              ) : null}
              {detectedPmsNote ? (
                <p className="rounded-lg border border-[#ebebeb] bg-[#fafafa] px-3 py-2 text-[12px] text-[#616161]">
                  PMS selected:{" "}
                  <span className="font-medium text-[#303030]">
                    {detectedPmsNote}
                  </span>
                </p>
              ) : null}
            </div>

            <DesignStudioLayersPanel
              layers={layerRows}
              selectedId={selectedLayerId}
              onSelect={handleSelectLayer}
              onDelete={handleDeleteLayer}
            />

            {busy ? (
              <p className="flex items-center gap-2 text-[13px] text-[#616161]">
                <Loader2 className="size-3.5 animate-spin" />
                {busy}
              </p>
            ) : null}
            {message ? (
              <p className="rounded-lg border border-[#86d4a8] bg-[#e8f5ee] px-3 py-2 text-[13px] text-[#0d5c2e]">
                {message}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {selectedLayer ? (
        <DesignStudioEditImageDialog
          open={editImageOpen}
          onOpenChange={setEditImageOpen}
          originalUrl={selectedLayer.url}
          workingUrl={activeLayerUrl(selectedLayer) || selectedLayer.url}
          fileLabel={selectedLayer.label}
          onApply={handleApplyArtworkEdit}
        />
      ) : null}

      <DesignStudioPickArtworkDialog
        open={pickArtworkOpen}
        onOpenChange={setPickArtworkOpen}
        customerId={customerId}
        customerLabel={customerLabel}
        onPick={handlePickLibraryArtwork}
      />

      {pendingApplyPrompt ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mockup-apply-scope-title"
            className="w-full max-w-md rounded-2xl border border-[#e3e3e3] bg-white p-5 shadow-xl"
          >
            <h3
              id="mockup-apply-scope-title"
              className="text-[16px] font-semibold text-[#121a2e]"
            >
              Apply artwork to colors?
            </h3>
            <p className="mt-2 text-[13px] leading-relaxed text-[#5a6478]">
              You’re editing{" "}
              <span className="font-medium text-[#303030]">
                {activeVariant?.name || "this color"}
              </span>
              , and this product has {enabledVariants.length} colors. Apply the
              same placement to every color, or only save this one?
            </p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="ghost"
                className="h-9 rounded-lg text-[13px]"
                disabled={Boolean(busy)}
                onClick={() => setPendingApplyPrompt(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="outline"
                className={cn(dashboardControlClass, "h-9")}
                disabled={Boolean(busy)}
                onClick={() => void handleSaveActive({ closeAfter: true })}
              >
                {busy === "Saving mockup…" ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : null}
                Only {activeVariant?.name || "this color"}
              </Button>
              <Button
                type="button"
                className={cn(dashboardPrimaryButtonClass, "h-9")}
                disabled={Boolean(busy)}
                onClick={() => void handleApplyAll({ closeAfter: true })}
              >
                {busy === "Applying to all colors…" ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Sparkles className="size-3.5" />
                )}
                Apply to all colors
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
});
