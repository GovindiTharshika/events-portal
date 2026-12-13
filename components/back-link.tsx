import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * The one back button used across the portal. It always names where it goes
 * ("All events", "My Events") so people know what tapping it will do, and it
 * has a 40px tap target for phones.
 */
export function BackLink({
  href,
  label,
  className,
}: {
  href: string;
  label: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group -ml-1 inline-flex h-10 items-center gap-2 self-start px-1 text-sm text-mut transition-colors hover:text-ink",
        className,
      )}
    >
      <ArrowLeft
        className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5"
        strokeWidth={1.5}
        aria-hidden="true"
      />
      {label}
    </Link>
  );
}
