import { ReactNode, Suspense } from "react";

import { CommitteeHeader } from "@/components/committee-header";
import { requireAdminOrVolunteer } from "@/lib/auth/require-role";
import VolunteerLoading from "./loading";

// The header renders instantly. The access check (admins and volunteers only)
// and the signed-in user stream in behind Suspense (required with Cache
// Components). Pages still call requireAdminOrVolunteer() themselves.
export default function VolunteerLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={<div className="h-16 border-b border-hair md:h-[68px]" />}>
        <SignedInHeader />
      </Suspense>
      <main className="wrap flex flex-1 flex-col gap-12 pb-28 pt-8 md:pt-12">
        <Suspense fallback={<VolunteerLoading />}>
          <VolunteerGate>{children}</VolunteerGate>
        </Suspense>
      </main>
    </>
  );
}

async function SignedInHeader() {
  const { user, isAdmin } = await requireAdminOrVolunteer();
  const fullName = user.user_metadata?.full_name;
  const name =
    (typeof fullName === "string" && fullName.trim()) || user.email || "Volunteer";

  return (
    <CommitteeHeader
      home="/volunteer"
      area="Check-in"
      name={name}
      links={
        isAdmin
          ? [
              { href: "/volunteer", label: "Today" },
              { href: "/tasks", label: "Tasks" },
              { href: "/admin/events", label: "Admin" },
            ]
          : [
              { href: "/volunteer", label: "Today" },
              { href: "/tasks", label: "Tasks" },
            ]
      }
    />
  );
}

/** Redirects to login or /events unless the visitor is an admin or volunteer. */
async function VolunteerGate({ children }: { children: ReactNode }) {
  await requireAdminOrVolunteer();
  return <>{children}</>;
}
