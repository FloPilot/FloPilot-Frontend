"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ExternalLink, Loader2, Pencil } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { PublicStorefrontView } from "@/components/stores/public-storefront-view";
import { Button } from "@/components/ui/button";
import { fetchPaymentIntegrations, getClientStore } from "@/lib/api";
import {
  clientStoreStatusLabel,
  clientStoreToPublicPreview,
  isClientStoreSaleMode,
  isClientStoreShowMode,
  resolveClientStoreShareUrl,
  type ClientStore,
} from "@/lib/client-stores";
import { isStripeConnected } from "@/lib/payment-integrations";
import {
  dashboardControlClass,
  dashboardPrimaryButtonClass,
} from "@/lib/dashboard-styles";
import { cn } from "@/lib/utils";

export function StoreStaffPreviewPage({ storeId }: { storeId: string }) {
  const router = useRouter();
  const { getIdToken } = useAuth();
  const [store, setStore] = useState<ClientStore | null>(null);
  const [stripeReady, setStripeReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const token = await getIdToken();
        if (!token) throw new Error("Sign in to preview this store.");
        const [storeRes, payments] = await Promise.all([
          getClientStore(token, storeId),
          fetchPaymentIntegrations(token).catch(() => null),
        ]);
        if (cancelled) return;
        setStore(storeRes.store);
        const stripe = payments?.integrations?.find(
          (entry) => entry.provider === "stripe"
        );
        setStripeReady(isStripeConnected(stripe));
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "Could not load store preview"
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [getIdToken, storeId]);

  const liveUrl = useMemo(
    () => (store ? resolveClientStoreShareUrl(store) : ""),
    [store]
  );
  const canOpenLive = Boolean(liveUrl && store?.status === "published");
  const canUseLiveCheckout =
    store?.status === "published" &&
    Boolean(store.shareToken || liveUrl) &&
    !isClientStoreShowMode(store);

  const previewStore = useMemo(() => {
    if (!store) return null;
    return clientStoreToPublicPreview(store, {
      paymentsEnabled:
        canUseLiveCheckout && stripeReady && isClientStoreSaleMode(store),
    });
  }, [store, canUseLiveCheckout, stripeReady]);

  const publicToken = useMemo(() => {
    if (!store || !canUseLiveCheckout) return undefined;
    if (store.sharePath) {
      return store.sharePath.replace(/^\/store\//, "");
    }
    if (store.shareToken) return store.shareToken;
    return undefined;
  }, [store, canUseLiveCheckout]);

  const statusLabel = store ? clientStoreStatusLabel(store.status) : "";

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-white">
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[#e3e3e3] bg-white px-3 py-2 sm:px-4">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 gap-1.5 px-2 text-[13px] text-[#616161]"
          onClick={() => router.push(`/app/stores/${storeId}?tab=themes`)}
        >
          <ArrowLeft className="size-3.5" />
          Themes
        </Button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-[#303030]">
            {store?.name || "Store preview"}
          </p>
          <p className="truncate text-[11px] text-[#8a8a8a]">
            Try shopping
            {statusLabel ? ` · ${statusLabel}` : ""}
            {canUseLiveCheckout && stripeReady
              ? " · Cart + Stripe checkout live"
              : store?.status === "draft"
                ? " · Publish to take real card payments"
                : stripeReady
                  ? ""
                  : " · Connect Stripe under Settings → Payments"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canOpenLive ? (
            <a
              href={liveUrl}
              target="_blank"
              rel="noreferrer"
              className={cn(
                dashboardControlClass,
                "inline-flex h-8 items-center gap-1.5 px-2.5 text-[13px]"
              )}
            >
              <ExternalLink className="size-3.5" />
              Live store
            </a>
          ) : null}
          <Link
            href={`/app/stores/${storeId}/theme`}
            className={cn(
              dashboardPrimaryButtonClass,
              "inline-flex h-8 items-center gap-1.5 px-2.5 text-[13px]"
            )}
          >
            <Pencil className="size-3.5" />
            Edit theme
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-1 items-center justify-center gap-2 text-[13px] text-[#616161]">
          <Loader2 className="size-4 animate-spin" />
          Loading preview…
        </div>
      ) : error ? (
        <div className="flex flex-1 items-center justify-center px-4">
          <div className="max-w-md text-center">
            <p className="text-[16px] font-semibold text-[#303030]">
              Couldn’t open preview
            </p>
            <p className="mt-2 text-[13px] text-[#616161]">{error}</p>
          </div>
        </div>
      ) : previewStore ? (
        <div className="min-h-0 flex-1 overflow-hidden">
          {canUseLiveCheckout && stripeReady && publicToken ? (
            <PublicStorefrontView token={publicToken} />
          ) : (
            <PublicStorefrontView
              initialStore={previewStore}
              previewMode
            />
          )}
        </div>
      ) : null}
    </div>
  );
}
