import { and, asc, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { meetings, trainingModules, trainingProgress } from "@/db/schema";
import { getCurrentUser, requirePermission } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";

export async function GET() {
  try {
    await ensureDatabaseReady();
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

    const db = await getDb();
    const [modules, meetingsList] = await Promise.all([
      db.select().from(trainingModules).orderBy(asc(trainingModules.displayOrder)),
      db.select().from(meetings).orderBy(desc(meetings.meetingDate)),
    ]);

    const progress = user.altarServerId
      ? await db
          .select()
          .from(trainingProgress)
          .where(eq(trainingProgress.altarServerId, user.altarServerId))
      : [];

    return NextResponse.json({ modules, meetings: meetingsList, progress });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const actor = await requirePermission("training:manage");
    const body = await req.json();
    const db = await getDb();

    if (body.kind === "meeting") {
      const [created] = await db
        .insert(meetings)
        .values({
          title: body.title,
          meetingDate: body.meetingDate,
          startTime: body.startTime,
          venue: body.venue,
          agenda: body.agenda ?? null,
          minutes: body.minutes ?? null,
          decisions: body.decisions ?? null,
          followUpTasks: body.followUpTasks ?? null,
          createdBy: actor.id,
        })
        .returning();

      await logAuditEvent({
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: "meeting.created",
        entityType: "meeting",
        entityId: created?.id,
      });
      return NextResponse.json({ meeting: created }, { status: 201 });
    }

    const slug = String(body.title)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

    const [created] = await db
      .insert(trainingModules)
      .values({
        title: body.title,
        slug: `${slug}-${Date.now().toString().slice(-4)}`,
        category: body.category ?? "General Formation",
        contentMarkdown: body.contentMarkdown ?? "",
        checklistItems: Array.isArray(body.checklistItems) ? body.checklistItems : [],
        isPublished: true,
        approvedBy: body.approvedBy ?? actor.fullName,
      })
      .returning();

    return NextResponse.json({ module: created }, { status: 201 });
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

    if (body.kind === "meeting_minutes") {
      await requirePermission("training:manage");
      const [updated] = await db
        .update(meetings)
        .set({
          minutes: body.minutes ?? null,
          decisions: body.decisions ?? null,
          followUpTasks: body.followUpTasks ?? null,
          updatedAt: new Date(),
        })
        .where(eq(meetings.id, body.id))
        .returning();
      return NextResponse.json({ meeting: updated });
    }

    // Update training progress
    const targetServerId = body.altarServerId ?? user.altarServerId;
    if (!targetServerId) {
      return NextResponse.json({ error: "Altar server profile required." }, { status: 400 });
    }

    const existing = await db
      .select()
      .from(trainingProgress)
      .where(
        and(
          eq(trainingProgress.altarServerId, targetServerId),
          eq(trainingProgress.moduleId, body.moduleId)
        )
      )
      .limit(1);

    if (existing[0]) {
      await db
        .update(trainingProgress)
        .set({ status: body.status, updatedAt: new Date() })
        .where(eq(trainingProgress.id, existing[0].id));
    } else {
      await db.insert(trainingProgress).values({
        altarServerId: targetServerId,
        moduleId: body.moduleId,
        status: body.status,
      });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
