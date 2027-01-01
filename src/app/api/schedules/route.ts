import { asc, desc, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { formatZodError } from "@/lib/errors";
import { getDb } from "@/db";
import {
  altarServerProfiles,
  attendanceRecords,
  availability,
  dutyAssignments,
  dutyRoles,
  guardianLinks,
  leaveRequests,
  massServices,
  parentProfiles,
} from "@/db/schema";
import { getCurrentUser, requirePermission } from "@/lib/auth";
import { hasAnyRole } from "@/lib/rbac";
import { calculateAttendanceSummary } from "@/lib/attendance";
import {
  detectScheduleConflicts,
  recommendFairAssignments,
  type SeniorityLevel,
} from "@/lib/scheduling";
import { massServiceSchema } from "@/lib/validations";
import { logAuditEvent } from "@/lib/audit";
import { dispatchNotification, sendDirectNoReplyEmail } from "@/lib/notifications";
import { formatTime12h } from "@/lib/timezone";

export async function GET(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

    const db = await getDb();
    const url = new URL(req.url);
    const serviceId = url.searchParams.get("serviceId");
    const recommendRoleId = url.searchParams.get("recommendRoleId");

    const [services, rolesList] = await Promise.all([
      db.select().from(massServices).orderBy(desc(massServices.serviceDate), asc(massServices.massTime)),
      db.select().from(dutyRoles).where(eq(dutyRoles.isActive, true)).orderBy(asc(dutyRoles.displayOrder)),
    ]);

    if (!serviceId) {
      return NextResponse.json({ services, dutyRoles: rolesList });
    }

    const [service] = await db
      .select()
      .from(massServices)
      .where(eq(massServices.id, serviceId))
      .limit(1);

    if (!service) {
      return NextResponse.json({ error: "Mass service not found." }, { status: 404 });
    }

    const [assignments, servers, leaves, avails, allSameDayServices] = await Promise.all([
      db
        .select({
          id: dutyAssignments.id,
          dutyRoleId: dutyAssignments.dutyRoleId,
          altarServerId: dutyAssignments.altarServerId,
          status: dutyAssignments.status,
          assignmentReason: dutyAssignments.assignmentReason,
          roleName: dutyRoles.name,
          roleMinSeniority: dutyRoles.minSeniority,
          serverName: altarServerProfiles.fullName,
          serverCode: altarServerProfiles.serverCode,
          serverStatus: altarServerProfiles.status,
          serverSeniority: altarServerProfiles.seniorityLevel,
        })
        .from(dutyAssignments)
        .innerJoin(dutyRoles, eq(dutyAssignments.dutyRoleId, dutyRoles.id))
        .innerJoin(altarServerProfiles, eq(dutyAssignments.altarServerId, altarServerProfiles.id))
        .where(eq(dutyAssignments.massServiceId, serviceId)),
      db.select().from(altarServerProfiles).orderBy(asc(altarServerProfiles.serverCode)),
      db.select().from(leaveRequests).where(eq(leaveRequests.status, "approved")),
      db.select().from(availability).where(eq(availability.targetDate, service.serviceDate)),
      db.select().from(massServices).where(eq(massServices.serviceDate, service.serviceDate)),
    ]);

    const otherSameDayServiceIds = allSameDayServices
      .filter((s) => s.id !== service.id)
      .map((s) => s.id);
    const otherServiceMap = new Map(allSameDayServices.map((s) => [s.id, s]));

    const allAssignments = await db.select().from(dutyAssignments);
    const sameDayOtherAssignments = allAssignments
      .filter((a) => otherSameDayServiceIds.includes(a.massServiceId))
      .map((a) => {
        const svc = otherServiceMap.get(a.massServiceId);
        return {
          altarServerId: a.altarServerId,
          massTime: svc?.massTime ?? "00:00",
          serviceTitle: svc?.title ?? "Other Mass",
        };
      });

    const approvedLeaveIds = new Set(
      leaves
        .filter((l) => l.startDate <= service.serviceDate && l.endDate >= service.serviceDate)
        .map((l) => l.altarServerId)
    );
    const unavailableIds = new Set(
      avails.filter((a) => !a.isAvailable).map((a) => a.altarServerId)
    );

    const conflicts = detectScheduleConflicts({
      serviceDate: service.serviceDate,
      massTime: service.massTime,
      assignments: assignments.map((a) => ({
        altarServerId: a.altarServerId,
        serverName: a.serverName,
        serverStatus: a.serverStatus,
        serverSeniority: a.serverSeniority as SeniorityLevel,
        dutyRoleName: a.roleName,
        roleMinSeniority: a.roleMinSeniority as SeniorityLevel,
      })),
      sameDayOtherAssignments,
      approvedLeaveServerIds: approvedLeaveIds,
      unavailableServerIds: unavailableIds,
    });

    let recommendations = null;
    if (recommendRoleId && hasAnyRole(user.roles, ["super_admin", "animator"])) {
      const targetRole = rolesList.find((r) => r.id === recommendRoleId);
      if (targetRole) {
        const allAtt = await db.select().from(attendanceRecords);
        const assignedHere = new Set(assignments.map((a) => a.altarServerId));
        const otherAssigned = new Set(sameDayOtherAssignments.map((a) => a.altarServerId));

        const candidates = servers.map((s) => {
          const sRecs = allAtt.filter((r) => r.altarServerId === s.id);
          const summary = calculateAttendanceSummary(sRecs);
          const recentCount = allAssignments.filter((a) => a.altarServerId === s.id).length;
          return {
            id: s.id,
            fullName: s.fullName,
            serverCode: s.serverCode,
            status: s.status,
            seniorityLevel: s.seniorityLevel as SeniorityLevel,
            attendancePercentage: summary.percentage,
            recentAssignmentCount: recentCount,
            isOnApprovedLeave: approvedLeaveIds.has(s.id),
            isMarkedUnavailable: unavailableIds.has(s.id),
            alreadyAssignedInService: assignedHere.has(s.id),
            hasOverlappingMass: otherAssigned.has(s.id),
          };
        });

        recommendations = recommendFairAssignments({
          candidates,
          roleMinSeniority: targetRole.minSeniority as SeniorityLevel,
        });
      }
    }

    const isManager = hasAnyRole(user.roles, ["super_admin", "animator"]);
    const sanitizedAssignments = isManager
      ? assignments
      : assignments.map((a) => ({
          ...a,
          roleName: "Assigned",
        }));

    return NextResponse.json({
      service,
      assignments: sanitizedAssignments,
      dutyRoles: rolesList,
      servers: servers.filter((s) => s.status === "active" || s.status === "under_training"),
      conflicts,
      recommendations,
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const actor = await requirePermission("schedules:manage");
    const body = await req.json();
    const parsed = massServiceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 }
      );
    }

    const db = await getDb();
    const archiveYear = Number(parsed.data.serviceDate.slice(0, 4)) || new Date().getFullYear();

    const [created] = await db
      .insert(massServices)
      .values({
        ...parsed.data,
        status: "draft",
        archiveYear,
        createdBy: actor.id,
      })
      .returning();

    await logAuditEvent({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "schedule.service_created",
      entityType: "mass_service",
      entityId: created?.id,
      afterJson: { title: parsed.data.title, serviceDate: parsed.data.serviceDate },
    });

    return NextResponse.json({ service: created }, { status: 201 });
  } catch (err) {
    const status = (err as { status?: number }).status ?? 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}

