export default function AdminLoading() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-10 w-48 rounded-2xl" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="skeleton h-[88px] rounded-[18px]" />
        ))}
      </div>
      <div className="skeleton h-[420px] rounded-[20px]" />
    </div>
  );
}
