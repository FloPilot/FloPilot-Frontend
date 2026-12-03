"use client";

import { FloPilotMarkPulse } from "@/components/branding/flopilot-mark";
import { cn } from "@/lib/utils";

export function AppLoadingScreen({
  label = "Loading…",
  className,
  fullScreen = false,
  /** Soft exit before the parent swaps to real content. */
  exiting = false,
}: {
  label?: string;
  className?: string;
  /** Fill the viewport (auth gate) vs. inline panel (dashboard sections) */
  fullScreen?: boolean;
  exiting?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-center p-8 transition-[opacity,transform] duration-300 ease-out",
        exiting ? "loader-fade-out" : "loader-fade-up",
        fullScreen
          ? "min-h-screen flex-1 bg-[#f6f6f7]"
          : "min-h-[40vh] w-full flex-1 bg-white",
        className
      )}
      role="status"
      aria-live="polite"
      aria-busy={!exiting}
      aria-label={label}
    >
      <FloPilotMarkPulse size={fullScreen ? 88 : 76} />
      <span className="sr-only">{label}</span>
    </div>
  );
}
