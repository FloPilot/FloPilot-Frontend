"use client";

import {
  CLIENT_STORE_LEGACY_REVIEW_OPTION,
  CLIENT_STORE_MODE_OPTIONS,
  type ClientStoreMode,
} from "@/lib/client-stores";
import { cn } from "@/lib/utils";

export function StoreModePicker({
  mode,
  onChange,
  disabled,
  showLegacyReview = false,
}: {
  mode: ClientStoreMode;
  onChange: (mode: ClientStoreMode) => void;
  disabled?: boolean;
  /** Keep the retired Review type visible for stores that still use it. */
  showLegacyReview?: boolean;
}) {
  const options = showLegacyReview
    ? [...CLIENT_STORE_MODE_OPTIONS, CLIENT_STORE_LEGACY_REVIEW_OPTION]
    : CLIENT_STORE_MODE_OPTIONS;
  return (
    <div>
      <div
        className={cn(
          "grid gap-2",
          options.length > 3 ? "sm:grid-cols-2" : "sm:grid-cols-3"
        )}
      >
        {options.map((option) => {
          const active = mode === option.value;
          return (
            <button
              key={option.value}
              type="button"
              disabled={disabled}
              onClick={() => onChange(option.value)}
              className={cn(
                "rounded-xl border px-3 py-3 text-left transition-colors disabled:opacity-60",
                active
                  ? "border-brand-primary/40 bg-[#f4f7ff]"
                  : "border-[#e3e3e3] bg-white hover:border-[#c9cccf]"
              )}
            >
              <p className="text-[13px] font-semibold text-[#303030]">
                {option.title}
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-[#8a8a8a]">
                {option.body}
              </p>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[12px] leading-relaxed text-[#616161]">
        Products, collections, and the theme stay in place when you change the
        store type.
      </p>
    </div>
  );
}
