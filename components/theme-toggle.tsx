"use client";

import { applyTheme, THEME_KEY } from "@/lib/theme";
import { cn } from "@/lib/utils";

/**
 * Switches between light and dark. The label comes from CSS (the `dark`
 * class on <html>), so server and client render the same markup.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const toggle = () => {
    const next = document.documentElement.classList.contains("dark")
      ? "light"
      : "dark";
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // storage blocked: the switch still applies to this page
      document.documentElement.classList.toggle("dark", next === "dark");
      return;
    }
    applyTheme(window.location.pathname);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      title="Switch theme"
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center text-mut transition-colors hover:text-ink",
        className,
      )}
    >
      <span className="theme-ico" aria-hidden="true" />
      <span className="sr-only dark:hidden">Switch to dark theme</span>
      <span className="sr-only hidden dark:inline">Switch to light theme</span>
    </button>
  );
}
