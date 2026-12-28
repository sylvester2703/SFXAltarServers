import { desc, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import {
  emailUnsubscribeRequests,
  notificationPreferences,
  notifications,
  roles,
  userRoles,
  users,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { hasAnyRole } from "@/lib/rbac";
import { verifySignedPayload } from "@/lib/security";
import { logAuditEvent } from "@/lib/audit";

export async function GET() {
  await ensureDatabaseReady();
  const user = await getCurrentUser();
  if (!user || !hasAnyRole(user.roles, ["super_admin", "animator"])) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }
  const db = await getDb();
  const requests = await db
    .select()
    .from(emailUnsubscribeRequests)
    .orderBy(desc(emailUnsubscribeRequests.createdAt));
  return NextResponse.json({ requests });
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const body = await req.json();
    const token = String(body.token ?? "");
    const reason = String(body.reason ?? "").trim() || null;

    const payload = verifySignedPayload<{ email: string; kind: string }>(token);
    if (!payload || payload.kind !== "unsubscribe" || !payload.email) {
      return NextResponse.json({ error: "Invalid or expired unsubscribe link." }, { status: 400 });
    }

    const email = payload.email.toLowerCase();
    const db = await getDb();

    const [created] = await db
      .insert(emailUnsubscribeRequests)
      .values({
        email,
        reason,
        status: "pending",
      })
      .returning();

    // Notify Super Admin and all Animators via in-app notification
    const staffRoles = await db
      .select({ id: roles.id })
      .from(roles)
      .where(inArray(roles.name, ["super_admin", "animator"]));
    const staffRoleIds = staffRoles.map((r) => r.id);

    if (staffRoleIds.length > 0) {
      const staffUserRows = await db
        .select({ userId: userRoles.userId })
        .from(userRoles)
        .where(inArray(userRoles.roleId, staffRoleIds));
      const uniqueStaffIds = Array.from(new Set(staffUserRows.map((u) => u.userId)));

      for (const staffId of uniqueStaffIds) {
        await db.insert(notifications).values({
          userId: staffId,
          channel: "in_app",
          title: "Email Unsubscribe Request",
          message: `${email} requested to unsubscribe from emails${reason ? ` (Reason: ${reason})` : ""}. Review and approve/reject in Notifications.`,
          linkUrl: "/portal/notifications",
          status: "sent",
        });
      }
    }

    await logAuditEvent({
      action: "email.unsubscribe_requested",
      entityType: "email_unsubscribe_request",
      entityId: created?.id,
      afterJson: { email },
    });

    return NextResponse.json({
      success: true,
      message:
        "Your unsubscribe request has been sent to the Admin and Animators for approval. You will only be unsubscribed once approved.",
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await getCurrentUser();
    if (!user || !hasAnyRole(user.roles, ["super_admin", "animator"])) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const body = await req.json();
    const { id, decision } = body as { id: string; decision: "approved" | "rejected" };
    if (!id || (decision !== "approved" && decision !== "rejected")) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const db = await getDb();
    const [existing] = await db
      .select()
      .from(emailUnsubscribeRequests)
      .where(eq(emailUnsubscribeRequests.id, id))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Request not found." }, { status: 404 });
    }

    await db
      .update(emailUnsubscribeRequests)
      .set({
        status: decision,
        reviewedBy: user.id,
        reviewedAt: new Date(),
      })
      .where(eq(emailUnsubscribeRequests.id, id));

    if (decision === "approved") {
      const [u] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, existing.email.toLowerCase()))
        .limit(1);
      if (u) {
        const [pref] = await db
          .select()
          .from(notificationPreferences)
          .where(eq(notificationPreferences.userId, u.id))
          .limit(1);
        if (pref) {
          await db
            .update(notificationPreferences)
            .set({ emailEnabled: false, updatedAt: new Date() })
            .where(eq(notificationPreferences.userId, u.id));
        } else {
          await db.insert(notificationPreferences).values({
            userId: u.id,
            inAppEnabled: true,
            emailEnabled: false,
          });
        }
      }
    }

    await logAuditEvent({
      actorUserId: user.id,
      actorEmail: user.email,
      action: `email.unsubscribe_${decision}`,
      entityType: "email_unsubscribe_request",
      entityId: id,
      afterJson: { email: existing.email },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
