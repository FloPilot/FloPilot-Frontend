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
import {
  compressStoreMockupDataUrl,
  isImageUpload,
  readImagePreviewDataUrl,
} from "@/lib/artwork-preview";
import type {
  ClientStoreColorVariant,
  ClientStoreDesignArtLayer,
  ClientStoreDesignTransform,
  ClientStoreProductDesign,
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
  transformFromPreset,
  transformsApproxEqual,
  type GarmentBlankView,
} from "@/lib/order-design-mockup";
import { getDesignPlacementPresets } from "@/lib/shop-settings";
import { upsertStoreDesignToLibrary } from "@/lib/store-design-library";
import { useImageBackgroundColor } from "@/lib/use-image-background-color";
import { cn } from "@/lib/utils";

type BlankView = GarmentBlankView;

const VIEW_SLOT: Record<BlankView, number> = { front: 0, back: 1 };

function resolveVariantHex(variant?: ClientStoreColorVariant | null): string {
  return variant?.colorHex?.trim() || "#9CA3AF";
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

function initialDesign(
  design: ClientStoreProductDesign | undefined
): ClientStoreProductDesign {
  const artLayers = normalizeArtLayers(design);
  const primary = syncPrimaryFromLayers(artLayers);
  return {
    stageMode: design?.stageMode ?? "garment",
    blankView: design?.blankView ?? "front",
    ...design,
    artLayers: toStoreArtLayers(artLayers),
    transform: primary.transform ?? design?.transform ?? defaultTransform(),
    artworkUrl: primary.artworkUrl,
    artworkCleanUrl: primary.artworkCleanUrl,
    backgroundRemoved: primary.backgroundRemoved,
  };
}

function designWithLayers(
  design: ClientStoreProductDesign,
  layers: DesignMockupArtLayer[],
  patch: Partial<ClientStoreProductDesign> = {}
): ClientStoreProductDesign {
  const primary = syncPrimaryFromLayers(layers);
  return {
    ...design,
    ...patch,
    artLayers: toStoreArtLayers(layers),
    artworkUrl: primary.artworkUrl,
    artworkCleanUrl: primary.artworkCleanUrl,
    backgroundRemoved: primary.backgroundRemoved,
    transform: primary.transform || design.transform || defaultTransform(),
    updatedAt: new Date().toISOString(),
  };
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

  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(() => {
    const layers = normalizeArtLayers(designProp);
    return layers[layers.length - 1]?.id ?? null;
  });
  const [activeVariantId, setActiveVariantId] = useState(
    enabledVariants[0]?.id || ""
  );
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
    designRef.current = next;
    setDesign(next);
    onDesignChange(next);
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
      onError("Upload a PNG, JPG, or WebP artwork file.");
      return;
    }
    onError(null);
    const dataUrl = await readImagePreviewDataUrl(file);
    if (!dataUrl.previewUrl) {
      onError("Could not read that artwork.");
      return;
    }
    // Honor the Placement dropdown currently shown (e.g. Front left chest)
    // instead of silently dropping art in the center.
    const placementTransform = resolvePlacementTransform();
    const layer = createArtLayer(
      dataUrl.previewUrl,
      placementTransform,
      file.name.replace(/\.[^.]+$/, "") || "Artwork"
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
    setMessage(null);
  };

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
    setBlankView(view);
    patchDesign({ blankView: view });
  };

  const composeForVariant = async (
    variant: ClientStoreColorVariant
  ): Promise<string> => {
    // Compose from the latest committed design so save never uses a stale
    // centered transform after the user dragged or picked a placement.
    const current = designRef.current;
    let layers = normalizeArtLayers(current);
    const preset =
      current.stageMode === "color"
        ? null
        : placements.find((entry) => entry.id === current.placementPresetId) ||
          activePreset ||
          null;
    // Safety net: Placement says left chest (etc.) but layer transform is still
    // the stock center default — honor the preset so the export matches the UI.
    if (preset) {
      const presetTransform = transformFromPreset(preset);
      if (!transformsApproxEqual(presetTransform, defaultTransform())) {
        let changed = false;
        layers = layers.map((layer) => {
          if (!isApproxDefaultTransform(layer.transform)) return layer;
          changed = true;
          return { ...layer, transform: presetTransform };
        });
        if (changed) {
          commitDesign(designWithLayers(designRef.current, layers));
        }
      }
    }
    const selected =
      layers.find((layer) => layer.id === selectedLayerId) ||
      layers[layers.length - 1] ||
      null;
    const transform =
      selected?.transform ||
      current.transform ||
      (preset ? transformFromPreset(preset) : defaultTransform());
    const composed = await composeDesignMockup({
      blankImageUrl:
        current.stageMode === "color"
          ? undefined
          : blankSourceFor(variant, slot),
      blankColorHex: resolveVariantHex(variant),
      stageMode: current.stageMode === "color" ? "color" : "garment",
      applyColorOverlay: false,
      artworkUrl: activeLayerUrl(selected) || current.artworkUrl,
      transform,
      artworkLayers: artLayersForCompose(layers),
    });
    return compressStoreMockupDataUrl(composed);
  };

  const applyToVariant = async (
    variant: ClientStoreColorVariant
  ): Promise<{ variant: ClientStoreColorVariant; composedPreviewUrl: string }> => {
    const composed = await composeForVariant(variant);
    return {
      composedPreviewUrl: composed,
      variant: {
        ...variant,
        blankMockupUrls: recordBlank(variant, slot),
        mockupUrls: setMockupSlot(variant.mockupUrls || [], slot, composed),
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
    if (!hasArtwork) {
      onError("Upload artwork before saving.");
      return false;
    }
    setBusy("Saving mockup…");
    onError(null);
    setMessage(null);
    try {
      const { variant: updated, composedPreviewUrl } =
        await applyToVariant(activeVariant);
      onVariantsChange(
        variants.map((variant) =>
          variant.id === activeVariant.id ? updated : variant
        )
      );
      try {
        await syncToDesignLibrary(composedPreviewUrl);
        setMessage(
          `Saved the ${blankView} mockup for ${activeVariant.name} and Design Studio.`
        );
      } catch (err) {
        setMessage(
          `Saved the ${blankView} mockup for ${activeVariant.name}.`
        );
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
    if (!hasArtwork) {
      onError("Upload artwork before applying.");
      return false;
    }
    setBusy("Applying to all colors…");
    onError(null);
    setMessage(null);
    try {
      const enabledIds = new Set(enabledVariants.map((variant) => variant.id));
      const updates = new Map<string, ClientStoreColorVariant>();
      let preview: string | undefined;
      for (const variant of enabledVariants) {
        const result = await applyToVariant(variant);
        updates.set(variant.id, result.variant);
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
      try {
        await syncToDesignLibrary(preview);
        setMessage(
          `Applied to ${enabledVariants.length} color${
            enabledVariants.length === 1 ? "" : "s"
          } on the ${blankView} and saved to Design Studio.`
        );
      } catch (err) {
        setMessage(
          `Applied to ${enabledVariants.length} color${
            enabledVariants.length === 1 ? "" : "s"
          } on the ${blankView}.`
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
    if (!hasArtwork) {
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
      canSave: hasArtwork && !busy,
      busy: Boolean(busy),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- handlers close over latest state
    [hasArtwork, busy, enabledVariants.length, activeVariant?.id, blankView]
  );

  const onSaveStateChangeRef = useRef(onSaveStateChange);
  onSaveStateChangeRef.current = onSaveStateChange;
  useEffect(() => {
    onSaveStateChangeRef.current?.({
      canSave: hasArtwork && !busy,
      busy: Boolean(busy),
    });
  }, [hasArtwork, busy]);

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
              Upload artwork, clean the background, position it, then save or
              apply to all colors.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className={cn(dashboardControlClass, "h-9")}
              disabled={Boolean(busy) || !hasArtwork}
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
              disabled={Boolean(busy) || !hasArtwork}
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
              onSelectLayer={setSelectedLayerId}
              onChangeTransform={handleChangeLayerTransform}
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
                  Front saves to the first mockup slot, back to the second.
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
                accept="image/png,image/jpeg,image/webp"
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
                From artwork library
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
              onSelect={setSelectedLayerId}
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
