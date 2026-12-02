"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  GripVertical,
  ImagePlus,
  Loader2,
  Menu,
  Monitor,
  Plus,
  Smartphone,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import { DesignStudioEditImageDialog } from "@/components/design-studio/design-studio-edit-image-dialog";
import { StoreFooter } from "@/components/stores/store-footer";
import { StoreSectionRenderer } from "@/components/stores/store-section-renderer";
import {
  ThemeSettingsPanel,
  type ThemeSettingId,
} from "@/components/stores/theme-settings-panel";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { readStoreMockupDataUrl } from "@/lib/artwork-preview";
import {
  STORE_WIDGET_LIBRARY,
  createSectionFromWidget,
  ensureStoreTheme,
  getPageById,
  heroContentBlockLabel,
  ensureStoreNavigation,
  normalizeHeroContentOrder,
  normalizeStoreFooter,
  normalizeStoreNavLogoSize,
  normalizeThemeDesign,
  sectionTypeLabel,
  storeNavHeaderBarClass,
  storeNavLogoFallbackClass,
  storeNavLogoImageClass,
  themeDesignClassName,
  themeDesignStyle,
  updatePageSections,
  updateThemeDesign,
  updateThemeFooter,
  updateThemeNavigation,
  type ClientStoreCollection,
  type ClientStoreSection,
  type ClientStoreTheme,
  type StoreHeroContentBlock,
  type StoreHeroImagePosition,
  type StoreSectionType,
} from "@/lib/client-store-theme";
import { storeThemeFontClassName } from "@/lib/store-theme-fonts";
import type { ClientStore } from "@/lib/client-stores";
import {
  dashboardControlClass,
  dashboardPrimaryButtonClass,
  dashboardSelectContentClass,
  dashboardSelectItemClass,
} from "@/lib/dashboard-styles";
import {
  CUSTOMER_ACCENT_OPTIONS,
  type CustomerAccentKey,
} from "@/lib/production-customer-colors";
import { cn } from "@/lib/utils";

type EditorFocus =
  | { kind: "outline" }
  | { kind: "header" }
  | { kind: "footer" }
  | { kind: "section"; id: string };

type PreviewWidth = "desktop" | "mobile";

const COLOR_PRESETS = [
  "#ffffff",
  "#f6f6f7",
  "#303030",
  "#121a2e",
  "#2762ff",
  "#eef1ff",
  "#ecfdf5",
  "#fff7ed",
];

const HERO_IMAGE_POSITIONS: {
  value: StoreHeroImagePosition;
  label: string;
}[] = [
  { value: "left top", label: "Top left" },
  { value: "center top", label: "Top" },
  { value: "right top", label: "Top right" },
  { value: "left center", label: "Left" },
  { value: "center center", label: "Center" },
  { value: "right center", label: "Right" },
  { value: "left bottom", label: "Bottom left" },
  { value: "center bottom", label: "Bottom" },
  { value: "right bottom", label: "Bottom right" },
];

function SortableSectionRow({
  section,
  selected,
  expanded,
  expandable,
  onSelect,
  onToggleExpanded,
  onToggleEnabled,
}: {
  section: ClientStoreSection;
  selected: boolean;
  expanded: boolean;
  expandable: boolean;
  onSelect: () => void;
  onToggleExpanded: () => void;
  onToggleEnabled: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: section.id });
  const label = section.settings.title || sectionTypeLabel(section.type);

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={cn(
        "group flex h-8 w-full items-center gap-0.5 rounded-lg pr-1 text-left",
        isDragging
          ? "z-20 bg-white shadow-[0_8px_24px_rgba(26,26,26,0.12)]"
          : selected
            ? "bg-[#f1f1f1]"
            : "hover:bg-[#f6f6f7]"
      )}
    >
      <button
        type="button"
        className={cn(
          "inline-flex size-6 shrink-0 cursor-grab items-center justify-center rounded-md text-[#c0c0c4]",
          "hover:text-[#616161] active:cursor-grabbing",
          isDragging && "cursor-grabbing text-[#616161]"
        )}
        aria-label={`Drag ${label}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-3.5" />
      </button>
      {expandable ? (
        <button
          type="button"
          onClick={onToggleExpanded}
          className="inline-flex size-5 shrink-0 items-center justify-center rounded text-[#616161] hover:bg-[#ebebeb]"
          aria-label={expanded ? `Collapse ${label}` : `Expand ${label}`}
        >
          <ChevronRight
            className={cn(
              "size-3.5 transition-transform",
              expanded && "rotate-90"
            )}
          />
        </button>
      ) : (
        <span className="size-5 shrink-0" />
      )}
      <button
        type="button"
        onClick={onSelect}
        className="min-w-0 flex-1 truncate text-left text-[13px] text-[#303030]"
      >
        {label}
      </button>
      <button
        type="button"
        onClick={onToggleEnabled}
        className={cn(
          "inline-flex size-6 shrink-0 items-center justify-center rounded-md text-[#8a8a8a]",
          section.enabled
            ? "opacity-0 group-hover:opacity-100 focus:opacity-100"
            : "opacity-100"
        )}
        aria-label={section.enabled ? `Hide ${label}` : `Show ${label}`}
        title={section.enabled ? "Hide section" : "Show section"}
      >
        {section.enabled ? (
          <Eye className="size-3.5" />
        ) : (
          <EyeOff className="size-3.5" />
        )}
      </button>
    </div>
  );
}

function SortableHeroContentRow({
  block,
  index,
}: {
  block: StoreHeroContentBlock;
  index: number;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: block });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={cn(
        "flex items-center gap-1 rounded-lg border bg-white px-1 py-1.5",
        isDragging
          ? "z-20 border-brand-primary/40 shadow-[0_8px_24px_rgba(26,26,26,0.12)]"
          : "border-[#e3e3e3]"
      )}
    >
      <button
        type="button"
        className={cn(
          "inline-flex size-7 shrink-0 cursor-grab items-center justify-center rounded-md text-[#c0c0c4] transition-colors",
          "hover:bg-[#f1f1f1] hover:text-[#616161] active:cursor-grabbing",
          isDragging && "cursor-grabbing text-[#616161]"
        )}
        aria-label={`Drag ${heroContentBlockLabel(block)}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-3.5" />
      </button>
      <div className="min-w-0 flex-1 px-1.5">
        <p className="text-[12px] font-medium text-[#303030]">
          {heroContentBlockLabel(block)}
        </p>
      </div>
      <span className="pr-2 text-[10px] tabular-nums text-[#c0c0c4]">
        {index + 1}
      </span>
    </div>
  );
}

