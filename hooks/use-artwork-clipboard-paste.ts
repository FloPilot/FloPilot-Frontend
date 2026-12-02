"use client";

import { useEffect, useRef } from "react";
import {
  readArtworkFromClipboardEvent,
  shouldIgnoreArtworkPaste,
} from "@/lib/clipboard-image";

type Options = {
  /** When false, the global paste listener is idle. Defaults to true. */
  enabled?: boolean;
  onImageFile: (file: File) => void | Promise<void>;
  onNoImage?: (message: string) => void;
};

/**
 * While the mockup / design studio is mounted, Cmd/Ctrl+V pastes clipboard
 * artwork as a new layer (same path as file upload). Ignores paste while the
 * user is typing in an input/textarea.
 */
export function useArtworkClipboardPaste({
  enabled = true,
  onImageFile,
  onNoImage,
}: Options) {
  const onImageFileRef = useRef(onImageFile);
  const onNoImageRef = useRef(onNoImage);
  onImageFileRef.current = onImageFile;
  onNoImageRef.current = onNoImage;

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    let busy = false;

    const onPaste = (event: ClipboardEvent) => {
      if (shouldIgnoreArtworkPaste(event.target)) return;
      if (busy) return;

      // Peek quickly — if there is clearly no image payload, don't steal paste.
      const data = event.clipboardData;
      if (!data) return;
      const hasImageItem = Array.from(data.items || []).some(
        (item) =>
          (item.kind === "file" && item.type.startsWith("image/")) ||
          item.type === "text/html"
      );
      const hasImageFile = Array.from(data.files || []).some((file) =>
        file.type.startsWith("image/")
      );
      const text = data.getData("text/plain") || "";
      const maybeSvg =
        text.trim().startsWith("<svg") ||
        text.trim().startsWith("<?xml") ||
        text.trim().startsWith("data:image/");
      if (!hasImageItem && !hasImageFile && !maybeSvg) return;

      event.preventDefault();
      busy = true;
      void (async () => {
        try {
          const result = await readArtworkFromClipboardEvent(event);
          if (result.ok) {
            await onImageFileRef.current(result.file);
          } else {
            onNoImageRef.current?.(result.message);
          }
        } finally {
          busy = false;
        }
      })();
    };

    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [enabled]);
}
