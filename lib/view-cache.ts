/**
 * In-memory cache that also survives a browser refresh for this tab.
 * Screens paint the last result immediately and revalidate in the background.
 * Writes are skipped when the payload is too large for sessionStorage.
 */

const MEMORY = new Map<string, unknown>();
const SESSION_PREFIX = "flopilot.view.";
const MAX_SESSION_CHARS = 1_200_000;

function sessionKey(key: string): string {
  return `${SESSION_PREFIX}${key}`;
}

function readSession<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(sessionKey(key));
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeSession(key: string, data: unknown): void {
  if (typeof window === "undefined") return;
  try {
    const raw = JSON.stringify(data);
    if (raw.length > MAX_SESSION_CHARS) {
      window.sessionStorage.removeItem(sessionKey(key));
      return;
    }
    window.sessionStorage.setItem(sessionKey(key), raw);
  } catch {
    // Quota or private mode — memory cache still serves this tab.
  }
}

export function peekViewCache<T>(key: string): T | null {
  if (MEMORY.has(key)) return MEMORY.get(key) as T;
  const stored = readSession<T>(key);
  if (stored != null) MEMORY.set(key, stored);
  return stored;
}

export function writeViewCache<T>(key: string, data: T): void {
  MEMORY.set(key, data);
  writeSession(key, data);
}

export function invalidateViewCache(key: string): void {
  MEMORY.delete(key);
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(sessionKey(key));
  } catch {
    // ignore
  }
}

export function clearViewCache(): void {
  MEMORY.clear();
  if (typeof window === "undefined") return;
  try {
    const drop: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const key = window.sessionStorage.key(i);
      if (key?.startsWith(SESSION_PREFIX)) drop.push(key);
    }
    for (const key of drop) window.sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}
