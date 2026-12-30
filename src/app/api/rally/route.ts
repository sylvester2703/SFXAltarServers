import { and, asc, eq, inArray, notInArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import {
  altarServerProfiles,
  guardianLinks,
  parentProfiles,
  rallyResponses,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { hasAnyRole } from "@/lib/rbac";
import { currentYearIST } from "@/lib/timezone";
import { formatApiError, formatZodError } from "@/lib/errors";

export const dynamic = "force-dynamic";

const rallySchema = z.object({
  altarServerId: z.string().uuid("Valid Altar Server ID is required."),
  rallyYear: z.number().int().min(2025).max(2035),
  attending: z.boolean(),
  standard: z
    .string()
    .trim()
    .min(1, "Standard / Class is compulsory.")
    .max(60, "Standard / Class must be 60 characters or less."),
  notes: z.string().trim().max(300).optional(),
});

async function getAllowedServerIdsForUser(userId: string): Promise<string[]> {
  const db = await getDb();
  const [ownServers, parentRows] = await Promise.all([
    db
      .select({ id: altarServerProfiles.id })
      .from(altarServerProfiles)
      .where(eq(altarServerProfiles.userId, userId)),
    db
      .select({ id: parentProfiles.id })
      .from(parentProfiles)
      .where(eq(parentProfiles.userId, userId)),
  ]);

  const ids = new Set<string>(ownServers.map((s) => s.id));
  if (parentRows.length > 0) {
    const links = await db
      .select({ altarServerId: guardianLinks.altarServerId })
      .from(guardianLinks)
      .where(eq(guardianLinks.parentProfileId, parentRows[0]!.id));
    for (const l of links) ids.add(l.altarServerId);
  }
  return Array.from(ids);
}

export async function GET(req: Request) {
  await ensureDatabaseReady();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const yearParam = Number(url.searchParams.get("year"));
  const rallyYear = Number.isInteger(yearParam) && yearParam >= 2025 ? yearParam : currentYearIST();

  const db = await getDb();
  const isStaff = hasAnyRole(user.roles, ["super_admin", "animator", "parish_priest"]);

  let servers: Array<{
    id: string;
    fullName: string;
    serverCode: string;
    seniorityLevel: string;
  }> = [];

  if (isStaff) {
    servers = await db
      .select({
        id: altarServerProfiles.id,
        fullName: altarServerProfiles.fullName,
        serverCode: altarServerProfiles.serverCode,
        seniorityLevel: altarServerProfiles.seniorityLevel,
      })
      .from(altarServerProfiles)
      .where(notInArray(altarServerProfiles.status, ["archived", "former"]))
      .orderBy(asc(altarServerProfiles.fullName));
  } else {
    const allowedIds = await getAllowedServerIdsForUser(user.id);
    if (allowedIds.length > 0) {
      servers = await db
        .select({
          id: altarServerProfiles.id,
          fullName: altarServerProfiles.fullName,
          serverCode: altarServerProfiles.serverCode,
          seniorityLevel: altarServerProfiles.seniorityLevel,
        })
        .from(altarServerProfiles)
        .where(inArray(altarServerProfiles.id, allowedIds))
        .orderBy(asc(altarServerProfiles.fullName));
    }
  }

  const serverIds = servers.map((s) => s.id);
  const responses =
    serverIds.length > 0
      ? await db
          .select()
          .from(rallyResponses)
          .where(
            and(
              eq(rallyResponses.rallyYear, rallyYear),
              inArray(rallyResponses.altarServerId, serverIds)
            )
          )
      : [];

  const responseByServerId = new Map(responses.map((r) => [r.altarServerId, r]));

  const items = servers.map((s) => {
    const resp = responseByServerId.get(s.id);
    return {
      altarServerId: s.id,
      fullName: s.fullName,
      serverCode: s.serverCode,
      seniorityLevel: s.seniorityLevel,
      rallyYear,
      attending: resp ? resp.attending : null,
      standard: resp?.standard ?? "",
      notes: resp?.notes ?? "",
      updatedAt: resp?.updatedAt ? resp.updatedAt.toISOString() : null,
    };
  });

  return NextResponse.json({ rallyYear, items, isStaff });
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const parsed = rallySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
    }

    const { altarServerId, rallyYear, attending, standard, notes } = parsed.data;
    const isStaff = hasAnyRole(user.roles, ["super_admin", "animator"]);
    if (!isStaff) {
      const allowedIds = await getAllowedServerIdsForUser(user.id);
      if (!allowedIds.includes(altarServerId)) {
        return NextResponse.json(
          { error: "You can only update rally responses for yourself or your linked children." },
          { status: 403 }
        );
      }
    }

    const db = await getDb();
    const [existing] = await db
      .select({ id: rallyResponses.id })
      .from(rallyResponses)
      .where(
        and(
          eq(rallyResponses.altarServerId, altarServerId),
          eq(rallyResponses.rallyYear, rallyYear)
        )
      )
      .limit(1);

    if (existing) {
      await db
        .update(rallyResponses)
        .set({
          attending,
          standard: standard.trim(),
          notes: notes?.trim() || null,
          updatedBy: user.id,
          updatedAt: new Date(),
        })
        .where(eq(rallyResponses.id, existing.id));
    } else {
      await db.insert(rallyResponses).values({
        altarServerId,
        rallyYear,
        attending,
        standard: standard.trim(),
        notes: notes?.trim() || null,
        updatedBy: user.id,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: formatApiError(err, "Failed to save rally response.") }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    if (!hasAnyRole(user.roles, ["super_admin", "animator", "parish_priest"])) {
      return NextResponse.json(
        { error: "Only Animators, Admin, or Parish Priest can delete rally entries." },
        { status: 403 }
      );
    }

    const url = new URL(req.url);
    const altarServerId = url.searchParams.get("altarServerId")?.trim();
    const rallyYear = Number(url.searchParams.get("year"));

    if (!altarServerId || !Number.isInteger(rallyYear)) {
      return NextResponse.json(
        { error: "Valid altarServerId and year are required." },
        { status: 400 }
      );
    }

    const db = await getDb();
    await db
      .delete(rallyResponses)
      .where(
        and(
          eq(rallyResponses.altarServerId, altarServerId),
          eq(rallyResponses.rallyYear, rallyYear)
        )
      );

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: formatApiError(err, "Failed to delete rally entry.") },
      { status: 500 }
    );
  }
}
