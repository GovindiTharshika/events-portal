import { requireAdmin } from "@/lib/auth/require-role";
import { timeOf } from "@/lib/event-display";

type AuditRow = {
  admin_id?: string;
  action_description?: string;
  created_at?: string;
};

function formatDetailKey(key: string) {
  return key
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/^./, (c) => c.toUpperCase());
}

function formatDetailValue(value: unknown): string {
  if (value === null || value === undefined) {
    return "-";
  }

  if (typeof value === "string") {
    return value;
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  try {
    return JSON.stringify(value);
  } catch {
    return "[unserializable]";
  }
}

const dayFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** "18 Dec 2026 · 2:00 pm" (no commas, which sit wide in tabular figures). */
function formatDateTime(iso: string | undefined) {
  if (!iso) return "-";
  return `${dayFmt.format(new Date(iso))} · ${timeOf(iso)}`;
}

function parseActionDescription(raw: string | undefined) {
  if (!raw) {
    return {
      action: "UNKNOWN",
      targetType: "-",
      targetId: "-",
      details: null as Record<string, unknown> | null,
    };
  }

  try {
    const parsed = JSON.parse(raw) as {
      action?: string;
      targetType?: string;
      targetId?: string | null;
      details?: unknown;
    };

    return {
      action: parsed.action ?? "UNKNOWN",
      targetType: parsed.targetType ?? "-",
      targetId: parsed.targetId ?? "-",
      details:
        parsed.details &&
        typeof parsed.details === "object" &&
        Object.keys(parsed.details as object).length > 0
          ? (parsed.details as Record<string, unknown>)
          : null,
    };
  } catch {
    return {
      action: "LEGACY",
      targetType: "-",
      targetId: "-",
      details: { message: raw } as Record<string, unknown>,
    };
  }
}

export default async function AuditLogsPage() {
  const { supabase } = await requireAdmin();

  let query = await supabase
    .from("audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  if (query.error) {
    query = await supabase.from("audit_logs").select("*").limit(100);
  }

  const rows = (query.data ?? []) as AuditRow[];

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div>
          <p className="eyebrow">Admin</p>
          <h1 className="t-xl">Audit log</h1>
        </div>
        <p className="max-w-[40ch] text-sm text-mut">
          Every admin and scanner action, newest first. Showing the latest 100.
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="border-t border-hair pt-10">
          <p className="t-l">No activity yet</p>
          <p className="mt-3 text-sm text-mut">
            Admin and scanner actions will appear here.
          </p>
        </div>
      ) : (
        <ul className="enter border-t border-hair">
          {rows.map((row, index) => {
            const parsed = parseActionDescription(row.action_description);
            return (
              <li
                key={`${row.admin_id ?? "unknown"}-${index}`}
                className="grid grid-cols-[6px_minmax(0,1fr)] gap-x-4 gap-y-1.5 border-b border-hair py-5 sm:grid-cols-[6px_minmax(0,1fr)_auto] sm:gap-x-6"
              >
                <span
                  aria-hidden="true"
                  className={`mt-[7px] h-1.5 w-1.5 rounded-full ${actionColor(parsed.action)}`}
                />
                <div className="flex min-w-0 flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <span className="tag text-ink">{parsed.action}</span>
                    <span className="min-w-0 break-all text-sm text-mut">
                      {parsed.targetType}
                      {parsed.targetId !== "-" ? ` · ${parsed.targetId}` : ""}
                    </span>
                  </div>
                  {parsed.details && (
                    <dl className="grid gap-x-8 gap-y-1 text-[13px] sm:grid-cols-2">
                      {Object.entries(parsed.details).map(([key, value]) => (
                        <div key={key} className="flex min-w-0 gap-2">
                          <dt className="shrink-0 text-mut">{formatDetailKey(key)}</dt>
                          <dd className="min-w-0 break-all">{formatDetailValue(value)}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  <span className="truncate text-xs text-faint">
                    By {row.admin_id ?? "unknown"}
                  </span>
                </div>
                <span className="tabular col-start-2 text-xs text-mut sm:col-start-3 sm:row-start-1 sm:text-sm">
                  {formatDateTime(row.created_at)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function actionColor(action: string) {
  if (/FAIL|DELETE|ERROR/.test(action)) return "bg-full";
  if (/REJECT|DUPLICATE/.test(action)) return "bg-low";
  if (/SUCCESS|CHECK_IN/.test(action)) return "bg-ok";
  return "bg-ind";
}
