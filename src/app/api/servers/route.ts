import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { altarServerProfiles, groups, users } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";
import { getNextServerCode } from "@/lib/server-code";
import { fetchEnrichedServers } from "@/lib/servers-directory";
import { formatApiError, formatZodError } from "@/lib/errors";

const createServerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  dateOfBirth: z.string().optional().nullable(),
  joiningDate: z.string().optional().nullable(),
  groupId: z.string().uuid().optional().nullable(),
  seniorityLevel: z.enum(["probation", "junior", "senior", "master_of_ceremonies"]).default("probation"),
  status: z
    .enum(["active", "newly_registered", "under_training", "temporarily_inactive", "former", "archived"])
    .default("active"),
  emergencyContactName: z.string().max(120).optional().nullable(),
  emergencyContactPhone: z.string().max(30).optional().nullable(),
  animatorNotes: z.string().max(1000).optional().nullable(),
});

export async function GET() {
  try {
    await ensureDatabaseReady();
    const actor = await requirePermission("servers:view_all");
    const db = await getDb();
    const isAdmin = actor.roles.includes("super_admin");
    const [list, groupList] = await Promise.all([
      fetchEnrichedServers(isAdmin),
      db.select().from(groups).orderBy(asc(groups.name)),
    ]);
    return NextResponse.json({ servers: list, groups: groupList });
  } catch (err) {
    const status = (err as { status?: number }).status ?? 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const actor = await requirePermission("servers:manage");
    if (!actor.roles.includes("super_admin")) {
      return NextResponse.json(
        { error: "Only Super Admin can add or modify altar server profiles." },
        { status: 403 }
      );
    }
    const body = await req.json();
    const db = await getDb();

    // Support bulk CSV/JSON import
    if (Array.isArray(body.bulk)) {
      const existing = await db.select().from(altarServerProfiles);
      const existingCodes = existing.map((s) => s.serverCode);
      const existingIdentityKeys = new Set(
        existing
          .filter((s) => s.dateOfBirth)
          .map((s) => `${s.fullName.toLowerCase()}::${s.dateOfBirth}`)
      );
      const inserted: string[] = [];
      const skippedDuplicates: string[] = [];

      for (const item of body.bulk) {
        const parsed = createServerSchema.safeParse(item);
        if (!parsed.success) continue;
        const identityKey = parsed.data.dateOfBirth
          ? `${parsed.data.fullName.toLowerCase()}::${parsed.data.dateOfBirth}`
          : null;
        if (identityKey && existingIdentityKeys.has(identityKey)) {
          skippedDuplicates.push(parsed.data.fullName);
          continue;
        }
        const serverCode = getNextServerCode(existingCodes);
        await db.insert(altarServerProfiles).values({
          ...parsed.data,
          serverCode,
        });
        existingCodes.push(serverCode);
        if (identityKey) existingIdentityKeys.add(identityKey);
        inserted.push(serverCode);
      }

      await logAuditEvent({
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: "servers.bulk_import",
        entityType: "altar_server_profile",
        afterJson: { insertedCount: inserted.length, skippedDuplicates },
      });

      return NextResponse.json({ insertedCount: inserted.length, skippedDuplicates }, { status: 201 });
    }

    const parsed = createServerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 }
      );
    }

    const existing = await db.select().from(altarServerProfiles);
    const duplicate = existing.find(
      (s) =>
        s.fullName.toLowerCase() === parsed.data.fullName.toLowerCase() &&
        ((parsed.data.dateOfBirth && s.dateOfBirth === parsed.data.dateOfBirth) ||
          (parsed.data.emergencyContactPhone &&
            s.emergencyContactPhone === parsed.data.emergencyContactPhone))
    );
    if (duplicate) {
      return NextResponse.json(
        { error: `Possible duplicate detected: ${duplicate.fullName} (${duplicate.serverCode}).` },
        { status: 409 }
      );
    }

    const serverCode = getNextServerCode(existing.map((s) => s.serverCode));
    const [created] = await db
      .insert(altarServerProfiles)
      .values({
        ...parsed.data,
        serverCode,
      })
      .returning();

    await logAuditEvent({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "servers.created",
      entityType: "altar_server_profile",
      entityId: created?.id,
      afterJson: { serverCode, fullName: parsed.data.fullName },
    });

    return NextResponse.json({ server: created }, { status: 201 });
  } catch (err) {
    const formatted = formatApiError(err, "Unable to save altar server details.");
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}

