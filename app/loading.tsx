export default function Loading() {
  return (
    <main
      className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 pb-20 pt-8 md:px-6 md:pt-14"
      aria-busy="true"
      aria-label="Loading"
    >
      <div className="skeleton h-14 w-full max-w-[520px] rounded-2xl" />
      <div className="skeleton h-[52px] w-full max-w-[440px] rounded-full" />
      <div className="skeleton h-[320px] rounded-3xl" />
    </main>
  );
}
