import { getDb } from "@/db";
import { attendanceSessions, massServices } from "@/db/schema";

/**
 * Ensures every created Mass roster in `mass_services` has a linked
 * `attendance_sessions` record so Animators, Admin, and the Parish Priest
 * can mark attendance directly for any scheduled Mass.
 */
export async function syncMassServicesToAttendanceSessions(): Promise<void> {
  const db = await getDb();
  const [services, existingSessions] = await Promise.all([
    db.select().from(massServices),
    db
      .select({ massServiceId: attendanceSessions.massServiceId })
      .from(attendanceSessions),
  ]);

  const linkedIds = new Set(
    existingSessions
      .map((s) => s.massServiceId)
      .filter((id): id is string => Boolean(id))
  );

  const missing = services.filter((svc) => !linkedIds.has(svc.id));
  if (missing.length === 0) return;

  await db.insert(attendanceSessions).values(
    missing.map((svc) => ({
      title: svc.title,
      sessionType: "mass",
      sessionDate: svc.serviceDate,
      massServiceId: svc.id,
      status: "draft",
      qrEnabled: false,
      lateCountsAsPresent: true,
      excludeApprovedLeave: true,
    }))
  );
}
