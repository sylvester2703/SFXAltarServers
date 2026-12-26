import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { inventoryItems, roles, userRoles, users, websiteSettings } from "@/db/schema";
import { getCurrentUser, requirePermission } from "@/lib/auth";
import { hasAnyRole } from "@/lib/rbac";
import { logAuditEvent } from "@/lib/audit";

export async function PATCH(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await getCurrentUser();
    if (!user || !hasAnyRole(user.roles, ["super_admin", "animator"])) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const body = await req.json();
    const db = await getDb();

    if (body.kind === "website_settings") {
      await requirePermission("settings:manage");
      await db
        .update(websiteSettings)
        .set({
          parishName: body.parishName,
          ministryName: body.ministryName,
          parishAddress: body.parishAddress,
          parishPhone: body.parishPhone,
          parishEmail: body.parishEmail,
          massTimingsSummary: body.massTimingsSummary,
          whatsappGroupUrl: body.whatsappGroupUrl || null,
          attendanceLateCountsPresent: Boolean(body.attendanceLateCountsPresent),
          attendanceExcludeLeave: Boolean(body.attendanceExcludeLeave),
          enabledOptionalModules: body.enabledOptionalModules,
          updatedBy: user.id,
          updatedAt: new Date(),
        })
        .where(eq(websiteSettings.id, 1));

      await logAuditEvent({
        actorUserId: user.id,
        actorEmail: user.email,
        action: "settings.updated",
        entityType: "website_settings",
        entityId: "1",
      });

      return NextResponse.json({ success: true });
    }

    if (body.kind === "user_status") {
      await requirePermission("users:manage");
      await db
        .update(users)
        .set({ isSuspended: Boolean(body.isSuspended), updatedAt: new Date() })
        .where(eq(users.id, body.userId));

      await logAuditEvent({
        actorUserId: user.id,
        actorEmail: user.email,
        action: body.isSuspended ? "user.suspended" : "user.unsuspended",
        entityType: "user",
        entityId: body.userId,
      });
      return NextResponse.json({ success: true });
    }

    if (body.kind === "assign_role") {
      await requirePermission("roles:assign");
      const [role] = await db.select().from(roles).where(eq(roles.name, body.roleName)).limit(1);
      if (!role) return NextResponse.json({ error: "Role not found." }, { status: 404 });

      await db
        .insert(userRoles)
        .values({ userId: body.userId, roleId: role.id, assignedBy: user.id })
        .onConflictDoNothing();

      await logAuditEvent({
        actorUserId: user.id,
        actorEmail: user.email,
        action: "user.role_assigned",
        entityType: "user",
        entityId: body.userId,
        afterJson: { roleName: body.roleName },
      });
      return NextResponse.json({ success: true });
    }

    if (body.kind === "inventory_add") {
      const [item] = await db
        .insert(inventoryItems)
        .values({
          itemType: body.itemType ?? "cassock",
          name: body.name,
          size: body.size || null,
          totalQuantity: Number(body.totalQuantity) || 1,
          availableQuantity: Number(body.totalQuantity) || 1,
          condition: body.condition ?? "Good",
        })
        .returning();
      return NextResponse.json({ item }, { status: 201 });
    }

    return NextResponse.json({ error: "Unsupported settings operation." }, { status: 400 });
  } catch (err) {
    const status = (err as { status?: number }).status ?? 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}
