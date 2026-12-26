import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { attendanceRecords, attendanceSessions, dutyAssignments } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { hashToken } from "@/lib/security";
import { logAuditEvent } from "@/lib/audit";

const qrCheckInSchema = z.object({
  sessionId: z.string().uuid(),
  token: z.string().min(8),
});

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await getCurrentUser();
    if (!user || !user.altarServerId) {
      return NextResponse.json(
        { error: "You must be signed in as an Altar Server to check in via QR." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = qrCheckInSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid QR code payload." }, { status: 400 });
    }

    const db = await getDb();
    const [session] = await db
      .select()
      .from(attendanceSessions)
      .where(eq(attendanceSessions.id, parsed.data.sessionId))
      .limit(1);

    if (!session || !session.qrEnabled || !session.qrTokenHash) {
      return NextResponse.json({ error: "QR attendance is not enabled for this session." }, { status: 400 });
    }

    if (session.qrExpiresAt && session.qrExpiresAt < new Date()) {
      return NextResponse.json({ error: "This QR attendance code has expired." }, { status: 400 });
    }

    if (hashToken(parsed.data.token) !== session.qrTokenHash) {
      return NextResponse.json({ error: "Invalid QR attendance token." }, { status: 400 });
    }

    const existing = await db
      .select()
      .from(attendanceRecords)
      .where(
        and(
          eq(attendanceRecords.sessionId, session.id),
          eq(attendanceRecords.altarServerId, user.altarServerId)
        )
      )
      .limit(1);

    if (existing[0] && existing[0].status !== "not_assigned") {
      return NextResponse.json(
        { error: "Attendance has already been recorded for this session." },
        { status: 409 }
      );
    }

    let isExpected = true;
    if (session.massServiceId) {
      const assigned = await db
        .select()
        .from(dutyAssignments)
        .where(
          and(
            eq(dutyAssignments.massServiceId, session.massServiceId),
            eq(dutyAssignments.altarServerId, user.altarServerId)
          )
        )
        .limit(1);
      isExpected = Boolean(assigned[0]);
    }

    const targetStatus = isExpected ? "present" : "pending_verification";

    if (existing[0]) {
      await db
        .update(attendanceRecords)
        .set({
          status: targetStatus,
          markedVia: "qr",
          markedBy: user.id,
          updatedAt: new Date(),
        })
        .where(eq(attendanceRecords.id, existing[0].id));
    } else {
      await db.insert(attendanceRecords).values({
        sessionId: session.id,
        altarServerId: user.altarServerId,
        status: targetStatus,
        markedVia: "qr",
        markedBy: user.id,
      });
    }

    await logAuditEvent({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "attendance.qr_checkin",
      entityType: "attendance_session",
      entityId: session.id,
      afterJson: { altarServerId: user.altarServerId, status: targetStatus },
    });

    return NextResponse.json({
      success: true,
      status: targetStatus,
      message: isExpected
        ? "Attendance recorded via QR."
        : "Check-in recorded as Pending Verification for Animator approval.",
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
