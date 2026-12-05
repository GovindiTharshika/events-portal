import { Suspense } from "react";

import { BrandMark } from "@/components/brand-mark";
import { LoginForm } from "@/components/login-form";
import { createClient } from "@/lib/supabase/server";
import {
  type EventSummary,
  coverColors,
  dayOf,
  monthOf,
} from "@/lib/event-display";

const fallbackTiles = [
  { title: "Workshops", bg: "#FFFFFF", fg: "#253171" },
  { title: "Industry visits", bg: "#F6E7CF", fg: "#7A4A0B" },
  { title: "Hackathons", bg: "#DDF1E6", fg: "#14532D" },
  { title: "Tech talks", bg: "#F8E1E7", fg: "#8A1C3B" },
];

async function UpcomingTiles() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("events")
    .select("id, slug, title, type, start_at, end_at, location, color_code, flyer_image_url")
    .eq("status", "published")
    .gte("start_at", new Date().toISOString())
    .order("start_at", { ascending: true })
    .limit(4);

  const events = (data ?? []) as EventSummary[];
  const tiles =
    events.length >= 2
      ? events.map((e) => {
          const c = coverColors(e);
          // keep the tiles readable on the indigo panel
          const onIndigo = c.bg.toLowerCase() === "#253171";
          return {
            title: e.title,
            date: `${dayOf(e.start_at)} ${monthOf(e.start_at)}`,
            bg: onIndigo ? "#FFFFFF" : c.bg,
            fg: onIndigo ? "#253171" : c.fg,
          };
        })
      : fallbackTiles.map((t) => ({ ...t, date: "SESC" }));

  return (
    <div className="grid max-w-[520px] grid-cols-2 gap-4">
      {tiles.map((t, i) => (
        <div
          key={t.title + i}
          className="enter flex aspect-[4/3] flex-col justify-between rounded-[18px] p-4"
          style={
            {
              "--d": `${40 + i * 80}ms`,
              backgroundColor: t.bg,
              color: t.fg,
              marginTop: i === 1 ? 40 : i === 2 ? -40 : 0,
            } as React.CSSProperties
          }
        >
          <b className="tabular text-sm">{t.date}</b>
          <span className="line-clamp-3 text-[22px] font-extrabold leading-[1.05] tracking-[-0.03em]">
            {t.title}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function Page() {
  return (
    <div className="flex min-h-svh w-full flex-col md:flex-row">
      <aside className="flex flex-col justify-between gap-10 overflow-hidden bg-brand p-6 md:min-h-svh md:flex-[1.1] md:p-10">
        <BrandMark inverted />
        <div className="hidden md:block">
          <Suspense fallback={<div className="h-[340px]" />}>
            <UpcomingTiles />
          </Suspense>
        </div>
        <span className="hidden text-sm text-[#C9CEEA] md:block">
          Software Engineering Students&apos; Community · SLIIT
        </span>
      </aside>
      <div className="flex flex-1 items-start justify-center px-5 py-10 md:items-center md:px-8">
        <Suspense>
          <LoginForm className="enter" />
        </Suspense>
      </div>
    </div>
  );
}
