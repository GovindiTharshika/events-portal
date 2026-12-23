import Link from "next/link";

import { cn } from "@/lib/utils";

export function BrandMark({
  href = "/",
  label = "SESC Events",
  inverted = false,
  className,
}: {
  href?: string;
  label?: string;
  inverted?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn("flex shrink-0 items-center gap-2.5", className)}
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex h-8 w-8 items-center justify-center rounded-lg text-[12px] font-extrabold tracking-normal",
          inverted ? "bg-white text-brand" : "bg-brand text-white",
        )}
      >
        SE
      </span>
      <span
        className={cn(
          "whitespace-nowrap text-[17px] font-bold",
          inverted ? "text-white" : "text-brand-ink",
        )}
      >
        {label}
      </span>
    </Link>
  );
}
