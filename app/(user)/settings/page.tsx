import Link from "next/link";
import { redirect } from "next/navigation";

import { SplitTitle } from "@/components/motion/split-title";
import { SiteFooter } from "@/components/site-footer";
import { createClient } from "@/lib/supabase/server";
import { isPast } from "@/lib/event-display";
import { NicValue } from "./NicValue";
import { SettingsForm } from "./SettingsForm";
import { SignOutButton } from "./SignOutButton";

const sinceFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  month: "long",
  year: "numeric",
});
const sinceLongFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  day: "numeric",
  month: "long",
  year: "numeric",
});

type RegistrationRow = {
  events: { start_at: string; end_at: string | null } | null;
};

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const [{ data: profile, error }, { data: registrations }] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "full_name, phone_number, email, nic_number, student_id, created_at, is_admin, is_volunteer",
      )
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("event_registrations")
      .select("events ( start_at, end_at )")
      .eq("user_id", user.id)
      .eq("status", "registered") as unknown as Promise<{
      data: RegistrationRow[] | null;
    }>,
  ]);

  if (error) {
    console.error("[settings] profile load failed", { code: error.code });
    return (
      <main className="flex flex-1 flex-col">
        <section className="wrap pb-24 pt-10 md:pt-14">
          <p className="eyebrow">Account</p>
          <p role="alert" className="t-l max-w-[22em]">
            We couldn&apos;t load your account. Please refresh to try again.
          </p>
        </section>
        <div className="mt-auto">
          <SiteFooter />
        </div>
      </main>
    );
  }
  if (!profile) redirect("/complete-profile");

  const metaPhone =
    typeof user.user_metadata?.phone_number === "string"
      ? user.user_metadata.phone_number
      : "";
  const email = profile.email ?? user.email ?? "";
  const name = profile.full_name?.trim() || email.split("@")[0] || "Student";
  const since = profile.created_at ? new Date(profile.created_at) : null;

  const events = (registrations ?? [])
    .map((r) => r.events)
    .filter((e): e is NonNullable<RegistrationRow["events"]> => Boolean(e));
  const pastCount = events.filter((e) => isPast(e)).length;
  const upcomingCount = events.length - pastCount;

  return (
    <main className="flex flex-1 flex-col">
      <section className="wrap grid grid-cols-12 items-end gap-x-5 gap-y-10 pt-10 md:pt-14">
        <div className="col-span-12 lg:col-span-7">
          <p className="eyebrow">Account</p>
          <SplitTitle as="h1" mode="intro" className="t-2xl balance max-w-[8em]">
            {name}
          </SplitTitle>
          <p className="enter mt-7 text-sm text-mut" style={{ "--d": "120ms" } as React.CSSProperties}>
            Signed in as <span className="font-normal text-ink">{email}</span>
          </p>
        </div>

        <div
          className="idc enter col-span-12 sm:col-span-8 md:col-span-6 lg:col-start-9 lg:col-end-13"
          role="group"
          aria-label="Student ID"
          style={{ "--d": "160ms" } as React.CSSProperties}
        >
          <p className="idc-h">
            <span>Student ID</span>
            <span>SLIIT</span>
          </p>
          <p className="idc-n tabular">{profile.student_id ?? "Not added"}</p>
          <p className="idc-s">
            {since ? `SESC member since ${sinceFmt.format(since)}` : "SESC member"}
          </p>
          <div className="idc-f">
            <div>
              <span className="text-xs text-mut">Upcoming</span>
              <b className="tabular">{upcomingCount}</b>
            </div>
            <div>
              <span className="text-xs text-mut">Past events</span>
              <b className="tabular">{pastCount}</b>
            </div>
          </div>
        </div>
      </section>

      <section className="wrap grid grid-cols-12 items-start gap-x-5 gap-y-20 pb-28 pt-[clamp(72px,8vw,120px)]">
        <div className="col-span-12 lg:col-span-6">
          <p className="eyebrow">Your details</p>
          <h2 className="t-xl mb-6">Name and phone</h2>
          <SettingsForm
            initialFullName={profile.full_name ?? ""}
            initialPhoneNumber={profile.phone_number ?? metaPhone}
          />
        </div>

        <div className="col-span-12 lg:col-start-8 lg:col-end-13">
          <p className="eyebrow">Account</p>
          <h2 className="t-xl mb-6">Account details</h2>
          <dl className="kv">
            <div>
              <dt>Student ID</dt>
              <dd className="tabular">{profile.student_id ?? "Not added yet"}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{email || "Not added yet"}</dd>
            </div>
            <div>
              <NicValue nic={profile.nic_number ?? null} />
            </div>
            {since && (
              <div>
                <dt>Member since</dt>
                <dd>{sinceLongFmt.format(since)}</dd>
              </div>
            )}
          </dl>
          <p className="mt-4 max-w-[44ch] text-sm text-mut">
            These come from your SLIIT account and can&apos;t be changed here.
            Contact the SESC team if something is wrong.
          </p>

          {(profile.is_admin || profile.is_volunteer) && (
            <div className="mt-10">
              <p className="eyebrow mb-4">Committee tools</p>
              <div className="flex flex-wrap gap-3">
                {profile.is_admin && (
                  <Link href="/admin/events" className="btn-line">
                    Admin console
                  </Link>
                )}
                <Link href="/volunteer" className="btn-line">
                  Door check-in
                </Link>
              </div>
            </div>
          )}

          <div className="mt-10">
            <SignOutButton />
          </div>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
