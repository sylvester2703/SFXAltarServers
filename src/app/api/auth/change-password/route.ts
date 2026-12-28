import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { encryptAccountPassword, hashPassword, verifyPassword } from "@/lib/security";
import { logAuditEvent } from "@/lib/audit";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required."),
  newPassword: z.string().min(8, "New password must be at least 8 characters.").max(128),
});

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (!currentUser.roles.includes("super_admin")) {
      return NextResponse.json(
        { error: "Only the Super Admin can change account passwords. Please contact the Admin." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid password input." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const [userRow] = await db
      .select()
      .from(users)
      .where(eq(users.id, currentUser.id))
      .limit(1);

    if (!userRow || !verifyPassword(parsed.data.currentPassword, userRow.passwordHash)) {
      return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
    }

    await db
      .update(users)
      .set({
        passwordHash: hashPassword(parsed.data.newPassword),
        encryptedPassword: encryptAccountPassword(parsed.data.newPassword),
        updatedAt: new Date(),
      })
      .where(eq(users.id, currentUser.id));

    await logAuditEvent({
      actorUserId: currentUser.id,
      actorEmail: currentUser.email,
      action: "auth.password_changed",
      entityType: "user",
      entityId: currentUser.id,
    });

    return NextResponse.json({ success: true, message: "Password updated successfully." });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
