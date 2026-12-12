"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { peekViewCache, writeViewCache } from "@/lib/view-cache";

type UseCachedResourceOptions<T> = {
  key: string;
  enabled?: boolean;
  fetcher: () => Promise<T>;
};

/**
 * Show the last result for this key immediately, then refresh it.
 * A loading state is only used when there is nothing to show yet.
 */
export function useCachedResource<T>({
  key,
  enabled = true,
  fetcher,
}: UseCachedResourceOptions<T>) {
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const [data, setDataState] = useState<T | null>(() =>
    enabled ? peekViewCache<T>(key) : null
  );
  const [loading, setLoading] = useState(
    () => enabled && peekViewCache<T>(key) == null
  );
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [seenKey, setSeenKey] = useState(key);

  if (seenKey !== key) {
    setSeenKey(key);
    if (!enabled) {
      setLoading(false);
    } else {
      const cached = peekViewCache<T>(key);
      setDataState(cached);
      setLoading(cached == null);
    }
    setError(null);
  }

  const refresh = useCallback(async () => {
    const cached = peekViewCache<T>(key);
    if (cached == null) setLoading(true);
    else setRefreshing(true);
    setError(null);
    try {
      const next = await fetcherRef.current();
      writeViewCache(key, next);
      setDataState(next);
      return next;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load";
      setError(message);
      throw err;
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [key]);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    void refresh().catch(() => {
      // error state already recorded
    });
  }, [enabled, refresh]);

  const setData = useCallback(
    (next: T) => {
      writeViewCache(key, next);
      setDataState(next);
    },
    [key]
  );

  return { data, loading, refreshing, error, refresh, setData };
}
