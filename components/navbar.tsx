"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { ThemeToggle } from "@/components/theme-toggle";
import { createClient } from "@/lib/supabase/client";

type SessionInfo = {
  name: string;
  isAdmin: boolean;
  isVolunteer: boolean;
};

export function initialsOf(name: string) {
  const parts = name.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  const letters = (parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "");
  return (letters || name.slice(0, 2)).toUpperCase();
}

/** Admin and volunteer areas have their own chrome. */
export function usesPortalChrome(pathname: string | null) {
  return !(
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/volunteer") ||
    pathname?.startsWith("/kiosk")
  );
}

/** The SESC monogram, with a light-stroke version for the dark theme. */
export function SescLogo() {
  return (
    <span className="relative block h-5 w-[33px] shrink-0">
      <Image
        src="/brand/sesc-mark.png"
        alt=""
        width={240}
        height={145}
        priority
        className="h-5 w-auto dark:hidden"
      />
      <Image
        src="/brand/sesc-mark-dark.png"
        alt=""
        width={240}
        height={145}
        priority
        className="hidden h-5 w-auto dark:block"
      />
    </span>
  );
}

export function Navbar() {
  const pathname = usePathname() ?? "/";
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const supabase = createClient();

    const loadSession = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setSession(null);
        setLoaded(true);
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, is_admin, is_volunteer")
        .eq("id", user.id)
        .maybeSingle();

      const name =
        profile?.full_name?.trim() ||
        (typeof user.user_metadata?.full_name === "string"
          ? user.user_metadata.full_name
          : "") ||
        user.email ||
        "Student";

      setSession({
        name,
        isAdmin: Boolean(profile?.is_admin),
        isVolunteer: Boolean(profile?.is_volunteer),
      });
      setLoaded(true);
    };

    loadSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      loadSession();
    });

    return () => subscription.unsubscribe();
  }, []);

  if (
    !usesPortalChrome(pathname) ||
    pathname.startsWith("/auth") ||
    pathname.startsWith("/complete-profile")
  )
    return null;

  const links = [
    { href: "/events", label: "Events", active: pathname.startsWith("/events") },
    {
      href: "/my-events",
      label: "My Events",
      active: pathname.startsWith("/my-events"),
    },
  ];
  if (session?.isAdmin) {
    links.push({ href: "/admin/events", label: "Admin", active: false });
  }
  if (session?.isAdmin || session?.isVolunteer) {
    links.push({ href: "/volunteer", label: "Check-in", active: false });
    links.push({
      href: "/tasks",
      label: "Tasks",
      active: pathname.startsWith("/tasks"),
    });
  }

  const onAccount = pathname.startsWith("/settings");

  return (
    <header className="relative z-40 border-b border-hair bg-canvas">
      <div className="wrap flex h-16 items-center gap-10 md:h-[68px]">
        <Link
          href="/"
          aria-label="SESC Events, home"
          className="inline-flex shrink-0 items-center gap-2.5 text-sm font-medium"
        >
          <SescLogo />
          <span>
            SESC <span className="font-light">Events</span>
          </span>
        </Link>

        <nav aria-label="Main" className="mr-auto hidden gap-7 text-sm md:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={link.active ? "page" : undefined}
              className="nav-a"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-5 text-sm md:ml-0">
          <ThemeToggle />
          {!loaded ? (
            <span className="skeleton h-8 w-8 rounded-full" aria-hidden="true" />
          ) : session ? (
            <Link
              href="/settings"
              aria-label="Account"
              title="Account"
              aria-current={onAccount ? "page" : undefined}
              className="inline-flex items-center"
            >
              <span className="av" aria-hidden="true">
                {initialsOf(session.name)}
              </span>
            </Link>
          ) : (
            <Link href="/auth/login" className="chip h-8 px-3">
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
