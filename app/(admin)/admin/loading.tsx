import { AdminListSkeleton } from "@/components/admin/admin-list-skeleton";

export default function AdminLoading() {
  return (
    <div className="flex flex-col gap-12" aria-busy="true" aria-label="Loading">
      <div className="flex flex-col gap-5">
        <div className="skeleton h-3 w-24 rounded-full" />
        <div className="skeleton h-10 w-60 rounded-lg" />
      </div>
      <AdminListSkeleton />
    </div>
  );
}
