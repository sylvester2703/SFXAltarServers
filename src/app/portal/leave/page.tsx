import { asc, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { altarServerProfiles, availability, leaveRequests } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { hasAnyRole } from "@/lib/rbac";
import { LeaveManagerClient } from "@/components/LeaveManagerClient";

export const dynamic = "force-dynamic";

export default async function LeavePage() {
  const user = (await getCurrentUser())!;
  const db = await getDb();
  const isReviewer = hasAnyRole(user.roles, ["super_admin", "animator"]);
  const canViewAll = hasAnyRole(user.roles, ["super_admin", "animator", "parish_priest"]);

  const eligibleIds = isReviewer
    ? null
    : Array.from(
        new Set([
          ...(user.altarServerId ? [user.altarServerId] : []),
          ...user.linkedChildServerIds,
        ])
      );

  const eligibleServers = isReviewer
    ? await db
        .select({
          id: altarServerProfiles.id,
          fullName: altarServerProfiles.fullName,
          serverCode: altarServerProfiles.serverCode,
        })
        .from(altarServerProfiles)
        .orderBy(asc(altarServerProfiles.serverCode))
    : eligibleIds && eligibleIds.length > 0
    ? await db
        .select({
          id: altarServerProfiles.id,
          fullName: altarServerProfiles.fullName,
          serverCode: altarServerProfiles.serverCode,
        })
        .from(altarServerProfiles)
        .where(inArray(altarServerProfiles.id, eligibleIds))
    : [];

  const baseQuery = db
    .select({
      id: leaveRequests.id,
      altarServerId: leaveRequests.altarServerId,
      startDate: leaveRequests.startDate,
      endDate: leaveRequests.endDate,
      reason: leaveRequests.reason,
      status: leaveRequests.status,
      reviewComment: leaveRequests.reviewComment,
      serverName: altarServerProfiles.fullName,
      serverCode: altarServerProfiles.serverCode,
    })
    .from(leaveRequests)
    .innerJoin(altarServerProfiles, eq(leaveRequests.altarServerId, altarServerProfiles.id));

  const availBaseQuery = db
    .select({
      id: availability.id,
      altarServerId: availability.altarServerId,
      targetDate: availability.targetDate,
      isAvailable: availability.isAvailable,
      notes: availability.notes,
      serverName: altarServerProfiles.fullName,
      serverCode: altarServerProfiles.serverCode,
    })
    .from(availability)
    .innerJoin(altarServerProfiles, eq(availability.altarServerId, altarServerProfiles.id));

  const [leaves, availabilities] = await Promise.all([
    canViewAll
      ? baseQuery.orderBy(desc(leaveRequests.createdAt))
      : eligibleIds && eligibleIds.length > 0
      ? baseQuery
          .where(inArray(leaveRequests.altarServerId, eligibleIds))
          .orderBy(desc(leaveRequests.createdAt))
      : Promise.resolve([]),
    canViewAll
      ? availBaseQuery.orderBy(desc(availability.targetDate), desc(availability.createdAt))
      : eligibleIds && eligibleIds.length > 0
      ? availBaseQuery
          .where(inArray(availability.altarServerId, eligibleIds))
          .orderBy(desc(availability.targetDate), desc(availability.createdAt))
      : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      <header className="border-b border-charcoal pb-4">
        <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold">
          Scheduling & Absence
        </p>
        <h1 className="font-serif text-3xl font-semibold text-burgundy mt-1">
          Leave & Availability Management
        </h1>
      </header>

      <LeaveManagerClient
        initialLeaves={leaves}
        initialAvailabilities={availabilities}
        eligibleServers={eligibleServers}
        isReviewer={isReviewer}
        canViewAll={canViewAll}
      />
    </div>
  );
}
