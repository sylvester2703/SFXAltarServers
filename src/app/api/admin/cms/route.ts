import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import {
  announcements,
  contentPages,
  contentRevisions,
  novenaDays,
  novenas,
  priestProfiles,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { hasAnyRole } from "@/lib/rbac";
import { announcementSchema } from "@/lib/validations";
import { formatZodError } from "@/lib/errors";
import { logAuditEvent } from "@/lib/audit";

export async function PATCH(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await getCurrentUser();
    if (!user || !hasAnyRole(user.roles, ["super_admin", "animator", "parish_priest"])) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const body = await req.json();
    const db = await getDb();

    if (body.kind === "about_page") {
      const [page] = await db
        .select()
        .from(contentPages)
        .where(eq(contentPages.slug, "about-us"))
        .limit(1);

      if (page) {
        await db.insert(contentRevisions).values({
          pageId: page.id,
          title: page.title,
          sectionsJson: page.sectionsJson,
          editedBy: user.id,
          changeSummary: body.changeSummary ?? "CMS update",
        });

        await db
          .update(contentPages)
          .set({
            sectionsJson: body.sectionsJson,
            updatedBy: user.id,
            updatedAt: new Date(),
          })
          .where(eq(contentPages.id, page.id));
      }

      await logAuditEvent({
        actorUserId: user.id,
        actorEmail: user.email,
        action: "cms.about_updated",
        entityType: "content_page",
        entityId: page?.id,
      });

      return NextResponse.json({ success: true });
    }

    if (body.kind === "priest_profile") {
      const [priest] = await db
        .select()
        .from(priestProfiles)
        .where(eq(priestProfiles.isCurrent, true))
        .limit(1);

      if (priest) {
        await db
          .update(priestProfiles)
          .set({
            fullName: body.fullName ?? priest.fullName,
            spiritualMessage: body.spiritualMessage ?? priest.spiritualMessage,
            guidanceNotes: body.guidanceNotes ?? priest.guidanceNotes,
            updatedAt: new Date(),
          })
          .where(eq(priestProfiles.id, priest.id));
      }
      return NextResponse.json({ success: true });
    }

    if (body.kind === "novena_day") {
      await db
        .update(novenaDays)
        .set({
          celebrationDate: body.celebrationDate || null,
          theme: body.theme || null,
          massTime: body.massTime || null,
          reportingTime: body.reportingTime || null,
          celebrant: body.celebrant || null,
          specialInstructions: body.specialInstructions || null,
          isPublished: Boolean(body.isPublished),
          updatedAt: new Date(),
        })
        .where(eq(novenaDays.id, body.id));
      return NextResponse.json({ success: true });
    }

    if (body.kind === "novena_meta") {
      await db
        .update(novenas)
        .set({
          activeYear: Number(body.activeYear) || 2026,
          prayersText: body.prayersText ?? undefined,
          updatedBy: user.id,
          updatedAt: new Date(),
        })
        .where(eq(novenas.id, body.id));
      return NextResponse.json({ success: true });
    }

    if (body.kind === "announcement") {
      const parsed = announcementSchema.safeParse(body.announcement);
      if (!parsed.success) {
        return NextResponse.json(
          { error: formatZodError(parsed.error) },
          { status: 400 }
        );
      }

      const [created] = await db
        .insert(announcements)
        .values({
          title: parsed.data.title,
          content: parsed.data.content,
          category: parsed.data.category,
          priority: parsed.data.priority,
          targetAudience: parsed.data.targetAudience,
          status: parsed.data.status,
          isPinned: parsed.data.isPinned,
          publishAt: parsed.data.status === "published" ? new Date() : null,
          createdBy: user.id,
        })
        .returning();

      await logAuditEvent({
        actorUserId: user.id,
        actorEmail: user.email,
        action: "announcement.created",
        entityType: "announcement",
        entityId: created?.id,
      });

      return NextResponse.json({ announcement: created }, { status: 201 });
    }

    return NextResponse.json({ error: "Unsupported CMS operation." }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
