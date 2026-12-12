"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { BrandMark } from "@/components/brand-mark";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type SessionInfo = {
  email: string;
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

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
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
        email: user.email ?? "",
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
    pathname?.startsWith("/auth") ||
    pathname?.startsWith("/complete-profile")
  )
    return null;

  const logout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/auth/login");
  };

  const links = [
    { href: "/events", label: "Events", active: pathname?.startsWith("/events") },
    {
      href: "/my-events",
      label: "My Events",
      active: pathname?.startsWith("/my-events"),
    },
  ];

  if (pathname === "/kiosk") return null;

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/75">
      <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center gap-7 px-4 md:h-[68px] md:px-6">
        <BrandMark />

        <nav
          aria-label="Main"
          className="hidden items-center gap-1 text-[15px] font-medium text-muted-foreground md:flex"
        >
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "rounded-lg px-3 py-2 transition-colors hover:text-brand-ink",
                link.active && "bg-muted text-brand-ink",
              )}
            >
              {link.label}
            </Link>
          ))}
          {session?.isAdmin && (
            <Link
              href="/admin/events"
              className="rounded-lg px-3 py-2 transition-colors hover:text-brand-ink"
            >
              Admin
            </Link>
          )}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {!loaded ? (
            <span className="skeleton h-9 w-9 rounded-full" aria-hidden="true" />
          ) : session ? (
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Account menu"
                className="press flex h-9 w-9 items-center justify-center rounded-full bg-muted text-[13px] font-bold text-brand-ink outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {initialsOf(session.name)}
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-60 rounded-2xl border-line p-1.5"
              >
                <DropdownMenuLabel className="flex flex-col gap-0.5 px-2.5 py-2">
                  <span className="truncate text-sm font-bold">
                    {session.name}
                  </span>
                  <span className="truncate text-xs font-normal text-muted-foreground">
                    {session.email}
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className="rounded-lg px-2.5 py-2">
                  <Link href="/my-events">My Events</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="rounded-lg px-2.5 py-2">
                  <Link href="/settings">Account settings</Link>
                </DropdownMenuItem>
                {session.isAdmin && (
                  <DropdownMenuItem asChild className="rounded-lg px-2.5 py-2">
                    <Link href="/admin/events">Admin console</Link>
                  </DropdownMenuItem>
                )}
                {(session.isVolunteer || session.isAdmin) && (
                  <DropdownMenuItem asChild className="rounded-lg px-2.5 py-2">
                    <Link href="/volunteer">Door check-in</Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={logout}
                  className="rounded-lg px-2.5 py-2 text-destructive focus:text-destructive"
                >
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Link
              href="/auth/login"
              className="press inline-flex h-10 items-center rounded-full bg-brand px-[18px] text-sm font-semibold text-white"
            >
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
