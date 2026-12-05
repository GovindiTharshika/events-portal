import { createClient } from "@/lib/supabase/server";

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

function formatDateTime(iso: string | undefined) {
  if (!iso) return "-";

  return new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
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
  const supabase = await createClient();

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
      <div className="enter flex flex-col gap-1.5">
        <h1 className="text-[32px] font-extrabold tracking-[-0.04em] text-brand-ink md:text-[36px]">
          Audit logs
        </h1>
        <p className="text-[15px] text-muted-foreground">
          Every admin and scanner action, newest first. Showing the latest 100.
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-[20px] bg-white px-6 py-16 text-center">
          <p className="text-xl font-bold text-brand-ink">No activity yet</p>
          <p className="mt-1 text-[15px] text-muted-foreground">Admin and scanner actions will appear here.</p>
        </div>
      ) : (
        <ul className="overflow-hidden rounded-[20px] bg-white">
          {rows.map((row, index) => {
            const parsed = parseActionDescription(row.action_description);
            return (
              <li
                key={`${row.admin_id ?? "unknown"}-${index}`}
                className="flex flex-wrap items-start gap-x-5 gap-y-2 border-b border-line px-5 py-4 transition-colors last:border-b-0 hover:bg-[#FAFAFB]"
              >
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: actionColor(parsed.action) }}
                />
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-brand-ink">
                      {parsed.action}
                    </code>
                    <span className="text-sm text-muted-foreground">
                      {parsed.targetType}
                      {parsed.targetId !== "-" ? ` · ${parsed.targetId}` : ""}
                    </span>
                  </div>
                  {parsed.details && (
                    <dl className="grid gap-x-6 gap-y-1 text-[13px] sm:grid-cols-2">
                      {Object.entries(parsed.details).map(([key, value]) => (
                        <div key={key} className="flex min-w-0 gap-2">
                          <dt className="shrink-0 font-semibold text-[#3B3F52]">{formatDetailKey(key)}</dt>
                          <dd className="min-w-0 break-all text-muted-foreground">{formatDetailValue(value)}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  <span className="truncate text-xs text-subtle">By {row.admin_id ?? "unknown"}</span>
                </div>
                <span className="tabular shrink-0 text-sm text-muted-foreground">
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
  if (/FAIL|DELETE|ERROR/.test(action)) return "#B42318";
  if (/REJECT|DUPLICATE/.test(action)) return "#FF6600";
  if (/SUCCESS|CHECK_IN/.test(action)) return "#15803D";
  return "#253171";
}
