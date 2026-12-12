export default function SettingsLoading() {
  return (
    <main
      className="mx-auto flex w-full max-w-[640px] flex-col gap-5 px-4 pb-20 pt-4 md:px-6 md:pt-8"
      aria-busy="true"
      aria-label="Loading your account"
    >
      <div className="skeleton h-6 w-28 rounded-full" />
      <div className="skeleton h-11 w-48 rounded-2xl" />
      <div className="skeleton h-[80px] rounded-[20px]" />
      <div className="skeleton h-[280px] rounded-[24px]" />
      <div className="skeleton h-[200px] rounded-[24px]" />
    </main>
  );
}
