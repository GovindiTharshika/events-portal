import Link from "next/link";
import { Suspense } from "react";

import { FlyerCard } from "@/components/event-card";
import { LoginForm } from "@/components/login-form";
import { SplitTitle } from "@/components/motion/split-title";
import { SescLogo } from "@/components/navbar";
import { SiteFooter } from "@/components/site-footer";
import { ThemeToggle } from "@/components/theme-toggle";
import { createClient } from "@/lib/supabase/server";
import { type EventSummary } from "@/lib/event-display";

/** A few upcoming flyers, so people see what signing in is for. */
async function ComingUp() {
  const supabase = await createClient();
  const nowIso = new Date().toISOString();
  const { data } = await supabase
    .from("events")
    .select("id, slug, title, type, category, start_at, end_at, location, color_code, flyer_image_url")
    .eq("status", "published")
    .gte("start_at", nowIso)
    .order("start_at", { ascending: true })
    .limit(3);

  const events = (data ?? []) as EventSummary[];
  if (events.length === 0) return null;

  return (
    <div className="mt-12">
      <p className="mb-[18px] text-sm">Coming up</p>
      <div className="grid max-w-[560px] grid-cols-2 gap-4 sm:grid-cols-3">
        {events.map((event, i) => (
          <FlyerCard
            key={event.id}
            event={event}
            className={i === 2 ? "enter hidden sm:flex" : "enter"}
            style={{ "--d": `${240 + i * 70}ms` } as React.CSSProperties}
          />
        ))}
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <main className="flex min-h-svh flex-col">
      <header className="border-b border-hair">
        <div className="wrap flex h-16 items-center gap-6 md:h-[68px]">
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
          <div className="ml-auto flex items-center gap-5 text-sm">
            <ThemeToggle />
            <Link href="/events" className="nav-a max-[480px]:hidden">
              Browse events
            </Link>
          </div>
        </div>
      </header>

      <section className="wrap grid flex-1 grid-cols-12 items-center gap-x-5 gap-y-14 pb-24 pt-10 md:pt-14">
        <div className="col-span-12 self-center lg:col-span-6">
          <p className="eyebrow">Sign in</p>
          <SplitTitle as="h1" mode="intro" className="t-2xl balance max-w-[8em]">
            Your tickets, in one place
          </SplitTitle>
          <p
            className="enter mt-7 max-w-[38ch] text-sm leading-[1.45] text-mut"
            style={{ "--d": "160ms" } as React.CSSProperties}
          >
            Register for workshops, talks and industry visits in one tap. Your
            tickets and QR codes wait for you in My Events.
          </p>
          <div className="hidden md:block">
            <Suspense fallback={null}>
              <ComingUp />
            </Suspense>
          </div>
        </div>

        <div className="col-span-12 sm:col-span-10 md:col-span-8 lg:col-start-8 lg:col-end-13">
          <Suspense fallback={<div className="skeleton h-[340px] rounded-xl" />}>
            <LoginForm className="enter" style={{ "--d": "120ms" } as React.CSSProperties} />
          </Suspense>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
