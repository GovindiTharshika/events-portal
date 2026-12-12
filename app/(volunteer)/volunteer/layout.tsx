import { ReactNode, Suspense } from "react";

import { BrandMark } from "@/components/brand-mark";
import { requireAdminOrVolunteer } from "@/lib/auth/require-role";
import VolunteerLoading from "./loading";

// The header renders instantly. The access check (admins and volunteers only)
// and the signed-in email stream in behind Suspense (required with Cache
// Components). Pages still call requireAdminOrVolunteer() themselves.
export default function VolunteerLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col bg-surface">
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between gap-4 px-4">
          <BrandMark href="/volunteer" label="Door check-in" />
          <Suspense fallback={<span className="skeleton h-4 w-40 rounded-full" />}>
            <SignedInEmail />
          </Suspense>
        </div>
      </header>
      <main className="flex-1 px-4 pb-16 pt-6 md:pt-10">
        <div className="mx-auto w-full max-w-3xl">
          <Suspense fallback={<VolunteerLoading />}>
            <VolunteerGate>{children}</VolunteerGate>
          </Suspense>
        </div>
      </main>
    </div>
  );
}

async function SignedInEmail() {
  const { user } = await requireAdminOrVolunteer();
  return (
    <span className="truncate text-[13px] text-muted-foreground">{user.email}</span>
  );
}

/** Redirects to login or /events unless the visitor is an admin or volunteer. */
async function VolunteerGate({ children }: { children: ReactNode }) {
  await requireAdminOrVolunteer();
  return <>{children}</>;
}
