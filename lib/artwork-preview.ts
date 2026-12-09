const RASTER_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);

const SVG_IMAGE_TYPE = "image/svg+xml";

/** Max size of the base64 preview we store on the order in Firestore. */
const MAX_PREVIEW_BYTES = 450 * 1024;

/** Longest edge when compressing large uploads (screenshots, etc.). */
const MAX_DIMENSION = 1600;

/** Files at or below this size are embedded as-is when the data URL fits. */
const DIRECT_EMBED_FILE_BYTES = 200 * 1024;

export type ImagePreviewResult = {
  previewUrl: string;
  error?: string;
  /** True when a large file was resized/compressed for Firestore storage. */
  compressed?: boolean;
};

export function isRasterImageFileName(name: string): boolean {
  return /\.(png|jpe?g|webp|gif)$/i.test(name);
}

export function isSvgFileName(name: string): boolean {
  return /\.svg$/i.test(name);
}

export function isImageFileName(name: string): boolean {
  return isRasterImageFileName(name) || isSvgFileName(name);
}

export function isSvgUpload(file: File): boolean {
  return (
    file.type === SVG_IMAGE_TYPE ||
    file.type === "image/svg" ||
    isSvgFileName(file.name)
  );
}

export function isRasterImageUpload(file: File): boolean {
  return RASTER_IMAGE_TYPES.has(file.type) || isRasterImageFileName(file.name);
}

export function isImageUpload(file: File): boolean {
  return isRasterImageUpload(file) || isSvgUpload(file);
}

function dataUrlByteSize(dataUrl: string): number {
  const comma = dataUrl.indexOf(",");
  if (comma === -1) return dataUrl.length;
  const base64 = dataUrl.slice(comma + 1);
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(typeof reader.result === "string" ? reader.result : "");
    };
    reader.onerror = () => resolve("");
    reader.readAsDataURL(file);
  });
}

/** Ensure SVG data URLs use a browser-friendly MIME so <img> can render them. */
function normalizeSvgDataUrl(dataUrl: string): string {
  if (!dataUrl.startsWith("data:")) return dataUrl;
  if (/^data:image\/svg\+xml/i.test(dataUrl)) return dataUrl;
  return dataUrl.replace(/^data:[^;,]*/, `data:${SVG_IMAGE_TYPE}`);
}

async function readSvgPreviewDataUrl(file: File): Promise<ImagePreviewResult> {
  const raw = await readFileAsDataUrl(file);
  if (!raw) {
    return { previewUrl: "", error: "Could not read SVG for preview." };
  }

  const previewUrl = normalizeSvgDataUrl(raw);
  if (dataUrlByteSize(previewUrl) > MAX_PREVIEW_BYTES) {
    return {
      previewUrl: "",
      error:
        "SVG is too large to store as a preview on this order. Filename is still saved.",
    };
  }

  return { previewUrl };
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not load image"));
    };
    img.src = url;
  });
}

/** True when the decoded bitmap has meaningful alpha (transparent logos). */
function canvasHasTransparency(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): boolean {
  try {
    const { data } = ctx.getImageData(0, 0, width, height);
    const step = Math.max(4, Math.floor(data.length / 4000) * 4);
    for (let i = 3; i < data.length; i += step) {
      if (data[i] < 250) return true;
    }
  } catch {
    // Tainted canvas — assume opaque and fall back to JPEG.
  }
  return false;
}

