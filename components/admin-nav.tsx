"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ClipboardList, ScanLine, ArrowLeft, Plus } from "lucide-react";

import { BrandMark } from "@/components/brand-mark";
import { cn } from "@/lib/utils";

const items = [
  { href: "/admin/events", label: "Events", icon: CalendarDays },
  { href: "/admin/audit-logs", label: "Audit logs", icon: ClipboardList },
  { href: "/volunteer", label: "Door check-in", icon: ScanLine },
];

export function AdminNav({ email }: { email: string }) {
  const pathname = usePathname() ?? "";

  return (
    <aside className="sticky top-0 z-30 flex shrink-0 flex-col gap-4 border-b border-line bg-white px-4 py-3 md:h-svh md:w-[240px] md:gap-7 md:border-b-0 md:border-r md:px-3 md:py-5">
      <div className="flex items-center justify-between md:px-2">
        <BrandMark href="/admin/events" label="SESC Admin" />
        <Link
          href="/admin/events/new"
          className="press inline-flex h-9 items-center gap-1.5 rounded-full bg-brand px-3.5 text-[13px] font-bold text-white md:hidden"
        >
          <Plus className="h-4 w-4" /> New
        </Link>
      </div>
      <nav
        aria-label="Admin"
        className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto md:mx-0 md:flex-col"
      >
        {items.map(({ href, label, icon: Icon }) => {
          const active = pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex h-10 shrink-0 items-center gap-2.5 rounded-lg px-3 text-[15px] transition-colors",
                active
                  ? "bg-muted font-semibold text-brand-ink"
                  : "font-medium text-muted-foreground hover:text-brand-ink",
              )}
            >
              <Icon className="h-[18px] w-[18px]" strokeWidth={1.9} />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto hidden flex-col gap-2 px-3 text-[13px] text-muted-foreground md:flex">
        <span className="truncate">{email}</span>
        <Link href="/" className="inline-flex items-center gap-1.5 font-semibold text-brand-ink hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to portal
        </Link>
      </div>
    </aside>
  );
}
