"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { SescLogo, initialsOf } from "@/components/navbar";
import { ThemeToggle } from "@/components/theme-toggle";

type NavLink = { href: string; label: string };

/**
 * Header for the committee areas (admin console and door check-in). Same
 * pieces as the portal header: logo, slash-marked links, theme switch and the
 * account avatar. On phones the links move to a scrolling row underneath.
 */
export function CommitteeHeader({
  home,
  area,
  links,
  name,
  action,
}: {
  home: string;
  area: string;
  links: NavLink[];
  name: string;
  action?: ReactNode;
}) {
  const pathname = usePathname() ?? "";
  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const items = links.map((link) => (
    <Link
      key={link.href}
      href={link.href}
      aria-current={isActive(link.href) ? "page" : undefined}
      className="nav-a shrink-0"
    >
      {link.label}
    </Link>
  ));

  return (
    <header className="relative z-40 border-b border-hair bg-canvas">
      <div className="wrap flex h-16 items-center gap-10 md:h-[68px]">
        <Link
          href={home}
          aria-label={`SESC ${area}, home`}
          className="inline-flex shrink-0 items-center gap-2.5 text-sm font-medium"
        >
          <SescLogo />
          <span>
            SESC <span className="font-light">{area}</span>
          </span>
        </Link>

        {items.length > 0 && (
          <nav aria-label={area} className="mr-auto hidden gap-7 text-sm md:flex">
            {items}
          </nav>
        )}

        <div className="ml-auto flex items-center gap-4 text-sm md:gap-5">
          {action}
          <Link
            href="/"
            className="hidden text-mut transition-colors hover:text-ink lg:inline"
          >
            Student portal
          </Link>
          <ThemeToggle />
          <Link
            href="/settings"
            aria-label="Account"
            title={name}
            className="inline-flex items-center"
          >
            <span className="av" aria-hidden="true">
              {initialsOf(name)}
            </span>
          </Link>
        </div>
      </div>

      {items.length > 0 && (
        <nav
          aria-label={`${area} sections`}
          className="wrap no-scrollbar -mt-1 flex gap-6 overflow-x-auto pb-3 text-sm md:hidden"
        >
          {items}
        </nav>
      )}
    </header>
  );
}
