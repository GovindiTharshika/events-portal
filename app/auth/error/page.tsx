import Link from "next/link";
import { Suspense } from "react";
import { AlertCircle } from "lucide-react";

import { BrandMark } from "@/components/brand-mark";

async function ErrorContent({
  searchParams,
}: {
  searchParams: Promise<{ error: string }>;
}) {
  const params = await searchParams;

  return params?.error ? (
    <p className="tabular text-[13px] text-subtle">Error code: {params.error}</p>
  ) : null;
}

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ error: string }>;
}) {
  return (
    <div className="flex min-h-svh w-full flex-col bg-surface">
      <header className="mx-auto flex h-16 w-full max-w-[1200px] items-center px-4 md:h-[68px] md:px-6">
        <BrandMark />
      </header>
      <div className="flex flex-1 justify-center px-4 pb-16 pt-6 md:pt-12">
        <div className="flex w-full max-w-[440px] animate-pop flex-col gap-4 rounded-[28px] bg-white p-8">
          <span className="flex h-[52px] w-[52px] items-center justify-center rounded-full bg-[#FDECEC] text-destructive">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="text-[26px] font-extrabold tracking-[-0.035em] text-brand-ink">
            Sign-in didn&apos;t finish
          </h1>
          <p className="text-[15px] leading-relaxed text-muted-foreground">
            The link may have expired or was already used. Nothing is wrong with
            your account. Please try again.
          </p>
          <Suspense>
            <ErrorContent searchParams={searchParams} />
          </Suspense>
          <Link
            href="/auth/login"
            className="press mt-2 inline-flex h-12 items-center justify-center rounded-full bg-brand text-[15px] font-bold text-white"
          >
            Sign in again
          </Link>
        </div>
      </div>
    </div>
  );
}
