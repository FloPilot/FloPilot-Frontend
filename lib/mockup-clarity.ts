/**
 * Client-side mockup clarity enhancer for store product images.
 * Upscales with high-quality resampling, applies a light unsharp mask,
 * and re-encodes to fit the store mockup payload budget.
 */

/** Match store mockup payload ceiling used by compressStoreMockupDataUrl. */
export const MAX_ENHANCED_MOCKUP_BYTES = 450 * 1024;

/** Target long edge after enhance (keeps logos crisp on storefront grids). */
export const ENHANCED_MOCKUP_MAX_EDGE = 1400;

function dataUrlByteSize(dataUrl: string): number {
  const comma = dataUrl.indexOf(",");
  if (comma === -1) return dataUrl.length;
  const base64 = dataUrl.slice(comma + 1);
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

/**
 * Load via fetch→blob so remote vendor photos (and the proxy) decode reliably
 * for canvas work without CORS/taint surprises from direct <img> loads.
 */
async function loadImageForEnhance(src: string): Promise<{
  image: HTMLImageElement;
  revoke?: () => void;
}> {
  const trimmed = (src || "").trim();
  if (!trimmed) throw new Error("Could not load image");

  if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Could not load image"));
      img.src = trimmed;
    });
    return { image };
  }

  const isRemote = /^https?:\/\//i.test(trimmed);
  const loadSrc = isRemote
    ? `/api/proxy-image?url=${encodeURIComponent(trimmed)}`
    : trimmed;

  const response = await fetch(loadSrc);
  if (!response.ok) {
    throw new Error("Could not load image");
  }
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Could not load image"));
      img.src = objectUrl;
    });
    return {
      image,
      revoke: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

function canvasLooksTransparent(canvas: HTMLCanvasElement): boolean {
  try {
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return false;
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const step = Math.max(4, Math.floor(data.length / 5000) * 4);
    for (let i = 3; i < data.length; i += step) {
      if (data[i] < 250) return true;
    }
  } catch {
    return false;
  }
  return false;
}

function encodeWithinBudget(
  canvas: HTMLCanvasElement,
  maxBytes: number
): string {
  // JPEG flattens transparent pixels to black — keep alpha for logo-like art.
  const preserveAlpha = canvasLooksTransparent(canvas);
  const tryFormats: Array<{ type: string; startQ: number; floorQ: number }> =
    preserveAlpha
      ? [
          { type: "image/png", startQ: 1, floorQ: 1 },
          { type: "image/webp", startQ: 0.96, floorQ: 0.62 },
        ]
      : [
          { type: "image/webp", startQ: 0.96, floorQ: 0.62 },
          { type: "image/jpeg", startQ: 0.95, floorQ: 0.58 },
        ];

  for (const format of tryFormats) {
    if (format.type === "image/png") {
      const next = canvas.toDataURL("image/png");
      if (
        next.startsWith("data:image/png") &&
        dataUrlByteSize(next) <= maxBytes
      ) {
        return next;
      }
      continue;
    }
    for (let q = format.startQ; q >= format.floorQ; q -= 0.04) {
      const next = canvas.toDataURL(format.type, q);
      if (
        next.startsWith(`data:${format.type}`) &&
        dataUrlByteSize(next) <= maxBytes
      ) {
        return next;
      }
    }
  }

  // Last resort: shrink the canvas until something fits.
  const shrink = document.createElement("canvas");
  const ctx = shrink.getContext("2d");
  if (!ctx) {
    return preserveAlpha
      ? canvas.toDataURL("image/png")
      : canvas.toDataURL("image/jpeg", 0.6);
  }
  let edge = Math.max(canvas.width, canvas.height);
  while (edge >= 640) {
    const scale = edge / Math.max(canvas.width, canvas.height);
    shrink.width = Math.max(1, Math.round(canvas.width * scale));
    shrink.height = Math.max(1, Math.round(canvas.height * scale));
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.clearRect(0, 0, shrink.width, shrink.height);
    ctx.drawImage(canvas, 0, 0, shrink.width, shrink.height);
    if (preserveAlpha) {
      const png = shrink.toDataURL("image/png");
      if (dataUrlByteSize(png) <= maxBytes) return png;
      for (let q = 0.9; q >= 0.55; q -= 0.06) {
        const next = shrink.toDataURL("image/webp", q);
        if (
          next.startsWith("data:image/webp") &&
          dataUrlByteSize(next) <= maxBytes
        ) {
          return next;
        }
      }
    } else {
      for (let q = 0.9; q >= 0.55; q -= 0.06) {
        const next = shrink.toDataURL("image/jpeg", q);
        if (dataUrlByteSize(next) <= maxBytes) return next;
      }
    }
    edge = Math.floor(edge * 0.82);
  }
  return preserveAlpha
    ? shrink.toDataURL("image/png")
    : shrink.toDataURL("image/jpeg", 0.55);
}

/** Separable box blur into a new buffer (RGBA). */
function boxBlurRGBA(
  src: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number
): Uint8ClampedArray {
  if (radius < 1) return new Uint8ClampedArray(src);
  const tmp = new Uint8ClampedArray(src.length);
  const out = new Uint8ClampedArray(src.length);
  const windowSize = radius * 2 + 1;

  // Horizontal
  for (let y = 0; y < height; y++) {
    for (let c = 0; c < 4; c++) {
      let sum = 0;
      for (let kx = -radius; kx <= radius; kx++) {
        const x = Math.min(width - 1, Math.max(0, kx));
        sum += src[(y * width + x) * 4 + c];
      }
      for (let x = 0; x < width; x++) {
        tmp[(y * width + x) * 4 + c] = Math.round(sum / windowSize);
        const leave = Math.min(width - 1, Math.max(0, x - radius));
        const enter = Math.min(width - 1, Math.max(0, x + radius + 1));
        sum += src[(y * width + enter) * 4 + c] - src[(y * width + leave) * 4 + c];
      }
    }
  }

  // Vertical
  for (let x = 0; x < width; x++) {
    for (let c = 0; c < 4; c++) {
      let sum = 0;
      for (let ky = -radius; ky <= radius; ky++) {
        const y = Math.min(height - 1, Math.max(0, ky));
        sum += tmp[(y * width + x) * 4 + c];
      }
      for (let y = 0; y < height; y++) {
        out[(y * width + x) * 4 + c] = Math.round(sum / windowSize);
        const leave = Math.min(height - 1, Math.max(0, y - radius));
        const enter = Math.min(height - 1, Math.max(0, y + radius + 1));
        sum +=
          tmp[(enter * width + x) * 4 + c] - tmp[(leave * width + x) * 4 + c];
      }
    }
  }

  return out;
}

function applyUnsharpMask(
  imageData: ImageData,
  amount = 0.85,
  radius = 1,
  threshold = 2
): ImageData {
  const { width, height, data } = imageData;
  const src = new Uint8ClampedArray(data);
  const blurred = boxBlurRGBA(src, width, height, radius);
  const out = new Uint8ClampedArray(data.length);

  for (let i = 0; i < data.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      const original = src[i + c];
      const soft = blurred[i + c];
      const delta = original - soft;
      const next =
        Math.abs(delta) > threshold ? original + amount * delta : original;
      out[i + c] = Math.max(0, Math.min(255, Math.round(next)));
    }
    out[i + 3] = src[i + 3];
  }

  return new ImageData(out, width, height);
}

