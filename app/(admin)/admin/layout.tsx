import { ReactNode, Suspense } from "react";

import { AdminNav } from "@/components/admin-nav";
import { requireAdmin } from "@/lib/auth/require-role";
import AdminLoading from "./loading";

type Props = {
  children: ReactNode;
};

// The frame renders instantly. The admin check and anything that needs the
// signed-in user stream in behind Suspense (required with Cache Components).
// Each admin page should still call requireAdmin() itself: layouts are not a
// security boundary on client navigations.
export default function AdminLayout({ children }: Props) {
  return (
    <div className="flex min-h-svh flex-col bg-surface md:flex-row">
      <Suspense
        fallback={
          <div className="h-[116px] border-b border-line bg-white md:h-svh md:w-[240px] md:border-b-0 md:border-r" />
        }
      >
        <SignedInAdminNav />
      </Suspense>
      <main className="min-w-0 flex-1 px-4 pb-16 pt-6 md:px-10 md:pt-9">
        <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-6">
          <Suspense fallback={<AdminLoading />}>
            <AdminGate>{children}</AdminGate>
          </Suspense>
        </div>
      </main>
    </div>
  );
}

async function SignedInAdminNav() {
  const { user } = await requireAdmin();
  return <AdminNav email={user.email ?? ""} />;
}

/** Redirects to login or /events unless the visitor is an admin. */
async function AdminGate({ children }: { children: ReactNode }) {
  await requireAdmin();
  return <>{children}</>;
}
