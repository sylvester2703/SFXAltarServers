import { and, desc, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { altarServerProfiles, availability, leaveRequests } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { hasAnyRole } from "@/lib/rbac";
import { leaveRequestSchema } from "@/lib/validations";
import { formatZodError } from "@/lib/errors";
import { logAuditEvent } from "@/lib/audit";
import { dispatchNotification } from "@/lib/notifications";

export async function GET() {
  try {
    await ensureDatabaseReady();
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

    const db = await getDb();
    const canViewAll = hasAnyRole(user.roles, ["super_admin", "animator", "parish_priest"]);

    if (canViewAll) {
      const [list, availList] = await Promise.all([
        db
          .select({
            id: leaveRequests.id,
            altarServerId: leaveRequests.altarServerId,
            startDate: leaveRequests.startDate,
            endDate: leaveRequests.endDate,
            reason: leaveRequests.reason,
            status: leaveRequests.status,
            reviewComment: leaveRequests.reviewComment,
            createdAt: leaveRequests.createdAt,
            serverName: altarServerProfiles.fullName,
            serverCode: altarServerProfiles.serverCode,
          })
          .from(leaveRequests)
          .innerJoin(altarServerProfiles, eq(leaveRequests.altarServerId, altarServerProfiles.id))
          .orderBy(desc(leaveRequests.createdAt)),
        db
          .select({
            id: availability.id,
            altarServerId: availability.altarServerId,
            targetDate: availability.targetDate,
            isAvailable: availability.isAvailable,
            notes: availability.notes,
            createdAt: availability.createdAt,
            serverName: altarServerProfiles.fullName,
            serverCode: altarServerProfiles.serverCode,
          })
          .from(availability)
          .innerJoin(altarServerProfiles, eq(availability.altarServerId, altarServerProfiles.id))
          .orderBy(desc(availability.targetDate), desc(availability.createdAt)),
      ]);
      return NextResponse.json({ leaves: list, availabilities: availList });
    }

    const allowedIds = user.roles.includes("parent")
      ? user.linkedChildServerIds
      : user.altarServerId
      ? [user.altarServerId]
      : [];

    if (allowedIds.length === 0) {
      return NextResponse.json({ leaves: [], availabilities: [] });
    }

    const [list, availList] = await Promise.all([
      db
        .select({
          id: leaveRequests.id,
          altarServerId: leaveRequests.altarServerId,
          startDate: leaveRequests.startDate,
          endDate: leaveRequests.endDate,
          reason: leaveRequests.reason,
          status: leaveRequests.status,
          reviewComment: leaveRequests.reviewComment,
          createdAt: leaveRequests.createdAt,
          serverName: altarServerProfiles.fullName,
          serverCode: altarServerProfiles.serverCode,
        })
        .from(leaveRequests)
        .innerJoin(altarServerProfiles, eq(leaveRequests.altarServerId, altarServerProfiles.id))
        .where(inArray(leaveRequests.altarServerId, allowedIds))
        .orderBy(desc(leaveRequests.createdAt)),
      db
        .select({
          id: availability.id,
          altarServerId: availability.altarServerId,
          targetDate: availability.targetDate,
          isAvailable: availability.isAvailable,
          notes: availability.notes,
          createdAt: availability.createdAt,
          serverName: altarServerProfiles.fullName,
          serverCode: altarServerProfiles.serverCode,
        })
        .from(availability)
        .innerJoin(altarServerProfiles, eq(availability.altarServerId, altarServerProfiles.id))
        .where(inArray(availability.altarServerId, allowedIds))
        .orderBy(desc(availability.targetDate), desc(availability.createdAt)),
    ]);

    return NextResponse.json({ leaves: list, availabilities: availList });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

    const body = await req.json();
    const db = await getDb();

    if (body.kind === "availability") {
      const targetServerId = (body.altarServerId as string | undefined) || user.altarServerId || "";
      const targetDate = typeof body.targetDate === "string" ? body.targetDate.trim() : "";
      if (!targetServerId) {
        return NextResponse.json({ error: "Please select an Altar Server." }, { status: 400 });
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
        return NextResponse.json({ error: "Please select a valid availability date." }, { status: 400 });
      }
      const canSubmitFor =
        hasAnyRole(user.roles, ["super_admin", "animator"]) ||
        user.altarServerId === targetServerId ||
        user.linkedChildServerIds.includes(targetServerId);
      if (!canSubmitFor) {
        return NextResponse.json({ error: "You may only update availability for yourself or linked children." }, { status: 403 });
      }
      await db
        .delete(availability)
        .where(and(eq(availability.altarServerId, targetServerId), eq(availability.targetDate, targetDate)));
      await db.insert(availability).values({
        altarServerId: targetServerId,
        targetDate,
        isAvailable: Boolean(body.isAvailable),
        notes: typeof body.notes === "string" && body.notes.trim() ? body.notes.trim() : null,
        submittedBy: user.id,
      });
      return NextResponse.json({ success: true }, { status: 201 });
    }

    const parsed = leaveRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 }
      );
    }

    const canSubmitFor =
      hasAnyRole(user.roles, ["super_admin", "animator"]) ||
      user.altarServerId === parsed.data.altarServerId ||
      user.linkedChildServerIds.includes(parsed.data.altarServerId);

    if (!canSubmitFor) {
      return NextResponse.json({ error: "You may only submit leave for yourself or linked children." }, { status: 403 });
    }

    const [created] = await db
      .insert(leaveRequests)
      .values({
        altarServerId: parsed.data.altarServerId,
        requestedByUserId: user.id,
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate,
        massServiceId: parsed.data.massServiceId ?? null,
        reason: parsed.data.reason,
        supportingNote: parsed.data.supportingNote ?? null,
        status: "pending",
      })
      .returning();

    await logAuditEvent({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "leave.submitted",
      entityType: "leave_request",
      entityId: created?.id,
    });

    return NextResponse.json({ leave: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

    const body = await req.json();
    const { id, status, reviewComment } = body as {
      id: string;
      status: "approved" | "rejected" | "withdrawn";
      reviewComment?: string;
    };

    const db = await getDb();
    const [existing] = await db.select().from(leaveRequests).where(eq(leaveRequests.id, id)).limit(1);
    if (!existing) return NextResponse.json({ error: "Leave request not found." }, { status: 404 });

    if (status === "withdrawn") {
      const canWithdraw =
        existing.requestedByUserId === user.id ||
        user.altarServerId === existing.altarServerId ||
        user.linkedChildServerIds.includes(existing.altarServerId);
      if (!canWithdraw) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    } else {
      if (!hasAnyRole(user.roles, ["super_admin", "animator"])) {
        return NextResponse.json({ error: "Only Animators can approve or reject leave." }, { status: 403 });
      }
    }

    const [updated] = await db
      .update(leaveRequests)
      .set({
        status,
        reviewedBy: status === "withdrawn" ? existing.reviewedBy : user.id,
        reviewComment: reviewComment ?? existing.reviewComment,
        reviewedAt: status === "withdrawn" ? existing.reviewedAt : new Date(),
        updatedAt: new Date(),
      })
      .where(eq(leaveRequests.id, id))
      .returning();

    await dispatchNotification({
      userId: existing.requestedByUserId,
      title: `Leave Request ${status.toUpperCase()}`,
      message: `Your leave request (${existing.startDate} to ${existing.endDate}) was marked ${status}.${reviewComment ? ` Note: ${reviewComment}` : ""}`,
      linkUrl: "/portal/leave",
    });

    await logAuditEvent({
      actorUserId: user.id,
      actorEmail: user.email,
      action: `leave.${status}`,
      entityType: "leave_request",
      entityId: id,
    });

    return NextResponse.json({ leave: updated });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
