import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-hair pb-12 pt-9 text-xs text-mut">
      <div className="wrap flex flex-wrap justify-between gap-x-6 gap-y-3">
        <p>SESC · Software Engineering Students Community · SLIIT</p>
        <p className="flex gap-5">
          <Link href="/events" className="transition-colors hover:text-ink">
            Events
          </Link>
          <Link href="/my-events" className="transition-colors hover:text-ink">
            My Events
          </Link>
          <a
            href="https://sliitsesc.org/"
            target="_blank"
            rel="noreferrer noopener"
            className="transition-colors hover:text-ink"
          >
            sliitsesc.org
          </a>
        </p>
        <p>Faculty of Computing, SLIIT</p>
      </div>
    </footer>
  );
}
