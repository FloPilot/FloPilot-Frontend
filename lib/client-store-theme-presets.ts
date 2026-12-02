import {
  DEFAULT_THEME_CHECKOUT,
  ensureStoreTheme,
  type ClientStoreCollection,
  type ClientStorePage,
  type ClientStoreSection,
  type ClientStoreTheme,
  type StoreSectionSettings,
  type StoreSectionType,
  type StoreThemeDesign,
} from "@/lib/client-store-theme";
import type { CustomerAccentKey } from "@/lib/production-customer-colors";

type PresetSection = {
  type: StoreSectionType;
  settings: StoreSectionSettings;
};

export type ClientStoreThemePreset = {
  id: string;
  name: string;
  description: string;
  previewImage: string;
  /** Page, ink, and accent — used on the library card. */
  swatches: [string, string, string];
  accentColorKey: CustomerAccentKey;
  pageBackgroundColor: string;
  design: StoreThemeDesign;
  footerText: string;
  preview: {
    tone: "light" | "dark";
    align: "left" | "center";
    eyebrow?: string;
    heading: string;
    button: string;
    products: [string, string, string];
  };
  home: PresetSection[];
  about: PresetSection[];
  product: PresetSection[];
};

export type ApplyThemePresetResult = {
  theme: ClientStoreTheme;
  pageBackgroundColor: string;
  accentColorKey: CustomerAccentKey;
};

const lightCards = {
  cardBackgroundMode: "auto" as const,
  cardBackgroundColor: "#ffffff",
  cardShadow: "soft" as const,
};

function hero(
  settings: StoreSectionSettings
): PresetSection {
  return {
    type: "hero",
    settings: {
      buttonLinkType: "products",
      imageFit: "cover",
      imagePosition: "center center",
      overlayOpacity: 42,
      textAlign: "left",
      ...settings,
    },
  };
}

function grid(
  settings: StoreSectionSettings
): PresetSection {
  return {
    type: "product_grid",
    settings: {
      productSource: "all",
      columns: 4,
      backgroundColor: "#ffffff",
      textColor: "#303030",
      ...lightCards,
      ...settings,
    },
  };
}

function text(settings: StoreSectionSettings): PresetSection {
  return {
    type: "rich_text",
    settings: {
      textAlign: "left",
      backgroundColor: "#ffffff",
      textColor: "#303030",
      ...settings,
    },
  };
}

function collections(settings: StoreSectionSettings): PresetSection {
  return {
    type: "collection_list",
    settings: {
      columns: 3,
      backgroundColor: "#ffffff",
      textColor: "#303030",
      ...settings,
    },
  };
}

function detail(settings: StoreSectionSettings): PresetSection {
  return {
    type: "product_detail",
    settings: {
      body: "Choose your color and size, then add it to your cart.",
      buttonLabel: "Add to cart",
      backgroundColor: "#ffffff",
      textColor: "#303030",
      textAlign: "left",
      ...lightCards,
      ...settings,
    },
  };
}

