import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { notificationPreferences, notifications } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  await ensureDatabaseReady();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const db = await getDb();
  const [items, prefs] = await Promise.all([
    db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, user.id))
      .orderBy(desc(notifications.createdAt))
      .limit(50),
    db
      .select()
      .from(notificationPreferences)
      .where(eq(notificationPreferences.userId, user.id))
      .limit(1),
  ]);

  return NextResponse.json({
    notifications: items,
    preferences: prefs[0] ?? {
      inAppEnabled: true,
      emailEnabled: true,
      pushEnabled: false,
      whatsappOptIn: false,
    },
  });
}

export async function PATCH(req: Request) {
  await ensureDatabaseReady();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const body = await req.json();
  const db = await getDb();

  if (body.action === "mark_read" && body.id) {
    await db
      .update(notifications)
      .set({ readAt: new Date(), status: "read" })
      .where(eq(notifications.id, body.id));
    return NextResponse.json({ success: true });
  }

  if (body.action === "update_preferences") {
    const existing = await db
      .select()
      .from(notificationPreferences)
      .where(eq(notificationPreferences.userId, user.id))
      .limit(1);

    if (existing[0]) {
      await db
        .update(notificationPreferences)
        .set({
          inAppEnabled: Boolean(body.inAppEnabled),
          emailEnabled: Boolean(body.emailEnabled),
          pushEnabled: Boolean(body.pushEnabled),
          whatsappOptIn: Boolean(body.whatsappOptIn),
          updatedAt: new Date(),
        })
        .where(eq(notificationPreferences.userId, user.id));
    } else {
      await db.insert(notificationPreferences).values({
        userId: user.id,
        inAppEnabled: Boolean(body.inAppEnabled),
        emailEnabled: Boolean(body.emailEnabled),
        pushEnabled: Boolean(body.pushEnabled),
        whatsappOptIn: Boolean(body.whatsappOptIn),
      });
    }
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
