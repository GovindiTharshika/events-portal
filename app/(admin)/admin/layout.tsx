import Link from "next/link";
import { ReactNode, Suspense } from "react";
import { Plus } from "lucide-react";

import { CommitteeHeader } from "@/components/committee-header";
import { requireAdmin } from "@/lib/auth/require-role";
import AdminLoading from "./loading";

type Props = {
  children: ReactNode;
};

const links = [
  { href: "/admin/events", label: "Events" },
  { href: "/admin/audit-logs", label: "Audit log" },
  { href: "/volunteer", label: "Door check-in" },
];

// The frame renders instantly. The admin check and anything that needs the
// signed-in user stream in behind Suspense (required with Cache Components).
// Each admin page should still call requireAdmin() itself: layouts are not a
// security boundary on client navigations.
export default function AdminLayout({ children }: Props) {
  return (
    <>
      <Suspense
        fallback={<div className="h-[104px] border-b border-hair md:h-[68px]" />}
      >
        <SignedInAdminNav />
      </Suspense>
      <main className="wrap flex flex-1 flex-col gap-12 pb-28 pt-8 md:pt-12">
        <Suspense fallback={<AdminLoading />}>
          <AdminGate>{children}</AdminGate>
        </Suspense>
      </main>
    </>
  );
}

async function SignedInAdminNav() {
  const { user } = await requireAdmin();
  const fullName = user.user_metadata?.full_name;
  const name =
    (typeof fullName === "string" && fullName.trim()) || user.email || "Admin";

  return (
    <CommitteeHeader
      home="/admin/events"
      area="Admin"
      links={links}
      name={name}
      action={
        <Link href="/admin/events/new" className="btn-fill h-8 gap-1.5 px-3 text-[13px]">
          <Plus className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          <span className="sm:hidden">New</span>
          <span className="hidden sm:inline">New event</span>
        </Link>
      }
    />
  );
}

/** Redirects to login or /events unless the visitor is an admin. */
async function AdminGate({ children }: { children: ReactNode }) {
  await requireAdmin();
  return <>{children}</>;
}
