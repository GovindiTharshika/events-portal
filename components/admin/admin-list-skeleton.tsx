/** Stat boxes and list rows, shown while an admin list loads. */
export function AdminListSkeleton({ stats = 5 }: { stats?: number }) {
  return (
    <div className="flex flex-col gap-12" aria-hidden="true">
      {stats > 0 && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: stats }, (_, i) => (
            <div key={i} className="skeleton h-[94px] rounded-[10px]" />
          ))}
        </div>
      )}
      <div className="flex flex-col">
        <div className="skeleton mb-1 h-3 w-20 rounded-full" />
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex items-center gap-6 border-b border-hair py-4">
            <div className="skeleton h-[62px] w-[54px] shrink-0 rounded-lg" />
            <div className="flex flex-1 flex-col gap-2.5">
              <div className="skeleton h-4 w-2/3 max-w-[420px] rounded" />
              <div className="skeleton h-3 w-1/3 max-w-[220px] rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