export const CLIENT_STORE_THEME_PRESETS: ClientStoreThemePreset[] = [
  {
    id: "clean-modern",
    name: "Clean modern",
    description: "Airy type, soft corners, and room for product photos.",
    previewImage: "/store-themes/clean-modern.jpg",
    swatches: ["#f6f7f8", "#1a1a1a", "#2563eb"],
    accentColorKey: "blue",
    pageBackgroundColor: "#f6f7f8",
    design: {
      headingFont: "sans",
      bodyFont: "sans",
      buttonRadius: "rounded",
      contentWidth: "standard",
      cardRadius: "rounded",
      pillRadius: "rounded",
      inputRadius: "rounded",
      motion: "full",
      checkout: DEFAULT_THEME_CHECKOUT,
    },
    footerText: "Team orders are decorated and fulfilled by your print shop.",
    preview: {
      tone: "light",
      align: "left",
      eyebrow: "New",
      heading: "Everyday essentials",
      button: "Shop now",
      products: ["Tee", "Crew", "Cap"],
    },
    home: [
      hero({
        eyebrow: "New",
        title: "Everyday essentials",
        subtitle: "Pick a style and size. We’ll decorate the rest.",
        buttonLabel: "Shop now",
        backgroundColor: "#f3f4f6",
        textColor: "#1a1a1a",
        textAlign: "left",
      }),
      grid({
        title: "Products",
        columns: 4,
        cardShadow: "soft",
      }),
      text({
        title: "Made for the group",
        body: "Share the link, let everyone choose a size, and the shop takes it from there.",
        textAlign: "center",
        backgroundColor: "#f6f7f8",
      }),
    ],
    about: [
      text({
        title: "About this store",
        body: "This store is for your team’s decorated apparel. Choose a product, pick a color and size, and submit. The print shop confirms the order before it goes into production.",
        textAlign: "center",
      }),
    ],
    product: [
      detail({ backgroundColor: "#ffffff" }),
      text({
        title: "How ordering works",
        body: "Pick your color and size, add to cart, then submit. Your print shop will confirm fulfillment.",
      }),
    ],
  },
  {
    id: "bold-athletic",
    name: "Bold athletic",
    description: "Wide grid, square corners, and a high-energy hero.",
    previewImage: "/store-themes/bold-athletic.jpg",
    swatches: ["#111111", "#f7f7f7", "#ea580c"],
    accentColorKey: "orange",
    pageBackgroundColor: "#f3f4f6",
    design: {
      headingFont: "condensed",
      bodyFont: "sans",
      buttonRadius: "square",
      contentWidth: "wide",
      cardRadius: "square",
      pillRadius: "square",
      inputRadius: "square",
      motion: "full",
      checkout: DEFAULT_THEME_CHECKOUT,
    },
    footerText: "Sizes are confirmed before decoration.",
    preview: {
      tone: "dark",
      align: "left",
      eyebrow: "Team issue",
      heading: "Gear up",
      button: "Shop the drop",
      products: ["Jersey", "Shorts", "Warmup"],
    },
    home: [
      hero({
        eyebrow: "Team issue",
        title: "Gear up",
        subtitle: "Performance pieces for practice, travel, and game day.",
        buttonLabel: "Shop the drop",
        backgroundColor: "#111111",
        textColor: "#f7f7f7",
        overlayOpacity: 48,
      }),
      grid({
        title: "Team gear",
        columns: 4,
        cardShadow: "strong",
        backgroundColor: "#ffffff",
      }),
      text({
        title: "Built for the schedule",
        body: "Order once for the season. The shop decorates to your roster and ships it ready to wear.",
        backgroundColor: "#f3f4f6",
      }),
    ],
    about: [
      text({
        title: "Team store",
        body: "Coaches and players order from the same link. Pick your size, submit, and the shop handles decoration and delivery.",
      }),
    ],
    product: [
      detail({ cardShadow: "medium", buttonLabel: "Add to bag" }),
      text({
        title: "Sizing",
        body: "Choose the size you wear for practice. The shop will confirm before anything is decorated.",
      }),
    ],
  },
  {
    id: "soft-lifestyle",
    name: "Soft lifestyle",
    description: "Editorial headings, pill buttons, and a quieter pace.",
    previewImage: "/store-themes/soft-lifestyle.jpg",
    swatches: ["#f6f1eb", "#3f342c", "#d97706"],
    accentColorKey: "amber",
    pageBackgroundColor: "#f6f1eb",
    design: {
      headingFont: "editorial",
      bodyFont: "rounded",
      buttonRadius: "pill",
      contentWidth: "narrow",
      cardRadius: "large",
      pillRadius: "pill",
      inputRadius: "pill",
      motion: "reduced",
      checkout: DEFAULT_THEME_CHECKOUT,
    },
    footerText: "Small-batch pieces, decorated to order.",
    preview: {
      tone: "light",
      align: "center",
      eyebrow: "The edit",
      heading: "Ease into it",
      button: "Browse",
      products: ["Knit", "Tee", "Layer"],
    },
    home: [
      hero({
        eyebrow: "The edit",
        title: "Ease into it",
        subtitle: "Comfortable layers for the days between.",
        buttonLabel: "Browse",
        backgroundColor: "#f3ebe3",
        textColor: "#3f342c",
        textAlign: "center",
        overlayOpacity: 28,
      }),
      text({
        title: "A softer uniform",
        body: "Easy pieces for the group, decorated with a light hand.",
        textAlign: "center",
        backgroundColor: "#f6f1eb",
        textColor: "#3f342c",
      }),
      grid({
        title: "The edit",
        columns: 2,
        cardShadow: "none",
        backgroundColor: "#f6f1eb",
        textColor: "#3f342c",
      }),
    ],
    about: [
      text({
        title: "About",
        body: "This store is a short list of pieces your group can live in. Order what you need — the shop decorates and follows up.",
        textAlign: "center",
        backgroundColor: "#f6f1eb",
        textColor: "#3f342c",
      }),
    ],
    product: [
      detail({
        backgroundColor: "#f6f1eb",
        textColor: "#3f342c",
        cardShadow: "none",
      }),
      text({
        title: "How it works",
        body: "Choose a color and size, then send the order through. Nothing is decorated until the shop confirms.",
        textAlign: "center",
        backgroundColor: "#f6f1eb",
        textColor: "#3f342c",
      }),
    ],
  },
  {
    id: "dark-catalog",
    name: "Dark catalog",
    description: "A black hero and a tight, gallery-style product grid.",
    previewImage: "/store-themes/dark-catalog.jpg",
    swatches: ["#0e1014", "#f5f5f5", "#4f46e5"],
    accentColorKey: "indigo",
    pageBackgroundColor: "#ececee",
    design: {
      headingFont: "sans",
      bodyFont: "sans",
      buttonRadius: "square",
      contentWidth: "wide",
      cardRadius: "square",
      pillRadius: "square",
      inputRadius: "square",
      motion: "reduced",
      checkout: DEFAULT_THEME_CHECKOUT,
    },
    footerText: "A focused catalog. Choose a color and size, then submit.",
    preview: {
      tone: "dark",
      align: "center",
      eyebrow: "Collection",
      heading: "The catalog",
      button: "View products",
      products: ["Hoodie", "Tee", "Cap"],
    },
    home: [
      hero({
        eyebrow: "Collection",
        title: "The catalog",
        subtitle: "A tighter selection, shown clearly.",
        buttonLabel: "View products",
        backgroundColor: "#0e1014",
        textColor: "#f5f5f5",
        textAlign: "center",
        overlayOpacity: 52,
      }),
      text({
        title: "Shown as a catalog",
        body: "Fewer distractions. Pick the piece, the color, and the size.",
        textAlign: "center",
        backgroundColor: "#16181d",
        textColor: "#f4f4f5",
      }),
      grid({
        title: "All products",
        columns: 3,
        cardShadow: "none",
        backgroundColor: "#f7f7f8",
      }),
    ],
    about: [
      text({
        title: "About",
        body: "This catalog is the approved list for your group. Submit an order and the shop will confirm decoration and timing.",
        textAlign: "center",
      }),
    ],
    product: [
      detail({ cardShadow: "none", backgroundColor: "#f7f7f8" }),
      text({
        title: "Ordering",
        body: "Add the size you need and submit. The shop reviews the order before production.",
        backgroundColor: "#f7f7f8",
      }),
    ],
  },
  {
    id: "minimal-serif",
    name: "Minimal serif",
    description: "Quiet serif type, square edges, and a narrow measure.",
    previewImage: "/store-themes/minimal-serif.jpg",
    swatches: ["#fbfaf7", "#1c1917", "#d97706"],
    accentColorKey: "amber",
    pageBackgroundColor: "#fbfaf7",
    design: {
      headingFont: "serif",
      bodyFont: "serif",
      buttonRadius: "square",
      contentWidth: "narrow",
      cardRadius: "square",
      pillRadius: "square",
      inputRadius: "square",
      motion: "reduced",
      checkout: DEFAULT_THEME_CHECKOUT,
    },
    footerText: "Made to order. The shop confirms details before production.",
    preview: {
      tone: "light",
      align: "left",
      heading: "The essentials",
      button: "View",
      products: ["Shirt", "Knit", "Trouser"],
    },
    home: [
      hero({
        hideEyebrow: true,
        title: "The essentials",
        subtitle: "Fewer pieces. Clear choices.",
        buttonLabel: "View",
        backgroundColor: "#fbfaf7",
        textColor: "#1c1917",
        overlayOpacity: 18,
      }),
      grid({
        title: "Products",
        columns: 3,
        cardShadow: "none",
        backgroundColor: "#fbfaf7",
        textColor: "#1c1917",
      }),
    ],
    about: [
      text({
        title: "About",
        body: "A short store for the pieces your group actually orders. Choose a size and send it through — the shop follows up before anything is made.",
        backgroundColor: "#fbfaf7",
        textColor: "#1c1917",
      }),
    ],
    product: [
      detail({
        backgroundColor: "#fbfaf7",
        textColor: "#1c1917",
        cardShadow: "none",
      }),
      text({
        title: "Notes",
        body: "Pick a color and size. The shop confirms the order before decoration starts.",
        backgroundColor: "#fbfaf7",
        textColor: "#1c1917",
      }),
    ],
  },
  {
    id: "high-contrast-street",
    name: "High-contrast street",
    description: "Display type, hard edges, and a black-and-white hero.",
    previewImage: "/store-themes/high-contrast-street.jpg",
    swatches: ["#0a0a0a", "#ffffff", "#e11d48"],
    accentColorKey: "rose",
    pageBackgroundColor: "#ffffff",
    design: {
      headingFont: "display",
      bodyFont: "sans",
      buttonRadius: "square",
      contentWidth: "wide",
      cardRadius: "square",
      pillRadius: "square",
      inputRadius: "square",
      motion: "full",
      checkout: DEFAULT_THEME_CHECKOUT,
    },
    footerText: "Pick your size. The shop handles the rest.",
    preview: {
      tone: "dark",
      align: "left",
      eyebrow: "Drop",
      heading: "After hours",
      button: "Shop",
      products: ["Jacket", "Tee", "Hat"],
    },
    home: [
      hero({
        eyebrow: "Drop",
        title: "After hours",
        subtitle: "High-contrast staples for the crew.",
        buttonLabel: "Shop",
        backgroundColor: "#0a0a0a",
        textColor: "#ffffff",
        overlayOpacity: 46,
      }),
      grid({
        title: "The drop",
        columns: 2,
        cardShadow: "none",
        backgroundColor: "#ffffff",
      }),
      text({
        title: "No extras",
        body: "Choose the piece and the size. Decoration happens at the shop.",
        textAlign: "left",
        backgroundColor: "#0a0a0a",
        textColor: "#f5f5f5",
      }),
    ],
    about: [
      text({
        title: "About",
        body: "A direct store for the crew. Order what you want to wear — the shop decorates it and follows up.",
        backgroundColor: "#0a0a0a",
        textColor: "#f5f5f5",
      }),
    ],
    product: [
      detail({ cardShadow: "none" }),
      text({
        title: "Checkout",
        body: "Add your size and submit. The shop confirms before it hits production.",
      }),
    ],
  },
  {
    id: "soft-pastel",
    name: "Soft pastel",
    description: "Rounded type, large cards, and a gentle color story.",
    previewImage: "/store-themes/soft-pastel.jpg",
    swatches: ["#f7f4f1", "#3d3330", "#0891b2"],
    accentColorKey: "cyan",
    pageBackgroundColor: "#f7f4f1",
    design: {
      headingFont: "rounded",
      bodyFont: "rounded",
      buttonRadius: "pill",
      contentWidth: "standard",
      cardRadius: "large",
      pillRadius: "pill",
      inputRadius: "pill",
      motion: "full",
      checkout: DEFAULT_THEME_CHECKOUT,
    },
    footerText: "Soft colors, easy ordering for the whole group.",
    preview: {
      tone: "light",
      align: "center",
      eyebrow: "Palette",
      heading: "Soft colors",
      button: "Shop the palette",
      products: ["Crew", "Hoodie", "Cap"],
    },
    home: [
      hero({
        eyebrow: "Palette",
        title: "Soft colors",
        subtitle: "Easy pieces for the whole group.",
        buttonLabel: "Shop the palette",
        backgroundColor: "#f6ebe6",
        textColor: "#3d3330",
        textAlign: "center",
        overlayOpacity: 24,
      }),
      collections({
        title: "Shop by collection",
        columns: 3,
        backgroundColor: "#f7f4f1",
        textColor: "#3d3330",
      }),
      grid({
        title: "Products",
        columns: 3,
        cardShadow: "soft",
        backgroundColor: "#f7f4f1",
        textColor: "#3d3330",
      }),
    ],
    about: [
      text({
        title: "About",
        body: "A lighter store for group orders. Everyone picks a color and size, then the shop decorates the run.",
        textAlign: "center",
        backgroundColor: "#f7f4f1",
        textColor: "#3d3330",
      }),
    ],
    product: [
      detail({
        backgroundColor: "#f7f4f1",
        textColor: "#3d3330",
        cardShadow: "soft",
      }),
      text({
        title: "How ordering works",
        body: "Choose your color and size and add it to the cart. The shop confirms the order before production.",
        textAlign: "center",
        backgroundColor: "#f7f4f1",
        textColor: "#3d3330",
      }),
    ],
  },
  {
    id: "corporate",
    name: "Corporate",
    description: "A calm employee-store layout with reduced motion.",
    previewImage: "/store-themes/corporate.jpg",
    swatches: ["#f4f6f8", "#1c2834", "#2563eb"],
    accentColorKey: "blue",
    pageBackgroundColor: "#f4f6f8",
    design: {
      headingFont: "sans",
      bodyFont: "sans",
      buttonRadius: "rounded",
      contentWidth: "standard",
      cardRadius: "rounded",
      pillRadius: "rounded",
      inputRadius: "rounded",
      motion: "reduced",
      checkout: DEFAULT_THEME_CHECKOUT,
    },
    footerText: "Employee store. Orders are reviewed and fulfilled by the shop.",
    preview: {
      tone: "light",
      align: "left",
      eyebrow: "Company issue",
      heading: "Employee store",
      button: "Browse approved styles",
      products: ["Polo", "Oxford", "Fleece"],
    },
    home: [
      hero({
        eyebrow: "Company issue",
        title: "Employee store",
        subtitle: "Approved styles for teams and departments.",
        buttonLabel: "Browse styles",
        backgroundColor: "#e7eef5",
        textColor: "#1c2834",
        overlayOpacity: 36,
      }),
      grid({
        title: "Approved products",
        columns: 4,
        cardShadow: "soft",
        backgroundColor: "#ffffff",
      }),
      text({
        title: "How department orders work",
        body: "Each person chooses a size and submits. The print shop reviews the order, decorates it, and follows up on delivery.",
        backgroundColor: "#f4f6f8",
        textColor: "#1c2834",
      }),
    ],
    about: [
      text({
        title: "Ordering policy",
        body: "This store lists approved apparel for your organization. Submit your size and the shop will confirm before production. Questions go back to the shop, not through the product page.",
        backgroundColor: "#f4f6f8",
        textColor: "#1c2834",
      }),
    ],
    product: [
      detail({ backgroundColor: "#ffffff" }),
      text({
        title: "Before you submit",
        body: "Confirm your size. The shop reviews every order before decoration starts.",
        backgroundColor: "#f4f6f8",
      }),
    ],
  },
  {
    id: "outdoor",
    name: "Outdoor",
    description: "Earthy type, square buttons, and a field-ready hero.",
    previewImage: "/store-themes/outdoor.jpg",
    swatches: ["#1c2822", "#f4f1ea", "#059669"],
    accentColorKey: "emerald",
    pageBackgroundColor: "#f3f1ec",
    design: {
      headingFont: "editorial",
      bodyFont: "sans",
      buttonRadius: "square",
      contentWidth: "wide",
      cardRadius: "square",
      pillRadius: "square",
      inputRadius: "square",
      motion: "full",
      checkout: DEFAULT_THEME_CHECKOUT,
    },
    footerText: "Built for crews, clubs, and field teams.",
    preview: {
      tone: "dark",
      align: "left",
      eyebrow: "Outfitters",
      heading: "Field ready",
      button: "Shop layers",
      products: ["Jacket", "Flannel", "Cap"],
    },
    home: [
      hero({
        eyebrow: "Outfitters",
        title: "Field ready",
        subtitle: "Layers that hold up outside.",
        buttonLabel: "Shop layers",
        backgroundColor: "#1c2822",
        textColor: "#f4f1ea",
        overlayOpacity: 40,
      }),
      grid({
        title: "Layers",
        columns: 3,
        cardShadow: "medium",
        backgroundColor: "#f3f1ec",
        textColor: "#1c2822",
      }),
      text({
        title: "For the crew",
        body: "Order the pieces your group will actually wear. The shop decorates them and confirms before they ship.",
        backgroundColor: "#efeae2",
        textColor: "#1c2822",
      }),
    ],
    about: [
      text({
        title: "About",
        body: "A store for clubs, crews, and field teams. Pick your size and submit — decoration and delivery stay with the shop.",
        backgroundColor: "#f3f1ec",
        textColor: "#1c2822",
      }),
    ],
    product: [
      detail({
        backgroundColor: "#f3f1ec",
        textColor: "#1c2822",
        cardShadow: "medium",
      }),
      text({
        title: "How ordering works",
        body: "Choose a color and size, then submit. The shop confirms the run before production.",
        backgroundColor: "#f3f1ec",
        textColor: "#1c2822",
      }),
    ],
  },
  {
    id: "classic-retail",
    name: "Classic retail",
    description: "Warm serif headlines and a familiar shop floor.",
    previewImage: "/store-themes/classic-retail.jpg",
    swatches: ["#faf6f1", "#2a2420", "#e11d48"],
    accentColorKey: "rose",
    pageBackgroundColor: "#faf6f1",
    design: {
      headingFont: "editorial",
      bodyFont: "serif",
      buttonRadius: "rounded",
      contentWidth: "standard",
      cardRadius: "large",
      pillRadius: "rounded",
      inputRadius: "rounded",
      motion: "reduced",
      checkout: DEFAULT_THEME_CHECKOUT,
    },
    footerText: "Classic styles, decorated for your group.",
    preview: {
      tone: "light",
      align: "center",
      eyebrow: "This season",
      heading: "Shop the floor",
      button: "Browse",
      products: ["Oxford", "Knit", "Chino"],
    },
    home: [
      hero({
        eyebrow: "This season",
        title: "Shop the floor",
        subtitle: "Familiar fits, ready for your mark.",
        buttonLabel: "Browse",
        backgroundColor: "#f3ece4",
        textColor: "#2a2420",
        textAlign: "center",
        overlayOpacity: 30,
      }),
      collections({
        title: "Departments",
        columns: 3,
        backgroundColor: "#faf6f1",
        textColor: "#2a2420",
      }),
      grid({
        title: "On the floor",
        columns: 3,
        cardShadow: "soft",
        backgroundColor: "#faf6f1",
        textColor: "#2a2420",
      }),
    ],
    about: [
      text({
        title: "The shop",
        body: "Order the styles on the floor. Everyone chooses a size, and the print shop decorates the order before it goes out.",
        textAlign: "center",
        backgroundColor: "#faf6f1",
        textColor: "#2a2420",
      }),
    ],
    product: [
      detail({
        backgroundColor: "#faf6f1",
        textColor: "#2a2420",
        cardShadow: "soft",
      }),
      text({
        title: "How ordering works",
        body: "Select a color and size, add it to your cart, and submit. The shop confirms fulfillment.",
        textAlign: "center",
        backgroundColor: "#faf6f1",
        textColor: "#2a2420",
      }),
    ],
  },
];

