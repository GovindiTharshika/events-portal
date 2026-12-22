export default function VolunteerLoading() {
  return (
    <div className="flex flex-col gap-12" aria-busy="true" aria-label="Loading">
      <div className="flex flex-col gap-5">
        <div className="skeleton h-3 w-24 rounded-full" />
        <div className="skeleton h-10 w-60 rounded-lg" />
      </div>
      <div className="flex flex-col border-t border-hair">
        {Array.from({ length: 2 }, (_, i) => (
          <div key={i} className="flex items-center gap-5 border-b border-hair py-5">
            <div className="skeleton h-[62px] w-[54px] shrink-0 rounded-lg" />
            <div className="skeleton h-4 w-1/2 max-w-[360px] rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}
