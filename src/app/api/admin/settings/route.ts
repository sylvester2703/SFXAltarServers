import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { altarServerProfiles, inventoryItems, roles, userRoles, users, websiteSettings } from "@/db/schema";
import { getCurrentUser, requirePermission } from "@/lib/auth";
import { hasAnyRole } from "@/lib/rbac";
import { encryptAccountPassword, hashPassword } from "@/lib/security";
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

    if (body.kind === "parish_schedule_and_contact") {
      if (!hasAnyRole(user.roles, ["super_admin", "parish_priest"])) {
        return NextResponse.json(
          { error: "Only the Parish Priest or Admin can update Mass timings, office hours, and phone number." },
          { status: 403 }
        );
      }
      const { serializeParishSchedule } = await import("@/lib/parish-schedule");
      const massTimingsSummary = serializeParishSchedule({
        sundayMasses: String(body.sundayMasses ?? ""),
        weekdayMasses: String(body.weekdayMasses ?? ""),
        saturdayMasses: String(body.saturdayMasses ?? ""),
        officeHours: String(body.officeHours ?? ""),
      });
      await db
        .update(websiteSettings)
        .set({
          parishPhone: String(body.parishPhone ?? "").trim(),
          parishEmail: String(body.parishEmail ?? "").trim(),
          parishAddress: String(body.parishAddress ?? "").trim(),
          massTimingsSummary,
          updatedBy: user.id,
          updatedAt: new Date(),
        })
        .where(eq(websiteSettings.id, 1));

      await logAuditEvent({
        actorUserId: user.id,
        actorEmail: user.email,
        action: "settings.parish_schedule_updated",
        entityType: "website_settings",
        entityId: "1",
      });

      return NextResponse.json({ success: true });
    }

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

    if (body.kind === "user_update") {
      if (!user.roles.includes("super_admin")) {
        return NextResponse.json(
          { error: "Only the Super Admin can edit user accounts or change passwords." },
          { status: 403 }
        );
      }
      const targetUserId = String(body.userId ?? "").trim();
      if (!targetUserId) {
        return NextResponse.json({ error: "User ID is required." }, { status: 400 });
      }
      const [existing] = await db.select().from(users).where(eq(users.id, targetUserId)).limit(1);
      if (!existing) {
        return NextResponse.json({ error: "Account not found." }, { status: 404 });
      }

      const fullName = typeof body.fullName === "string" ? body.fullName.trim() : existing.fullName;
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : existing.email;
      const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";

      if (fullName.length < 2) {
        return NextResponse.json({ error: "Full Name must be at least 2 characters." }, { status: 400 });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json({ error: "Please enter a valid Login Email Address." }, { status: 400 });
      }
      if (newPassword && newPassword.length < 6) {
        return NextResponse.json({ error: "New password must be at least 6 characters." }, { status: 400 });
      }

      const updateFields: Partial<typeof users.$inferInsert> = {
        fullName,
        email,
        updatedAt: new Date(),
      };
      if (newPassword) {
        updateFields.passwordHash = hashPassword(newPassword);
        updateFields.encryptedPassword = encryptAccountPassword(newPassword);
      }

      await db.update(users).set(updateFields).where(eq(users.id, targetUserId));
      await db
        .update(altarServerProfiles)
        .set({ fullName, updatedAt: new Date() })
        .where(eq(altarServerProfiles.userId, targetUserId));

      await logAuditEvent({
        actorUserId: user.id,
        actorEmail: user.email,
        action: newPassword ? "user.account_and_password_updated" : "user.account_updated",
        entityType: "user",
        entityId: targetUserId,
        beforeJson: { email: existing.email, fullName: existing.fullName },
        afterJson: { email, fullName, passwordChanged: Boolean(newPassword) },
      });

      return NextResponse.json({
        success: true,
        user: {
          id: targetUserId,
          email,
          fullName,
          password: newPassword || undefined,
        },
      });
    }

    return NextResponse.json({ error: "Unsupported settings operation." }, { status: 400 });
  } catch (err) {
    const status = (err as { status?: number }).status ?? 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}

export async function DELETE(req: Request) {
  try {
    await ensureDatabaseReady();
    const actor = await requirePermission("users:manage");
    const url = new URL(req.url);
    const userId = url.searchParams.get("userId");

    if (!userId) {
      return NextResponse.json({ error: "User ID is required." }, { status: 400 });
    }
    if (userId === actor.id) {
      return NextResponse.json(
        { error: "You cannot delete your own currently signed-in account." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const [existing] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!existing) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    await db.delete(users).where(eq(users.id, userId));

    await logAuditEvent({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "user.deleted",
      entityType: "user",
      entityId: userId,
      beforeJson: { email: existing.email, fullName: existing.fullName },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    const status = (err as { status?: number }).status ?? 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}
