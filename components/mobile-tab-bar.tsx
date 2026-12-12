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
      <div className="h-[84px] md:hidden" aria-hidden="true" />
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-line bg-white/95 pb-[max(env(safe-area-inset-bottom),12px)] pt-1.5 backdrop-blur md:hidden"
      >
        {tabs.map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex flex-col items-center gap-1 py-1.5 text-xs",
                active
                  ? "font-bold text-brand"
                  : "font-medium text-muted-foreground",
              )}
            >
              <span
                className={cn(
                  "flex h-[30px] w-14 items-center justify-center rounded-full transition-colors",
                  active && "bg-brand-tint",
                )}
              >
                <Icon className="h-[21px] w-[21px]" strokeWidth={1.9} />
              </span>
              {label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
