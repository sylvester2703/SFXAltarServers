import { desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import {
  altarServerProfiles,
  attendanceRecords,
  attendanceSessions,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { hasAnyRole } from "@/lib/rbac";
import { calculateAttendanceSummary } from "@/lib/attendance";
import { AttendanceManagerClient } from "@/components/AttendanceManagerClient";
import { formatDateIST } from "@/lib/timezone";

export const dynamic = "force-dynamic";

export default async function AttendancePage() {
  const user = (await getCurrentUser())!;
  const db = await getDb();
  const isMarker = hasAnyRole(user.roles, ["super_admin", "animator", "team_leader"]);
  const canApprove = hasAnyRole(user.roles, ["super_admin", "animator"]);

  if (isMarker) {
    const sessions = await db
      .select()
      .from(attendanceSessions)
      .orderBy(desc(attendanceSessions.sessionDate), desc(attendanceSessions.createdAt));

    return (
      <div className="space-y-6">
        <header className="border-b border-charcoal pb-4">
          <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold">
            Attendance Operations
          </p>
          <h1 className="font-serif text-3xl font-semibold text-burgundy mt-1">
            Attendance Management
          </h1>
        </header>
        <AttendanceManagerClient initialSessions={sessions} canApprove={canApprove} />
      </div>
    );
  }

  // Altar server or Parent private attendance view
  const targetIds = user.roles.includes("parent")
    ? user.linkedChildServerIds
    : user.altarServerId
    ? [user.altarServerId]
    : [];

  const profiles =
    targetIds.length > 0
      ? await db
          .select()
          .from(altarServerProfiles)
          .where(inArray(altarServerProfiles.id, targetIds))
      : [];

  const histories = await Promise.all(
    profiles.map(async (p) => {
      const rows = await db
        .select({
          id: attendanceRecords.id,
          status: attendanceRecords.status,
          arrivalTime: attendanceRecords.arrivalTime,
          sessionTitle: attendanceSessions.title,
          sessionDate: attendanceSessions.sessionDate,
          sessionType: attendanceSessions.sessionType,
        })
        .from(attendanceRecords)
        .innerJoin(attendanceSessions, eq(attendanceRecords.sessionId, attendanceSessions.id))
        .where(eq(attendanceRecords.altarServerId, p.id))
        .orderBy(desc(attendanceSessions.sessionDate));

      return {
        profile: p,
        summary: calculateAttendanceSummary(rows),
        rows,
      };
    })
  );

  return (
    <div className="space-y-8">
      <header className="border-b border-charcoal pb-4">
        <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold">
          Private Attendance Record
        </p>
        <h1 className="font-serif text-3xl font-semibold text-burgundy mt-1">
          Attendance Summary
        </h1>
      </header>

      {histories.map(({ profile, summary, rows }) => (
        <section key={profile.id} className="bg-white border border-warmgrey-border p-6 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between border-b border-warmgrey-border pb-3">
            <h2 className="font-serif text-2xl font-semibold text-burgundy">
              {profile.fullName}
            </h2>
            <div className="text-sm font-semibold">
              {summary.percentage !== null ? `${summary.percentage}%` : "N/A"} (
              {summary.attendedCount}/{summary.eligibleSessions} eligible)
            </div>
          </div>

          <table className="editorial-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Session</th>
                <th>Type</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="text-sm">{formatDateIST(r.sessionDate)}</td>
                  <td className="text-sm font-medium">{r.sessionTitle}</td>
                  <td className="text-xs uppercase">{r.sessionType}</td>
                  <td className="text-xs uppercase font-semibold">{r.status.replace(/_/g, " ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
