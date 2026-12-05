export function EventsGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div
      className="grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-4"
      aria-busy="true"
      aria-label="Loading events"
    >
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex flex-col gap-3">
          <div className="skeleton aspect-[4/3] rounded-[18px]" />
          <div className="skeleton h-3 w-1/3 rounded-full" />
          <div className="skeleton h-4 w-4/5 rounded-full" />
          <div className="skeleton h-3 w-1/2 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export default function EventsLoading() {
  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-8 px-4 pb-20 pt-8 md:px-6 md:pt-14">
      <div className="skeleton h-14 w-56 rounded-2xl" />
      <div className="skeleton h-[52px] w-full max-w-[440px] rounded-full" />
      <EventsGridSkeleton />
    </main>
  );
}
