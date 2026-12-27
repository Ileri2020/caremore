"use client";

import { appLogo2Url, appLogoLayers, name, useLogo2 } from "@/data/env";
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
 * Renders the configured static logo or the animated layered logo variant.
 */
export function AppLogo({
  className,
  alt = name,
  animate = "infinite",
  circleClassName,
  drugClassName,
}: AppLogoProps) {
  if (useLogo2) {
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
        <img src={appLogo2Url} alt="" aria-hidden="true" className="h-full w-full object-contain" />
      </span>
    );
  }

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
            "pointer-events-none hidden h-full w-full object-contain origin-[49.9%_48.9%] dark:block",
            CIRCLE_ANIMATION_CLASSES[animate],
            circleClassName
          )}
        />
        <img
          src={appLogoLayers.drug}
          alt=""
          aria-hidden="true"
          className={cn(
            "logo-drug-initial pointer-events-none absolute inset-0 hidden h-full w-full object-contain dark:block",
            DRUG_ANIMATION_CLASSES[animate],
            drugClassName
          )}
        />
        <img
          src={appLogoLayers.lightCircle}
          alt=""
          aria-hidden="true"
          className={cn(
            "pointer-events-none h-full w-full object-contain origin-[49.9%_48.9%] dark:hidden",
            CIRCLE_ANIMATION_CLASSES[animate],
            circleClassName
          )}
        />
        <img
          src={appLogoLayers.lightDrug}
          alt=""
          aria-hidden="true"
          className={cn(
            "logo-drug-initial pointer-events-none absolute inset-0 h-full w-full object-contain dark:hidden",
            DRUG_ANIMATION_CLASSES[animate],
            drugClassName
          )}
        />
      </span>
    </span>
  );
}
