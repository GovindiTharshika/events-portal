export default function MyEventsLoading() {
  return (
    <main
      className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 pb-20 pt-8 md:px-6 md:pt-14"
      aria-busy="true"
      aria-label="Loading your tickets"
    >
      <div className="skeleton h-14 w-64 rounded-2xl" />
      <div className="skeleton h-4 w-40 rounded-full" />
      {Array.from({ length: 2 }, (_, i) => (
        <div key={i} className="skeleton h-[200px] rounded-3xl" />
      ))}
    </main>
  );
}
