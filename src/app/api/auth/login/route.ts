import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { loginAttempts, users } from "@/db/schema";
import { loginSchema } from "@/lib/validations";
import { formatApiError, formatZodError } from "@/lib/errors";
import { verifyPassword, verifyTotpCode } from "@/lib/security";
import { checkLoginRateLimit, createSessionForUser, setSessionCookie } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";

export async function POST(req: Request) {
  try {
    if (process.env.VERCEL && !process.env.DATABASE_URL?.trim()) {
      return NextResponse.json(
        {
          error:
            "DATABASE_URL is not configured in Vercel Environment Variables. Connect a PostgreSQL database (Supabase or Neon) in Vercel Settings and redeploy.",
        },
        { status: 503 }
      );
    }
    await ensureDatabaseReady();
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const rate = await checkLoginRateLimit(email);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many failed login attempts. Please try again in 15 minutes." },
        { status: 429 }
      );
    }

    const db = await getDb();
    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        passwordHash: users.passwordHash,
        isActive: users.isActive,
        isSuspended: users.isSuspended,
        mfaEnabled: users.mfaEnabled,
        mfaSecret: users.mfaSecret,
        failedLoginAttempts: users.failedLoginAttempts,
        lockedUntil: users.lockedUntil,
      })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      await db.insert(loginAttempts).values({
        email,
        success: false,
        reason: "invalid_credentials",
      });
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    if (!user.isActive || user.isSuspended) {
      await db.insert(loginAttempts).values({
        email,
        success: false,
        reason: "account_inactive_or_suspended",
      });
      return NextResponse.json(
        { error: "Your account is not active or has been suspended. Contact an Animator." },
        { status: 403 }
      );
    }

    if (user.mfaEnabled && user.mfaSecret) {
      if (!parsed.data.totpCode) {
        return NextResponse.json({ mfaRequired: true, message: "Enter your 6-digit MFA code." }, { status: 200 });
      }
      if (!verifyTotpCode(user.mfaSecret, parsed.data.totpCode)) {
        await db.insert(loginAttempts).values({
          email,
          success: false,
          reason: "invalid_mfa",
        });
        return NextResponse.json({ error: "Invalid MFA verification code." }, { status: 401 });
      }
    }

    await db.insert(loginAttempts).values({
      email,
      success: true,
    });

    await db
      .update(users)
      .set({ lastLoginAt: new Date(), failedLoginAttempts: 0 })
      .where(eq(users.id, user.id));

    const { token, expiresAt } = await createSessionForUser({
      userId: user.id,
      userAgent: req.headers.get("user-agent"),
    });
    await setSessionCookie(token, expiresAt);

    await logAuditEvent({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "auth.login",
      entityType: "user",
      entityId: user.id,
    });

    return NextResponse.json({ success: true, redirectTo: "/portal" });
  } catch (err) {
    console.error("Login error:", err);
    const formatted = formatApiError(err, "Authentication service error. Please check database and environment configuration.");
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
