"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export function LoginForm({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const searchParams = useSearchParams();
  const callbackError = searchParams.get("error");

  const handleGoogleLogin = async () => {
    const supabase = createClient();
    setIsLoading(true);
    setError(null);

    try {
      const requestedRedirect = searchParams.get("redirect");
      const safeRedirect =
        requestedRedirect && requestedRedirect.startsWith("/")
          ? requestedRedirect
          : "/";

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeRedirect)}`,
        },
      });

      if (error) throw error;
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : "An error occurred");
      setIsLoading(false);
    }
    // On success the browser redirects to Google, so the loading state stays.
  };

  const resolvedError =
    error ??
    (callbackError === "AccessDenied"
      ? "That isn't a SLIIT account. Sign in with your @my.sliit.lk address."
      : callbackError === "SsoOnly"
        ? "SESC Events uses Google sign-in only. Continue with your SLIIT account."
        : null);

  return (
    <div
      className={cn("flex w-full max-w-[400px] flex-col gap-5", className)}
      {...props}
    >
      <h1 className="text-[40px] font-extrabold leading-none tracking-tightest text-brand-ink md:text-[48px]">
        Sign in
      </h1>
      <p className="text-base text-muted-foreground">
        Use your <b className="text-brand-ink">@my.sliit.lk</b> Google account.
        There&apos;s no separate password.
      </p>

      <button
        type="button"
        disabled={isLoading}
        onClick={handleGoogleLogin}
        className="press mt-2 flex h-14 items-center justify-center gap-3 rounded-full border border-input bg-white text-base font-semibold text-brand-ink disabled:opacity-60"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
          <path
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            fill="#4285F4"
          />
          <path
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            fill="#34A853"
          />
          <path
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            fill="#FBBC05"
          />
          <path
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            fill="#EA4335"
          />
        </svg>
        {isLoading ? "Connecting to Google…" : "Continue with Google"}
      </button>

      {resolvedError && (
        <p
          role="alert"
          className="animate-pop rounded-2xl bg-[#FDECEC] px-4 py-3 text-sm font-medium text-[#8A1C1C]"
        >
          {resolvedError}
        </p>
      )}

      <p className="text-sm text-muted-foreground">
        First time here? Signing in creates your account.{" "}
        <a
          href="https://support.sliit.lk"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-brand underline-offset-4 hover:underline"
        >
          Forgot your SLIIT password?
        </a>
      </p>

      <Link
        href="/events"
        className="text-sm font-semibold text-muted-foreground underline-offset-4 hover:text-brand-ink hover:underline"
      >
        Just looking? Browse events without signing in
      </Link>
    </div>
  );
}