export async function PATCH(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

    const body = await req.json();
    const db = await getDb();

    // Altar server duty acknowledgement or replacement request
    if (body.action === "acknowledge" || body.action === "request_replacement") {
      const assignmentId = body.assignmentId as string;
      const [assignment] = await db
        .select()
        .from(dutyAssignments)
        .where(eq(dutyAssignments.id, assignmentId))
        .limit(1);
      if (!assignment) {
        return NextResponse.json({ error: "Assignment not found." }, { status: 404 });
      }
      if (
        assignment.altarServerId !== user.altarServerId &&
        !hasAnyRole(user.roles, ["super_admin", "animator"])
      ) {
        return NextResponse.json({ error: "Forbidden." }, { status: 403 });
      }

      const nextStatus = body.action === "acknowledge" ? "acknowledged" : "replacement_requested";
      await db
        .update(dutyAssignments)
        .set({
          status: nextStatus,
          acknowledgedAt: body.action === "acknowledge" ? new Date() : null,
          notes: body.notes ?? assignment.notes,
          updatedAt: new Date(),
        })
        .where(eq(dutyAssignments.id, assignmentId));

      return NextResponse.json({ success: true, status: nextStatus });
    }

    // Animator actions: assign duty, remove duty, publish/archive schedule
    if (!hasAnyRole(user.roles, ["super_admin", "animator", "parish_priest"])) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    if (body.action === "assign") {
      const { massServiceId, dutyRoleId, altarServerId, assignmentReason } = body;
      const [inserted] = await db
        .insert(dutyAssignments)
        .values({
          massServiceId,
          dutyRoleId,
          altarServerId,
          assignedBy: user.id,
          assignmentReason: assignmentReason ?? "Assigned by Animator",
          status: "assigned",
        })
        .returning();

      const [srv] = await db
        .select()
        .from(altarServerProfiles)
        .where(eq(altarServerProfiles.id, altarServerId))
        .limit(1);
      const [svc] = await db
        .select()
        .from(massServices)
        .where(eq(massServices.id, massServiceId))
        .limit(1);

      const [y, m, d] = svc?.serviceDate.split("-") ?? [];
      const formattedDate = d && m && y ? `${d}/${m}/${y}` : svc?.serviceDate;
      const title = svc
        ? `Mass Serving Schedule — ${svc.title} (${formattedDate})`
        : "New Mass Serving Schedule";
      const msgBody = svc
        ? `${srv?.fullName ?? "Your child"} has been assigned to serve at ${svc.title} on ${formattedDate} at ${formatTime12h(svc.massTime)} (Reporting time: ${formatTime12h(svc.reportingTime)}). Please sign in to the SFX ALTAR SERVERS portal to view details.`
        : "You have been assigned to a Mass service. Please review and acknowledge in the portal.";

      if (srv?.userId) {
        await dispatchNotification({
          userId: srv.userId,
          title,
          message: msgBody,
          linkUrl: "/portal/schedules",
        });
      }

      // Also notify linked parent(s) / guardian(s) by email & in-app
      const parentLinks = await db
        .select({ parentUserId: parentProfiles.userId })
        .from(guardianLinks)
        .innerJoin(parentProfiles, eq(guardianLinks.parentProfileId, parentProfiles.id))
        .where(eq(guardianLinks.altarServerId, altarServerId));

      for (const link of parentLinks) {
        if (link.parentUserId && link.parentUserId !== srv?.userId) {
          await dispatchNotification({
            userId: link.parentUserId,
            title,
            message: msgBody,
            linkUrl: "/portal/schedules",
          });
        }
      }

      await logAuditEvent({
        actorUserId: user.id,
        actorEmail: user.email,
        action: "schedule.duty_assigned",
        entityType: "duty_assignment",
        entityId: inserted?.id,
        afterJson: { massServiceId, dutyRoleId, altarServerId },
      });

      return NextResponse.json({ assignment: inserted });
    }

    if (body.action === "notify_assigned") {
      const [svc] = await db
        .select()
        .from(massServices)
        .where(eq(massServices.id, body.massServiceId))
        .limit(1);
      if (!svc) return NextResponse.json({ error: "Mass service not found." }, { status: 404 });

      const assignedRows = await db
        .select({
          altarServerId: dutyAssignments.altarServerId,
          fullName: altarServerProfiles.fullName,
          userId: altarServerProfiles.userId,
          fatherEmail: altarServerProfiles.fatherEmail,
          motherEmail: altarServerProfiles.motherEmail,
          secondaryEmail: altarServerProfiles.secondaryEmail,
        })
        .from(dutyAssignments)
        .innerJoin(altarServerProfiles, eq(dutyAssignments.altarServerId, altarServerProfiles.id))
        .where(eq(dutyAssignments.massServiceId, svc.id));

      const uniqueServers = new Map<
        string,
        {
          fullName: string;
          userId: string | null;
          fatherEmail: string | null;
          motherEmail: string | null;
          secondaryEmail: string | null;
        }
      >();
      for (const r of assignedRows) {
        if (!uniqueServers.has(r.altarServerId)) {
          uniqueServers.set(r.altarServerId, {
            fullName: r.fullName,
            userId: r.userId,
            fatherEmail: r.fatherEmail,
            motherEmail: r.motherEmail,
            secondaryEmail: r.secondaryEmail,
          });
        }
      }

      const serverIds = Array.from(uniqueServers.keys());
      const allParentLinks =
        serverIds.length > 0
          ? await db
              .select({
                altarServerId: guardianLinks.altarServerId,
                parentUserId: parentProfiles.userId,
              })
              .from(guardianLinks)
              .innerJoin(parentProfiles, eq(guardianLinks.parentProfileId, parentProfiles.id))
              .where(inArray(guardianLinks.altarServerId, serverIds))
          : [];

      const parentUserIdsByServer = new Map<string, string[]>();
      for (const link of allParentLinks) {
        if (!link.parentUserId) continue;
        const list = parentUserIdsByServer.get(link.altarServerId) ?? [];
        list.push(link.parentUserId);
        parentUserIdsByServer.set(link.altarServerId, list);
      }

      const [y, m, d] = svc.serviceDate.split("-");
      const formattedDate = d && m && y ? `${d}/${m}/${y}` : svc.serviceDate;
      let notifiedCount = 0;
      const emailedTo: string[] = [];
      const emailErrors: string[] = [];

      for (const [serverId, srv] of uniqueServers.entries()) {
        const title = `Mass Serving Schedule — ${svc.title} (${formattedDate})`;
        const msgBody = `${srv.fullName} is assigned to serve at ${svc.title} on ${formattedDate} at ${formatTime12h(svc.massTime)} (Reporting time: ${formatTime12h(svc.reportingTime)}). Please sign in to the SFX ALTAR SERVERS portal to acknowledge.`;

        if (srv.userId) {
          await dispatchNotification({
            userId: srv.userId,
            title,
            message: msgBody,
            linkUrl: "/portal/schedules",
          });
          notifiedCount++;
        }

        const directParentEmails = Array.from(
          new Set(
            [srv.fatherEmail, srv.motherEmail, srv.secondaryEmail]
              .map((e) => e?.trim().toLowerCase())
              .filter((e): e is string => Boolean(e))
          )
        );
        for (const pEmail of directParentEmails) {
          const emailRes = await sendDirectNoReplyEmail({
            to: pEmail,
            subject: title,
            text: msgBody,
          });
          if (emailRes.ok) {
            if (!emailedTo.includes(pEmail)) emailedTo.push(pEmail);
            notifiedCount++;
          } else {
            emailErrors.push(`${pEmail}: ${emailRes.error ?? "Failed"}`);
          }
        }

        const linkedParentUserIds = parentUserIdsByServer.get(serverId) ?? [];
        for (const parentUserId of linkedParentUserIds) {
          if (parentUserId !== srv.userId) {
            await dispatchNotification({
              userId: parentUserId,
              title,
              message: msgBody,
              linkUrl: "/portal/schedules",
              skipEmailIfIn: directParentEmails,
            });
            notifiedCount++;
          }
        }
      }

      return NextResponse.json({
        success: emailErrors.length === 0,
        notifiedCount,
        emailedTo,
        emailErrors,
      });
    }

    if (body.action === "remove_assignment") {
      await db.delete(dutyAssignments).where(eq(dutyAssignments.id, body.assignmentId));
      return NextResponse.json({ success: true });
    }

    if (body.action === "update_status") {
      const [updated] = await db
        .update(massServices)
        .set({
          status: body.status,
          approvedBy: body.status === "published" ? user.id : undefined,
          publishedAt: body.status === "published" ? new Date() : undefined,
          updatedAt: new Date(),
        })
        .where(eq(massServices.id, body.massServiceId))
        .returning();

      await logAuditEvent({
        actorUserId: user.id,
        actorEmail: user.email,
        action: "schedule.status_changed",
        entityType: "mass_service",
        entityId: body.massServiceId,
        afterJson: { status: body.status },
      });

      return NextResponse.json({ service: updated });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (err) {
    const status = (err as { status?: number }).status ?? 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}

export async function DELETE(req: Request) {
  try {
    await ensureDatabaseReady();
    const actor = await requirePermission("schedules:manage");
    const url = new URL(req.url);
    let id = url.searchParams.get("id");
    if (!id) {
      try {
        const body = await req.json();
        id = body?.id;
      } catch {
        // Ignore empty body
      }
    }
    if (!id) {
      return NextResponse.json({ error: "Mass service ID is required." }, { status: 400 });
    }

    const db = await getDb();
    const [existing] = await db
      .select()
      .from(massServices)
      .where(eq(massServices.id, id))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Mass schedule not found." }, { status: 404 });
    }

    await db.delete(massServices).where(eq(massServices.id, id));

    await logAuditEvent({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "schedule.service_deleted",
      entityType: "mass_service",
      entityId: id,
      beforeJson: { title: existing.title, serviceDate: existing.serviceDate, massTime: existing.massTime },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    const status = (err as { status?: number }).status ?? 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}
