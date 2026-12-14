/**
 * Public brand-kit extraction from HTML the shopper already chose to open.
 * No network access lives here — the route fetches one public page, then this
 * reads logos, fonts, and colors out of that markup and its CSS text.
 */

export type BrandKitColor = {
  hex: string;
  /** Where the color was found. Theme and brand signals outrank raw CSS noise. */
  role: "theme" | "brand" | "palette";
};

export type BrandKitFont = {
  family: string;
};

export type BrandKitLogo = {
  url: string;
  kind: "logo" | "icon" | "social";
  label: string;
};

export type CustomerBrandKit = {
  sourceUrl: string;
  scrapedAt: string;
  colors: BrandKitColor[];
  fonts: BrandKitFont[];
  logos: BrandKitLogo[];
};

/** Accent keys the customer record already accepts. Hex values match the picker. */
const ACCENT_HEX: Record<string, string> = {
  blue: "#2563eb",
  violet: "#7c3aed",
  emerald: "#059669",
  amber: "#d97706",
  rose: "#e11d48",
  cyan: "#0891b2",
  orange: "#ea580c",
  indigo: "#4f46e5",
};

const GENERIC_FONTS = new Set([
  "serif",
  "sans-serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
  "ui-sans-serif",
  "ui-serif",
  "ui-monospace",
  "ui-rounded",
  "emoji",
  "math",
  "fangsong",
  "inherit",
  "initial",
  "unset",
  "revert",
  "revert-layer",
  "-apple-system",
  "blinkmacsystemfont",
  "segoe ui",
  "arial",
  "helvetica",
  "helvetica neue",
  "noto sans",
  "liberation sans",
  "sans",
  "none",
]);

export function nearestAccentKey(hex: string): string {
  const target = rgb(hex);
  let best = "blue";
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const [key, value] of Object.entries(ACCENT_HEX)) {
    const sample = rgb(value);
    const distance = Math.hypot(
      target[0] - sample[0],
      target[1] - sample[1],
      target[2] - sample[2]
    );
    if (distance < bestDistance) {
      best = key;
      bestDistance = distance;
    }
  }
  return best;
}

export function publicWebsiteHref(value: string | undefined | null): string | null {
  const normalized = normalizeWebsiteUrl(value ?? "");
  return normalized.ok ? normalized.url : null;
}

export function websiteHostLabel(value: string): string {
  try {
    return new URL(value).host.replace(/^www\./, "");
  } catch {
    return value;
  }
}

type NormalizedWebsite =
  | { ok: true; url: string }
  | { ok: false; error: string };

/** Turn "acme.com" into a public http(s) URL, or explain why it cannot be scraped. */
export function normalizeWebsiteUrl(input: string): NormalizedWebsite {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: "Enter a website address." };
  }
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return { ok: false, error: "Enter a public website address, like https://acme.com." };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, error: "Enter a public website address, like https://acme.com." };
  }
  if (url.username || url.password) {
    return { ok: false, error: "Enter the public website without a username or password." };
  }
  const host = url.hostname.replace(/\.$/, "").toLowerCase();
  if (!host || !host.includes(".") && host !== "localhost") {
    return { ok: false, error: "Enter a public website address, like https://acme.com." };
  }
  if (isBlockedHostname(host)) {
    return { ok: false, error: "That address is not a public website." };
  }
  url.hash = "";
  url.hostname = host;
  let href = url.toString();
  if (url.pathname === "/" && href.endsWith("/")) href = href.slice(0, -1);
  if (href.length > 300) {
    return { ok: false, error: "That website address is too long." };
  }
  return { ok: true, url: href };
}

export function isBlockedHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, "");
  if (!host) return true;
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host === "metadata.google.internal" ||
    host.endsWith(".internal")
  ) {
    return true;
  }
  const ip = unwrapIp(host);
  if (ip) return isPrivateIp(ip);
  return false;
}

