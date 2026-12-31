import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import {
  altarServerProfiles,
  groups,
  guardianLinks,
  mediaConsents,
  notificationPreferences,
  parentProfiles,
  registrationApplications,
  roles,
  userRoles,
  users,
} from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { encryptAccountPassword, hashPassword } from "@/lib/security";
import { logAuditEvent } from "@/lib/audit";
import { sendDirectNoReplyEmail } from "@/lib/notifications";
import { getNextServerCode, nextUniqueServerEmail } from "@/lib/server-code";
import { formatApiError } from "@/lib/errors";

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
    const formatted = formatApiError(err, "Unable to load registration applications.");
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const actor = await requirePermission("registrations:review");
    const body = await req.json();
    const { id, action, decision, groupId, reviewNotes } = body as {
      id: string;
      action?: "resend_email";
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

    if (action === "resend_email") {
      if (app.status !== "approved") {
        return NextResponse.json(
          { error: "Approval email can only be resent for approved applications." },
          { status: 400 }
        );
      }

      const INITIAL_DEFAULT_PASSWORD =
        process.env.INITIAL_SERVER_PASSWORD?.trim() || "SFX@1234";
      let serverCode = app.referenceCode;
      let serverLoginEmail = app.serverEmail;
      if (app.generatedServerId) {
        const [srv] = await db
          .select({
            serverCode: altarServerProfiles.serverCode,
            userId: altarServerProfiles.userId,
          })
          .from(altarServerProfiles)
          .where(eq(altarServerProfiles.id, app.generatedServerId))
          .limit(1);
        if (srv?.serverCode) serverCode = srv.serverCode;
        if (srv?.userId) {
          const [srvUser] = await db
            .select({ email: users.email })
            .from(users)
            .where(eq(users.id, srv.userId))
            .limit(1);
          if (srvUser?.email) serverLoginEmail = srvUser.email;
        }
      }

      const portalLoginUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? "https://sfxaltarservers.vercel.app"}/login`;
      const parentRecipients = Array.from(
        new Set(
          [app.fatherEmail, app.motherEmail, app.parentEmail]
            .map((e) => e?.trim().toLowerCase())
            .filter((e): e is string => Boolean(e))
        )
      );

      const emailSentTo: string[] = [];
      const emailErrors: string[] = [];
      for (const recipientEmail of parentRecipients) {
        const emailRes = await sendDirectNoReplyEmail({
          to: recipientEmail,
          subject: `Altar Server Registration Approved — ${app.childFullName} (${serverCode})`,
          text: `Dear ${app.parentFullName},\n\n${app.childFullName}'s application to St. Francis Xavier's Church, Chinchwad — SFX ALTAR SERVERS has been approved (ID: ${serverCode}).\n\nAltar Server Portal Login ID: ${serverLoginEmail ?? "Configured"}\nInitial Password (for Altar Server accounts): ${INITIAL_DEFAULT_PASSWORD}\nPortal Link: ${portalLoginUrl}\n\nPlease sign in using this initial password and change your password afterwards via "Change Password" inside the portal.`,
        });
        if (emailRes.ok) {
          emailSentTo.push(recipientEmail);
        } else {
          emailErrors.push(`${recipientEmail}: ${emailRes.error ?? "Failed"}`);
        }
      }

      await logAuditEvent({
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: "registration.email_resent",
        entityType: "registration_application",
        entityId: id,
        afterJson: { emailSentTo, emailErrors },
      });

      return NextResponse.json({
        success: emailErrors.length === 0,
        emailSentTo,
        emailErrors,
      });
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

    const INITIAL_DEFAULT_PASSWORD =
      process.env.INITIAL_SERVER_PASSWORD?.trim() || "SFX@1234";

    // Approval workflow:
    // 1. Create Altar Server User account (with LIMITED altar_server role; common starting password SFX@1234 for both parent & child)
    let serverUserId: string | null = null;
    let assignedServerEmail: string | null = app.serverEmail?.trim().toLowerCase() || null;
    if (assignedServerEmail) {
      const [existingServerUser] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, assignedServerEmail))
        .limit(1);

      if (existingServerUser) {
        // Another person with the same name & surname already has this login email — generate a unique one
        const allUserEmails = await db.select({ email: users.email }).from(users);
        assignedServerEmail = nextUniqueServerEmail(
          assignedServerEmail,
          new Set(allUserEmails.map((u) => u.email.toLowerCase()))
        );
      }

      const [createdSrvUser] = await db
        .insert(users)
        .values({
          email: assignedServerEmail,
          fullName: app.childFullName,
          passwordHash: hashPassword(INITIAL_DEFAULT_PASSWORD),
          encryptedPassword: encryptAccountPassword(INITIAL_DEFAULT_PASSWORD),
          isActive: true,
          emailVerifiedAt: new Date(),
        })
        .returning();
      serverUserId = createdSrvUser!.id;

      if (assignedServerEmail !== app.serverEmail?.trim().toLowerCase()) {
        await db
          .update(registrationApplications)
          .set({ serverEmail: assignedServerEmail, updatedAt: new Date() })
          .where(eq(registrationApplications.id, id));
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

      if (serverUserId) {
        await db
          .insert(notificationPreferences)
          .values({
            userId: serverUserId,
            inAppEnabled: true,
            emailEnabled: true,
            pushEnabled: false,
            whatsappOptIn: true,
          })
          .onConflictDoNothing();
      }
    }

    // 2. Generate Altar Server ID & Profile
    const existingServers = await db
      .select({ serverCode: altarServerProfiles.serverCode })
      .from(altarServerProfiles);
    const serverCode = getNextServerCode(existingServers.map((s) => s.serverCode));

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
        fatherEmail: app.fatherEmail ?? null,
        motherEmail: app.motherEmail ?? null,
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
          encryptedPassword: encryptAccountPassword(tempPassword),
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

    // 4. Send no-reply approval email via Resend to Father's and/or Mother's email (whichever are provided)
    const portalLoginUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? "https://sfxaltarservers.vercel.app"}/login`;
    const parentRecipients = Array.from(
      new Set(
        [app.fatherEmail, app.motherEmail, app.parentEmail]
          .map((e) => e?.trim().toLowerCase())
          .filter((e): e is string => Boolean(e))
      )
    );
    const emailSentTo: string[] = [];
    const emailErrors: string[] = [];
    for (const recipientEmail of parentRecipients) {
      const emailRes = await sendDirectNoReplyEmail({
        to: recipientEmail,
        subject: `Altar Server Registration Approved — ${app.childFullName} (${serverCode})`,
        text: `Dear ${app.parentFullName},\n\n${app.childFullName}'s application to St. Francis Xavier's Church, Chinchwad — SFX ALTAR SERVERS has been approved (ID: ${serverCode}).\n\nAltar Server Portal Login ID: ${assignedServerEmail ?? "Configured"}\nInitial Password (for Altar Server accounts): ${INITIAL_DEFAULT_PASSWORD}\nPortal Link: ${portalLoginUrl}\n\nPlease sign in using this initial password and change your password afterwards via "Change Password" inside the portal.`,
      });
      if (emailRes.ok) {
        emailSentTo.push(recipientEmail);
      } else {
        emailErrors.push(`${recipientEmail}: ${emailRes.error ?? "Failed"}`);
      }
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
      serverEmail: assignedServerEmail ?? app.serverEmail,
      tempParentPassword: tempPassword,
      emailSentTo,
      emailErrors,
    });
  } catch (err) {
    const formatted = formatApiError(err, "Unable to process registration review.");
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}

export async function DELETE(req: Request) {
  try {
    await ensureDatabaseReady();
    const actor = await requirePermission("registrations:review");
    const url = new URL(req.url);
    const id = url.searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json({ error: "Application ID is required." }, { status: 400 });
    }

    const db = await getDb();
    const [existing] = await db
      .select({
        id: registrationApplications.id,
        referenceCode: registrationApplications.referenceCode,
        childFullName: registrationApplications.childFullName,
      })
      .from(registrationApplications)
      .where(eq(registrationApplications.id, id))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Application not found." }, { status: 404 });
    }

    await db.delete(registrationApplications).where(eq(registrationApplications.id, id));

    await logAuditEvent({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "registration.deleted",
      entityType: "registration_application",
      entityId: id,
      afterJson: {
        referenceCode: existing.referenceCode,
        childFullName: existing.childFullName,
      },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    const formatted = formatApiError(err, "Unable to delete registration application.");
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
