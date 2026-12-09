import { differenceInCalendarDays, formatDistanceToNowStrict, parseISO } from "date-fns";
import type { ClientStoreSubmission } from "@/lib/client-stores";

export type ClientStoreRequester = {
  email: string;
  name?: string;
  company?: string;
  requestCount: number;
  lastRequestAt?: string;
};

/** Unique people who have sent requests from a store, most recent first. */
export function buildClientStoreRequesters(
  submissions: ClientStoreSubmission[]
): ClientStoreRequester[] {
  const byEmail = new Map<string, ClientStoreRequester>();
  for (const row of submissions) {
    if (row.kind !== "request") continue;
    const email = row.shopper?.email?.trim().toLowerCase();
    if (!email) continue;
    const existing = byEmail.get(email);
    const createdAt = row.createdAt;
    if (!existing) {
      byEmail.set(email, {
        email,
        name: row.shopper?.name || undefined,
        company: row.shopper?.company || undefined,
        requestCount: 1,
        lastRequestAt: createdAt,
      });
      continue;
    }
    existing.requestCount += 1;
    if (String(createdAt || "") > String(existing.lastRequestAt || "")) {
      existing.lastRequestAt = createdAt;
      existing.name = row.shopper?.name || existing.name;
      existing.company = row.shopper?.company || existing.company;
    }
  }
  return [...byEmail.values()].sort((a, b) =>
    String(b.lastRequestAt || "").localeCompare(String(a.lastRequestAt || ""))
  );
}

export function latestRequestAt(
  submissions: ClientStoreSubmission[]
): string | undefined {
  let latest: string | undefined;
  for (const row of submissions) {
    if (row.kind !== "request" || !row.createdAt) continue;
    if (!latest || row.createdAt > latest) latest = row.createdAt;
  }
  return latest;
}

export function daysSince(value?: string | null): number | null {
  if (!value) return null;
  try {
    return Math.max(0, differenceInCalendarDays(new Date(), parseISO(value)));
  } catch {
    return null;
  }
}

/** "3 months ago", "yesterday", "today". */
export function relativeSince(value?: string | null): string {
  if (!value) return "—";
  const days = daysSince(value);
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  try {
    return `${formatDistanceToNowStrict(parseISO(value))} ago`;
  } catch {
    return value;
  }
}

/** Requests older than this nudge the shop to send a reminder. */
export const REQUEST_REMINDER_NUDGE_DAYS = 45;

export function defaultRequestReminderSubject(input: {
  storeName: string;
  shopName?: string;
}): string {
  return input.shopName
    ? `Need anything new? Order from ${input.shopName} anytime`
    : `Need anything new? — ${input.storeName}`;
}

export function defaultRequestReminderMessage(input: {
  senderName?: string;
  shopName?: string;
  hasOrderedBefore: boolean;
}): string {
  const sign = [input.senderName, input.shopName].filter(Boolean).join("\n");
  const opener = input.hasOrderedBefore
    ? "It’s been a little while since your last order — hope all is well!"
    : "Hope all is well!";
  return [
    "Hi {name},",
    "",
    `${opener} If your team needs anything new — restocks, new hires, or gear for an upcoming event — you can send us an order request anytime from your store.`,
    "",
    "Just pick the items and sizes you need and we’ll get the ball rolling.",
    "",
    sign ? `Thanks,\n${sign}` : "Thanks!",
  ].join("\n");
}

/** Plain-text version for texting / copying (no {name} merge). */
export function requestReminderCopyText(message: string, storeUrl: string): string {
  return `${message.replace(/\{\s*name\s*\}/gi, "there").trim()}\n\n${storeUrl}`;
}

/* ------------------------------------------------------------------ */
/* Public storefront: remember the customer on this device             */
/* ------------------------------------------------------------------ */

export type RememberedRequestLine = {
  productId: string;
  productName: string;
  size: string;
  color?: string;
  qty: number;
  mockupUrl?: string;
};

export type RememberedRequest = {
  orderNumber?: string;
  submittedAt: string;
  pieces: number;
  lines: RememberedRequestLine[];
  contact: {
    name: string;
    email?: string;
    phone?: string;
    company?: string;
  };
};

function rememberedKey(storeKey: string) {
  return `flopilot-store-request:${storeKey}`;
}

export function readRememberedRequest(storeKey: string): RememberedRequest | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(rememberedKey(storeKey));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RememberedRequest;
    if (!parsed || !Array.isArray(parsed.lines) || !parsed.submittedAt) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeRememberedRequest(
  storeKey: string,
  value: RememberedRequest
) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(rememberedKey(storeKey), JSON.stringify(value));
  } catch {
    // Storage may be full or disabled; the request itself already went through.
  }
}
