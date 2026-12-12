export default function VolunteerLoading() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-9 w-56 rounded-2xl" />
      <div className="skeleton h-4 w-72 rounded-full" />
      {Array.from({ length: 2 }, (_, i) => (
        <div key={i} className="skeleton h-[96px] rounded-[20px]" />
      ))}
    </div>
  );
}