async function compressImageToDataUrl(
  file: File,
  maxBytes = MAX_PREVIEW_BYTES
): Promise<string> {
  const img = await loadImageFromFile(file);
  const { naturalWidth: width, naturalHeight: height } = img;

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  let maxDim = MAX_DIMENSION;
  let preserveAlpha: boolean | null = null;

  while (maxDim >= 480) {
    const scale = Math.min(1, maxDim / Math.max(width, height));
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    canvas.width = w;
    canvas.height = h;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    if (preserveAlpha === null) {
      // JPEG flattens transparent pixels to black — keep PNG/WebP for logos.
      preserveAlpha =
        /png|webp|gif/i.test(file.type) ||
        /\.(png|webp|gif)$/i.test(file.name) ||
        canvasHasTransparency(ctx, w, h);
    }

    if (preserveAlpha) {
      // Prefer lossless PNG first so logos keep a clean alpha channel.
      const png = canvas.toDataURL("image/png");
      if (dataUrlByteSize(png) <= maxBytes) return png;

      for (let quality = 0.96; quality >= 0.55; quality -= 0.07) {
        const webp = canvas.toDataURL("image/webp", quality);
        if (
          webp.startsWith("data:image/webp") &&
          dataUrlByteSize(webp) <= maxBytes
        ) {
          return webp;
        }
      }
    } else {
      for (let quality = 0.88; quality >= 0.42; quality -= 0.08) {
        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        if (dataUrlByteSize(dataUrl) <= maxBytes) {
          return dataUrl;
        }
      }
    }

    maxDim = Math.floor(maxDim * 0.72);
  }

  if (preserveAlpha) {
    const png = canvas.toDataURL("image/png");
    if (dataUrlByteSize(png) <= maxBytes) return png;
    const webp = canvas.toDataURL("image/webp", 0.55);
    if (webp.startsWith("data:image/webp")) return webp;
    return png;
  }

  return canvas.toDataURL("image/jpeg", 0.42);
}

/** Max size of a downloadable attachment we embed on the order doc. */
const MAX_ATTACHMENT_BYTES = 700 * 1024;

export type AttachmentReadResult = {
  /** Data URL suitable for download/preview, or empty when it couldn't be stored. */
  dataUrl: string;
  error?: string;
  compressed?: boolean;
};

/**
 * Reads any file (image or document) into a data URL that the team can
 * download directly. Images are compressed via the preview pipeline; other
 * file types (PDF, AI, EPS, etc.) are embedded as-is when small enough.
 */
export async function readAttachmentDataUrl(
  file: File
): Promise<AttachmentReadResult> {
  if (isImageUpload(file)) {
    const result = await readImagePreviewDataUrl(file);
    return {
      dataUrl: result.previewUrl,
      error: result.error,
      compressed: result.compressed,
    };
  }

  const dataUrl = await readFileAsDataUrl(file);
  if (!dataUrl) {
    return { dataUrl: "", error: "Could not read this file." };
  }

  if (dataUrlByteSize(dataUrl) > MAX_ATTACHMENT_BYTES) {
    return {
      dataUrl: "",
      error:
        "File is too large to attach here for direct download (max ~700KB). The filename is still saved.",
    };
  }

  return { dataUrl };
}

/** Largest file we send through the upload function (Cloud Run ~32MB cap). */
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

export type UploadContent = {
  base64: string;
  contentType: string;
  error?: string;
};

function contentTypeForUpload(file: File): string {
  if (file.type) return file.type;
  if (isSvgFileName(file.name)) return SVG_IMAGE_TYPE;
  if (/\.png$/i.test(file.name)) return "image/png";
  if (/\.jpe?g$/i.test(file.name)) return "image/jpeg";
  if (/\.webp$/i.test(file.name)) return "image/webp";
  if (/\.gif$/i.test(file.name)) return "image/gif";
  return "application/octet-stream";
}

/**
 * Reads a file into raw base64 (no data URL prefix) for upload to Cloud
 * Storage. Works for any file type and supports far larger files than the
 * inline preview path.
 */
export async function readUploadContent(file: File): Promise<UploadContent> {
  if (file.size > MAX_UPLOAD_BYTES) {
    return {
      base64: "",
      contentType: contentTypeForUpload(file),
      error: `This file is ${(file.size / (1024 * 1024)).toFixed(1)}MB. The limit is 20MB — please compress or flatten it and try again.`,
    };
  }

  const dataUrl = await readFileAsDataUrl(file);
  if (!dataUrl) {
    return {
      base64: "",
      contentType: contentTypeForUpload(file),
      error: "Could not read this file.",
    };
  }

  const comma = dataUrl.indexOf(",");
  const base64 = comma === -1 ? dataUrl : dataUrl.slice(comma + 1);
  return {
    base64,
    contentType: contentTypeForUpload(file),
  };
}

