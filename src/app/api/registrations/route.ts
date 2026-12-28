import crypto from "node:crypto";
import { eq, gt } from "drizzle-orm";
import { NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { registrationApplications, users } from "@/db/schema";
import { registrationSchema } from "@/lib/validations";
import { logAuditEvent } from "@/lib/audit";
import { formatApiError, formatZodError } from "@/lib/errors";

export async function GET(req: Request) {
  await ensureDatabaseReady();
  const url = new URL(req.url);
  const ref = url.searchParams.get("ref")?.trim().toUpperCase();
  if (!ref) {
    return NextResponse.json({ error: "Reference code is required." }, { status: 400 });
  }

  const db = await getDb();
  const [app] = await db
    .select({
      referenceCode: registrationApplications.referenceCode,
      status: registrationApplications.status,
      createdAt: registrationApplications.createdAt,
      reviewNotes: registrationApplications.reviewNotes,
    })
    .from(registrationApplications)
    .where(eq(registrationApplications.referenceCode, ref))
    .limit(1);

  if (!app) {
    return NextResponse.json({ error: "No application found for this reference code." }, { status: 404 });
  }
  return NextResponse.json({ application: app });
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const body = await req.json();
    const parsed = registrationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 }
      );
    }

    const db = await getDb();
    // Simple rate limit: max 10 registrations in last 15 minutes globally from public form
    const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000);
    const recent = await db
      .select({ id: registrationApplications.id })
      .from(registrationApplications)
      .where(gt(registrationApplications.createdAt, fifteenMinsAgo));

    if (recent.length >= 25) {
      return NextResponse.json(
        { error: "Too many submissions received recently. Please try again shortly." },
        { status: 429 }
      );
    }

    const cleanPart = (s: string) =>
      s
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "")
        .slice(0, 30) || "server";
    const baseLocal = `${cleanPart(parsed.data.firstName)}_${cleanPart(parsed.data.surname)}`;
    let serverEmail = `${baseLocal}@sfxaltarservers.com`;

    // Ensure uniqueness if another server has the same name
    let suffix = 2;
    while (true) {
      const [existingUser] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, serverEmail))
        .limit(1);
      const [existingApp] = await db
        .select({ id: registrationApplications.id })
        .from(registrationApplications)
        .where(eq(registrationApplications.serverEmail, serverEmail))
        .limit(1);
      if (!existingUser && !existingApp) break;
      serverEmail = `${baseLocal}${suffix++}@sfxaltarservers.com`;
    }

    const childFullName = `${parsed.data.firstName} ${parsed.data.surname}`.trim();
    const referenceCode = `SFX-${new Date().getFullYear()}-${crypto
      .randomBytes(3)
      .toString("hex")
      .toUpperCase()}`;

    const fatherEmail = parsed.data.fatherEmail?.trim().toLowerCase() || null;
    const motherEmail = parsed.data.motherEmail?.trim().toLowerCase() || null;
    const primaryParentEmail = fatherEmail || motherEmail || "";

    const [created] = await db
      .insert(registrationApplications)
      .values({
        referenceCode,
        childFullName,
        dateOfBirth: parsed.data.dateOfBirth,
        serverEmail,
        parentFullName: parsed.data.parentFullName,
        parentPhone: parsed.data.parentPhone,
        parentEmail: primaryParentEmail,
        fatherEmail,
        motherEmail,
        address: parsed.data.address ?? null,
        sacramentStatus: parsed.data.sacramentStatus ?? null,
        guardianConsentGiven: parsed.data.guardianConsentGiven,
        photoConsentGiven: parsed.data.photoConsentGiven,
        consentSignedBy: parsed.data.consentSignedBy,
        status: "pending",
      })
      .returning();

    await logAuditEvent({
      action: "registration.submitted",
      entityType: "registration_application",
      entityId: created?.id,
      afterJson: { referenceCode },
    });

    return NextResponse.json(
      {
        referenceCode,
        serverEmail,
        status: "pending",
        message:
          "Application received. An animator will review your submission before portal activation.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Registration error:", err);
    const formatted = formatApiError(err, "Unable to submit registration. Please check all required fields and try again.");
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
