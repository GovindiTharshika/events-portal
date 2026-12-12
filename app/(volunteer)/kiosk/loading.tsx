export default function KioskLoading() {
  return (
    <main
      className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 pb-16 pt-8 md:pt-12"
      aria-busy="true"
      aria-label="Loading check-in"
    >
      <div className="skeleton h-10 w-64 rounded-2xl" />
      <div className="skeleton h-4 w-80 rounded-full" />
      {Array.from({ length: 2 }, (_, i) => (
        <div key={i} className="skeleton h-[96px] rounded-[20px]" />
      ))}
    </main>
  );
}
