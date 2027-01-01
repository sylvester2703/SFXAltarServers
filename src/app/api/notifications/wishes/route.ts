import { eq, notInArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { altarServerProfiles, roles, userRoles, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { hasAnyRole } from "@/lib/rbac";
import { sendDirectNoReplyEmail } from "@/lib/notifications";
import { logAuditEvent } from "@/lib/audit";
import { formatZodError } from "@/lib/errors";

const wishesSchema = z.object({
  occasion: z.string().trim().min(2).max(100),
  subject: z.string().trim().min(3, "Subject is required.").max(180),
  message: z.string().trim().min(5, "Greeting message is required.").max(4000),
  audience: z.enum(["servers_and_parents", "parents_only", "servers_only", "all_members"]),
});

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasAnyRole(user.roles, ["super_admin", "animator", "parish_priest"])) {
      return NextResponse.json(
        { error: "Only Admin, Animators, and Parish Priest can send occasion wishes." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = wishesSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
    }

    const db = await getDb();
    const { occasion, subject, message, audience } = parsed.data;
    const recipientSet = new Set<string>();

    const servers = await db
      .select({
        fatherEmail: altarServerProfiles.fatherEmail,
        motherEmail: altarServerProfiles.motherEmail,
        secondaryEmail: altarServerProfiles.secondaryEmail,
        userId: altarServerProfiles.userId,
      })
      .from(altarServerProfiles)
      .where(notInArray(altarServerProfiles.status, ["archived", "former"]));

    if (audience === "servers_and_parents" || audience === "parents_only") {
      for (const s of servers) {
        for (const raw of [s.fatherEmail, s.motherEmail, s.secondaryEmail]) {
          const email = raw?.trim().toLowerCase();
          if (email && email.includes("@")) recipientSet.add(email);
        }
      }
    }

    if (audience === "all_members" || audience === "servers_only" || audience === "parents_only" || audience === "servers_and_parents") {
      const [allUsers, allUserRoles, allRoles] = await Promise.all([
        db
          .select({ id: users.id, email: users.email, isActive: users.isActive, isSuspended: users.isSuspended })
          .from(users)
          .where(eq(users.isActive, true)),
        db.select().from(userRoles),
        db.select().from(roles),
      ]);

      const roleNameById = new Map(allRoles.map((r) => [r.id, r.name]));
      const rolesByUser = new Map<string, string[]>();
      for (const ur of allUserRoles) {
        const rName = roleNameById.get(ur.roleId);
        if (!rName) continue;
        const list = rolesByUser.get(ur.userId) ?? [];
        list.push(rName);
        rolesByUser.set(ur.userId, list);
      }

      for (const u of allUsers) {
        if (u.isSuspended) continue;
        const uRoles = rolesByUser.get(u.id) ?? [];
        const email = u.email.trim().toLowerCase();
        if (!email || email.endsWith("@sfxaltarservers.com")) {
          // Altar server internal login IDs (@sfxaltarservers.com) are not external inboxes
          continue;
        }
        if (audience === "all_members") {
          recipientSet.add(email);
        } else if (audience === "parents_only" && uRoles.includes("parent")) {
          recipientSet.add(email);
        } else if (
          audience === "servers_only" &&
          (uRoles.includes("altar_server") || uRoles.includes("team_leader"))
        ) {
          recipientSet.add(email);
        } else if (
          audience === "servers_and_parents" &&
          (uRoles.includes("parent") || uRoles.includes("altar_server") || uRoles.includes("team_leader"))
        ) {
          recipientSet.add(email);
        }
      }
    }

    const recipients = Array.from(recipientSet);
    let sentCount = 0;
    const errors: string[] = [];

    for (const to of recipients) {
      const res = await sendDirectNoReplyEmail({ to, subject, text: message });
      if (res.ok) {
        sentCount++;
      } else {
        errors.push(`${to}: ${res.error ?? "Failed"}`);
      }
    }

    await logAuditEvent({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "notifications.wishes_sent",
      entityType: "email_wishes",
      afterJson: { occasion, audience, sentCount, failedCount: errors.length },
    });

    return NextResponse.json({
      success: true,
      totalRecipients: recipients.length,
      sentCount,
      failedCount: errors.length,
      errors: errors.slice(0, 10),
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
