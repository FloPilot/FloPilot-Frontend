"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { listDesigns } from "@/lib/api";
import {
  artworkPreviewUrl,
  syncCustomerArtwork,
} from "@/lib/customer-artwork";
import { dashboardCardClass, dashboardControlClass } from "@/lib/dashboard-styles";
import { readImageFileAsDataUrl } from "@/lib/tenant-branding";
import type { Customer } from "@/types";
import type { SavedDesign } from "@/types";
import { cn } from "@/lib/utils";

export function CustomerArtworkLibrary({ customer }: { customer: Customer }) {
  const { getIdToken } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const customerRef = useRef(customer);
  customerRef.current = customer;
  const [designs, setDesigns] = useState<SavedDesign[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const artworkKey = [
    customer.id,
    customer.logoUrl || "",
    ...(customer.brandKit?.logos || []).map((logo) => logo.url),
  ].join("|");

  const load = useCallback(async () => {
    const token = await getIdToken();
    if (!token) {
      setLoading(false);
      return;
    }
    const current = customerRef.current;
    setError(null);
    try {
      await syncCustomerArtwork(token, current);
      const { designs: rows } = await listDesigns(token, {
        customerId: current.id,
      });
      setDesigns(
        rows
          .filter((design) => !design.archived)
          .sort((a, b) =>
            (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt)
          )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load artwork.");
    } finally {
      setLoading(false);
    }
  }, [artworkKey, getIdToken]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  const upload = async (file: File | null) => {
    if (!file) return;
    const token = await getIdToken();
    if (!token) return;
    setUploading(true);
    setError(null);
    try {
      const { dataUrl, error: readError } = await readImageFileAsDataUrl(file);
      if (!dataUrl) {
        setError(readError || "Could not read that file.");
        return;
      }
      const base = file.name.replace(/\.[^.]+$/, "").trim() || "Artwork";
      await syncCustomerArtwork(token, customerRef.current, [
        { name: base.slice(0, 120), url: dataUrl },
      ]);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save artwork.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <section className={dashboardCardClass}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ebebeb] px-4 py-3 sm:px-5">
        <div>
          <h2 className="text-[15px] font-semibold text-[#303030]">
            Artwork library
          </h2>
          <p className="mt-0.5 text-[12px] text-[#8a8a8a]">
            Logos saved on this account. They show up in the mockup builder
            for {customer.company || "this customer"}.
          </p>
        </div>
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
            className="hidden"
            onChange={(event) => {
              void upload(event.target.files?.[0] ?? null);
              event.target.value = "";
            }}
          />
          <button
            type="button"
            className={cn(dashboardControlClass, "h-8 text-[12px]")}
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploading ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <ImagePlus className="size-3.5" />
            )}
            Add artwork
          </button>
        </div>
      </div>

      <div className="p-4 sm:p-5">
        {loading ? (
          <p className="flex items-center gap-2 text-[13px] text-[#616161]">
            <Loader2 className="size-3.5 animate-spin" />
            Loading artwork…
          </p>
        ) : designs.length === 0 ? (
          <p className="text-[13px] text-[#616161]">
            No artwork yet. Upload a logo here, or pull a brand kit when you
            add the customer. It will show up in the mockup builder.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {designs.map((design) => {
              const preview = artworkPreviewUrl(design);
              return (
                <div
                  key={design.id}
                  className="overflow-hidden rounded-lg border border-[#ebebeb] bg-white"
                >
                  <div className="flex h-24 items-center justify-center bg-[#fafafa] p-2">
                    {preview ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={preview}
                        alt=""
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : null}
                  </div>
                  <p className="truncate px-2.5 py-2 text-[12px] font-medium text-[#303030]">
                    {design.name}
                  </p>
                </div>
              );
            })}
          </div>
        )}
        {error ? (
          <p className="mt-3 text-[13px] text-[#b42318]">{error}</p>
        ) : null}
      </div>
    </section>
  );
}
