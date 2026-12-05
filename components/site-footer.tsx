import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line">
      <div className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center gap-x-8 gap-y-3 px-4 py-7 text-sm text-muted-foreground md:px-6">
        <span className="font-bold text-brand-ink">SESC · SLIIT</span>
        <a
          href="https://sliitsesc.org/"
          target="_blank"
          rel="noreferrer noopener"
          className="hover:text-brand-ink"
        >
          sliitsesc.org
        </a>
        <Link href="/events" className="hover:text-brand-ink">
          Events
        </Link>
        <Link href="/my-events" className="hover:text-brand-ink">
          My tickets
        </Link>
        <span className="ml-auto">Faculty of Computing, SLIIT</span>
      </div>
    </footer>
  );
}
