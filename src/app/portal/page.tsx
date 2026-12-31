import Link from "next/link";
import { desc, eq, inArray, notInArray } from "drizzle-orm";
import { getDb } from "@/db";
import {
  altarServerProfiles,
  announcements,
  attendanceRecords,
  attendanceSessions,
  dutyAssignments,
  dutyRoles,
  leaveRequests,
  massServices,
  registrationApplications,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { hasAnyRole, hasPermission } from "@/lib/rbac";
import { calculateAttendanceSummary } from "@/lib/attendance";
import { formatDateIST, formatTime12h, todayISODateIST } from "@/lib/timezone";

export const dynamic = "force-dynamic";

export default async function PortalDashboardPage() {
  const user = (await getCurrentUser())!;
  const db = await getDb();
  const today = todayISODateIST();

  const isStaff = hasAnyRole(user.roles, ["super_admin", "animator", "parish_priest"]);
  const isParent = user.roles.includes("parent");
  const isServer = Boolean(user.altarServerId);

  const recentAnnouncements = await db
    .select()
    .from(announcements)
    .where(eq(announcements.status, "published"))
    .orderBy(desc(announcements.isPinned), desc(announcements.createdAt))
    .limit(5);

  if (isStaff) {
    const [pendingRegs, pendingLeaves, draftSessions, upcomingServices, activeServers] =
      await Promise.all([
        db
          .select()
          .from(registrationApplications)
          .where(eq(registrationApplications.status, "pending")),
        db.select().from(leaveRequests).where(eq(leaveRequests.status, "pending")),
        db.select().from(attendanceSessions).where(eq(attendanceSessions.status, "draft")),
        db
          .select()
          .from(massServices)
          .orderBy(massServices.serviceDate, massServices.massTime)
          .limit(6),
        db
          .select({ id: altarServerProfiles.id })
          .from(altarServerProfiles)
          .where(notInArray(altarServerProfiles.status, ["archived", "former"])),
      ]);

    const unconfirmed = await db
      .select({ id: dutyAssignments.id })
      .from(dutyAssignments)
      .where(eq(dutyAssignments.status, "assigned"));

    return (
      <div className="space-y-8">
        <header className="border-b border-charcoal pb-4">
          <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold">
            SFX ALTAR SERVERS Operations · {formatDateIST(today)}
          </p>
          <h1 className="font-serif text-3xl font-semibold text-burgundy mt-1">
            Animator & Parish Administration Workspace
          </h1>
        </header>

        {/* Compact operational summary row */}
        <section className="grid grid-cols-2 sm:grid-cols-4 border border-warmgrey-border bg-white divide-y sm:divide-y-0 sm:divide-x divide-warmgrey-border">
          <div className="p-4">
            <div className="text-xs uppercase tracking-wider text-warmgrey">Active Servers</div>
            <div className="font-serif text-2xl font-semibold text-charcoal mt-1">
              {activeServers.length}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs uppercase tracking-wider text-warmgrey">Pending Leave</div>
            <div className="font-serif text-2xl font-semibold text-burgundy mt-1">
              {pendingLeaves.length}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs uppercase tracking-wider text-warmgrey">Pending Registrations</div>
            <div className="font-serif text-2xl font-semibold text-burgundy mt-1">
              {pendingRegs.length}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs uppercase tracking-wider text-warmgrey">Draft Attendance</div>
            <div className="font-serif text-2xl font-semibold text-charcoal mt-1">
              {draftSessions.length}
            </div>
          </div>
        </section>

        {/* Quick operational actions */}
        <section className="flex flex-wrap gap-3">
          <Link
            href="/portal/attendance"
            className="bg-burgundy text-white px-4 py-2 text-xs font-semibold uppercase tracking-wider hover:bg-burgundy-dark"
          >
            {hasPermission(user.roles, "attendance:mark") ? "Mark Attendance" : "View Attendance"}
          </Link>
          <Link
            href="/portal/schedules"
            className="border border-burgundy text-burgundy px-4 py-2 text-xs font-semibold uppercase tracking-wider hover:bg-burgundy-muted"
          >
            {hasPermission(user.roles, "schedules:manage") ? "Manage Mass Roster" : "View Mass Roster"}
          </Link>
          {hasPermission(user.roles, "registrations:review") && (
            <Link
              href="/portal/registrations"
              className="border border-warmgrey-border bg-white text-charcoal px-4 py-2 text-xs font-semibold uppercase tracking-wider hover:border-burgundy"
            >
              Review Registrations ({pendingRegs.length})
            </Link>
          )}
          {hasPermission(user.roles, "reports:generate") && (
            <Link
              href="/portal/reports"
              className="border border-warmgrey-border bg-white text-charcoal px-4 py-2 text-xs font-semibold uppercase tracking-wider hover:border-burgundy"
            >
              Generate Reports
            </Link>
          )}
          <Link
            href="/portal/rally"
            className="border border-warmgrey-border bg-white text-charcoal px-4 py-2 text-xs font-semibold uppercase tracking-wider hover:border-burgundy"
          >
            Annual Rally
          </Link>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <section className="bg-white border border-warmgrey-border p-5">
            <div className="flex items-baseline justify-between border-b border-warmgrey-border pb-2 mb-4">
              <h2 className="font-serif text-xl font-semibold text-charcoal">
                Upcoming Mass Services
              </h2>
              <span className="text-xs text-warmgrey">
                {unconfirmed.length} unconfirmed duties
              </span>
            </div>
            {upcomingServices.length === 0 ? (
              <p className="text-sm text-warmgrey">No Mass services scheduled.</p>
            ) : (
              <table className="editorial-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Service</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {upcomingServices.map((s) => (
                    <tr key={s.id}>
                      <td className="text-xs whitespace-nowrap">
                        {formatDateIST(s.serviceDate)} · {formatTime12h(s.massTime)}
                      </td>
                      <td className="text-sm font-medium">{s.title}</td>
                      <td className="text-xs uppercase">{s.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="bg-white border border-warmgrey-border p-5">
            <h2 className="font-serif text-xl font-semibold text-charcoal border-b border-warmgrey-border pb-2 mb-4">
              Recent Notices
            </h2>
            <ul className="divide-y divide-warmgrey-border">
              {recentAnnouncements.map((a) => (
                <li key={a.id} className="py-2.5">
                  <div className="text-xs text-burgundy font-semibold uppercase">
                    {a.category} · {a.targetAudience}
                  </div>
                  <div className="text-sm font-medium text-charcoal">{a.title}</div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    );
  }

  if (isParent) {
    const children =
      user.linkedChildServerIds.length > 0
        ? await db
            .select()
            .from(altarServerProfiles)
            .where(inArray(altarServerProfiles.id, user.linkedChildServerIds))
        : [];

    const childSummaries = await Promise.all(
      children.map(async (child) => {
        const recs = await db
          .select()
          .from(attendanceRecords)
          .where(eq(attendanceRecords.altarServerId, child.id));
        const duties = await db
          .select({
            id: dutyAssignments.id,
            status: dutyAssignments.status,
            serviceDate: massServices.serviceDate,
            massTime: massServices.massTime,
            reportingTime: massServices.reportingTime,
            title: massServices.title,
            roleName: dutyRoles.name,
          })
          .from(dutyAssignments)
          .innerJoin(massServices, eq(dutyAssignments.massServiceId, massServices.id))
          .innerJoin(dutyRoles, eq(dutyAssignments.dutyRoleId, dutyRoles.id))
          .where(eq(dutyAssignments.altarServerId, child.id))
          .orderBy(massServices.serviceDate);

        return {
          child,
          attendance: calculateAttendanceSummary(recs),
          duties,
        };
      })
    );

    return (
      <div className="space-y-8">
        <header className="border-b border-charcoal pb-4">
          <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold">
            Parent / Guardian Portal
          </p>
          <h1 className="font-serif text-3xl font-semibold text-burgundy mt-1">
            Welcome, {user.fullName}
          </h1>
        </header>

        {childSummaries.length === 0 ? (
          <p className="text-sm text-warmgrey bg-white border border-warmgrey-border p-6">
            No altar server profiles are currently linked to your parent account. Please contact
            an Animator.
          </p>
        ) : (
          <div className="space-y-6">
            {childSummaries.map(({ child, attendance, duties }) => (
              <section key={child.id} className="bg-white border border-warmgrey-border p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-warmgrey-border pb-3 mb-4">
                  <div>
                    <h2 className="font-serif text-2xl font-semibold text-burgundy">
                      {child.fullName}
                    </h2>
                    <p className="text-xs text-warmgrey">
                      ID: {child.serverCode} · Status: {child.status}
                    </p>
                  </div>
                  <div className="text-sm">
                    <span className="text-warmgrey">Attendance:</span>{" "}
                    <span className="font-semibold text-charcoal">
                      {attendance.percentage !== null ? `${attendance.percentage}%` : "N/A"}
                    </span>{" "}
                    <span className="text-xs text-warmgrey">
                      ({attendance.attendedCount}/{attendance.eligibleSessions} sessions)
                    </span>
                  </div>
                </div>

                <h3 className="text-xs font-semibold uppercase tracking-wider text-warmgrey mb-2">
                  Assigned Mass Duties
                </h3>
                {duties.length === 0 ? (
                  <p className="text-sm text-warmgrey">No upcoming Mass duties assigned.</p>
                ) : (
                  <table className="editorial-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Mass</th>
                        <th>Report Time</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {duties.map((d) => (
                        <tr key={d.id}>
                          <td className="text-sm">{formatDateIST(d.serviceDate)}</td>
                          <td className="text-sm font-medium">{d.title}</td>
                          <td className="text-sm">{formatTime12h(d.reportingTime)}</td>
                          <td className="text-xs uppercase">{d.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Altar Server / Team Leader Dashboard
  const myRecords = isServer
    ? await db
        .select()
        .from(attendanceRecords)
        .where(eq(attendanceRecords.altarServerId, user.altarServerId!))
    : [];
  const mySummary = calculateAttendanceSummary(myRecords);

  const myDuties = isServer
    ? await db
        .select({
          id: dutyAssignments.id,
          status: dutyAssignments.status,
          serviceDate: massServices.serviceDate,
          massTime: massServices.massTime,
          reportingTime: massServices.reportingTime,
          title: massServices.title,
          venue: massServices.venue,
          roleName: dutyRoles.name,
        })
        .from(dutyAssignments)
        .innerJoin(massServices, eq(dutyAssignments.massServiceId, massServices.id))
        .innerJoin(dutyRoles, eq(dutyAssignments.dutyRoleId, dutyRoles.id))
        .where(eq(dutyAssignments.altarServerId, user.altarServerId!))
        .orderBy(massServices.serviceDate)
    : [];

  return (
    <div className="space-y-8">
      <header className="border-b border-charcoal pb-4">
        <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold">
          Altar Server Workspace
        </p>
        <h1 className="font-serif text-3xl font-semibold text-burgundy mt-1">
          Welcome, {user.fullName}
        </h1>
      </header>

      <section className="grid grid-cols-1 sm:grid-cols-3 border border-warmgrey-border bg-white divide-y sm:divide-y-0 sm:divide-x divide-warmgrey-border">
        <div className="p-4">
          <div className="text-xs uppercase tracking-wider text-warmgrey">Personal Attendance</div>
          <div className="font-serif text-2xl font-semibold text-burgundy mt-1">
            {mySummary.percentage !== null ? `${mySummary.percentage}%` : "N/A"}
          </div>
          <div className="text-xs text-warmgrey mt-0.5">
            {mySummary.attendedCount} of {mySummary.eligibleSessions} eligible sessions
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs uppercase tracking-wider text-warmgrey">Upcoming Duties</div>
          <div className="font-serif text-2xl font-semibold text-charcoal mt-1">
            {myDuties.length}
          </div>
        </div>
        <div className="p-4 flex items-center justify-between">
          <div>
            <div className="text-xs uppercase tracking-wider text-warmgrey">Quick Actions</div>
            <div className="mt-1 flex flex-wrap gap-3 text-xs font-semibold text-burgundy">
              <Link href="/portal/leave" className="hover:underline">
                Submit Availability &amp; Leave
              </Link>
              <Link href="/portal/formation" className="hover:underline">
                Formation
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white border border-warmgrey-border p-5">
        <h2 className="font-serif text-xl font-semibold text-charcoal border-b border-warmgrey-border pb-2 mb-4">
          My Assigned Mass Duties
        </h2>
        {myDuties.length === 0 ? (
          <p className="text-sm text-warmgrey">No upcoming duties assigned yet.</p>
        ) : (
          <table className="editorial-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Service</th>
                <th>Reporting Time</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {myDuties.map((d) => (
                <tr key={d.id}>
                  <td className="text-sm">{formatDateIST(d.serviceDate)}</td>
                  <td className="text-sm font-medium">{d.title}</td>
                  <td className="text-sm">{formatTime12h(d.reportingTime)}</td>
                  <td className="text-xs uppercase">{d.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
