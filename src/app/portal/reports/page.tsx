import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  altarServerProfiles,
  attendanceRecords,
  attendanceSessions,
  dutyAssignments,
  leaveRequests,
  registrationApplications,
  websiteSettings,
} from "@/db/schema";
import { requirePagePermission } from "@/lib/auth";
import { calculateAttendanceSummary, countConsecutiveAbsences } from "@/lib/attendance";
import { ReportsClient } from "@/components/ReportsClient";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  await requirePagePermission("reports:generate");
  const db = await getDb();

  const [settings] = await db.select().from(websiteSettings).where(eq(websiteSettings.id, 1)).limit(1);
  const rules = {
    lateCountsAsPresent: settings?.attendanceLateCountsPresent ?? true,
    excludeApprovedLeave: settings?.attendanceExcludeLeave ?? true,
  };

  const [servers, sessions, records, assignments, leaves, registrations] = await Promise.all([
    db.select().from(altarServerProfiles).orderBy(asc(altarServerProfiles.serverCode)),
    db.select().from(attendanceSessions).orderBy(desc(attendanceSessions.sessionDate)),
    db.select().from(attendanceRecords),
    db.select().from(dutyAssignments),
    db.select().from(leaveRequests),
    db.select().from(registrationApplications),
  ]);

  const sessionDateMap = new Map(sessions.map((s) => [s.id, s.sessionDate]));

  const rows = servers
    .filter((s) => s.status !== "archived")
    .map((s) => {
      const sRecords = records
        .filter((r) => r.altarServerId === s.id)
        .sort((a, b) =>
          (sessionDateMap.get(b.sessionId) ?? "").localeCompare(
            sessionDateMap.get(a.sessionId) ?? ""
          )
        );
      const summary = calculateAttendanceSummary(sRecords, rules);
      return {
        serverCode: s.serverCode,
        fullName: s.fullName,
        status: s.status,
        seniorityLevel: s.seniorityLevel,
        eligibleSessions: summary.eligibleSessions,
        attendedCount: summary.attendedCount,
        absentCount: summary.absentCount,
        percentage: summary.percentage,
        consecutiveAbsences: countConsecutiveAbsences(sRecords),
        dutyCount: assignments.filter((a) => a.altarServerId === s.id).length,
      };
    });

  const overview = {
    parishName: settings?.parishName ?? "St. Francis Xavier Church, Chinchwad",
    totalActiveServers: servers.filter((s) => s.status === "active").length,
    totalRegistrations: registrations.length,
    pendingLeaves: leaves.filter((l) => l.status === "pending").length,
    totalSessionsInRange: sessions.length,
    rules,
  };

  return (
    <div className="space-y-6">
      <header className="border-b border-charcoal pb-4">
        <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold">
          Ministry Analytics & Exports (Confidential)
        </p>
        <h1 className="font-serif text-3xl font-semibold text-burgundy mt-1">
          Reports & Annual Summaries
        </h1>
      </header>

      <ReportsClient initialOverview={overview} initialRows={rows} />
    </div>
  );
}
