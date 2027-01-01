import { asc, desc, eq, notInArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import QRCode from "qrcode";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { formatZodError } from "@/lib/errors";
import { getDb } from "@/db";
import {
  altarServerProfiles,
  attendanceCorrections,
  attendanceRecords,
  attendanceSessions,
  dutyAssignments,
  leaveRequests,
  websiteSettings,
} from "@/db/schema";
import { getCurrentUser, requirePermission } from "@/lib/auth";
import { hasAnyRole } from "@/lib/rbac";
import { generateRandomToken, hashToken } from "@/lib/security";
import { attendanceBatchSchema } from "@/lib/validations";
import { logAuditEvent } from "@/lib/audit";
import { syncMassServicesToAttendanceSessions } from "@/lib/attendance-sync";

const createSessionSchema = z.object({
  title: z.string().trim().min(2).max(200),
  sessionType: z.enum([
    "mass",
    "meeting",
    "practice",
    "training",
    "novena",
    "feast",
    "retreat",
    "procession",
    "other",
  ]),
  sessionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  massServiceId: z.string().uuid().optional().nullable(),
  enableQr: z.boolean().default(false),
  qrValidityMinutes: z.number().int().min(5).max(240).default(45),
});

export async function GET(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

    const db = await getDb();
    const url = new URL(req.url);
    const sessionId = url.searchParams.get("sessionId");

    const isMarker = hasAnyRole(user.roles, ["super_admin", "animator", "parish_priest", "team_leader"]);
    if (!isMarker) {
      return NextResponse.json({ error: "Access restricted." }, { status: 403 });
    }

    await syncMassServicesToAttendanceSessions();

    const sessions = await db
      .select()
      .from(attendanceSessions)
      .orderBy(desc(attendanceSessions.sessionDate), desc(attendanceSessions.createdAt));

    if (!sessionId) {
      return NextResponse.json({ sessions });
    }

    const [session] = await db
      .select()
      .from(attendanceSessions)
      .where(eq(attendanceSessions.id, sessionId))
      .limit(1);

    if (!session) {
      return NextResponse.json({ error: "Session not found." }, { status: 404 });
    }

    const [servers, records, leaves, assigned] = await Promise.all([
      db
        .select({
          id: altarServerProfiles.id,
          serverCode: altarServerProfiles.serverCode,
          fullName: altarServerProfiles.fullName,
          status: altarServerProfiles.status,
        })
        .from(altarServerProfiles)
        .where(notInArray(altarServerProfiles.status, ["archived", "former"]))
        .orderBy(asc(altarServerProfiles.serverCode)),
      db.select().from(attendanceRecords).where(eq(attendanceRecords.sessionId, sessionId)),
      db.select().from(leaveRequests).where(eq(leaveRequests.status, "approved")),
      session.massServiceId
        ? db
            .select({ altarServerId: dutyAssignments.altarServerId })
            .from(dutyAssignments)
            .where(eq(dutyAssignments.massServiceId, session.massServiceId))
        : Promise.resolve([]),
    ]);

    const approvedLeaveServerIds = new Set(
      leaves
        .filter((l) => l.startDate <= session.sessionDate && l.endDate >= session.sessionDate)
        .map((l) => l.altarServerId)
    );
    const assignedIds = new Set(assigned.map((a) => a.altarServerId));

    return NextResponse.json({
      session,
      servers: servers.filter((s) => s.status === "active" || s.status === "under_training"),
      records,
      approvedLeaveServerIds: Array.from(approvedLeaveServerIds),
      expectedServerIds: Array.from(assignedIds),
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const actor = await requirePermission("attendance:mark");
    const body = await req.json();
    const parsed = createSessionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 }
      );
    }

    const db = await getDb();
    const [settings] = await db.select().from(websiteSettings).where(eq(websiteSettings.id, 1)).limit(1);

    let qrRawToken: string | null = null;
    let qrTokenHash: string | null = null;
    let qrExpiresAt: Date | null = null;

    if (parsed.data.enableQr) {
      qrRawToken = `${generateRandomToken(12)}`;
      qrTokenHash = hashToken(qrRawToken);
      qrExpiresAt = new Date(Date.now() + parsed.data.qrValidityMinutes * 60 * 1000);
    }

    const [created] = await db
      .insert(attendanceSessions)
      .values({
        title: parsed.data.title,
        sessionType: parsed.data.sessionType,
        sessionDate: parsed.data.sessionDate,
        massServiceId: parsed.data.massServiceId ?? null,
        status: "draft",
        qrEnabled: parsed.data.enableQr,
        qrTokenHash,
        qrExpiresAt,
        lateCountsAsPresent: settings?.attendanceLateCountsPresent ?? true,
        excludeApprovedLeave: settings?.attendanceExcludeLeave ?? true,
      })
      .returning();

    let qrDataUrl: string | null = null;
    if (qrRawToken && created) {
      const payload = JSON.stringify({ sessionId: created.id, token: qrRawToken });
      qrDataUrl = await QRCode.toDataURL(payload, { width: 240, margin: 1 });
    }

    await logAuditEvent({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "attendance.session_created",
      entityType: "attendance_session",
      entityId: created?.id,
      afterJson: { title: parsed.data.title, qrEnabled: parsed.data.enableQr },
    });

    return NextResponse.json({ session: created, qrDataUrl, qrRawToken }, { status: 201 });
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
    const canMark = hasAnyRole(user.roles, ["super_admin", "animator", "parish_priest", "team_leader"]);
    if (!canMark) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

    const body = await req.json();
    const parsed = attendanceBatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 }
      );
    }

    const db = await getDb();
    const [session] = await db
      .select()
      .from(attendanceSessions)
      .where(eq(attendanceSessions.id, parsed.data.sessionId))
      .limit(1);

    if (!session) {
      return NextResponse.json({ error: "Session not found." }, { status: 404 });
    }

    const isSubmitted = session.status === "submitted";
    const canCorrect = hasAnyRole(user.roles, ["super_admin", "animator", "parish_priest"]);
    if (isSubmitted && !canCorrect) {
      return NextResponse.json(
        { error: "Only Animators may correct already-submitted attendance." },
        { status: 403 }
      );
    }

    for (const rec of parsed.data.records) {
      const existingRows = await db
        .select()
        .from(attendanceRecords)
        .where(eq(attendanceRecords.sessionId, session.id));
      const existing = existingRows.find((r) => r.altarServerId === rec.altarServerId);

      if (existing) {
        if (isSubmitted && existing.status !== rec.status) {
          if (!rec.correctionReason || rec.correctionReason.trim().length < 3) {
            return NextResponse.json(
              { error: "A correction reason is required when modifying submitted attendance." },
              { status: 400 }
            );
          }
          await db.insert(attendanceCorrections).values({
            recordId: existing.id,
            previousStatus: existing.status,
            newStatus: rec.status,
            reason: rec.correctionReason.trim(),
            correctedBy: user.id,
          });
        }

        await db
          .update(attendanceRecords)
          .set({
            status: rec.status,
            arrivalTime: rec.arrivalTime ?? null,
            notes: rec.notes ?? null,
            markedBy: user.id,
            verifiedBy: canCorrect ? user.id : existing.verifiedBy,
            verifiedAt: canCorrect ? new Date() : existing.verifiedAt,
            updatedAt: new Date(),
          })
          .where(eq(attendanceRecords.id, existing.id));
      } else {
        await db.insert(attendanceRecords).values({
          sessionId: session.id,
          altarServerId: rec.altarServerId,
          status: rec.status,
          arrivalTime: rec.arrivalTime ?? null,
          notes: rec.notes ?? null,
          markedBy: user.id,
          markedVia: "manual",
          verifiedBy: canCorrect ? user.id : null,
          verifiedAt: canCorrect ? new Date() : null,
        });
      }
    }

    if (parsed.data.submit && canCorrect) {
      await db
        .update(attendanceSessions)
        .set({
          status: "submitted",
          submittedBy: user.id,
          submittedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(attendanceSessions.id, session.id));
    }

    await logAuditEvent({
      actorUserId: user.id,
      actorEmail: user.email,
      action: parsed.data.submit ? "attendance.submitted" : "attendance.saved",
      entityType: "attendance_session",
      entityId: session.id,
      afterJson: { recordCount: parsed.data.records.length },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
