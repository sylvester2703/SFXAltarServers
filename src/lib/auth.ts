import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  altarServerProfiles,
  guardianLinks,
  loginAttempts,
  parentProfiles,
  roles,
  sessions,
  userRoles,
  users,
} from "@/db/schema";
import { generateRandomToken, hashToken } from "./security";
import { hasAnyRole, hasPermission, type Permission, type RoleName } from "./rbac";
import { getNextServerCode } from "./server-code";

export const SESSION_COOKIE_NAME = "sfx_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  roles: RoleName[];
  mfaEnabled: boolean;
  altarServerId: string | null;
  parentProfileId: string | null;
  linkedChildServerIds: string[];
}

export async function createSessionForUser(params: {
  userId: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<{ token: string; expiresAt: Date }> {
  const db = await getDb();
  const token = generateRandomToken(32);
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await db.insert(sessions).values({
    userId: params.userId,
    tokenHash,
    ipAddress: params.ipAddress ?? null,
    userAgent: params.userAgent ?? null,
    expiresAt,
  });

  return { token, expiresAt };
}

export async function setSessionCookie(token: string, _expiresAt: Date): Promise<void> {
  const cookieStore = await cookies();
  const isHttpsProd =
    process.env.NODE_ENV === "production" &&
    (Boolean(process.env.VERCEL) ||
      Boolean(process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://")));
  // Omit expires/maxAge so the cookie is a session cookie cleared when the browser closes
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsProd,
    path: "/",
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function revokeCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    const db = await getDb();
    await db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(eq(sessions.tokenHash, hashToken(token)));
  }
  await clearSessionCookie();
}

export const getCurrentUser = cache(async (): Promise<AuthenticatedUser | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  return getUserBySessionToken(token);
});

export async function getUserBySessionToken(token: string): Promise<AuthenticatedUser | null> {
  const db = await getDb();
  const tokenHash = hashToken(token);
  const now = new Date();

  const rows = await db
    .select({
      userId: users.id,
      email: users.email,
      fullName: users.fullName,
      phone: users.phone,
      isActive: users.isActive,
      isSuspended: users.isSuspended,
      mfaEnabled: users.mfaEnabled,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(
        eq(sessions.tokenHash, tokenHash),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, now)
      )
    )
    .limit(1);

  const user = rows[0];
  if (!user || !user.isActive || user.isSuspended) {
    return null;
  }

  const userRoleRows = await db
    .select({ name: roles.name })
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(eq(userRoles.userId, user.userId));

  const roleNames = userRoleRows.map((r) => r.name as RoleName);

  const serverRows = await db
    .select({ id: altarServerProfiles.id })
    .from(altarServerProfiles)
    .where(eq(altarServerProfiles.userId, user.userId))
    .limit(1);

  let resolvedServerId = serverRows[0]?.id ?? null;
  if (!resolvedServerId && (roleNames.includes("altar_server") || roleNames.includes("team_leader"))) {
    const [unlinkedMatch] = await db
      .select({ id: altarServerProfiles.id })
      .from(altarServerProfiles)
      .where(
        and(
          isNull(altarServerProfiles.userId),
          sql`lower(${altarServerProfiles.fullName}) = lower(${user.fullName})`
        )
      )
      .limit(1);

    if (unlinkedMatch) {
      await db
        .update(altarServerProfiles)
        .set({ userId: user.userId, updatedAt: new Date() })
        .where(eq(altarServerProfiles.id, unlinkedMatch.id));
      resolvedServerId = unlinkedMatch.id;
    } else {
      const existingCodes = await db
        .select({ serverCode: altarServerProfiles.serverCode })
        .from(altarServerProfiles);
      const serverCode = getNextServerCode(existingCodes.map((s) => s.serverCode));
      const [createdProfile] = await db
        .insert(altarServerProfiles)
        .values({
          userId: user.userId,
          serverCode,
          fullName: user.fullName,
          joiningDate: new Date().toISOString().slice(0, 10),
          seniorityLevel: "probation",
          status: "under_training",
        })
        .returning({ id: altarServerProfiles.id });
      resolvedServerId = createdProfile?.id ?? null;
    }
  }

  const parentRows = await db
    .select({ id: parentProfiles.id })
    .from(parentProfiles)
    .where(eq(parentProfiles.userId, user.userId))
    .limit(1);

  const parentProfileId = parentRows[0]?.id ?? null;
  let linkedChildServerIds: string[] = [];
  if (parentProfileId) {
    const links = await db
      .select({ altarServerId: guardianLinks.altarServerId })
      .from(guardianLinks)
      .where(eq(guardianLinks.parentProfileId, parentProfileId));
    linkedChildServerIds = links.map((l) => l.altarServerId);
  }

  return {
    id: user.userId,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    roles: roleNames,
    mfaEnabled: user.mfaEnabled,
    altarServerId: resolvedServerId,
    parentProfileId,
    linkedChildServerIds,
  };
}

export async function requirePermission(permission: Permission): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError("Authentication required.", 401);
  }
  if (!hasPermission(user.roles, permission)) {
    throw new AuthError("You do not have permission to perform this action.", 403);
  }
  return user;
}

export async function requireRoles(allowed: RoleName[]): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError("Authentication required.", 401);
  }
  if (!hasAnyRole(user.roles, allowed)) {
    throw new AuthError("Access restricted for your role.", 403);
  }
  return user;
}

export async function requirePagePermission(permission: Permission): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (!hasPermission(user.roles, permission)) {
    redirect("/portal");
  }
  return user;
}

export async function requirePageRoles(allowed: RoleName[]): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (!hasAnyRole(user.roles, allowed)) {
    redirect("/portal");
  }
  return user;
}

export async function checkLoginRateLimit(email: string): Promise<{
  allowed: boolean;
  retryAfterSeconds?: number;
}> {
  const db = await getDb();
  const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000);
  const attempts = await db
    .select({ success: loginAttempts.success, createdAt: loginAttempts.createdAt })
    .from(loginAttempts)
    .where(and(eq(loginAttempts.email, email.toLowerCase()), gt(loginAttempts.createdAt, fifteenMinsAgo)));

  const failed = attempts.filter((a) => !a.success);
  if (failed.length >= 8) {
    return { allowed: false, retryAfterSeconds: 900 };
  }
  return { allowed: true };
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}