export function isPrivateIp(ip: string): boolean {
  const mapped = ip.toLowerCase().replace(/^::ffff:/, "");
  if (mapped.includes(":")) {
    const v6 = mapped;
    if (v6 === "::1" || v6 === "::") return true;
    if (v6.startsWith("fc") || v6.startsWith("fd")) return true;
    if (v6.startsWith("fe80")) return true;
    return false;
  }
  const parts = mapped.split(".").map((part) => Number(part));
  if (
    parts.length !== 4 ||
    parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
  ) {
    return true;
  }
  const [a, b] = parts;
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

export function extractBrandKit(html: string, pageUrl: string, css = ""): CustomerBrandKit {
  const base = pageUrl;
  const colors = extractColors(`${html}\n${css}`);
  const fonts = extractFonts(html, css);
  const logos = extractLogos(html, base);
  return {
    sourceUrl: pageUrl,
    scrapedAt: new Date().toISOString(),
    colors,
    fonts,
    logos,
  };
}

export function brandKitHasSignals(kit: CustomerBrandKit): boolean {
  return kit.colors.length > 0 || kit.fonts.length > 0 || kit.logos.length > 0;
}

export function stylesheetUrls(html: string, pageUrl: string): string[] {
  const found: string[] = [];
  for (const tag of tags(html, "link")) {
    const rel = attr(tag, "rel").toLowerCase();
    const href = attr(tag, "href");
    if (!href) continue;
    const isStyle = rel.split(/\s+/).includes("stylesheet");
    const isGoogleFont = /fonts\.googleapis\.com/i.test(href);
    if (!isStyle && !isGoogleFont) continue;
    const absolute = resolveHttpUrl(href, pageUrl);
    if (!absolute) continue;
    found.push(absolute);
    if (found.length >= 2) break;
  }
  return found;
}

function extractColors(source: string): BrandKitColor[] {
  const scores = new Map<string, { score: number; role: BrandKitColor["role"] }>();
  const add = (hex: string | null, score: number, role: BrandKitColor["role"]) => {
    if (!hex || score <= 0) return;
    const lum = luminance(hex);
    if (role === "palette" && (lum > 0.9 || lum < 0.12)) return;
    if (role === "brand" && (lum > 0.92 || lum < 0.08)) return;
    if (role === "theme" && (lum > 0.94 || lum < 0.05)) return;
    const current = scores.get(hex);
    if (!current) {
      scores.set(hex, { score, role });
      return;
    }
    current.score += score;
    if (roleRank(role) > roleRank(current.role)) current.role = role;
  };

  for (const tag of tags(source, "meta")) {
    const name = `${attr(tag, "name")} ${attr(tag, "property")}`.toLowerCase();
    if (name.includes("theme-color") || name.includes("tilecolor")) {
      add(parseColor(attr(tag, "content")), 40, "theme");
    }
  }

  const variable =
    /--([a-z0-9-]*(?:brand|primary|accent|theme)[a-z0-9-]*)\s*:\s*([^;}{]+)/gi;
  for (const match of source.matchAll(variable)) {
    const name = (match[1] ?? "").toLowerCase();
    const hex = parseColor(match[2] ?? "");
    add(hex, hex ? brandVariableScore(name, hex) : 0, "brand");
  }

  const sample = source.slice(0, 180_000);
  for (const match of sample.matchAll(/#[0-9a-f]{3,8}\b/gi)) {
    add(parseColor(match[0]), 1, "palette");
  }
  for (const match of sample.matchAll(
    /rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/gi
  )) {
    add(rgbToHex(match[1], match[2], match[3]), 1, "palette");
  }

  const ranked = [...scores.entries()].sort((a, b) => b[1].score - a[1].score);
  const picked: Array<[string, { score: number; role: BrandKitColor["role"] }]> = [];
  for (const entry of ranked) {
    const similar = picked.some((kept) => colorDistance(kept[0], entry[0]) < 42);
    if (similar) continue;
    picked.push(entry);
    if (picked.length >= 5) break;
  }
  return picked.map(([hex, info]) => ({ hex, role: info.role }));
}

function extractFonts(html: string, css: string): BrandKitFont[] {
  const scores = new Map<string, number>();
  const add = (family: string, score: number) => {
    const cleaned = cleanFontFamily(family);
    if (!cleaned) return;
    scores.set(cleaned, (scores.get(cleaned) ?? 0) + score);
  };

  const source = `${html}\n${css}`;
  for (const match of source.matchAll(
    /fonts\.googleapis\.com\/css2?\?[^"'\s>]*/gi
  )) {
    const href = match[0];
    for (const family of googleFamilies(href)) add(family, 12);
  }

  for (const tag of tags(html, "link")) {
    const rel = attr(tag, "rel").toLowerCase();
    const kind = `${attr(tag, "as")} ${attr(tag, "type")}`.toLowerCase();
    if (rel !== "preload" || !kind.includes("font")) continue;
    add(fontNameFromFile(attr(tag, "href")), 14);
  }

  for (const match of source.matchAll(/font-family\s*:\s*([^;}{]+)/gi)) {
    const first = (match[1] ?? "").split(",")[0] ?? "";
    if (/^\s*var\(/i.test(first)) continue;
    add(first, 3);
  }

  return [...scores.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([family]) => ({ family }));
}

function extractLogos(html: string, pageUrl: string): BrandKitLogo[] {
  const logos: BrandKitLogo[] = [];
  const seen = new Set<string>();
  const push = (href: string, kind: BrandKitLogo["kind"], label: string) => {
    const url = href.startsWith("data:image/svg+xml;base64,")
      ? href
      : resolveHttpUrl(href, pageUrl);
    if (!url || url.startsWith("http://")) return;
    if (seen.has(url) || url.length > 80_000) return;
    seen.add(url);
    logos.push({ url, kind, label });
  };

  const inlineLogo = inlineHeaderLogo(html);
  if (inlineLogo) push(inlineLogo, "logo", "Logo");

  let imageLogos = 0;
  for (const tag of tags(html, "img")) {
    if (imageLogos >= 2) break;
    if (!isSiteLogoImage(tag)) continue;
    const src = attr(tag, "src");
    if (!src) continue;
    push(src, "logo", "Logo");
    imageLogos += 1;
  }

  const icons: { url: string; size: number; label: string }[] = [];
  for (const tag of tags(html, "link")) {
    const rel = attr(tag, "rel").toLowerCase();
    const href = attr(tag, "href");
    if (!href) continue;
    if (rel.includes("apple-touch-icon")) {
      icons.push({
        url: href,
        size: iconSize(attr(tag, "sizes")) + 1000,
        label: "App icon",
      });
    } else if (/(^|\s)icon(\s|$)/.test(rel) || rel.includes("shortcut")) {
      icons.push({ url: href, size: iconSize(attr(tag, "sizes")), label: "Icon" });
    }
  }
  icons
    .sort((a, b) => b.size - a.size)
    .slice(0, 2)
    .forEach((icon) => push(icon.url, "icon", icon.label));

  for (const tag of tags(html, "meta")) {
    const key = `${attr(tag, "property")} ${attr(tag, "name")}`.toLowerCase();
    if (key.includes("og:image") || key.includes("twitter:image")) {
      push(attr(tag, "content"), "social", "Social image");
    }
  }

  const rank = { logo: 0, icon: 1, social: 2 };
  return logos
    .sort((a, b) => rank[a.kind] - rank[b.kind])
    .slice(0, 6);
}

function googleFamilies(href: string): string[] {
  const families: string[] = [];
  const decoded = href.replace(/&amp;/g, "&");
  for (const match of decoded.matchAll(/(?:^|[?&])family=([^&]+)/gi)) {
    const raw = decodeURIComponent(match[1] ?? "").split(":")[0] ?? "";
    for (const family of raw.split("|")) {
      families.push(family.replace(/\+/g, " "));
    }
  }
  return families;
}

function cleanFontFamily(value: string): string | null {
  const family = prettyFont(value);
  if (!family || family.length < 2 || family.length > 40) return null;
  const key = family.toLowerCase();
  if (
    GENERIC_FONTS.has(key) ||
    key === "apple system" ||
    key.startsWith("sf pro") ||
    key === "segoe ui" ||
    key === "noto sans" ||
    key === "helvetica neue" ||
    key.startsWith("ui sans") ||
    key.startsWith("ui serif") ||
    key.startsWith("ui mono")
  ) {
    return null;
  }
  if (!/^[\p{L}\p{N}][\p{L}\p{N} .'-]*$/u.test(family)) return null;
  return family;
}

function prettyFont(value: string): string {
  let name = value
    .replace(/!important/gi, "")
    .replace(/['"]/g, "")
    .replace(/\/\*.*?\*\//g, "")
    .trim();
  name = name.replace(/-var$/i, "");
  name = name.replace(
    /[-_\s](regular|medium|bold|light|semibold|semi-bold|black|thin|italic|book|roman).*$/i,
    ""
  );
  name = name.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim();
  return name.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function fontNameFromFile(href: string): string {
  const file = href.split("?")[0]?.split("/").pop() ?? "";
  return decodeURIComponent(file)
    .replace(/\.[a-f0-9]{6,}\.woff2?$/i, "")
    .replace(/\.woff2?$/i, "");
}

function brandVariableScore(name: string, hex: string): number {
  const lum = luminance(hex);
  if (lum > 0.9 || lum < 0.08) return 0;
  let score = 12;
  if (/(?:^|-)(500|600)(?:$|[^0-9])/.test(name) || /(?:primary|accent)$/.test(name)) {
    score += 28;
  }
  if (lum > 0.18 && lum < 0.72) score += 6;
  if (/(?:^|-)(25|50|75|100|900|950|975)(?:$|[^0-9])/.test(name)) score -= 14;
  return score;
}

function colorDistance(left: string, right: string): number {
  const a = rgb(left);
  const b = rgb(right);
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function isSiteLogoImage(tag: string): boolean {
  const classId = `${attr(tag, "class")} ${attr(tag, "id")}`;
  const src = attr(tag, "src");
  const alt = attr(tag, "alt").trim();
  const file = src.split("?")[0]?.split("/").pop() ?? "";
  const hint = `${classId} ${src}`;
  if (/partner|customer|client|press|carousel|accordion|avatar|sprite/i.test(hint)) {
    return false;
  }
  if (/\blogo\b/i.test(classId)) return true;
  if (/\blogo\b/i.test(file) && !/\blogos\b/i.test(file)) return true;
  return /^(company |site |brand )?logo$/i.test(alt);
}

function inlineHeaderLogo(html: string): string | null {
  const headerEnd = html.search(/<\/header>/i);
  const region = headerEnd > 0 ? html.slice(0, headerEnd) : html.slice(0, 80_000);
  for (const match of region.matchAll(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi)) {
    const svg = match[0];
    if (svg.length < 40 || svg.length > 40_000) continue;
    const label = `${attr(svg, "aria-label")} ${attr(svg, "class")} ${attr(svg, "id")}`;
    const nearby = region.slice(Math.max(0, (match.index ?? 0) - 500), match.index ?? 0);
    if (!/logo/i.test(`${label} ${nearby}`)) continue;
    const safe = sanitizeSvg(svg);
    if (!safe) continue;
    return `data:image/svg+xml;base64,${utf8ToBase64(safe)}`;
  }
  return null;
}

function sanitizeSvg(svg: string): string | null {
  if (/<script|foreignobject|javascript:|data:/i.test(svg)) return null;
  let cleaned = svg.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  if (!/\sxmlns\s*=/.test(cleaned)) {
    cleaned = cleaned.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return cleaned;
}

function utf8ToBase64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function tags(html: string, name: string): string[] {
  const match = html.match(new RegExp(`<${name}\\b[^>]*>`, "gi"));
  return match ?? [];
}

function attr(tag: string, name: string): string {
  const match = tag.match(
    new RegExp(`${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>]+))`, "i")
  );
  return decodeEntities((match?.[1] ?? match?.[2] ?? match?.[3] ?? "").trim());
}

function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) =>
      String.fromCodePoint(Number.parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number(num)))
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&");
}

function resolveHttpUrl(href: string, pageUrl: string): string | null {
  const value = href.trim();
  if (!value || value.startsWith("data:") || value.startsWith("javascript:")) {
    return null;
  }
  try {
    const url = new URL(value, pageUrl);
    if (url.protocol !== "https:") return null;
    if (isBlockedHostname(url.hostname)) return null;
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

function iconSize(sizes: string): number {
  const match = sizes.match(/(\d+)/);
  return match ? Number(match[1]) : 0;
}

function parseColor(value: string): string | null {
  const raw = value.trim();
  const hex = raw.match(/#([0-9a-f]{3,8})\b/i);
  if (hex) return expandHex(hex[1] ?? "");
  const rgbMatch = raw.match(
    /rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i
  );
  if (rgbMatch) return rgbToHex(rgbMatch[1], rgbMatch[2], rgbMatch[3]);
  return null;
}

function expandHex(body: string): string | null {
  const hex = body.toLowerCase();
  if (hex.length === 3 || hex.length === 4) {
    const [r, g, b] = hex;
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  if (hex.length === 6 || hex.length === 8) return `#${hex.slice(0, 6)}`;
  return null;
}

function rgbToHex(r: string | undefined, g: string | undefined, b: string | undefined): string | null {
  const channels = [r, g, b].map((part) => Number(part));
  if (channels.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return null;
  }
  return `#${channels.map((part) => part.toString(16).padStart(2, "0")).join("")}`;
}

function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function roleRank(role: BrandKitColor["role"]): number {
  if (role === "theme") return 3;
  if (role === "brand") return 2;
  return 1;
}

function unwrapIp(host: string): string | null {
  if (host.startsWith("[") && host.endsWith("]")) return host.slice(1, -1);
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return host;
  if (host.includes(":")) return host;
  return null;
}
