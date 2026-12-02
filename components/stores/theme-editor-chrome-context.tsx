"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type ThemeEditorPreviewWidth = "desktop" | "mobile";

export type ThemeEditorChrome = {
  storeName: string;
  statusLabel: string;
  pages: { id: string; title: string }[];
  activePageId: string | null;
  onPageChange: (pageId: string) => void;
  previewWidth: ThemeEditorPreviewWidth;
  onPreviewWidthChange: (width: ThemeEditorPreviewWidth) => void;
  onExit: () => void;
  settingsOpen: boolean;
  onSettingsOpenChange: (open: boolean) => void;
  /** Opens the shoppable staff preview (cart + checkout). */
  previewPath?: string | null;
};

type ThemeEditorChromeContextValue = {
  chrome: ThemeEditorChrome | null;
  setChrome: (chrome: ThemeEditorChrome | null) => void;
};

const ThemeEditorChromeContext =
  createContext<ThemeEditorChromeContextValue | null>(null);

export function ThemeEditorChromeProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [chrome, setChromeState] = useState<ThemeEditorChrome | null>(null);
  const setChrome = useCallback((next: ThemeEditorChrome | null) => {
    setChromeState(next);
  }, []);
  const value = useMemo(() => ({ chrome, setChrome }), [chrome, setChrome]);

  return (
    <ThemeEditorChromeContext.Provider value={value}>
      {children}
    </ThemeEditorChromeContext.Provider>
  );
}

export function useThemeEditorChrome() {
  return useContext(ThemeEditorChromeContext)?.chrome ?? null;
}

export function useSetThemeEditorChrome() {
  const ctx = useContext(ThemeEditorChromeContext);
  if (!ctx) {
    throw new Error(
      "useSetThemeEditorChrome must be used within ThemeEditorChromeProvider"
    );
  }
  return ctx.setChrome;
}
