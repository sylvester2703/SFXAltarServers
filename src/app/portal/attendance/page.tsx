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
import { syncMassServicesToAttendanceSessions } from "@/lib/attendance-sync";
import { AttendanceManagerClient } from "@/components/AttendanceManagerClient";
import { formatDateIST } from "@/lib/timezone";

export const dynamic = "force-dynamic";

export default async function AttendancePage() {
  const user = (await getCurrentUser())!;
  const db = await getDb();
  const isMarker = hasAnyRole(user.roles, ["super_admin", "animator", "parish_priest", "team_leader"]);
  const canApprove = hasAnyRole(user.roles, ["super_admin", "animator", "parish_priest"]);

  if (isMarker) {
    await syncMassServicesToAttendanceSessions();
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

      {histories.map(({ profile, summary, rows }) => {
        const meetingPracticeRows = rows.filter(
          (r) => r.sessionType === "meeting" || r.sessionType === "practice"
        );
        const meetingPracticeSummary = calculateAttendanceSummary(meetingPracticeRows);
        return (
          <section key={profile.id} className="bg-white border border-warmgrey-border p-6 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-warmgrey-border pb-3">
              <h2 className="font-serif text-2xl font-semibold text-burgundy">
                {profile.fullName}
              </h2>
              <div className="flex flex-wrap gap-4 text-sm font-semibold">
                <span>
                  Overall:{" "}
                  {summary.percentage !== null ? `${summary.percentage}%` : "N/A"} (
                  {summary.attendedCount}/{summary.eligibleSessions})
                </span>
                <span className="text-burgundy">
                  Meetings &amp; Practices:{" "}
                  {meetingPracticeSummary.attendedCount}/{meetingPracticeSummary.eligibleSessions}{" "}
                  attended
                </span>
              </div>
            </div>

            <table className="editorial-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Session</th>
                  <th>Type</th>
                  <th>Attendance</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center text-sm text-warmgrey py-4">
                      No attendance records recorded yet.
                    </td>
                  </tr>
                ) : (
                  rows.map((r) => {
                    const attended =
                      r.status === "present" || r.status === "late";
                    const excused =
                      r.status === "excused" || r.status === "leave_approved";
                    return (
                      <tr key={r.id}>
                        <td className="text-sm whitespace-nowrap">{formatDateIST(r.sessionDate)}</td>
                        <td className="text-sm font-medium">{r.sessionTitle}</td>
                        <td className="text-xs uppercase">{r.sessionType}</td>
                        <td className="text-xs uppercase font-semibold">
                          {attended ? (
                            <span className="text-emerald-800">
                              Attended ({r.status.replace(/_/g, " ")})
                            </span>
                          ) : excused ? (
                            <span className="text-warmgrey">
                              {r.status.replace(/_/g, " ")}
                            </span>
                          ) : (
                            <span className="text-burgundy">
                              Did Not Attend ({r.status.replace(/_/g, " ")})
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </section>
        );
      })}
    </div>
  );
}
