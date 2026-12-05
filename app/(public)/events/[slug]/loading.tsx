export default function EventDetailLoading() {
  return (
    <main
      className="mx-auto flex w-full max-w-[1200px] flex-col gap-10 px-4 pb-20 pt-11 md:px-6 lg:flex-row"
      aria-busy="true"
      aria-label="Loading event"
    >
      <div className="flex flex-col gap-6 lg:flex-[1.7]">
        <div className="skeleton aspect-[16/9] rounded-[26px]" />
        <div className="skeleton h-4 w-40 rounded-full" />
        <div className="skeleton h-10 w-3/4 rounded-2xl" />
        <div className="grid grid-cols-2 gap-3">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="skeleton h-[74px] rounded-2xl" />
          ))}
        </div>
      </div>
      <div className="skeleton h-[320px] rounded-3xl lg:flex-1" />
    </main>
  );
}
