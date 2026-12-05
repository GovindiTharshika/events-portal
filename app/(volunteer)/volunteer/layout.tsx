import { redirect } from "next/navigation";
import { BrandMark } from "@/components/brand-mark";
import { createClient } from "@/lib/supabase/server";

export default async function VolunteerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  // Check their role in the database
  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin, is_volunteer")
    .eq("id", user.id)
    .single();

  // The Security Gate Logic:
  // If they are NOT an admin AND NOT a volunteer, kick them back to the student view.
  // Note: We allow Admins in here too, so the Secretary can also scan tickets if it gets busy!
  if (!profile?.is_admin && !profile?.is_volunteer) {
    redirect("/events");
  }

  return (
    <div className="flex min-h-svh flex-col bg-surface">
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between gap-4 px-4">
          <BrandMark href="/volunteer" label="Door check-in" />
          <span className="truncate text-[13px] text-muted-foreground">
            {user.email}
          </span>
        </div>
      </header>
      <main className="flex-1 px-4 pb-16 pt-6 md:pt-10">
        <div className="mx-auto w-full max-w-3xl">{children}</div>
      </main>
    </div>
  );
}
