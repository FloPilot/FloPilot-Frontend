import { lookup } from "node:dns/promises";
import {
  brandKitHasSignals,
  extractBrandKit,
  isBlockedHostname,
  isPrivateIp,
  normalizeWebsiteUrl,
  stylesheetUrls,
  type CustomerBrandKit,
} from "./brand-kit";

const PAGE_BYTES = 1_500_000;
const CSS_BYTES = 250_000;
const REQUEST_TIMEOUT_MS = 8_000;

const USER_AGENT =
  "Mozilla/5.0 (compatible; FloPilotBrandKit/1.0; +https://flopilot.app)";

export async function scrapePublicBrandKit(input: string): Promise<CustomerBrandKit> {
  const normalized = normalizeWebsiteUrl(input);
  if (!normalized.ok) throw new Error(normalized.error);

  const page = await fetchPublic(
    normalized.url,
    "text/html,application/xhtml+xml",
    PAGE_BYTES
  );
  if (!/text\/html|application\/xhtml/i.test(page.contentType)) {
    throw new Error("That address did not return a public web page.");
  }

  const sheets: string[] = [];
  for (const sheetUrl of stylesheetUrls(page.body, page.finalUrl)) {
    try {
      const sheet = await fetchPublic(sheetUrl, "text/css,*/*", CSS_BYTES);
      if (/text\/css|text\/plain|application\/octet-stream/i.test(sheet.contentType) || sheet.body.includes("font-family") || sheet.body.includes("{")) {
        sheets.push(sheet.body.slice(0, CSS_BYTES));
      }
    } catch {
      // A missing stylesheet should not hide colors already on the page.
    }
    if (sheets.length >= 2) break;
  }

  const kit = extractBrandKit(page.body, page.finalUrl, sheets.join("\n"));
  if (!brandKitHasSignals(kit)) {
    throw new Error(
      "This page did not publish a logo, fonts, or brand colors. Try the homepage, or upload the logo yourself."
    );
  }
  return kit;
}

async function fetchPublic(
  initialUrl: string,
  accept: string,
  maxBytes: number
): Promise<{ body: string; finalUrl: string; contentType: string }> {
  let current = initialUrl;
  for (let hop = 0; hop < 4; hop += 1) {
    await assertPublic(current);
    const response = await fetch(current, {
      method: "GET",
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: {
        Accept: accept,
        "User-Agent": USER_AGENT,
      },
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new Error("The website redirected without a destination.");
      current = new URL(location, current).toString();
      continue;
    }
    if (!response.ok) {
      throw new Error("The website did not respond. Check the address and try again.");
    }
    const body = await readLimited(response, maxBytes);
    return {
      body,
      finalUrl: current,
      contentType: response.headers.get("content-type") || "",
    };
  }
  throw new Error("The website redirected too many times.");
}

async function assertPublic(rawUrl: string): Promise<void> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error("Enter a public website address, like https://acme.com.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Enter a public website address, like https://acme.com.");
  }
  if (isBlockedHostname(url.hostname)) {
    throw new Error("That address is not a public website.");
  }
  if (isIpLiteral(url.hostname)) return;
  const records = await lookup(url.hostname, { all: true, verbatim: true }).catch(
    () => {
      throw new Error("Could not find that website. Check the address and try again.");
    }
  );
  if (records.length === 0 || records.some((record) => isPrivateIp(record.address))) {
    throw new Error("That address is not a public website.");
  }
}

function isIpLiteral(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "");
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":");
}

async function readLimited(response: Response, maxBytes: number): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < maxBytes) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    chunks.push(value);
    total += value.byteLength;
    if (total >= maxBytes) {
      await reader.cancel().catch(() => undefined);
      break;
    }
  }
  const body = new Uint8Array(Math.min(total, maxBytes));
  let offset = 0;
  for (const chunk of chunks) {
    const slice = chunk.subarray(0, Math.max(0, maxBytes - offset));
    body.set(slice, offset);
    offset += slice.byteLength;
    if (offset >= maxBytes) break;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(body);
}