export function getClientStoreThemePreset(
  presetId: string | null | undefined
): ClientStoreThemePreset | null {
  if (!presetId) return null;
  return (
    CLIENT_STORE_THEME_PRESETS.find((preset) => preset.id === presetId) || null
  );
}

function materializeSections(
  presetId: string,
  pageKey: string,
  blueprints: PresetSection[],
  collections: ClientStoreCollection[]
): ClientStoreSection[] {
  const enabled = collections.filter((collection) => collection.enabled !== false);
  const first = enabled[0];
  const sections: ClientStoreSection[] = [];

  for (const blueprint of blueprints) {
    if (blueprint.type === "collection_list" && enabled.length === 0) continue;

    let type = blueprint.type;
    let settings: StoreSectionSettings = { ...blueprint.settings };
    if (
      (type === "featured_collection" || settings.productSource === "collection") &&
      !first
    ) {
      type = "product_grid";
      settings = {
        ...settings,
        title: settings.title || "Products",
        productSource: "all",
        collectionId: undefined,
      };
    } else if (type === "featured_collection" && first) {
      settings = {
        ...settings,
        collectionId: first.id,
        productSource: "collection",
      };
    }

    sections.push({
      id: `sec-${presetId}-${pageKey}-${sections.length}`,
      type,
      enabled: true,
      sortOrder: sections.length,
      settings,
    });
  }

  return sections;
}

