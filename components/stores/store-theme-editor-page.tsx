"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import {
  useRegisterUnsavedChanges,
  useStaffUnsavedChanges,
} from "@/components/layout/staff-unsaved-changes-provider";
import { StoreCustomizeBuilder } from "@/components/stores/store-customize-builder";
import {
  useSetThemeEditorChrome,
  type ThemeEditorPreviewWidth,
} from "@/components/stores/theme-editor-chrome-context";
import { getClientStore, updateClientStore } from "@/lib/api";
import { readStoreMockupDataUrl } from "@/lib/artwork-preview";
import {
  ensureStoreTheme,
  updatePageSections,
  type ClientStoreTheme,
} from "@/lib/client-store-theme";
import {
  clientStoreStaffPreviewPath,
  clientStoreStatusLabel,
  type ClientStore,
} from "@/lib/client-stores";
import {
  CUSTOMER_ACCENT_OPTIONS,
  type CustomerAccentKey,
} from "@/lib/production-customer-colors";

function themeDraftKey(input: {
  headline: string;
  description: string;
  pageBackgroundColor: string;
  accentColorKey: CustomerAccentKey | null;
  logoUrl: string;
  heroImageUrl: string;
  theme: ClientStoreTheme;
}) {
  return JSON.stringify({
    headline: input.headline.trim(),
    description: input.description.trim(),
    pageBackgroundColor: input.pageBackgroundColor.trim() || "#ffffff",
    accentColorKey: input.accentColorKey,
    logoUrl: input.logoUrl || "",
    heroImageUrl: input.heroImageUrl || "",
    theme: input.theme,
  });
}

