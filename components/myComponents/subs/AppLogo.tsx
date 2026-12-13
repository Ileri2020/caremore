"use client";

import { appLogoLayers, name } from "@/data/env";
import { cn } from "@/lib/utils";

export type AppLogoAnimateMode = "infinite" | "static" | "pulse";

interface AppLogoProps {
  className?: string;
  alt?: string;
  animate?: AppLogoAnimateMode;
  circleClassName?: string;
  drugClassName?: string;
}

const CIRCLE_ANIMATION_CLASSES: Record<AppLogoAnimateMode, string> = {
  infinite: "animate-logo-circle-spin",
  static: "rotate-logo-circle-static",
  pulse: "animate-logo-circle-periodic",
};

const DRUG_ANIMATION_CLASSES: Record<AppLogoAnimateMode, string> = {
  infinite: "animate-pulse",
  static: "",
  pulse: "animate-logo-drug-periodic",
};

/**
 * Renders the brand logo by layering the circle WebP underneath the capsule
 * WebP with configurable animation modes (`infinite`, `static`, or `pulse`).
 */
export function AppLogo({
  className,
  alt = name,
  animate = "infinite",
  circleClassName,
  drugClassName,
}: AppLogoProps) {
  return (
    <span
      role={alt ? "img" : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      className={cn(
        "inline-flex aspect-square shrink-0 select-none items-center justify-center overflow-hidden",
        className
      )}
    >
      <span className="relative block h-full w-full justify-center items-center">
        <img
          src={appLogoLayers.circle}
          alt=""
          aria-hidden="true"
          className={cn(
            "pointer-events-none h-full w-full object-contain origin-[49.9%_48.9%]",
            CIRCLE_ANIMATION_CLASSES[animate],
            circleClassName
          )}
        />
        <img
          src={appLogoLayers.drug}
          alt=""
          aria-hidden="true"
          className={cn(
            "logo-drug-initial pointer-events-none absolute inset-0 h-full w-full object-contain",
            DRUG_ANIMATION_CLASSES[animate],
            drugClassName
          )}
        />
      </span>
    </span>
  );
}