function withStoreHero(
  sections: ClientStoreSection[],
  store?: {
    headline?: string;
    description?: string;
    heroImageUrl?: string;
  }
): ClientStoreSection[] {
  return sections.map((section) => {
    if (section.type !== "hero") return section;
    const settings = { ...section.settings };
    const headline = store?.headline?.trim();
    const description = store?.description?.trim();
    if (headline) settings.title = headline;
    if (description) settings.subtitle = description;
    if (store?.heroImageUrl) {
      settings.imageUrl = store.heroImageUrl;
      if (settings.overlayOpacity == null) settings.overlayOpacity = 42;
    }
    return { ...section, settings };
  });
}

function reusePage(
  existing: ClientStorePage | undefined,
  fallback: { id: string; handle: string; title: string; sortOrder: number },
  sections: ClientStoreSection[]
): ClientStorePage {
  return {
    id: existing?.id || fallback.id,
    handle: fallback.handle,
    title: existing?.title || fallback.title,
    enabled: true,
    sortOrder: fallback.sortOrder,
    sections,
  };
}

/**
 * Apply a library preset onto the current theme draft.
 * Products live on the store. Collections, custom pages, and the header menu stay.
 */
export function applyClientStoreThemePreset(
  current: ClientStoreTheme | null | undefined,
  presetId: string,
  store?: {
    name?: string;
    headline?: string;
    description?: string;
    heroImageUrl?: string;
  }
): ApplyThemePresetResult | null {
  const preset = getClientStoreThemePreset(presetId);
  if (!preset) return null;

  const source = current || { pages: [], collections: [], sections: [] };
  const keptCollections = (source.collections || []).map((collection) => ({
    ...collection,
    productIds: [...(collection.productIds || [])],
    excludedProductIds: collection.excludedProductIds
      ? [...collection.excludedProductIds]
      : undefined,
    rules: collection.rules?.map((rule) => ({ ...rule })),
  }));

  const homeSections = withStoreHero(
    materializeSections(preset.id, "home", preset.home, keptCollections),
    store
  );
  const aboutSections = materializeSections(
    preset.id,
    "about",
    preset.about,
    keptCollections
  );
  const productSections = materializeSections(
    preset.id,
    "product",
    preset.product,
    keptCollections
  );

  const existingPages = source.pages || [];
  const home = reusePage(
    existingPages.find((page) => page.handle === "home"),
    { id: "page-home", handle: "home", title: "Home", sortOrder: 0 },
    homeSections
  );
  const product = reusePage(
    existingPages.find((page) => page.handle === "product"),
    { id: "page-product", handle: "product", title: "Product", sortOrder: 1 },
    productSections
  );
  const about = reusePage(
    existingPages.find((page) => page.handle === "about"),
    { id: "page-about", handle: "about", title: "About", sortOrder: 2 },
    aboutSections
  );
  const custom = existingPages
    .filter(
      (page) =>
        page.handle !== "home" &&
        page.handle !== "product" &&
        page.handle !== "about"
    )
    .map((page, index) => ({ ...page, sortOrder: 3 + index }));

  const theme = ensureStoreTheme({
    pages: [home, product, about, ...custom],
    collections: keptCollections,
    sections: [],
    navigation: source.navigation,
    design: preset.design,
    footer: {
      enabled: true,
      showStoreName: true,
      text: preset.footerText,
    },
    presetId: preset.id,
  });

  return {
    theme,
    pageBackgroundColor: preset.pageBackgroundColor,
    accentColorKey: preset.accentColorKey,
  };
}