export function StoreCustomizeBuilder({
  store,
  theme,
  onThemeChange,
  activePageId,
  onActivePageChange,
  accentColorKey,
  onAccentChange,
  headline,
  description,
  onHeadlineChange,
  onDescriptionChange,
  pageBackgroundColor,
  onPageBackgroundColorChange,
  onSave,
  onUploadLogo,
  onClearLogo,
  logoOriginalUrl,
  onLogoUrlChange,
  onHomeHeroDraftChange,
  saving,
  uploadingAsset,
  showSave = true,
  onExit,
  editorTitle = "Theme editor",
  previewWidth: previewWidthProp,
  onPreviewWidthChange,
  hideToolbar = false,
  themeSettingsOpen = false,
  onThemeSettingsOpenChange,
}: {
  store: ClientStore;
  theme: ClientStoreTheme;
  onThemeChange: (theme: ClientStoreTheme) => void;
  activePageId: string | null;
  onActivePageChange: (pageId: string) => void;
  accentColorKey: CustomerAccentKey | null;
  onAccentChange: (value: CustomerAccentKey | null) => void;
  headline: string;
  description: string;
  onHeadlineChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  pageBackgroundColor?: string;
  onPageBackgroundColorChange?: (value: string) => void;
  onSave: () => void;
  onUploadLogo: (file: File | null) => void;
  onUploadHero: (file: File | null) => void;
  onClearLogo: () => void;
  onClearHero: () => void;
  /** Restore target when toggling Remove background off in the logo editor. */
  logoOriginalUrl?: string;
  /** Apply a cleaned / edited logo data URL (or remote URL) without re-uploading a file. */
  onLogoUrlChange?: (url: string) => void;
  /** Keeps the header hero image in sync when the home hero section image changes. */
  onHomeHeroDraftChange?: (url: string) => void;
  saving: boolean;
  uploadingAsset: "logo" | "hero" | null;
  showSave?: boolean;
  /** When set, shows Exit back to Themes overview (Shopify-style editor shell). */
  onExit?: () => void;
  editorTitle?: string;
  previewWidth?: PreviewWidth;
  onPreviewWidthChange?: (width: PreviewWidth) => void;
  /** Hide the in-canvas bar when the app header is the theme editor header. */
  hideToolbar?: boolean;
  /** Replaces the Header / Template list with theme settings. */
  themeSettingsOpen?: boolean;
  onThemeSettingsOpenChange?: (open: boolean) => void;
}) {
  const activePage = getPageById(theme, activePageId);
  const pageSections = activePage?.sections || [];

  const [focus, setFocus] = useState<EditorFocus>({ kind: "outline" });
  const [expandedSectionIds, setExpandedSectionIds] = useState<string[]>([]);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [internalPreviewWidth, setInternalPreviewWidth] =
    useState<PreviewWidth>("desktop");
  const previewWidth = previewWidthProp ?? internalPreviewWidth;
  const setPreviewWidth = onPreviewWidthChange ?? setInternalPreviewWidth;
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [themeSettingId, setThemeSettingId] = useState<ThemeSettingId | null>(
    null
  );
  const themeDesign = normalizeThemeDesign(theme.design);

  useEffect(() => {
    setFocus({ kind: "outline" });
    setLibraryOpen(false);
  }, [activePage?.id]);

  useEffect(() => {
    if (themeSettingsOpen) {
      setLibraryOpen(false);
      return;
    }
    setThemeSettingId(null);
  }, [themeSettingsOpen]);

  const accent =
    CUSTOMER_ACCENT_OPTIONS.find((opt) => opt.key === accentColorKey) ||
    CUSTOMER_ACCENT_OPTIONS[0];

  const selectedSectionId = focus.kind === "section" ? focus.id : null;
  const selectedSection =
    pageSections.find((section) => section.id === selectedSectionId) || null;

  const publicProducts = useMemo(
    () =>
      (store.products || [])
        .filter((product) => product.enabled)
        .map((product) => ({
          id: product.id,
          name: product.name,
          description: product.description,
          insights: product.insights,
          brand: product.brand,
          color: product.color,
          colors: product.colors,
          colorVariants: product.colorVariants,
          productKind: product.productKind,
          sizes: product.sizes,
          mockupUrl: product.mockupUrl,
          galleryUrls: product.galleryUrls,
          tags: product.tags || [],
          sellPrice: product.sellPrice,
          decorationType: product.decorationType,
          decorationLocations: product.decorationLocations || [],
          minOrderQty: product.minOrderQty,
          setupFee: product.setupFee,
          priceBreaks: product.priceBreaks || [],
        })),
    [store.products]
  );

  const updateSections = (sections: ClientStoreSection[]) => {
    if (!activePage) return;
    onThemeChange(updatePageSections(theme, activePage.id, sections));
  };

  const patchSection = (
    sectionId: string,
    patch: Partial<ClientStoreSection> | ((current: ClientStoreSection) => ClientStoreSection)
  ) => {
    updateSections(
      pageSections.map((section) => {
        if (section.id !== sectionId) return section;
        return typeof patch === "function" ? patch(section) : { ...section, ...patch };
      })
    );
  };

  const patchSectionSettings = (
    sectionId: string,
    settingsPatch: Partial<ClientStoreSection["settings"]>
  ) => {
    patchSection(sectionId, (current) => ({
      ...current,
      settings: { ...current.settings, ...settingsPatch },
    }));
  };

  const addSection = (type: StoreSectionType) => {
    const section = createSectionFromWidget(type, pageSections.length);
    updateSections([...pageSections, section]);
    setFocus({ kind: "section", id: section.id });
    setExpandedSectionIds((current) =>
      current.includes(section.id) ? current : [...current, section.id]
    );
    setLibraryOpen(false);
  };

  const moveSection = (sectionId: string, direction: -1 | 1) => {
    const index = pageSections.findIndex((section) => section.id === sectionId);
    if (index < 0) return;
    const next = index + direction;
    if (next < 0 || next >= pageSections.length) return;
    const copy = pageSections.slice();
    const [row] = copy.splice(index, 1);
    copy.splice(next, 0, row);
    updateSections(copy);
  };

  const handleSectionDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = pageSections.findIndex(
      (section) => section.id === active.id
    );
    const newIndex = pageSections.findIndex(
      (section) => section.id === over.id
    );
    if (oldIndex < 0 || newIndex < 0) return;
    updateSections(arrayMove(pageSections, oldIndex, newIndex));
  };

  const sectionSensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const removeSection = (sectionId: string) => {
    const target = pageSections.find((section) => section.id === sectionId);
    if (target?.type === "product_detail") return;
    const next = pageSections.filter((section) => section.id !== sectionId);
    updateSections(next);
    if (selectedSectionId === sectionId) {
      setFocus({ kind: "outline" });
    }
  };

  const navigation = ensureStoreNavigation(theme.navigation, theme.pages);
  const footer = normalizeStoreFooter(theme.footer);
  const patchNavigation = (
    patch: Partial<typeof navigation>
  ) => {
    onThemeChange(
      updateThemeNavigation(theme, {
        ...navigation,
        ...patch,
      })
    );
  };

  const openFooter = () => {
    setLibraryOpen(false);
    onThemeSettingsOpenChange?.(false);
    setFocus({ kind: "footer" });
  };

  const openSection = (sectionId: string) => {
    setLibraryOpen(false);
    onThemeSettingsOpenChange?.(false);
    setFocus({ kind: "section", id: sectionId });
    setExpandedSectionIds((current) =>
      current.includes(sectionId) ? current : [...current, sectionId]
    );
  };

  const toggleExpanded = (sectionId: string) => {
    setExpandedSectionIds((current) =>
      current.includes(sectionId)
        ? current.filter((id) => id !== sectionId)
        : [...current, sectionId]
    );
  };

  const availableWidgets = useMemo(() => {
    const hasProductDetail = pageSections.some(
      (section) => section.type === "product_detail"
    );
    return STORE_WIDGET_LIBRARY.filter((widget) => {
      if (widget.type === "product_detail") {
        return activePage?.handle === "product" && !hasProductDetail;
      }
      return true;
    });
  }, [pageSections, activePage?.handle]);

  const uploadImage = async (
    fieldKey: string,
    file: File | null,
    onUrl: (url: string) => void
  ) => {
    if (!file) return;
    setUploadingField(fieldKey);
    try {
      const { previewUrl, error } = await readStoreMockupDataUrl(file);
      if (error || !previewUrl) return;
      onUrl(previewUrl);
    } finally {
      setUploadingField(null);
    }
  };

  const pageSelectStyle = {
    backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="%238a8a8a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>'
    )}")`,
  };

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-white">
      <h2 className="sr-only">{editorTitle}</h2>
      {hideToolbar ? null : (
      <div className="relative flex h-12 shrink-0 items-center gap-2 border-b border-[#ebebeb] px-3">
        {onExit ? (
          <button
            type="button"
            onClick={onExit}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-[#303030] hover:bg-[#f1f1f1]"
          >
            <ArrowLeft className="size-3.5" />
            Exit
          </button>
        ) : null}
        <select
          value={activePage?.id || ""}
          onChange={(event) => onActivePageChange(event.target.value)}
          aria-label="Template"
          className="h-8 max-w-[220px] appearance-none rounded-lg border border-[#e3e3e3] bg-white bg-[length:12px] bg-[right_8px_center] bg-no-repeat pl-2.5 pr-7 text-[13px] font-medium text-[#303030]"
          style={pageSelectStyle}
        >
          {theme.pages.map((page) => (
            <option key={page.id} value={page.id}>
              {page.title}
            </option>
          ))}
        </select>
        <div className="pointer-events-none absolute left-1/2 hidden -translate-x-1/2 items-center gap-2 md:flex">
          <span className="max-w-[220px] truncate text-[13px] font-medium text-[#303030]">
            {store.name}
          </span>
          <span className="rounded-md bg-[#cdfee1] px-1.5 py-0.5 text-[11px] font-semibold text-[#0c5132]">
            Current
          </span>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <div className="flex rounded-lg border border-[#e3e3e3] p-0.5">
            <button
              type="button"
              aria-label="Desktop preview"
              onClick={() => setPreviewWidth("desktop")}
              className={cn(
                "inline-flex size-7 items-center justify-center rounded-md",
                previewWidth === "desktop"
                  ? "bg-[#f1f1f1] text-[#303030]"
                  : "text-[#8a8a8a] hover:text-[#303030]"
              )}
            >
              <Monitor className="size-3.5" />
            </button>
            <button
              type="button"
              aria-label="Mobile preview"
              onClick={() => setPreviewWidth("mobile")}
              className={cn(
                "inline-flex size-7 items-center justify-center rounded-md",
                previewWidth === "mobile"
                  ? "bg-[#f1f1f1] text-[#303030]"
                  : "text-[#8a8a8a] hover:text-[#303030]"
              )}
            >
              <Smartphone className="size-3.5" />
            </button>
          </div>
          {showSave ? (
            <Button
              type="button"
              className={dashboardPrimaryButtonClass}
              disabled={saving}
              onClick={onSave}
            >
              {saving ? <Loader2 className="size-4 animate-spin" /> : null}
              Save
            </Button>
          ) : null}
        </div>
      </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <aside className="flex max-h-[46vh] min-h-0 w-full shrink-0 flex-col border-b border-[#ebebeb] bg-white lg:max-h-none lg:w-[280px] lg:border-b-0 lg:border-r">
          {libraryOpen ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <button
                type="button"
                onClick={() => setLibraryOpen(false)}
                className="flex h-11 shrink-0 items-center gap-2 border-b border-[#ebebeb] px-3 text-left text-[13px] font-semibold text-[#303030] hover:bg-[#fafafa]"
              >
                <ArrowLeft className="size-3.5" />
                Add section
              </button>
              <div className="min-h-0 flex-1 overflow-y-auto p-2">
                {availableWidgets.map((widget) => (
                  <button
                    key={widget.type}
                    type="button"
                    onClick={() => addSection(widget.type)}
                    className="w-full rounded-lg px-2.5 py-2 text-left hover:bg-[#f6f6f7]"
                  >
                    <p className="text-[13px] font-medium text-[#303030]">
                      {widget.label}
                    </p>
                    <p className="text-[12px] leading-snug text-[#8a8a8a]">
                      {widget.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ) : themeSettingsOpen ? (
            <ThemeSettingsPanel
              activeId={themeSettingId}
              onOpen={setThemeSettingId}
              onBack={() => setThemeSettingId(null)}
              design={themeDesign}
              onDesignChange={(patch) =>
                onThemeChange(updateThemeDesign(theme, patch))
              }
              accentColorKey={accentColorKey}
              onAccentChange={onAccentChange}
              pageBackgroundColor={pageBackgroundColor || "#ffffff"}
              onPageBackgroundColorChange={(value) =>
                onPageBackgroundColorChange?.(value)
              }
              headline={headline}
              description={description}
              onHeadlineChange={onHeadlineChange}
              onDescriptionChange={onDescriptionChange}
              logoUrl={store.logoUrl}
              logoOriginalUrl={logoOriginalUrl || store.logoUrl}
              uploadingLogo={uploadingAsset === "logo"}
              onUploadLogo={onUploadLogo}
              onClearLogo={onClearLogo}
              onLogoUrlChange={onLogoUrlChange}
              customerId={store.customerId}
              storeName={store.name}
            />
          ) : focus.kind === "header" ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <button
                type="button"
                onClick={() => setFocus({ kind: "outline" })}
                className="flex h-11 shrink-0 items-center gap-2 border-b border-[#ebebeb] px-3 text-left text-[13px] font-semibold text-[#303030] hover:bg-[#fafafa]"
              >
                <ArrowLeft className="size-3.5" />
                Header
              </button>
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4">
                <p className="text-[12px] leading-relaxed text-[#8a8a8a]">
                  Logo, store name, and the links across the top of the store.
                </p>
                <AssetUploadField
                  label="Logo"
                  url={
                    navigation.logoMode === "none" ? undefined : store.logoUrl
                  }
                  originalUrl={logoOriginalUrl || store.logoUrl}
                  uploading={uploadingAsset === "logo"}
                  editLabel="Store logo"
                  onUpload={(file) => {
                    patchNavigation({ logoMode: "store" });
                    onUploadLogo(file);
                  }}
                  onClear={() => {
                    patchNavigation({ logoMode: "none" });
                    onClearLogo();
                  }}
                  onApplyEdited={
                    onLogoUrlChange
                      ? (cleanUrl) => {
                          patchNavigation({ logoMode: "store" });
                          onLogoUrlChange(cleanUrl);
                        }
                      : undefined
                  }
                />
                <SegmentedChoices
                  label="Logo"
                  value={navigation.logoMode === "none" ? "hide" : "show"}
                  options={[
                    { value: "show", label: "Show" },
                    { value: "hide", label: "Hide" },
                  ]}
                  onChange={(value) =>
                    patchNavigation({
                      logoMode: value === "hide" ? "none" : "store",
                    })
                  }
                />
                {navigation.logoMode !== "none" ? (
                  <SegmentedChoices
                    label="Logo size"
                    value={normalizeStoreNavLogoSize(navigation.logoSize)}
                    columns={3}
                    options={[
                      { value: "small", label: "Small" },
                      { value: "medium", label: "Medium" },
                      { value: "large", label: "Large" },
                    ]}
                    onChange={(logoSize) => patchNavigation({ logoSize })}
                  />
                ) : null}
                <button
                  type="button"
                  onClick={() =>
                    patchNavigation({
                      showStoreName: navigation.showStoreName === false,
                    })
                  }
                  className={cn(
                    "flex h-9 w-full items-center justify-between rounded-lg border px-2.5 text-[13px]",
                    navigation.showStoreName !== false
                      ? "border-[#303030] bg-[#f6f6f7] text-[#303030]"
                      : "border-[#e3e3e3] text-[#616161] hover:bg-[#fafafa]"
                  )}
                >
                  Store name
                  <span className="text-[12px] font-medium">
                    {navigation.showStoreName !== false ? "On" : "Off"}
                  </span>
                </button>
                <div>
                  <Label className="text-[12px]">Menu</Label>
                  <p className="mt-1 text-[12px] leading-relaxed text-[#8a8a8a]">
                    Rename or hide a link. Dropdown menus stay under Online
                    Store, then Settings.
                  </p>
                  <div className="mt-2 space-y-1.5">
                    {navigation.items.map((item) => (
                      <div key={item.id} className="flex items-center gap-1.5">
                        <Input
                          value={item.label}
                          onChange={(event) =>
                            patchNavigation({
                              items: navigation.items.map((entry) =>
                                entry.id === item.id
                                  ? { ...entry, label: event.target.value }
                                  : entry
                              ),
                            })
                          }
                          className="h-8 border-[#e3e3e3] text-[13px]"
                        />
                        <button
                          type="button"
                          aria-label={
                            item.enabled === false ? "Show link" : "Hide link"
                          }
                          onClick={() =>
                            patchNavigation({
                              items: navigation.items.map((entry) =>
                                entry.id === item.id
                                  ? { ...entry, enabled: entry.enabled === false }
                                  : entry
                              ),
                            })
                          }
                          className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-[#616161] hover:bg-[#f1f1f1]"
                        >
                          {item.enabled === false ? (
                            <EyeOff className="size-3.5" />
                          ) : (
                            <Eye className="size-3.5" />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : focus.kind === "footer" ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <button
                type="button"
                onClick={() => setFocus({ kind: "outline" })}
                className="flex h-11 shrink-0 items-center gap-2 border-b border-[#ebebeb] px-3 text-left text-[13px] font-semibold text-[#303030] hover:bg-[#fafafa]"
              >
                <ArrowLeft className="size-3.5" />
                Footer
              </button>
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4">
                <p className="text-[12px] leading-relaxed text-[#8a8a8a]">
                  The note at the bottom of every page.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    onThemeChange(
                      updateThemeFooter(theme, { enabled: !footer.enabled })
                    )
                  }
                  className={cn(
                    "flex h-9 w-full items-center justify-between rounded-lg border px-2.5 text-[13px]",
                    footer.enabled
                      ? "border-[#303030] bg-[#f6f6f7] text-[#303030]"
                      : "border-[#e3e3e3] text-[#616161] hover:bg-[#fafafa]"
                  )}
                >
                  Footer
                  <span className="text-[12px] font-medium">
                    {footer.enabled ? "On" : "Off"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onThemeChange(
                      updateThemeFooter(theme, {
                        showStoreName: !footer.showStoreName,
                      })
                    )
                  }
                  className={cn(
                    "flex h-9 w-full items-center justify-between rounded-lg border px-2.5 text-[13px]",
                    footer.showStoreName
                      ? "border-[#303030] bg-[#f6f6f7] text-[#303030]"
                      : "border-[#e3e3e3] text-[#616161] hover:bg-[#fafafa]"
                  )}
                >
                  Store name
                  <span className="text-[12px] font-medium">
                    {footer.showStoreName ? "On" : "Off"}
                  </span>
                </button>
                <div>
                  <Label className="text-[12px]">Note</Label>
                  <Textarea
                    value={footer.text}
                    onChange={(event) =>
                      onThemeChange(
                        updateThemeFooter(theme, { text: event.target.value })
                      )
                    }
                    placeholder="Questions? Email the shop."
                    className="mt-1.5 min-h-[88px] border-[#e3e3e3] text-[13px]"
                  />
                </div>
              </div>
            </div>
          ) : focus.kind === "section" && selectedSection ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <button
                type="button"
                onClick={() => setFocus({ kind: "outline" })}
                className="flex h-11 shrink-0 items-center gap-2 border-b border-[#ebebeb] px-3 text-left text-[13px] font-semibold text-[#303030] hover:bg-[#fafafa]"
              >
                <ArrowLeft className="size-3.5" />
                {activePage?.title || "Template"}
              </button>
              <div className="min-h-0 flex-1 overflow-hidden">
                <SectionSettingsPanel
                  section={selectedSection}
                  collections={theme.collections}
                  pages={theme.pages}
                  uploadingField={uploadingField}
                  onUploadImage={uploadImage}
                  onPatchSettings={(patch) =>
                    patchSectionSettings(selectedSection.id, patch)
                  }
                  onToggleEnabled={() =>
                    patchSection(selectedSection.id, {
                      enabled: !selectedSection.enabled,
                    })
                  }
                  onMoveUp={() => moveSection(selectedSection.id, -1)}
                  onMoveDown={() => moveSection(selectedSection.id, 1)}
                  onRemove={() => removeSection(selectedSection.id)}
                  canRemove={selectedSection.type !== "product_detail"}
                  syncHeroImageDraft={activePage?.handle === "home"}
                  onHeroImageDraft={onHomeHeroDraftChange}
                />
              </div>
            </div>
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto px-2 py-3">
              <p className="px-2 pb-1 text-[12px] font-medium text-[#616161]">
                Header
              </p>
              <button
                type="button"
                onClick={() => {
                  setLibraryOpen(false);
                  setFocus({ kind: "header" });
                }}
                className={cn(
                  "flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-[13px] text-[#303030] hover:bg-[#f6f6f7]",
                  focus.kind === "header" && "bg-[#f1f1f1]"
                )}
              >
                <Menu className="size-3.5 shrink-0 text-[#616161]" />
                <span className="min-w-0 flex-1 truncate">Header</span>
              </button>

              <p className="px-2 pb-1 pt-4 text-[12px] font-medium text-[#616161]">
                Template
              </p>
              {pageSections.length === 0 ? (
                <p className="px-2 py-3 text-[12px] leading-relaxed text-[#8a8a8a]">
                  This page has no sections yet.
                </p>
              ) : (
                <DndContext
                  sensors={sectionSensors}
                  collisionDetection={closestCenter}
                  modifiers={[restrictToVerticalAxis]}
                  onDragEnd={handleSectionDragEnd}
                >
                  <SortableContext
                    items={pageSections.map((section) => section.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div>
                      {pageSections.map((section) => {
                        const expandable = section.type === "hero";
                        const expanded = expandedSectionIds.includes(section.id);
                        const blocks = expandable
                          ? normalizeHeroContentOrder(
                              section.settings.heroContentOrder
                            )
                          : [];
                        return (
                          <div key={section.id}>
                            <SortableSectionRow
                              section={section}
                              selected={selectedSectionId === section.id}
                              expanded={expanded}
                              expandable={expandable}
                              onSelect={() => openSection(section.id)}
                              onToggleExpanded={() => toggleExpanded(section.id)}
                              onToggleEnabled={() =>
                                patchSection(section.id, {
                                  enabled: !section.enabled,
                                })
                              }
                            />
                            {expandable && expanded
                              ? blocks.map((block) => (
                                  <button
                                    key={block}
                                    type="button"
                                    onClick={() => openSection(section.id)}
                                    className="ml-8 flex h-7 w-[calc(100%-2rem)] items-center rounded-md px-2 text-left text-[12px] text-[#616161] hover:bg-[#f6f6f7]"
                                  >
                                    {heroContentBlockLabel(block)}
                                  </button>
                                ))
                              : null}
                          </div>
                        );
                      })}
                    </div>
                  </SortableContext>
                </DndContext>
              )}
              <button
                type="button"
                onClick={() => setLibraryOpen(true)}
                className="mt-1 inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-brand-primary hover:bg-[#f4f7ff]"
              >
                <Plus className="size-3.5" />
                Add section
              </button>

              <p className="px-2 pb-1 pt-4 text-[12px] font-medium text-[#616161]">
                Footer
              </p>
              <button
                type="button"
                onClick={openFooter}
                className={cn(
                  "flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-[13px] text-[#303030] hover:bg-[#f6f6f7]",
                  focus.kind === "footer" && "bg-[#f1f1f1]"
                )}
              >
                <Menu className="size-3.5 shrink-0 text-[#616161]" />
                <span className="min-w-0 flex-1 truncate">Footer</span>
              </button>
            </div>
          )}
        </aside>

        <div className="relative min-h-0 min-w-0 flex-1 overflow-y-auto bg-[#f1f1f1]">
          <span className="pointer-events-none absolute right-3 top-3 z-10 rounded-md bg-[#1a1a1a]/80 px-2 py-1 text-[11px] font-medium text-white">
            Online store preview
          </span>
          <div
            className={cn(
              "min-h-full",
              storeThemeFontClassName,
              themeDesignClassName(themeDesign),
              previewWidth === "mobile" && "mx-auto max-w-[390px] shadow-sm",
              previewWidth !== "mobile" &&
                themeDesign.contentWidth === "narrow" &&
                "mx-auto max-w-[760px] shadow-sm",
              previewWidth !== "mobile" &&
                themeDesign.contentWidth === "wide" &&
                "mx-auto max-w-[1280px]"
            )}
            style={{
              background: pageBackgroundColor || "#ffffff",
              ...themeDesignStyle(themeDesign),
            }}
          >
            <div
              role="button"
              tabIndex={0}
              onClick={() => {
                setLibraryOpen(false);
                onThemeSettingsOpenChange?.(false);
                setFocus({ kind: "header" });
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  setLibraryOpen(false);
                  onThemeSettingsOpenChange?.(false);
                  setFocus({ kind: "header" });
                }
              }}
              className={cn(
                "flex items-center justify-between gap-3 border-b border-[#e3e3e3] px-4 outline-none",
                storeNavHeaderBarClass(
                  normalizeStoreNavLogoSize(navigation.logoSize)
                ),
                focus.kind === "header"
                  ? "ring-2 ring-inset ring-brand-primary"
                  : "hover:ring-1 hover:ring-inset hover:ring-[#c9cccf]"
              )}
            >
              <div className="flex min-w-0 items-center gap-2">
                {navigation.logoMode === "none" ? null : store.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={store.logoUrl}
                    alt=""
                    className={storeNavLogoImageClass(
                      normalizeStoreNavLogoSize(navigation.logoSize)
                    )}
                  />
                ) : (
                  <span
                    className={cn(
                      "flex shrink-0 items-center justify-center rounded-md font-semibold text-white",
                      storeNavLogoFallbackClass(
                        normalizeStoreNavLogoSize(navigation.logoSize)
                      )
                    )}
                    style={{ background: accent.hex }}
                  >
                    {(store.name || "ST").slice(0, 2).toUpperCase()}
                  </span>
                )}
                {navigation.showStoreName !== false ? (
                  <span className="truncate text-[13px] font-semibold text-[#303030]">
                    {store.name}
                  </span>
                ) : null}
              </div>
              <div className="flex min-w-0 items-center gap-1 overflow-hidden">
                {navigation.items
                  .filter((item) => item.enabled !== false)
                  .slice(0, previewWidth === "mobile" ? 1 : 4)
                  .map((item) => (
                    <span
                      key={item.id}
                      className="shrink-0 px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wide text-[#303030]"
                    >
                      {item.label}
                    </span>
                  ))}
              </div>
            </div>
            {pageSections
              .filter((section) => section.enabled)
              .map((section) => (
                <div
                  key={section.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openSection(section.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      openSection(section.id);
                    }
                  }}
                  className="group relative outline-none"
                >
                  <StoreSectionRenderer
                    section={section}
                    products={publicProducts}
                    collections={theme.collections}
                    accentHex={accent.hex}
                    compact={previewWidth === "mobile"}
                    theme={theme}
                    previewProduct={publicProducts[0] || null}
                  />
                  <div
                    className={cn(
                      "pointer-events-none absolute inset-0 z-10",
                      selectedSectionId === section.id
                        ? "ring-2 ring-inset ring-brand-primary"
                        : "ring-1 ring-inset ring-transparent group-hover:ring-[#c9cccf]"
                    )}
                  />
                </div>
              ))}
            <div
              role="button"
              tabIndex={0}
              onClick={openFooter}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") openFooter();
              }}
              className="group relative outline-none"
            >
              {footer.enabled ? (
                <StoreFooter storeName={store.name} footer={footer} />
              ) : (
                <div className="border-t border-dashed border-[#e3e3e3] px-4 py-6 text-center text-[12px] text-[#8a8a8a]">
                  Footer is hidden
                </div>
              )}
              <div
                className={cn(
                  "pointer-events-none absolute inset-0 z-10",
                  focus.kind === "footer"
                    ? "ring-2 ring-inset ring-brand-primary"
                    : "ring-1 ring-inset ring-transparent group-hover:ring-[#c9cccf]"
                )}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const logoCheckerboardStyle = {
  backgroundColor: "#f6f6f7",
  backgroundImage:
    "linear-gradient(45deg, #ebebeb 25%, transparent 25%), linear-gradient(-45deg, #ebebeb 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ebebeb 75%), linear-gradient(-45deg, transparent 75%, #ebebeb 75%)",
  backgroundSize: "12px 12px",
  backgroundPosition: "0 0, 0 6px, 6px -6px, -6px 0",
} as const;

function AssetUploadField({
  label,
  url,
  originalUrl,
  uploading,
  onUpload,
  onClear,
  onApplyEdited,
  editLabel = "Logo",
}: {
  label: string;
  url?: string;
  originalUrl?: string;
  uploading?: boolean;
  onUpload: (file: File | null) => void;
  onClear: () => void;
  onApplyEdited?: (cleanUrl: string) => void;
  editLabel?: string;
}) {
  const [editorOpen, setEditorOpen] = useState(false);
  const canEdit = Boolean(url && onApplyEdited);

  return (
    <div>
      <Label className="text-[12px]">{label}</Label>
      <div
        className="mt-1.5 flex aspect-[16/10] items-center justify-center overflow-hidden rounded-lg border border-[#e3e3e3]"
        style={logoCheckerboardStyle}
      >
        {uploading ? (
          <Loader2 className="size-4 animate-spin text-[#8a8a8a]" />
        ) : url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" className="size-full object-contain p-2" />
        ) : (
          <ImagePlus className="size-5 text-[#c0c0c4]" />
        )}
      </div>
      <div className="mt-2 flex gap-2">
        <label className={cn(dashboardControlClass, "flex-1 cursor-pointer justify-center")}>
          <Upload className="size-3.5" />
          Upload
          <input
            type="file"
            accept=".png,.jpg,.jpeg,.webp"
            className="hidden"
            onChange={(e) => {
              onUpload(e.target.files?.[0] || null);
              e.target.value = "";
            }}
          />
        </label>
        {canEdit ? (
          <Button
            type="button"
            variant="outline"
            className="h-9 border-[#e3e3e3] px-2.5 text-[#616161]"
            onClick={() => setEditorOpen(true)}
            title="Remove background / edit logo"
          >
            <Wand2 className="size-3.5" />
          </Button>
        ) : null}
        {url ? (
          <Button
            type="button"
            variant="ghost"
            className="h-9 px-2.5 text-[12px] text-[#8a8a8a] hover:text-red-700"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onClear();
            }}
          >
            <Trash2 className="size-3.5" />
            Remove
          </Button>
        ) : null}
      </div>
      {canEdit ? (
        <p className="mt-2 text-[11px] leading-relaxed text-[#8a8a8a]">
          Use the wand to remove a white or solid background — same tools as
          Mockup builder.
        </p>
      ) : null}
      {url && onApplyEdited ? (
        <DesignStudioEditImageDialog
          open={editorOpen}
          onOpenChange={setEditorOpen}
          originalUrl={originalUrl || url}
          workingUrl={url}
          fileLabel={editLabel}
          onApply={(result) => {
            onApplyEdited(result.cleanUrl);
            setEditorOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <Label className="text-[12px]">{label}</Label>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {COLOR_PRESETS.map((color) => (
          <button
            key={color}
            type="button"
            title={color}
            onClick={() => onChange(color)}
            className={cn(
              "size-7 rounded-md border",
              (value || "").toLowerCase() === color
                ? "ring-2 ring-brand-primary/40"
                : "border-[#e3e3e3]"
            )}
            style={{ background: color }}
          />
        ))}
      </div>
      <Input
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder="#ffffff"
        className="mt-2 h-9 border-[#e3e3e3] text-[12px]"
      />
    </div>
  );
}

function SegmentedChoices<T extends string>({
  label,
  hint,
  value,
  options,
  onChange,
  columns = 2,
}: {
  label: string;
  hint?: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  columns?: 2 | 3 | 4;
}) {
  return (
    <div>
      <Label className="text-[12px]">{label}</Label>
      {hint ? (
        <p className="mt-1 text-[12px] leading-relaxed text-[#8a8a8a]">{hint}</p>
      ) : null}
      <div
        className={cn(
          "mt-1.5 grid gap-1",
          columns === 4
            ? "grid-cols-2"
            : columns === 3
              ? "grid-cols-3"
              : "grid-cols-2"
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
                "h-8 rounded-md border text-[12px] font-medium",
                selected
                  ? "border-[#303030] bg-[#f6f6f7] text-[#303030]"
                  : "border-[#e3e3e3] text-[#616161] hover:bg-[#fafafa]"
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

function EditorSelect({
  label,
  value,
  onChange,
  options,
  placeholder = "Select",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
}) {
  const selected = options.find((option) => option.value === value);
  return (
    <div>
      <Label className="text-[12px]">{label}</Label>
      <DropdownMenu>
        <DropdownMenuTrigger className="mt-1.5 inline-flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-[#e3e3e3] bg-white px-2.5 text-left text-[13px] font-medium text-[#303030] outline-none hover:bg-[#fafafa] focus-visible:border-[#c9cccf]">
          <span className={cn("min-w-0 truncate", !selected && "text-[#8a8a8a]")}>
            {selected?.label || placeholder}
          </span>
          <ChevronDown className="size-3.5 shrink-0 text-[#8a8a8a]" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className={cn(dashboardSelectContentClass, "w-[240px]")}
        >
          {options.map((option) => {
            const active = option.value === value;
            return (
              <DropdownMenuItem
                key={option.value || "empty"}
                className={cn(dashboardSelectItemClass, "justify-between gap-3")}
                onClick={() => onChange(option.value)}
              >
                <span className="truncate">{option.label}</span>
                {active ? (
                  <Check className="size-3.5 text-[#303030]" />
                ) : (
                  <span className="size-3.5" />
                )}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function SectionSettingsPanel({
  section,
  collections,
  pages,
  uploadingField,
  onUploadImage,
  onPatchSettings,
  onToggleEnabled,
  onMoveUp,
  onMoveDown,
  onRemove,
  canRemove = true,
  syncHeroImageDraft = false,
  onHeroImageDraft,
}: {
  section: ClientStoreSection;
  collections: ClientStoreCollection[];
  pages: ClientStoreTheme["pages"];
  uploadingField: string | null;
  onUploadImage: (
    fieldKey: string,
    file: File | null,
    onUrl: (url: string) => void
  ) => void;
  onPatchSettings: (patch: Partial<ClientStoreSection["settings"]>) => void;
  onToggleEnabled: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
  canRemove?: boolean;
  syncHeroImageDraft?: boolean;
  onHeroImageDraft?: (url: string) => void;
}) {
  const [heroLogoEditorOpen, setHeroLogoEditorOpen] = useState(false);
  const settings = section.settings;
  const linkablePages = pages.filter(
    (page) => page.enabled !== false && page.handle !== "product"
  );
  const buttonLinkType = settings.buttonLinkType || "products";
  const heroLogoWorkingUrl = settings.heroLogoUrl || "";
  const heroLogoOriginalUrl =
    settings.heroLogoOriginalUrl || settings.heroLogoUrl || "";
  const heroContentOrder = normalizeHeroContentOrder(settings.heroContentOrder);
  const heroContentSensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const setSectionImage = (url: string) => {
    onPatchSettings({ imageUrl: url });
    if (section.type === "hero" && syncHeroImageDraft) {
      onHeroImageDraft?.(url);
    }
  };

  const handleHeroContentDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = heroContentOrder.indexOf(
      active.id as StoreHeroContentBlock
    );
    const newIndex = heroContentOrder.indexOf(over.id as StoreHeroContentBlock);
    if (oldIndex < 0 || newIndex < 0) return;
    onPatchSettings({
      heroContentOrder: arrayMove(heroContentOrder, oldIndex, newIndex),
    });
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-[#ebebeb] px-4 py-3">
        <p className="text-[13px] font-semibold text-[#121a2e]">
          {sectionTypeLabel(section.type)}
        </p>
        <p className="text-[11px] text-[#8a8a8a]">Section settings</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Button
            type="button"
            variant="outline"
            className="h-8 rounded-md border-[#e3e3e3] px-2 text-[11px]"
            onClick={onMoveUp}
          >
            <ChevronUp className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-8 rounded-md border-[#e3e3e3] px-2 text-[11px]"
            onClick={onMoveDown}
          >
            <ChevronDown className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-8 rounded-md border-[#e3e3e3] px-2 text-[11px]"
            onClick={onToggleEnabled}
          >
            {section.enabled ? (
              <Eye className="size-3.5" />
            ) : (
              <EyeOff className="size-3.5" />
            )}
            {section.enabled ? "Hide" : "Show"}
          </Button>
          {canRemove ? (
            <Button
              type="button"
              variant="ghost"
              className="h-8 px-2 text-[11px] text-red-700 hover:bg-red-50"
              onClick={onRemove}
            >
              <Trash2 className="size-3.5" />
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {section.type === "hero" ? (
          <div>
            <Label className="text-[12px]">Content order</Label>
            <p className="mt-1 text-[11px] leading-relaxed text-[#8a8a8a]">
              Drag to rearrange logo, overline, heading, subheading, and button
              in the hero.
            </p>
            <div className="mt-2">
              <DndContext
                sensors={heroContentSensors}
                collisionDetection={closestCenter}
                modifiers={[restrictToVerticalAxis]}
                onDragEnd={handleHeroContentDragEnd}
              >
                <SortableContext
                  items={heroContentOrder}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="space-y-1">
                    {heroContentOrder.map((block, index) => (
                      <SortableHeroContentRow
                        key={block}
                        block={block}
                        index={index}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            </div>
          </div>
        ) : null}

        {section.type === "hero" ? (
          <div>
            <Label className="text-[12px]">Hero logo</Label>
            <p className="mt-1 text-[11px] leading-relaxed text-[#8a8a8a]">
              Displays above the overline and heading. Click the logo to remove
              the background or recolor artwork — same tools as Design Studio.
            </p>
            <button
              type="button"
              disabled={!heroLogoWorkingUrl || uploadingField === `${section.id}-hero-logo`}
              onClick={() => {
                if (!heroLogoWorkingUrl) return;
                setHeroLogoEditorOpen(true);
              }}
              className={cn(
                "mt-2 flex h-16 w-full items-center justify-center overflow-hidden rounded-lg border border-[#e3e3e3] bg-[#f6f6f7] p-2 transition-colors",
                heroLogoWorkingUrl
                  ? "cursor-pointer hover:border-brand-primary/40 hover:bg-[#f4f7ff]"
                  : "cursor-default"
              )}
            >
              {uploadingField === `${section.id}-hero-logo` ? (
                <Loader2 className="size-4 animate-spin text-[#8a8a8a]" />
              ) : heroLogoWorkingUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={heroLogoWorkingUrl}
                  alt=""
                  className="size-full object-contain"
                />
              ) : (
                <ImagePlus className="size-5 text-[#c0c0c4]" />
              )}
            </button>
            <div className="mt-2 flex gap-2">
              <label
                className={cn(
                  dashboardControlClass,
                  "flex-1 cursor-pointer justify-center"
                )}
              >
                <Upload className="size-3.5" />
                Upload logo
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp"
                  className="hidden"
                  onChange={(e) => {
                    void onUploadImage(
                      `${section.id}-hero-logo`,
                      e.target.files?.[0] || null,
                      (url) =>
                        onPatchSettings({
                          heroLogoUrl: url,
                          heroLogoOriginalUrl: url,
                        })
                    );
                    e.target.value = "";
                  }}
                />
              </label>
              {heroLogoWorkingUrl ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-9 border-[#e3e3e3] px-2.5 text-[#616161]"
                    onClick={() => setHeroLogoEditorOpen(true)}
                    title="Edit logo"
                  >
                    <Wand2 className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-9 px-2.5 text-[12px] text-[#8a8a8a] hover:text-red-700"
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      onPatchSettings({
                        heroLogoUrl: "",
                        heroLogoOriginalUrl: "",
                      });
                    }}
                  >
                    <Trash2 className="size-3.5" />
                    Remove
                  </Button>
                </>
              ) : null}
            </div>
          </div>
        ) : null}

        {section.type === "product_detail" ? (
          <>
            <div>
              <Label className="text-[12px]">Eyebrow / label</Label>
              <Input
                value={settings.title || ""}
                onChange={(e) => onPatchSettings({ title: e.target.value })}
                placeholder="Product"
                className="mt-1.5 h-9 border-[#e3e3e3] text-[13px]"
              />
            </div>
            <div>
              <Label className="text-[12px]">Helper text</Label>
              <Textarea
                value={settings.body || ""}
                onChange={(e) => onPatchSettings({ body: e.target.value })}
                className="mt-1.5 min-h-[72px] border-[#e3e3e3] text-[13px]"
              />
            </div>
            <div>
              <Label className="text-[12px]">Button label</Label>
              <Input
                value={settings.buttonLabel || ""}
                onChange={(e) =>
                  onPatchSettings({ buttonLabel: e.target.value })
                }
                placeholder="Add to cart"
                className="mt-1.5 h-9 border-[#e3e3e3] text-[13px]"
              />
            </div>
            <ColorField
              label="Background"
              value={settings.backgroundColor}
              onChange={(backgroundColor) =>
                onPatchSettings({ backgroundColor })
              }
            />
            <ColorField
              label="Text color"
              value={settings.textColor}
              onChange={(textColor) => onPatchSettings({ textColor })}
            />
            <SegmentedChoices
              label="Product media background"
              hint="Match image samples the mockup corners so white studio shots don’t sit on a gray box."
              value={settings.cardBackgroundMode || "auto"}
              options={[
                { value: "auto", label: "Match image" },
                { value: "custom", label: "Custom" },
              ]}
              onChange={(cardBackgroundMode) =>
                onPatchSettings({ cardBackgroundMode })
              }
            />
            {(settings.cardBackgroundMode || "auto") === "custom" ? (
              <ColorField
                label="Media color"
                value={settings.cardBackgroundColor || "#ffffff"}
                onChange={(cardBackgroundColor) =>
                  onPatchSettings({ cardBackgroundColor })
                }
              />
            ) : null}
            <SegmentedChoices
              label="Product media shadow"
              value={settings.cardShadow || "soft"}
              columns={4}
              options={[
                { value: "none", label: "None" },
                { value: "soft", label: "Soft" },
                { value: "medium", label: "Medium" },
                { value: "strong", label: "Strong" },
              ]}
              onChange={(cardShadow) => onPatchSettings({ cardShadow })}
            />
            <p className="rounded-lg border border-[#ebebeb] bg-[#fafafa] px-3 py-2 text-[11px] leading-relaxed text-[#8a8a8a]">
              This block shows the live product gallery, price, and size/color
              pickers. Add rich text or banners above/below it on the Product
              page.
            </p>
          </>
        ) : null}

        {(section.type === "hero" ||
          section.type === "rich_text" ||
          section.type === "image_banner" ||
          section.type === "featured_collection" ||
          section.type === "product_grid" ||
          section.type === "collection_list") && (
          <div>
            <Label className="text-[12px]">Heading</Label>
            <Input
              value={settings.title || ""}
              onChange={(e) => onPatchSettings({ title: e.target.value })}
              className="mt-1.5 h-9 border-[#e3e3e3] text-[13px]"
            />
          </div>
        )}

        {section.type === "hero" ? (
          <div>
            <Label className="text-[12px]">Overline</Label>
            <Input
              value={
                settings.hideEyebrow ? "" : settings.eyebrow || ""
              }
              onChange={(e) => {
                const next = e.target.value;
                onPatchSettings({
                  eyebrow: next,
                  hideEyebrow: next.trim().length === 0,
                });
              }}
              placeholder="Collection"
              className="mt-1.5 h-9 border-[#e3e3e3] text-[13px]"
            />
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#8a8a8a]">
              Small label above the heading. Clear the field to hide it.
            </p>
          </div>
        ) : null}

        {(section.type === "hero" || section.type === "image_banner") && (
          <div>
            <Label className="text-[12px]">Subheading</Label>
            <Textarea
              value={settings.subtitle || ""}
              onChange={(e) => onPatchSettings({ subtitle: e.target.value })}
              className="mt-1.5 min-h-[72px] border-[#e3e3e3] text-[13px]"
            />
          </div>
        )}

        {section.type === "rich_text" ? (
          <div>
            <Label className="text-[12px]">Body</Label>
            <Textarea
              value={settings.body || ""}
              onChange={(e) => onPatchSettings({ body: e.target.value })}
              className="mt-1.5 min-h-[100px] border-[#e3e3e3] text-[13px]"
            />
          </div>
        ) : null}

        {section.type === "hero" ? (
          <>
            <div>
              <Label className="text-[12px]">Button label</Label>
              <Input
                value={settings.buttonLabel || ""}
                onChange={(e) =>
                  onPatchSettings({ buttonLabel: e.target.value })
                }
                className="mt-1.5 h-9 border-[#e3e3e3] text-[13px]"
              />
            </div>
            <EditorSelect
              label="Button link"
              value={buttonLinkType}
              placeholder="Choose a link"
              options={[
                { value: "products", label: "All products (home)" },
                { value: "collection", label: "Collection" },
                { value: "page", label: "Page" },
                { value: "url", label: "External URL" },
                { value: "none", label: "No link" },
              ]}
              onChange={(next) => {
                const nextType = next as NonNullable<
                  ClientStoreSection["settings"]["buttonLinkType"]
                >;
                const patch: Partial<ClientStoreSection["settings"]> = {
                  buttonLinkType: nextType,
                };
                if (nextType === "collection") {
                  patch.buttonLinkTargetId =
                    settings.buttonLinkTargetId ||
                    collections.find((row) => row.enabled)?.id ||
                    "";
                } else if (nextType === "page") {
                  patch.buttonLinkTargetId =
                    settings.buttonLinkTargetId || linkablePages[0]?.id || "";
                } else {
                  patch.buttonLinkTargetId = "";
                }
                if (nextType !== "url") {
                  patch.buttonUrl = "";
                  patch.buttonOpenInNewTab = false;
                }
                onPatchSettings(patch);
              }}
            />
            {buttonLinkType === "collection" ? (
              <EditorSelect
                label="Collection"
                value={settings.buttonLinkTargetId || ""}
                placeholder="Select collection"
                options={[
                  { value: "", label: "Select collection" },
                  ...collections
                    .filter((row) => row.enabled)
                    .map((collection) => ({
                      value: collection.id,
                      label: collection.name,
                    })),
                ]}
                onChange={(buttonLinkTargetId) =>
                  onPatchSettings({ buttonLinkTargetId })
                }
              />
            ) : null}
            {buttonLinkType === "page" ? (
              <EditorSelect
                label="Page"
                value={settings.buttonLinkTargetId || ""}
                placeholder="Select page"
                options={[
                  { value: "", label: "Select page" },
                  ...linkablePages.map((page) => ({
                    value: page.id,
                    label: page.title,
                  })),
                ]}
                onChange={(buttonLinkTargetId) =>
                  onPatchSettings({ buttonLinkTargetId })
                }
              />
            ) : null}
            {buttonLinkType === "url" ? (
              <>
                <div>
                  <Label className="text-[12px]">URL</Label>
                  <Input
                    value={settings.buttonUrl || ""}
                    onChange={(e) =>
                      onPatchSettings({ buttonUrl: e.target.value })
                    }
                    placeholder="https://"
                    className="mt-1.5 h-9 border-[#e3e3e3] text-[13px]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onPatchSettings({
                      buttonOpenInNewTab: settings.buttonOpenInNewTab !== true,
                    })
                  }
                  className={cn(
                    "flex h-9 w-full items-center justify-between rounded-lg border px-2.5 text-[13px]",
                    settings.buttonOpenInNewTab
                      ? "border-[#303030] bg-[#f6f6f7] text-[#303030]"
                      : "border-[#e3e3e3] text-[#616161] hover:bg-[#fafafa]"
                  )}
                >
                  Open in new tab
                  <span className="text-[12px] font-medium">
                    {settings.buttonOpenInNewTab ? "On" : "Off"}
                  </span>
                </button>
              </>
            ) : null}
          </>
        ) : null}

        {(section.type === "hero" || section.type === "image_banner") && (
          <div>
            <Label className="text-[12px]">Image</Label>
            <div className="mt-1.5 flex aspect-video items-center justify-center overflow-hidden rounded-lg border border-[#e3e3e3] bg-[#f6f6f7]">
              {uploadingField === `${section.id}-image` ? (
                <Loader2 className="size-4 animate-spin text-[#8a8a8a]" />
              ) : settings.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={settings.imageUrl}
                  alt=""
                  className={cn(
                    "size-full",
                    settings.imageFit === "contain"
                      ? "object-contain"
                      : "object-cover"
                  )}
                  style={{
                    objectPosition: settings.imagePosition || "center center",
                  }}
                />
              ) : (
                <ImagePlus className="size-5 text-[#c0c0c4]" />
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
                  onChange={(e) => {
                    void onUploadImage(
                      `${section.id}-image`,
                      e.target.files?.[0] || null,
                      (url) => setSectionImage(url)
                    );
                    e.target.value = "";
                  }}
                />
              </label>
              {settings.imageUrl ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="h-9 px-2.5 text-[12px] text-[#8a8a8a] hover:text-red-700"
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    setSectionImage("");
                  }}
                >
                  <Trash2 className="size-3.5" />
                  Remove
                </Button>
              ) : null}
            </div>
            {section.type === "hero" ? (
              <>
                <p className="mt-2 text-[12px] leading-relaxed text-[#8a8a8a]">
                  Best results: a wide image, at least 2400 × 1000 px. Keep
                  faces and logos near the focal point.
                </p>
                <SegmentedChoices
                  label="Image fit"
                  value={settings.imageFit || "cover"}
                  options={[
                    { value: "cover", label: "Fill & crop" },
                    { value: "contain", label: "Show whole image" },
                  ]}
                  onChange={(imageFit) => onPatchSettings({ imageFit })}
                />
                <div>
                  <Label className="text-[12px]">Image focal point</Label>
                  <div className="mt-1.5 grid grid-cols-3 gap-1">
                    {HERO_IMAGE_POSITIONS.map((position) => (
                      <button
                        key={position.value}
                        type="button"
                        aria-label={position.label}
                        title={position.label}
                        onClick={() =>
                          onPatchSettings({ imagePosition: position.value })
                        }
                        className={cn(
                          "h-8 rounded-md border text-[11px] font-medium",
                          (settings.imagePosition || "center center") ===
                            position.value
                            ? "border-[#303030] bg-[#f6f6f7] text-[#303030]"
                            : "border-[#e3e3e3] text-[#616161] hover:bg-[#fafafa]"
                        )}
                      >
                        {position.label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1.5 text-[12px] leading-relaxed text-[#8a8a8a]">
                    Keeps the important part visible when Fill & crop is on.
                  </p>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <Label className="text-[12px]">Image overlay</Label>
                    <span className="text-[12px] tabular-nums text-[#8a8a8a]">
                      {settings.overlayOpacity ?? 40}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={80}
                    value={settings.overlayOpacity ?? 40}
                    onChange={(event) =>
                      onPatchSettings({
                        overlayOpacity: Number(event.target.value),
                      })
                    }
                    className="mt-2 w-full accent-[#303030]"
                  />
                </div>
              </>
            ) : null}
          </div>
        )}

        {(section.type === "featured_collection" ||
          section.type === "product_grid" ||
          section.type === "collection_list") && (
          <>
            {section.type === "featured_collection" ? (
              <EditorSelect
                label="Collection"
                value={settings.collectionId || ""}
                placeholder="Select collection"
                options={[
                  { value: "", label: "Select collection" },
                  ...collections.map((collection) => ({
                    value: collection.id,
                    label: collection.name,
                  })),
                ]}
                onChange={(collectionId) =>
                  onPatchSettings({
                    collectionId: collectionId || undefined,
                    productSource: "collection",
                  })
                }
              />
            ) : null}
            <SegmentedChoices
              label="Columns"
              value={String(settings.columns || 4) as "2" | "3" | "4"}
              columns={3}
              options={[
                { value: "2", label: "2" },
                { value: "3", label: "3" },
                { value: "4", label: "4" },
              ]}
              onChange={(count) =>
                onPatchSettings({
                  columns: Number(count) as 2 | 3 | 4,
                })
              }
            />
            {section.type !== "collection_list" ? (
              <>
                <SegmentedChoices
                  label="Product card background"
                  hint="Match image samples the mockup corners so white studio shots don’t sit on a gray box."
                  value={settings.cardBackgroundMode || "auto"}
                  options={[
                    { value: "auto", label: "Match image" },
                    { value: "custom", label: "Custom" },
                  ]}
                  onChange={(cardBackgroundMode) =>
                    onPatchSettings({ cardBackgroundMode })
                  }
                />
                {(settings.cardBackgroundMode || "auto") === "custom" ? (
                  <ColorField
                    label="Card color"
                    value={settings.cardBackgroundColor || "#ffffff"}
                    onChange={(cardBackgroundColor) =>
                      onPatchSettings({ cardBackgroundColor })
                    }
                  />
                ) : null}
                <SegmentedChoices
                  label="Product card shadow"
                  value={settings.cardShadow || "soft"}
                  columns={4}
                  options={[
                    { value: "none", label: "None" },
                    { value: "soft", label: "Soft" },
                    { value: "medium", label: "Medium" },
                    { value: "strong", label: "Strong" },
                  ]}
                  onChange={(cardShadow) => onPatchSettings({ cardShadow })}
                />
              </>
            ) : null}
          </>
        )}

        {(section.type === "hero" || section.type === "rich_text") && (
          <SegmentedChoices
            label="Text align"
            value={settings.textAlign || "left"}
            columns={3}
            options={[
              { value: "left", label: "Left" },
              { value: "center", label: "Center" },
              { value: "right", label: "Right" },
            ]}
            onChange={(textAlign) => onPatchSettings({ textAlign })}
          />
        )}

        {section.type !== "product_detail" ? (
          <>
            <ColorField
              label="Background"
              value={settings.backgroundColor}
              onChange={(backgroundColor) => onPatchSettings({ backgroundColor })}
            />
            <ColorField
              label="Text color"
              value={settings.textColor}
              onChange={(textColor) => onPatchSettings({ textColor })}
            />
          </>
        ) : null}
      </div>

      {heroLogoWorkingUrl ? (
        <DesignStudioEditImageDialog
          open={heroLogoEditorOpen}
          onOpenChange={setHeroLogoEditorOpen}
          originalUrl={heroLogoOriginalUrl}
          workingUrl={heroLogoWorkingUrl}
          fileLabel="Hero logo"
          onApply={(result) => {
            onPatchSettings({
              heroLogoUrl: result.cleanUrl,
              heroLogoOriginalUrl: heroLogoOriginalUrl || result.cleanUrl,
            });
            setHeroLogoEditorOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}

export function useEnsuredTheme(store: ClientStore | null): ClientStoreTheme {
  return useMemo(
    () =>
      ensureStoreTheme(store?.theme, {
        name: store?.name,
        headline: store?.headline,
        description: store?.description,
        heroImageUrl: store?.heroImageUrl,
      }),
    [store]
  );
}
