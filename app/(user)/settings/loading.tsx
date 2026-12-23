export default function SettingsLoading() {
  return (
    <main
      className="wrap pb-24 pt-10 md:pt-14"
      aria-busy="true"
      aria-label="Loading your account"
    >
      <div className="grid grid-cols-12 items-end gap-x-5 gap-y-10">
        <div className="col-span-12 lg:col-span-7">
          <div className="skeleton mb-6 h-3 w-20 rounded-full" />
          <div className="skeleton h-[clamp(80px,10vw,160px)] w-full max-w-[520px] rounded-2xl" />
          <div className="skeleton mt-7 h-3 w-64 rounded-full" />
        </div>
        <div className="skeleton col-span-12 h-[190px] rounded-xl sm:col-span-8 md:col-span-6 lg:col-start-9 lg:col-end-13" />
      </div>
      <div className="mt-[clamp(72px,8vw,120px)] grid grid-cols-12 gap-x-5 gap-y-16">
        <div className="col-span-12 flex flex-col gap-4 lg:col-span-6">
          <div className="skeleton h-9 w-64 rounded-xl" />
          <div className="skeleton h-[46px] rounded-lg" />
          <div className="skeleton h-[46px] rounded-lg" />
        </div>
        <div className="col-span-12 flex flex-col gap-4 lg:col-start-8 lg:col-end-13">
          <div className="skeleton h-9 w-56 rounded-xl" />
          <div className="skeleton h-[200px] rounded-lg" />
        </div>
      </div>
    </main>
  );
}
