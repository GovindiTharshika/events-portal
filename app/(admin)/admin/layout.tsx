import { ReactNode, Suspense } from "react";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { AdminNav } from "@/components/admin-nav";
import { redirect } from "next/navigation";

type Props = {
  children: ReactNode;
};

export default async function AdminLayout({ children }: Props) {
  const cookieStore = await cookies();
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    supabaseKey!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .single();

  if (!profile?.is_admin) {
    redirect("/events");
  }

  return (
    <div className="flex min-h-svh flex-col bg-surface md:flex-row">
      <Suspense fallback={<div className="h-[116px] border-b border-line bg-white md:h-svh md:w-[240px] md:border-b-0 md:border-r" />}>
        <AdminNav email={user.email ?? ""} />
      </Suspense>
      <main className="min-w-0 flex-1 px-4 pb-16 pt-6 md:px-10 md:pt-9">
        <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-6">
          {children}
        </div>
      </main>
    </div>
  );
}