export async function PATCH(req: Request) {
  try {
    await ensureDatabaseReady();
    const actor = await requirePermission("servers:manage");
    if (!actor.roles.includes("super_admin")) {
      return NextResponse.json(
        { error: "Only Super Admin can edit altar server details." },
        { status: 403 }
      );
    }
    const body = await req.json();
    const id = body.id as string | undefined;
    if (!id) {
      return NextResponse.json({ error: "Server ID is required." }, { status: 400 });
    }

    const db = await getDb();
    const [before] = await db
      .select()
      .from(altarServerProfiles)
      .where(eq(altarServerProfiles.id, id))
      .limit(1);
    if (!before) {
      return NextResponse.json({ error: "Altar server not found." }, { status: 404 });
    }

    const updatePayload: Partial<typeof altarServerProfiles.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (typeof body.fullName === "string" && body.fullName.trim().length >= 2) {
      updatePayload.fullName = body.fullName.trim();
    }
    if (body.dateOfBirth !== undefined) updatePayload.dateOfBirth = body.dateOfBirth || null;
    if (body.joiningDate !== undefined) updatePayload.joiningDate = body.joiningDate || null;
    if (body.emergencyContactName !== undefined) {
      updatePayload.emergencyContactName = body.emergencyContactName || null;
    }
    if (body.emergencyContactPhone !== undefined) {
      updatePayload.emergencyContactPhone = body.emergencyContactPhone || null;
    }
    if (body.fatherEmail !== undefined) updatePayload.fatherEmail = body.fatherEmail || null;
    if (body.motherEmail !== undefined) updatePayload.motherEmail = body.motherEmail || null;
    if (body.secondaryPhone !== undefined) {
      updatePayload.secondaryPhone = body.secondaryPhone?.trim() || null;
    }
    if (body.secondaryEmail !== undefined) {
      updatePayload.secondaryEmail = body.secondaryEmail?.trim().toLowerCase() || null;
    }
    if (body.status) {
      updatePayload.status = body.status;
      updatePayload.archivedAt = body.status === "archived" ? new Date() : null;
    }
    if (body.seniorityLevel) updatePayload.seniorityLevel = body.seniorityLevel;
    if (body.groupId !== undefined) updatePayload.groupId = body.groupId || null;
    if (body.animatorNotes !== undefined) updatePayload.animatorNotes = body.animatorNotes;

    const [updated] = await db
      .update(altarServerProfiles)
      .set(updatePayload)
      .where(eq(altarServerProfiles.id, id))
      .returning();

    if (updatePayload.fullName && before.userId) {
      await db
        .update(users)
        .set({ fullName: updatePayload.fullName, updatedAt: new Date() })
        .where(eq(users.id, before.userId));
    }

    await logAuditEvent({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "servers.updated",
      entityType: "altar_server_profile",
      entityId: id,
      beforeJson: { status: before.status, seniorityLevel: before.seniorityLevel },
      afterJson: { status: updated?.status, seniorityLevel: updated?.seniorityLevel },
    });

    return NextResponse.json({ server: updated });
  } catch (err) {
    const status = (err as { status?: number }).status ?? 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}

export async function DELETE(req: Request) {
  try {
    await ensureDatabaseReady();
    const actor = await requirePermission("servers:manage");
    if (!actor.roles.includes("super_admin")) {
      return NextResponse.json(
        { error: "Only Super Admin can delete altar server profiles." },
        { status: 403 }
      );
    }
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Server ID is required." }, { status: 400 });
    }

    const db = await getDb();
    const [existing] = await db
      .select()
      .from(altarServerProfiles)
      .where(eq(altarServerProfiles.id, id))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Altar server not found." }, { status: 404 });
    }

    await db.delete(altarServerProfiles).where(eq(altarServerProfiles.id, id));

    await logAuditEvent({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "servers.deleted",
      entityType: "altar_server_profile",
      entityId: id,
      beforeJson: {
        serverCode: existing.serverCode,
        fullName: existing.fullName,
        status: existing.status,
      },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    const status = (err as { status?: number }).status ?? 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}
