import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import {
  altarServerProfiles,
  groups,
  guardianLinks,
  mediaConsents,
  parentProfiles,
  registrationApplications,
  roles,
  userRoles,
  users,
} from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { hashPassword } from "@/lib/security";
import { logAuditEvent } from "@/lib/audit";
import { sendDirectNoReplyEmail } from "@/lib/notifications";

export async function GET() {
  try {
    await ensureDatabaseReady();
    await requirePermission("registrations:review");
    const db = await getDb();
    const [applications, groupList] = await Promise.all([
      db.select().from(registrationApplications).orderBy(desc(registrationApplications.createdAt)),
      db.select().from(groups),
    ]);
    return NextResponse.json({ applications, groups: groupList });
  } catch (err) {
    const status = (err as { status?: number }).status ?? 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const actor = await requirePermission("registrations:review");
    const body = await req.json();
    const { id, decision, groupId, reviewNotes } = body as {
      id: string;
      decision: "approved" | "rejected";
      groupId?: string;
      reviewNotes?: string;
    };

    const db = await getDb();
    const [app] = await db
      .select()
      .from(registrationApplications)
      .where(eq(registrationApplications.id, id))
      .limit(1);

    if (!app) {
      return NextResponse.json({ error: "Application not found." }, { status: 404 });
    }
    if (app.status !== "pending" && app.status !== "under_review") {
      return NextResponse.json({ error: "Application has already been processed." }, { status: 400 });
    }

    if (decision === "rejected") {
      await db
        .update(registrationApplications)
        .set({
          status: "rejected",
          reviewedBy: actor.id,
          reviewNotes: reviewNotes ?? "Application not approved at this time.",
          updatedAt: new Date(),
        })
        .where(eq(registrationApplications.id, id));

      await logAuditEvent({
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: "registration.rejected",
        entityType: "registration_application",
        entityId: id,
      });

      return NextResponse.json({ success: true, status: "rejected" });
    }

    const INITIAL_DEFAULT_PASSWORD = "ParishDev@2026!";

    // Approval workflow:
    // 1. Create Altar Server User account (with LIMITED altar_server role; uses chosen password or initial ParishDev@2026!)
    let serverUserId: string | null = null;
    if (app.serverEmail) {
      const [existingServerUser] = await db
        .select()
        .from(users)
        .where(eq(users.email, app.serverEmail.toLowerCase()))
        .limit(1);

      if (existingServerUser) {
        serverUserId = existingServerUser.id;
      } else {
        const [createdSrvUser] = await db
          .insert(users)
          .values({
            email: app.serverEmail.toLowerCase(),
            fullName: app.childFullName,
            passwordHash: app.serverPasswordHash || hashPassword(INITIAL_DEFAULT_PASSWORD),
            isActive: true,
            emailVerifiedAt: new Date(),
          })
          .returning();
        serverUserId = createdSrvUser!.id;
      }

      const [serverRole] = await db
        .select()
        .from(roles)
        .where(eq(roles.name, "altar_server"))
        .limit(1);
      if (serverRole && serverUserId) {
        await db
          .insert(userRoles)
          .values({ userId: serverUserId, roleId: serverRole.id, assignedBy: actor.id })
          .onConflictDoNothing();
      }
    }

    // 2. Generate Altar Server ID & Profile
    const existingServers = await db.select({ id: altarServerProfiles.id }).from(altarServerProfiles);
    const serverCode = `SFX-AS-${String(existingServers.length + 1).padStart(3, "0")}`;

    const [createdServer] = await db
      .insert(altarServerProfiles)
      .values({
        userId: serverUserId,
        serverCode,
        fullName: app.childFullName,
        dateOfBirth: app.dateOfBirth,
        joiningDate: new Date().toISOString().slice(0, 10),
        groupId: groupId || null,
        seniorityLevel: "probation",
        status: "under_training",
        emergencyContactName: app.parentFullName,
        emergencyContactPhone: app.parentPhone,
      })
      .returning();

    // 3. Ensure Parent User + Parent Profile + Guardian Link (ONLY if parentEmail differs from serverEmail)
    const [parentRole] = await db.select().from(roles).where(eq(roles.name, "parent")).limit(1);
    const [existingParentUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, app.parentEmail.toLowerCase()))
      .limit(1);

    let parentUserId = existingParentUser?.id;
    let tempPassword: string | null = null;
    if (!parentUserId) {
      tempPassword = INITIAL_DEFAULT_PASSWORD;
      const [newUser] = await db
        .insert(users)
        .values({
          email: app.parentEmail.toLowerCase(),
          fullName: app.parentFullName,
          phone: app.parentPhone,
          passwordHash: hashPassword(tempPassword),
          isActive: true,
        })
        .returning();
      parentUserId = newUser!.id;
    }

    if (parentRole && parentUserId !== serverUserId) {
      await db
        .insert(userRoles)
        .values({ userId: parentUserId, roleId: parentRole.id, assignedBy: actor.id })
        .onConflictDoNothing();
    }

    // 4. Send no-reply approval email via Resend
    const portalLoginUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? "https://sfxaltarservers.vercel.app"}/login`;
    if (app.serverEmail) {
      await sendDirectNoReplyEmail({
        to: app.serverEmail,
        subject: `Altar Servers Ministry Application Approved (${serverCode})`,
        text: `Dear ${app.childFullName},\n\nYour application to join the St. Francis Xavier's Church, Chinchwad Altar Servers Ministry has been approved.\n\nAltar Server ID: ${serverCode}\nLogin Email: ${app.serverEmail}\nInitial Password: ${app.serverPasswordHash ? "(the password you chose during registration)" : INITIAL_DEFAULT_PASSWORD}\nPortal Link: ${portalLoginUrl}\n\nPlease change your password after signing in via Account → Change Password.`,
      });
    }
    if (app.parentEmail && app.parentEmail.toLowerCase() !== app.serverEmail?.toLowerCase()) {
      await sendDirectNoReplyEmail({
        to: app.parentEmail,
        subject: `Altar Server Registration Approved — ${app.childFullName} (${serverCode})`,
        text: `Dear ${app.parentFullName},\n\n${app.childFullName}'s application to the Altar Servers Ministry has been approved (ID: ${serverCode}).\n\nParent Portal Login Email: ${app.parentEmail}\n${tempPassword ? `Initial Password: ${tempPassword}\n` : ""}Portal Link: ${portalLoginUrl}\n\nPlease change your password after your first sign-in.`,
      });
    }

    const [existingParentProfile] = await db
      .select()
      .from(parentProfiles)
      .where(eq(parentProfiles.userId, parentUserId))
      .limit(1);

    let parentProfileId = existingParentProfile?.id;
    if (!parentProfileId) {
      const [createdParent] = await db
        .insert(parentProfiles)
        .values({
          userId: parentUserId,
          fullName: app.parentFullName,
          phone: app.parentPhone,
          address: app.address,
        })
        .returning();
      parentProfileId = createdParent!.id;
    }

    await db.insert(guardianLinks).values({
      parentProfileId,
      altarServerId: createdServer!.id,
      relationship: "Parent / Guardian",
      isPrimary: true,
      canGiveConsent: true,
    });

    await db.insert(mediaConsents).values({
      altarServerId: createdServer!.id,
      parentProfileId,
      consentType: "gallery_photo",
      granted: app.photoConsentGiven,
    });

    await db
      .update(registrationApplications)
      .set({
        status: "approved",
        assignedGroupId: groupId || null,
        reviewedBy: actor.id,
        reviewNotes: reviewNotes ?? `Approved. Assigned Server ID: ${serverCode}`,
        generatedServerId: createdServer!.id,
        updatedAt: new Date(),
      })
      .where(eq(registrationApplications.id, id));

    await logAuditEvent({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "registration.approved",
      entityType: "registration_application",
      entityId: id,
      afterJson: { serverCode, generatedServerId: createdServer!.id },
    });

    return NextResponse.json({
      success: true,
      serverCode,
      tempParentPassword: tempPassword,
    });
  } catch (err) {
    const status = (err as { status?: number }).status ?? 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}
