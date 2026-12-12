import { redirect } from "next/navigation";

import { BackLink } from "@/components/back-link";
import { SiteFooter } from "@/components/site-footer";
import { createClient } from "@/lib/supabase/server";
import { SettingsForm } from "./SettingsForm";
import { SignOutButton } from "./SignOutButton";

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : name.slice(0, 2);
  return letters.toUpperCase() || "?";
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex flex-1 flex-col">
      <div className="mx-auto flex w-full max-w-[640px] flex-col gap-5 px-4 pb-20 pt-4 md:px-6 md:pt-8">
        <BackLink href="/my-events" label="My Events" />
        {children}
      </div>
      <SiteFooter />
    </main>
  );
}

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("full_name, phone_number, email, nic_number, student_id")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    console.error("[settings] profile load failed", { code: error.code });
    return (
      <Shell>
        <p role="alert" className="rounded-2xl bg-[#FDECEC] px-4 py-3 text-sm font-medium text-[#8A1C1C]">
          We couldn&apos;t load your account. Please refresh to try again.
        </p>
      </Shell>
    );
  }
  if (!profile) redirect("/complete-profile");

  const metaPhone =
    typeof user.user_metadata?.phone_number === "string"
      ? user.user_metadata.phone_number
      : "";
  const email = profile.email ?? user.email ?? "";
  const name = profile.full_name?.trim() || email.split("@")[0] || "Student";

  const details: { label: string; value: string | null; hint?: string }[] = [
    { label: "Email", value: email || null },
    { label: "Student ID", value: profile.student_id ?? null },
    {
      label: "NIC",
      value: profile.nic_number ?? null,
      hint: "Added the first time you register for an industry visit.",
    },
  ];

  return (
    <Shell>
      <h1 className="enter text-[36px] font-extrabold leading-none tracking-tightest text-brand-ink md:text-[44px]">
        Account
      </h1>

      <section
        aria-label="Signed in as"
        className="enter flex items-center gap-3 rounded-[20px] bg-surface p-4"
        style={{ "--d": "40ms" } as React.CSSProperties}
      >
        <span
          aria-hidden="true"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-sm font-bold text-brand-ink"
        >
          {initialsOf(name)}
        </span>
        <span className="flex min-w-0 flex-col">
          <b className="truncate text-base text-brand-ink">{name}</b>
          <span className="truncate text-sm text-muted-foreground">{email}</span>
        </span>
      </section>

      <section
        className="enter flex flex-col gap-4 rounded-[24px] border border-line bg-white p-5 md:p-6"
        style={{ "--d": "80ms" } as React.CSSProperties}
      >
        <h2 className="text-xl font-extrabold tracking-[-0.03em] text-brand-ink">Your details</h2>
        <SettingsForm
          initialFullName={profile.full_name ?? ""}
          initialPhoneNumber={profile.phone_number ?? metaPhone}
        />
      </section>

      <section
        className="enter flex flex-col gap-1 rounded-[24px] border border-line bg-white p-5 md:p-6"
        style={{ "--d": "120ms" } as React.CSSProperties}
      >
        <h2 className="text-xl font-extrabold tracking-[-0.03em] text-brand-ink">Account</h2>
        <p className="text-sm text-muted-foreground">
          These can&apos;t be changed here. Contact the SESC team if something is wrong.
        </p>
        <dl className="mt-2 flex flex-col">
          {details.map(({ label, value, hint }) => (
            <div
              key={label}
              className="flex flex-col gap-0.5 border-t border-line py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
            >
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="min-w-0 break-words text-[15px] font-semibold text-brand-ink sm:text-right">
                {value ?? (
                  <span className="font-normal text-subtle">{hint ? `Not added yet. ${hint}` : "Not added yet"}</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="enter" style={{ "--d": "160ms" } as React.CSSProperties}>
        <SignOutButton />
      </div>
    </Shell>
  );
}
