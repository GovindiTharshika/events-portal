"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Home, Ticket } from "lucide-react";

import { usesPortalChrome } from "@/components/navbar";
import { cn } from "@/lib/utils";

const tabs = [
  { href: "/", label: "Home", icon: Home, match: (p: string) => p === "/" },
  {
    href: "/events",
    label: "Events",
    icon: CalendarDays,
    match: (p: string) => p.startsWith("/events"),
  },
  {
    href: "/my-events",
    label: "My Events",
    icon: Ticket,
    match: (p: string) => p.startsWith("/my-events"),
  },
];

/** Bottom navigation on phones. Hidden on desktop, auth screens and admin. */
export function MobileTabBar() {
  const pathname = usePathname() ?? "/";

  if (!usesPortalChrome(pathname) || pathname.startsWith("/auth")) return null;
  if (pathname.startsWith("/complete-profile")) return null;

  return (
    <>
      <div className="h-[76px] md:hidden" aria-hidden="true" />
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-hair bg-canvas/95 pb-[max(env(safe-area-inset-bottom),10px)] pt-2 backdrop-blur md:hidden"
      >
        {tabs.map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex flex-col items-center gap-1 py-1 text-xs transition-colors",
                active ? "text-ink" : "text-mut",
              )}
            >
              <Icon className="h-5 w-5" strokeWidth={1.4} aria-hidden="true" />
              <span className="flex items-center gap-1.5">
                {active && <span className="slash flex" aria-hidden="true" />}
                {label}
              </span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
