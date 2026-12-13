export function EventsListSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading events">
      <div className="flex flex-wrap gap-2 border-b border-hair pb-5">
        {[64, 120, 72, 116].map((w) => (
          <div key={w} className="skeleton h-[34px] rounded-lg" style={{ width: w }} />
        ))}
      </div>
      <div className="pt-9">
        <div className="skeleton mb-3 h-3 w-28 rounded-full" />
        {Array.from({ length: count }, (_, i) => (
          <div
            key={i}
            className="flex items-center gap-6 border-b border-hair py-[18px]"
          >
            <div className="skeleton h-[62px] w-[54px] shrink-0 rounded-lg" />
            <div className="skeleton hidden h-[55px] w-11 shrink-0 rounded-[5px] sm:block" />
            <div className="flex flex-1 flex-col gap-2.5">
              <div className="skeleton h-4 w-3/5 rounded-full" />
              <div className="skeleton h-3 w-2/5 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function EventsLoading() {
  return (
    <main className="wrap pb-24 pt-10 md:pt-[52px]">
      <div className="mb-12">
        <div className="skeleton mb-6 h-3 w-24 rounded-full" />
        <div className="skeleton h-[clamp(80px,10vw,160px)] w-full max-w-[640px] rounded-2xl" />
      </div>
      <EventsListSkeleton />
    </main>
  );
}
