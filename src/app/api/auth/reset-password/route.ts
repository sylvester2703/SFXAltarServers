import { and, eq, gt, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { users, verificationTokens } from "@/db/schema";
import { encryptAccountPassword, generateRandomToken, hashPassword, hashToken } from "@/lib/security";
import { logAuditEvent } from "@/lib/audit";

const requestResetSchema = z.object({
  email: z.string().trim().email(),
});

const confirmResetSchema = z.object({
  token: z.string().min(16),
  newPassword: z.string().min(8, "Password must be at least 8 characters."),
});

export async function POST(req: Request) {
  await ensureDatabaseReady();
  const body = await req.json();
  const db = await getDb();

  if (body.token && body.newPassword) {
    const parsed = confirmResetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid reset payload." },
        { status: 400 }
      );
    }

    const tokenHash = hashToken(parsed.data.token);
    const [row] = await db
      .select()
      .from(verificationTokens)
      .where(
        and(
          eq(verificationTokens.tokenHash, tokenHash),
          eq(verificationTokens.purpose, "password_reset"),
          isNull(verificationTokens.usedAt),
          gt(verificationTokens.expiresAt, new Date())
        )
      )
      .limit(1);

    if (!row) {
      return NextResponse.json({ error: "Invalid or expired reset token." }, { status: 400 });
    }

    await db
      .update(users)
      .set({
        passwordHash: hashPassword(parsed.data.newPassword),
        encryptedPassword: encryptAccountPassword(parsed.data.newPassword),
        updatedAt: new Date(),
      })
      .where(eq(users.id, row.userId));

    await db
      .update(verificationTokens)
      .set({ usedAt: new Date() })
      .where(eq(verificationTokens.id, row.id));

    await logAuditEvent({
      actorUserId: row.userId,
      action: "auth.password_reset_completed",
      entityType: "user",
      entityId: row.userId,
    });

    return NextResponse.json({ success: true, message: "Password updated. You may now sign in." });
  }

  const parsed = requestResetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Valid email is required." }, { status: 400 });
  }

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, parsed.data.email.toLowerCase()))
    .limit(1);

  if (user) {
    const rawToken = generateRandomToken(24);
    await db.insert(verificationTokens).values({
      userId: user.id,
      tokenHash: hashToken(rawToken),
      purpose: "password_reset",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
    });
    await logAuditEvent({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "auth.password_reset_requested",
      entityType: "user",
      entityId: user.id,
    });
  }

  return NextResponse.json({
    success: true,
    message:
      "If an account exists for that email, a password reset link has been generated. Contact an Animator if SMTP email is not yet configured.",
  });
}
