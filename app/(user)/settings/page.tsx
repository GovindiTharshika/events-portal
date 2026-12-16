import { redirect } from "next/navigation";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { SettingsForm } from "./SettingsForm";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen w-full flex justify-center">
      <div className="w-full max-w-3xl px-5 py-10">{children}</div>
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
    .select("full_name, phone_number, email, nic_number")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    console.error("[settings] profile load failed", { code: error.code });
    return (
      <Shell>
        <p role="alert" className="text-sm text-destructive">
          We couldn&apos;t load your settings. Please try again.
        </p>
      </Shell>
    );
  }
  if (!profile) redirect("/complete-profile");

  const metaPhone =
    typeof user.user_metadata?.phone_number === "string"
      ? user.user_metadata.phone_number
      : "";

  return (
    <Shell>
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Account settings</CardTitle>
          <CardDescription>Update your name and phone number.</CardDescription>
        </CardHeader>
        <CardContent>
          <SettingsForm
            initialFullName={profile.full_name ?? ""}
            initialPhoneNumber={profile.phone_number ?? metaPhone}
            email={profile.email ?? user.email ?? ""}
            nic={profile.nic_number ?? ""}
          />
        </CardContent>
      </Card>
    </Shell>
  );
}
