import Image from "next/image";
import { cn } from "@/lib/utils";

/** Source-of-truth FloPilot app icon (white tile + blue mark). */
export const FLOPILOT_APP_ICON_SRC = "/branding/flopilot-app-icon.png";

/** FloPilot app icon at a given display size — uses the official PNG asset. */
export function FloPilotMarkBadge({
  className,
  boxClassName,
  size = "sm",
}: {
  className?: string;
  boxClassName?: string;
  size?: "sm" | "md" | "lg";
}) {
  const dimension =
    size === "lg" ? 40 : size === "md" ? 36 : 26;

  return (
    <span
      className={cn(
        "relative block shrink-0 overflow-hidden rounded-[7px] shadow-[0_0_0_1px_rgba(255,255,255,0.12),0_1px_2px_rgba(0,0,0,0.35)]",
        size === "lg" && "rounded-xl",
        className,
        boxClassName
      )}
      style={{ width: dimension, height: dimension }}
    >
      <Image
        src={FLOPILOT_APP_ICON_SRC}
        alt=""
        width={dimension}
        height={dimension}
        className="size-full object-cover"
        priority
        unoptimized
      />
    </span>
  );
}

/**
 * Vector FloPilot mark (3 blue bars) for loaders — bars pulse in sequence.
 */
export function FloPilotMarkPulse({
  className,
  size = 56,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <span
      className={cn(
        "loader-mark-shell relative inline-flex items-center justify-center",
        className
      )}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg
        viewBox="0 0 48 48"
        width={size}
        height={size}
        className="relative"
        fill="none"
      >
        <rect
          className="loader-mark-bar loader-mark-bar-1"
          x="10"
          y="12"
          width="28"
          height="6.5"
          rx="3.25"
          fill="var(--brand-primary)"
        />
        <rect
          className="loader-mark-bar loader-mark-bar-2"
          x="10"
          y="20.75"
          width="20"
          height="6.5"
          rx="3.25"
          fill="var(--brand-primary)"
        />
        <rect
          className="loader-mark-bar loader-mark-bar-3"
          x="10"
          y="29.5"
          width="13.5"
          height="6.5"
          rx="3.25"
          fill="var(--brand-primary)"
        />
      </svg>
    </span>
  );
}
