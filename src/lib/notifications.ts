import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { notificationPreferences, notifications } from "@/db/schema";

export async function dispatchNotification(params: {
  userId: string;
  title: string;
  message: string;
  linkUrl?: string;
}): Promise<void> {
  const db = await getDb();
  const prefRows = await db
    .select()
    .from(notificationPreferences)
    .where(eq(notificationPreferences.userId, params.userId))
    .limit(1);
  const prefs = prefRows[0];

  if (!prefs || prefs.inAppEnabled) {
    await db.insert(notifications).values({
      userId: params.userId,
      channel: "in_app",
      title: params.title,
      message: params.message,
      linkUrl: params.linkUrl ?? null,
      status: "sent",
    });
  }

  if (prefs?.emailEnabled) {
    const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
    await db.insert(notifications).values({
      userId: params.userId,
      channel: "email",
      title: params.title,
      message: params.message,
      linkUrl: params.linkUrl ?? null,
      status: smtpConfigured ? "pending" : "failed",
      errorMessage: smtpConfigured
        ? null
        : "SMTP email transport is not configured in environment variables.",
    });
  }
}

export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
