import { getDb } from "@/db";
import { auditLogs } from "@/db/schema";

export interface AuditInput {
  actorUserId?: string | null;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  beforeJson?: unknown;
  afterJson?: unknown;
  ipAddress?: string | null;
}

export async function logAuditEvent(input: AuditInput): Promise<void> {
  const db = await getDb();
  await db.insert(auditLogs).values({
    actorUserId: input.actorUserId ?? null,
    actorEmail: input.actorEmail ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    beforeJson: input.beforeJson ?? null,
    afterJson: input.afterJson ?? null,
    ipAddress: input.ipAddress ?? null,
  });
}
