import { isImageUpload } from "@/lib/artwork-preview";

const IMAGE_MIME_PRIORITY = [
  "image/png",
  "image/svg+xml",
  "image/webp",
  "image/jpeg",
  "image/jpg",
  "image/gif",
] as const;

function extensionForMime(mime: string): string {
  const normalized = mime.toLowerCase();
  if (normalized.includes("svg")) return "svg";
  if (normalized.includes("webp")) return "webp";
  if (normalized.includes("jpeg") || normalized.includes("jpg")) return "jpg";
  if (normalized.includes("gif")) return "gif";
  return "png";
}

function looksLikeSvgMarkup(text: string): boolean {
  const trimmed = text.trim();
  return (
    /^<\?xml[\s\S]*<svg[\s>]/i.test(trimmed) ||
    /^<svg[\s>]/i.test(trimmed)
  );
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return Boolean(target.closest("input, textarea, select, [contenteditable='true']"));
}

export function shouldIgnoreArtworkPaste(target: EventTarget | null): boolean {
  return isTypingTarget(target);
}

export function fileFromImageBlob(
  blob: Blob,
  mimeHint?: string,
  label = "pasted-artwork"
): File {
  const type = (blob.type || mimeHint || "image/png").toLowerCase();
  const ext = extensionForMime(type);
  const safeLabel = label.replace(/[^\w.-]+/g, "-").replace(/^-|-$/g, "") || "pasted-artwork";
  return new File([blob], `${safeLabel}-${Date.now()}.${ext}`, {
    type: type.startsWith("image/") ? type : `image/${ext === "jpg" ? "jpeg" : ext}`,
    lastModified: Date.now(),
  });
}

async function fileFromDataUrl(dataUrl: string, label?: string): Promise<File | null> {
  try {
    const response = await fetch(dataUrl);
    const blob = await response.blob();
    if (!blob.size) return null;
    return fileFromImageBlob(blob, blob.type || undefined, label);
  } catch {
    return null;
  }
}

/**
 * Some design apps (Illustrator on macOS) put TIFF on the clipboard.
 * Try rasterizing to PNG when the browser can decode it.
 */
async function rasterizeToPngFile(blob: Blob, label?: string): Promise<File | null> {
  if (typeof createImageBitmap !== "function") return null;
  try {
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, bitmap.width);
    canvas.height = Math.max(1, bitmap.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return null;
    }
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    const pngBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), "image/png");
    });
    if (!pngBlob) return null;
    return fileFromImageBlob(pngBlob, "image/png", label);
  } catch {
    return null;
  }
}

async function normalizeClipboardImageFile(
  file: File | null,
  mimeHint?: string
): Promise<File | null> {
  if (!file || file.size <= 0) return null;

  const type = (file.type || mimeHint || "").toLowerCase();
  if (type.includes("tiff") || type.includes("tif")) {
    return rasterizeToPngFile(file, "pasted-artwork");
  }

  if (isImageUpload(file) || type.startsWith("image/")) {
    if (!file.type && mimeHint) {
      return fileFromImageBlob(file, mimeHint, file.name.replace(/\.[^.]+$/, "") || "pasted-artwork");
    }
    if (!file.name || file.name === "image.png" || file.name === "blob") {
      return fileFromImageBlob(file, file.type || mimeHint, "pasted-artwork");
    }
    return file;
  }

  // Unknown type — try decoding as an image bitmap, then PNG.
  const rasterized = await rasterizeToPngFile(file, "pasted-artwork");
  if (rasterized) return rasterized;
  return null;
}

async function imageFromHtml(html: string): Promise<File | null> {
  if (!html.trim()) return null;
  try {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const img = doc.querySelector("img");
    const src = img?.getAttribute("src")?.trim();
    if (!src) return null;

    if (src.startsWith("data:image/")) {
      return fileFromDataUrl(src, "pasted-artwork");
    }

    if (
      src.startsWith("blob:") ||
      src.startsWith("https://") ||
      src.startsWith("http://")
    ) {
      const response = await fetch(src);
      if (!response.ok) return null;
      const blob = await response.blob();
      return normalizeClipboardImageFile(
        fileFromImageBlob(blob, blob.type || undefined),
        blob.type
      );
    }
  } catch {
    return null;
  }
  return null;
}

async function imageFromPlainText(text: string): Promise<File | null> {
  const trimmed = text.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("data:image/")) {
    return fileFromDataUrl(trimmed, "pasted-artwork");
  }

  if (looksLikeSvgMarkup(trimmed)) {
    return new File([trimmed], `pasted-artwork-${Date.now()}.svg`, {
      type: "image/svg+xml",
      lastModified: Date.now(),
    });
  }

  return null;
}

function pickPreferredImageItem(items: DataTransferItem[]): DataTransferItem | null {
  const imageItems = items.filter((item) => item.kind === "file" && item.type.startsWith("image/"));
  if (!imageItems.length) return null;
  for (const mime of IMAGE_MIME_PRIORITY) {
    const match = imageItems.find((item) => item.type === mime);
    if (match) return match;
  }
  return imageItems[0] || null;
}

/**
 * Pull the best available image File from a paste or drop DataTransfer.
 * Supports Illustrator/Canva-style clipboard payloads: PNG/JPEG/WebP/SVG,
 * HTML-embedded images, data URLs, and SVG markup.
 */
export async function imageFileFromDataTransfer(
  data: DataTransfer | null | undefined
): Promise<File | null> {
  if (!data) return null;

  const items = Array.from(data.items || []);
  const preferredItem = pickPreferredImageItem(items);
  if (preferredItem) {
    const raw = preferredItem.getAsFile();
    const normalized = await normalizeClipboardImageFile(raw, preferredItem.type);
    if (normalized) return normalized;
  }

  // Any other image/* item (e.g. TIFF) after preferred raster formats.
  for (const item of items) {
    if (item.kind !== "file" || !item.type.startsWith("image/")) continue;
    if (preferredItem && item === preferredItem) continue;
    const raw = item.getAsFile();
    const normalized = await normalizeClipboardImageFile(raw, item.type);
    if (normalized) return normalized;
  }

  const files = Array.from(data.files || []);
  for (const file of files) {
    const normalized = await normalizeClipboardImageFile(file, file.type);
    if (normalized) return normalized;
  }

  const html = data.getData("text/html");
  const fromHtml = await imageFromHtml(html);
  if (fromHtml) return fromHtml;

  const text = data.getData("text/plain");
  const fromText = await imageFromPlainText(text);
  if (fromText) return fromText;

  return null;
}

export type ClipboardImageResult =
  | { ok: true; file: File }
  | {
      ok: false;
      reason: "empty" | "unsupported";
      message: string;
    };

export async function readArtworkFromClipboardEvent(
  event: ClipboardEvent
): Promise<ClipboardImageResult> {
  const file = await imageFileFromDataTransfer(event.clipboardData);
  if (file) return { ok: true, file };
  return {
    ok: false,
    reason: "empty",
    message:
      "No image found on the clipboard. Copy artwork from Illustrator or Canva, then paste here.",
  };
}

export async function readArtworkFromDropEvent(
  event: DragEvent
): Promise<ClipboardImageResult> {
  const file = await imageFileFromDataTransfer(event.dataTransfer);
  if (file) return { ok: true, file };
  return {
    ok: false,
    reason: "unsupported",
    message: "Drop a PNG, JPG, WebP, or SVG artwork file onto the mockup.",
  };
}
