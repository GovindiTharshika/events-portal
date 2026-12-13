export default function MyEventsLoading() {
  return (
    <main
      className="wrap pb-24 pt-10 md:pt-14"
      aria-busy="true"
      aria-label="Loading your events"
    >
      <div className="skeleton mb-6 h-3 w-24 rounded-full" />
      <div className="skeleton h-[clamp(48px,6vw,90px)] w-full max-w-[460px] rounded-2xl" />
      <div className="skeleton mt-7 h-3 w-64 rounded-full" />
      <div className="skeleton mt-7 h-[34px] w-48 rounded-[9px]" />
      <div className="mt-12 grid max-w-[760px] gap-10">
        {Array.from({ length: 2 }, (_, i) => (
          <div key={i} className="skeleton h-[196px] rounded-xl" />
        ))}
      </div>
    </main>
  );
}
