"use client";

import { useEffect, useState, type ImgHTMLAttributes } from "react";
import { appLogoUrl } from "@/data/env";
import { AppLogo } from "./AppLogo";

interface AppLogoFallbackImageProps extends ImgHTMLAttributes<HTMLImageElement> {
  fallbackSrc?: string;
}

export function AppLogoFallbackImage({
  src,
  fallbackSrc = appLogoUrl,
  alt = "",
  onError,
  className,
  ...props
}: AppLogoFallbackImageProps) {
  const [imageSrc, setImageSrc] = useState(src || fallbackSrc);

  useEffect(() => {
    setImageSrc(src || fallbackSrc);
  }, [src, fallbackSrc]);

  if (imageSrc === appLogoUrl) {
    return <AppLogo alt={alt} className={className} />;
  }

  return (
    <img
      {...props}
      alt={alt}
      className={className}
      src={imageSrc}
      onError={(event) => {
        onError?.(event);
        if (imageSrc !== fallbackSrc) {
          setImageSrc(fallbackSrc);
        } else if (imageSrc !== appLogoUrl) {
          setImageSrc(appLogoUrl);
        }
      }}
    />
  );
}