export function StoreThemeEditorPage({
  storeId,
  initialPageId,
}: {
  storeId: string;
  initialPageId?: string | null;
}) {
  const router = useRouter();
  const { getIdToken } = useAuth();
  const { requestLeave } = useStaffUnsavedChanges();
  const setChrome = useSetThemeEditorChrome();
  const [previewWidth, setPreviewWidth] =
    useState<ThemeEditorPreviewWidth>("desktop");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [store, setStore] = useState<ClientStore | null>(null);
  const [theme, setTheme] = useState<ClientStoreTheme>(() =>
    ensureStoreTheme(null)
  );
  const [activePageId, setActivePageId] = useState<string | null>(
    initialPageId || null
  );
  const [headline, setHeadline] = useState("");
  const [description, setDescription] = useState("");
  const [pageBackgroundColor, setPageBackgroundColor] = useState("#ffffff");
  const [logoUrl, setLogoUrl] = useState("");
  /** Original upload used as restore target when removing the logo background. */
  const [logoOriginalUrl, setLogoOriginalUrl] = useState("");
  const [heroImageUrl, setHeroImageUrl] = useState("");
  const [accentColorKey, setAccentColorKey] =
    useState<CustomerAccentKey | null>(null);
  const [baseline, setBaseline] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadingAsset, setUploadingAsset] = useState<"logo" | "hero" | null>(
    null
  );

  const applyStore = useCallback(
    (next: ClientStore, pageId?: string | null) => {
      const nextTheme = ensureStoreTheme(next.theme, {
        name: next.name,
        headline: next.headline,
        description: next.description,
        heroImageUrl: next.heroImageUrl,
      });
      const nextHeadline = next.headline || "";
      const nextDescription = next.description || "";
      const nextBackground = next.settings?.pageBackgroundColor || "#ffffff";
      const nextLogo = next.logoUrl || "";
      const nextHero = next.heroImageUrl || "";
      const nextAccent =
        (CUSTOMER_ACCENT_OPTIONS.find((opt) => opt.key === next.accentColorKey)
          ?.key as CustomerAccentKey | undefined) || null;
      setStore(next);
      setTheme(nextTheme);
      setHeadline(nextHeadline);
      setDescription(nextDescription);
      setPageBackgroundColor(nextBackground);
      setLogoUrl(nextLogo);
      setLogoOriginalUrl(nextLogo);
      setHeroImageUrl(nextHero);
      setAccentColorKey(nextAccent);
      setActivePageId((current) => {
        const preferred = pageId || current;
        if (preferred && nextTheme.pages.some((page) => page.id === preferred)) {
          return preferred;
        }
        return (
          nextTheme.pages.find((page) => page.handle === "home")?.id ||
          nextTheme.pages[0]?.id ||
          null
        );
      });
      setBaseline(
        themeDraftKey({
          headline: nextHeadline,
          description: nextDescription,
          pageBackgroundColor: nextBackground,
          accentColorKey: nextAccent,
          logoUrl: nextLogo,
          heroImageUrl: nextHero,
          theme: nextTheme,
        })
      );
    },
    []
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const token = await getIdToken();
      if (!token) {
        if (!cancelled) {
          setLoading(false);
          setError("Sign in to edit this theme.");
        }
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const res = await getClientStore(token, storeId);
        if (cancelled) return;
        applyStore(res.store, initialPageId);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load store");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyStore, getIdToken, initialPageId, storeId]);

  const draft = themeDraftKey({
    headline,
    description,
    pageBackgroundColor,
    accentColorKey,
    logoUrl,
    heroImageUrl,
    theme,
  });
  const dirty = Boolean(store) && !loading && draft !== baseline;

  const save = useCallback(async () => {
    const token = await getIdToken();
    if (!token || !store) return;
    setSaving(true);
    setError(null);
    try {
      const res = await updateClientStore(token, store.id, {
        headline: headline.trim() || undefined,
        description: description.trim() || undefined,
        accentColorKey: accentColorKey ?? null,
        logoUrl: logoUrl || "",
        heroImageUrl: heroImageUrl || "",
        theme,
        settings: {
          pageBackgroundColor: pageBackgroundColor.trim() || "#ffffff",
        },
      });
      applyStore(res.store, activePageId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save theme");
    } finally {
      setSaving(false);
    }
  }, [
    accentColorKey,
    activePageId,
    applyStore,
    description,
    getIdToken,
    headline,
    heroImageUrl,
    logoUrl,
    pageBackgroundColor,
    store,
    theme,
  ]);

  const discard = useCallback(() => {
    if (!store) return;
    applyStore(store, activePageId);
  }, [activePageId, applyStore, store]);

  useRegisterUnsavedChanges({
    dirty,
    saving,
    label: "Unsaved theme",
    onSave: save,
    onDiscard: discard,
  });

  const exit = useCallback(() => {
    if (dirty) {
      requestLeave();
      return;
    }
    router.push(`/app/stores/${storeId}?tab=themes`);
  }, [dirty, requestLeave, router, storeId]);

  useEffect(() => {
    if (!store) {
      setChrome(null);
      return;
    }
    setChrome({
      storeName: store.name || "Theme",
      statusLabel:
        store.status === "published"
          ? "Active"
          : clientStoreStatusLabel(store.status),
      pages: theme.pages.map((page) => ({ id: page.id, title: page.title })),
      activePageId,
      onPageChange: setActivePageId,
      previewWidth,
      onPreviewWidthChange: setPreviewWidth,
      onExit: exit,
      settingsOpen,
      onSettingsOpenChange: setSettingsOpen,
      previewPath: clientStoreStaffPreviewPath(store.id),
    });
    return () => setChrome(null);
  }, [
    activePageId,
    exit,
    previewWidth,
    setChrome,
    settingsOpen,
    store,
    theme.pages,
  ]);

  const patchHomeHeroImage = (imageUrl: string) => {
    setTheme((current) => {
      const home =
        current.pages.find((page) => page.handle === "home") ||
        current.pages[0];
      if (!home) return current;
      const sections = home.sections.map((section) =>
        section.type === "hero"
          ? {
              ...section,
              settings: { ...section.settings, imageUrl },
            }
          : section
      );
      return updatePageSections(current, home.id, sections);
    });
  };

  const handleAssetUpload = async (
    kind: "logo" | "hero",
    file: File | null
  ) => {
    if (!file || !store) return;
    setUploadingAsset(kind);
    setError(null);
    try {
      const { previewUrl, error: readError } = await readStoreMockupDataUrl(file);
      if (readError || !previewUrl) {
        setError(readError || "Could not read that image.");
        return;
      }
      if (kind === "logo") {
        setLogoUrl(previewUrl);
        setLogoOriginalUrl(previewUrl);
      } else {
        setHeroImageUrl(previewUrl);
        patchHomeHeroImage(previewUrl);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update that image"
      );
    } finally {
      setUploadingAsset(null);
    }
  };

  const clearAsset = (kind: "logo" | "hero") => {
    if (kind === "logo") {
      setLogoUrl("");
      setLogoOriginalUrl("");
      return;
    }
    setHeroImageUrl("");
    patchHomeHeroImage("");
  };

  const pageReady = useMemo(
    () => Boolean(store) && !loading,
    [loading, store]
  );

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-white">
      {error ? (
        <div className="border-b border-red-200 bg-red-50 px-4 py-2 text-[13px] text-red-800">
          {error}
        </div>
      ) : null}
      {!pageReady || !store ? (
        <div className="flex flex-1 items-center justify-center gap-2 text-[13px] text-[#616161]">
          <Loader2 className="size-4 animate-spin" />
          Loading theme editor…
        </div>
      ) : (
        <StoreCustomizeBuilder
          store={{
            ...store,
            logoUrl: logoUrl || undefined,
            heroImageUrl: heroImageUrl || undefined,
          }}
          theme={theme}
          onThemeChange={setTheme}
          activePageId={activePageId}
          onActivePageChange={setActivePageId}
          accentColorKey={accentColorKey}
          onAccentChange={setAccentColorKey}
          headline={headline}
          description={description}
          onHeadlineChange={setHeadline}
          onDescriptionChange={setDescription}
          pageBackgroundColor={pageBackgroundColor}
          onPageBackgroundColorChange={setPageBackgroundColor}
          onSave={() => void save()}
          saving={saving}
          uploadingAsset={uploadingAsset}
          showSave={false}
          hideToolbar
          previewWidth={previewWidth}
          onPreviewWidthChange={setPreviewWidth}
          themeSettingsOpen={settingsOpen}
          onThemeSettingsOpenChange={setSettingsOpen}
          onExit={exit}
          editorTitle="Theme editor"
          onUploadLogo={(file) => void handleAssetUpload("logo", file)}
          onUploadHero={(file) => void handleAssetUpload("hero", file)}
          onClearLogo={() => clearAsset("logo")}
          onClearHero={() => clearAsset("hero")}
          logoOriginalUrl={logoOriginalUrl || logoUrl}
          onLogoUrlChange={setLogoUrl}
          onHomeHeroDraftChange={setHeroImageUrl}
        />
      )}
    </div>
  );
}
