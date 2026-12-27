import { desc } from "drizzle-orm";
import { getDb } from "@/db";
import { auditLogs } from "@/db/schema";
import { requirePagePermission } from "@/lib/auth";
import { formatDateTimeIST } from "@/lib/timezone";

export const dynamic = "force-dynamic";

export default async function AuditLogsPage() {
  await requirePagePermission("audit:view");
  const db = await getDb();
  const logs = await db
    .select()
    .from(auditLogs)
    .orderBy(desc(auditLogs.createdAt))
    .limit(100);

  return (
    <div className="space-y-6">
      <header className="border-b border-charcoal pb-4">
        <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold">
          Security & Accountability (Immutable Log)
        </p>
        <h1 className="font-serif text-3xl font-semibold text-burgundy mt-1">
          System Audit Logs
        </h1>
      </header>

      <div className="bg-white border border-warmgrey-border overflow-x-auto">
        <table className="editorial-table">
          <thead>
            <tr>
              <th>Timestamp (IST)</th>
              <th>Actor</th>
              <th>Action</th>
              <th>Entity</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="text-xs whitespace-nowrap">{formatDateTimeIST(l.createdAt)}</td>
                <td className="text-xs">{l.actorEmail ?? "Public / System"}</td>
                <td className="font-mono text-xs font-semibold text-burgundy">{l.action}</td>
                <td className="text-xs">
                  {l.entityType}
                  {l.entityId ? ` (${l.entityId.slice(0, 8)})` : ""}
                </td>
                <td className="text-xs font-mono text-warmgrey max-w-xs truncate">
                  {l.afterJson ? JSON.stringify(l.afterJson) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