export async function readImagePreviewDataUrl(
  file: File
): Promise<ImagePreviewResult> {
  if (!isImageUpload(file)) {
    return { previewUrl: "" };
  }

  if (isSvgUpload(file)) {
    return readSvgPreviewDataUrl(file);
  }

  try {
    if (file.size <= DIRECT_EMBED_FILE_BYTES) {
      const previewUrl = await readFileAsDataUrl(file);
      if (previewUrl && dataUrlByteSize(previewUrl) <= MAX_PREVIEW_BYTES) {
        return { previewUrl };
      }
    }

    const previewUrl = await compressImageToDataUrl(file);
    if (!previewUrl) {
      return {
        previewUrl: "",
        error: "Could not read image for preview.",
      };
    }

    if (dataUrlByteSize(previewUrl) > MAX_PREVIEW_BYTES) {
      return {
        previewUrl: "",
        error:
          "Image is too large to store as a preview on this order. Filename is still saved.",
      };
    }

    const compressed = file.size > DIRECT_EMBED_FILE_BYTES;
    return { previewUrl, compressed };
  } catch {
    return { previewUrl: "", error: "Could not read image for preview." };
  }
}

/** Store product mockups — keep crisp while fitting Firestore/API limits. */
export const MAX_STORE_MOCKUP_BYTES = 450 * 1024;

function loadImageFromUrl(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load image"));
    img.src = src;
  });
}

/**
 * Ensures a composed mockup data URL fits the store payload budget. Prefers
 * WebP for sharper logos at the same size; falls back to JPEG when needed.
 */
export async function compressStoreMockupDataUrl(
  dataUrl: string
): Promise<string> {
  if (!dataUrl.startsWith("data:")) return dataUrl;
  if (dataUrlByteSize(dataUrl) <= MAX_STORE_MOCKUP_BYTES) return dataUrl;

  const img = await loadImageFromUrl(dataUrl);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  let maxDim = Math.max(img.naturalWidth || 1080, img.naturalHeight || 1080);
  while (maxDim >= 360) {
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    canvas.width = w;
    canvas.height = h;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const preserveAlpha = canvasHasTransparency(ctx, w, h);
    for (let quality = 0.95; quality >= 0.58; quality -= 0.05) {
      if (preserveAlpha) {
        const png = canvas.toDataURL("image/png");
        if (dataUrlByteSize(png) <= MAX_STORE_MOCKUP_BYTES) return png;
        const webp = canvas.toDataURL("image/webp", quality);
        if (
          webp.startsWith("data:image/webp") &&
          dataUrlByteSize(webp) <= MAX_STORE_MOCKUP_BYTES
        ) {
          return webp;
        }
      } else {
        const webp = canvas.toDataURL("image/webp", quality);
        if (
          webp.startsWith("data:image/webp") &&
          dataUrlByteSize(webp) <= MAX_STORE_MOCKUP_BYTES
        ) {
          return webp;
        }
        const jpeg = canvas.toDataURL("image/jpeg", quality);
        if (dataUrlByteSize(jpeg) <= MAX_STORE_MOCKUP_BYTES) return jpeg;
      }
    }
    maxDim = Math.floor(maxDim * 0.78);
  }
  return canvasHasTransparency(ctx, canvas.width, canvas.height)
    ? canvas.toDataURL("image/png")
    : canvas.toDataURL("image/jpeg", 0.55);
}

export async function readStoreMockupDataUrl(
  file: File
): Promise<ImagePreviewResult> {
  if (!isRasterImageUpload(file)) {
    return {
      previewUrl: "",
      error: "Please choose a PNG, JPG, or WebP image.",
    };
  }

  try {
    if (file.size <= DIRECT_EMBED_FILE_BYTES) {
      const previewUrl = await readFileAsDataUrl(file);
      if (previewUrl && dataUrlByteSize(previewUrl) <= MAX_STORE_MOCKUP_BYTES) {
        return { previewUrl };
      }
    }

    const previewUrl = await compressImageToDataUrl(
      file,
      MAX_STORE_MOCKUP_BYTES
    );
    if (!previewUrl) {
      return { previewUrl: "", error: "Could not read that image." };
    }

    if (dataUrlByteSize(previewUrl) > MAX_STORE_MOCKUP_BYTES) {
      return {
        previewUrl: "",
        error:
          "Image is still too large after compression. Try a simpler mockup or a smaller file.",
      };
    }

    return {
      previewUrl,
      compressed: file.size > DIRECT_EMBED_FILE_BYTES,
    };
  } catch {
    return { previewUrl: "", error: "Could not read that image." };
  }
}
