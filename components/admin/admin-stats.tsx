
import "server-only";

import { Users, CalendarDays, Ticket } from "lucide-react";

import { requireAdmin } from "@/lib/auth/require-role";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const stats = [
  {
    label: "Total Registered Users",
    icon: Users,
  },
  {
    label: "Total Events Created",
    icon: CalendarDays,
  },
  {
    label: "Total Tickets Issued",
    icon: Ticket,
  },
] as const;

export async function AdminStats() {
  const { supabase } = await requireAdmin();

  const results = await Promise.all([
    supabase
      .from("profiles")
      .select("*", { count: "exact", head: true }),

    supabase
      .from("events")
      .select("*", { count: "exact", head: true }),

    supabase
      .from("event_registrations")
      .select("*", { count: "exact", head: true }),
  ]);

  return (
    <section
      aria-label="Dashboard statistics"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      {stats.map(({ label, icon: Icon }, index) => {
        const { count, error } = results[index];
        const unavailable = Boolean(error) || count === null;

        if (error) {
          console.error(`Error loading ${label}`, error);
        }

        return (
          <Card key={label}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {label}
              </CardTitle>

              <Icon
                className="h-4 w-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            </CardHeader>

            <CardContent>
              {unavailable ? (
                <p className="text-sm text-muted-foreground">
                  Unable to load
                </p>
              ) : (
                <p className="text-2xl font-bold tabular-nums">
                  {count?.toLocaleString("en-US")}
                </p>
              )}
            </CardContent>
          </Card>
        );
      })}
    </section>
  );
}

export function AdminStatsSkeleton() {
  return (
    <section
      aria-label="Loading dashboard statistics"
      aria-busy="true"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      {stats.map(({ label, icon: Icon }) => (
        <Card key={label}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {label}
            </CardTitle>

            <Icon
              className="h-4 w-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </CardHeader>

          <CardContent>
            <div
              className="h-8 w-20 animate-pulse rounded-md bg-muted motion-reduce:animate-none"
              aria-hidden="true"
            />
            <span className="sr-only">Loading</span>
          </CardContent>
        </Card>
      ))}
    </section>
  );
}
