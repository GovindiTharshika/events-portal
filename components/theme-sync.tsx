"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect } from "react";

import { applyTheme, THEME_KEY } from "@/lib/theme";

/**
 * Keeps the theme class on <html> right as people move between the portal
 * and the light-only screens, change the device setting, or switch theme in
 * another tab. Renders nothing.
 */
export function ThemeSync() {
  const pathname = usePathname() ?? "/";

  useLayoutEffect(() => {
    applyTheme(pathname);

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onMedia = () => applyTheme(pathname);
    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_KEY) applyTheme(pathname);
    };

    media.addEventListener("change", onMedia);
    window.addEventListener("storage", onStorage);
    return () => {
      media.removeEventListener("change", onMedia);
      window.removeEventListener("storage", onStorage);
    };
  }, [pathname]);

  return null;
}
