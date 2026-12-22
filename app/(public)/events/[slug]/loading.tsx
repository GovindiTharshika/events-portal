export default function EventDetailLoading() {
  return (
    <main className="wrap pb-24 pt-6 md:pt-10" aria-busy="true" aria-label="Loading event">
      <div className="skeleton mb-8 h-4 w-24 rounded-full md:mb-11" />
      <div className="grid grid-cols-12 items-end gap-x-5 gap-y-9">
        <div className="col-span-12 flex flex-col gap-5 lg:col-span-8">
          <div className="skeleton h-3 w-48 rounded-full" />
          <div className="skeleton h-[clamp(80px,9vw,140px)] w-full max-w-[720px] rounded-2xl" />
        </div>
        <div className="col-span-12 flex gap-2.5 lg:col-span-4 lg:justify-self-end">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-[92px] w-[94px] rounded-[10px]" />
          ))}
        </div>
      </div>
      <div className="skeleton mt-12 h-[clamp(320px,36vw,540px)] rounded-2xl" />
    </main>
  );
}
