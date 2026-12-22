export default function Loading() {
  return (
    <main className="wrap pb-24 pt-10 md:pt-[52px]" aria-busy="true" aria-label="Loading">
      <div className="grid grid-cols-12 items-end gap-x-5 gap-y-12">
        <div className="col-span-12 lg:col-span-7">
          <div className="skeleton mb-6 h-3 w-32 rounded-full" />
          <div className="skeleton h-[clamp(88px,11vw,170px)] w-full max-w-[620px] rounded-2xl" />
          <div className="skeleton mt-7 h-3 w-80 max-w-full rounded-full" />
          <div className="mt-9 flex gap-9 border-t border-hair2 pt-[18px]">
            {[0, 1, 2].map((i) => (
              <div key={i} className="skeleton h-8 w-24 rounded-lg" />
            ))}
          </div>
        </div>
        <div className="skeleton col-span-12 aspect-[4/5] w-full max-w-[420px] rounded-xl lg:col-start-9 lg:col-end-13 lg:max-w-none" />
      </div>
    </main>
  );
}