export type EnhanceMockupClarityResult = {
  dataUrl: string;
  width: number;
  height: number;
  bytes: number;
};

/**
 * Upscale + sharpen a product mockup so logos read cleaner on the storefront.
 * Safe for data URLs and remote blanks (via the image proxy).
 */
export async function enhanceMockupClarity(
  sourceUrl: string,
  options?: {
    maxEdge?: number;
    maxBytes?: number;
    /** Sharpen strength 0–1.5 (default 0.85). */
    amount?: number;
  }
): Promise<EnhanceMockupClarityResult> {
  const maxEdge = options?.maxEdge ?? ENHANCED_MOCKUP_MAX_EDGE;
  const maxBytes = options?.maxBytes ?? MAX_ENHANCED_MOCKUP_BYTES;
  const amount = options?.amount ?? 0.95;

  const loaded = await loadImageForEnhance(sourceUrl);
  try {
    const image = loaded.image;
    const srcW = image.naturalWidth || image.width;
    const srcH = image.naturalHeight || image.height;
    if (srcW < 2 || srcH < 2) {
      throw new Error("Mockup image is too small to enhance.");
    }

    const longest = Math.max(srcW, srcH);
    // Prefer sharpening at native/export size. Only upscale soft small sources
    // (cap 1.5×) so we don't invent detail; clamp oversized photos to maxEdge.
    const scale =
      longest < maxEdge * 0.85
        ? Math.min(1.5, maxEdge / longest)
        : Math.min(1, maxEdge / longest);
    const width = Math.max(1, Math.round(srcW * scale));
    const height = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Canvas unavailable");

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, width, height);

    // Mild contrast lift before sharpen keeps washed logos from looking soft.
    const imageData = ctx.getImageData(0, 0, width, height);
    const pixels = imageData.data;
    const contrast = 1.08;
    const intercept = 128 * (1 - contrast);
    for (let i = 0; i < pixels.length; i += 4) {
      pixels[i] = Math.max(0, Math.min(255, pixels[i] * contrast + intercept));
      pixels[i + 1] = Math.max(
        0,
        Math.min(255, pixels[i + 1] * contrast + intercept)
      );
      pixels[i + 2] = Math.max(
        0,
        Math.min(255, pixels[i + 2] * contrast + intercept)
      );
    }

    const sharpened = applyUnsharpMask(imageData, amount, 1, 1);
    ctx.putImageData(sharpened, 0, 0);

    const dataUrl = encodeWithinBudget(canvas, maxBytes);
    return {
      dataUrl,
      width,
      height,
      bytes: dataUrlByteSize(dataUrl),
    };
  } finally {
    loaded.revoke?.();
  }
}
