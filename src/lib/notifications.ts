import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { notificationPreferences, notifications, users } from "@/db/schema";

async function sendViaResend(params: {
  to: string;
  subject: string;
  text: string;
}): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { ok: false, error: "RESEND_API_KEY is not configured." };
  }

  const from =
    process.env.RESEND_FROM?.trim() ||
    "St. Francis Xavier Altar Servers <onboarding@resend.dev>";

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        text: `${params.text}\n\n—\nThis is an automated no-reply message from St. Francis Xavier's Church, Chinchwad — Altar Servers Ministry.`,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => res.statusText);
      return { ok: false, error: `Resend API ${res.status}: ${errBody.slice(0, 200)}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}

export async function dispatchNotification(params: {
  userId: string;
  title: string;
  message: string;
  linkUrl?: string;
}): Promise<void> {
  const db = await getDb();
  const [prefRows, userRows] = await Promise.all([
    db
      .select()
      .from(notificationPreferences)
      .where(eq(notificationPreferences.userId, params.userId))
      .limit(1),
    db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, params.userId))
      .limit(1),
  ]);

  const prefs = prefRows[0];
  const userEmail = userRows[0]?.email;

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

  // Send email by default unless user explicitly disabled email notifications
  if ((!prefs || prefs.emailEnabled) && userEmail) {
    const result = await sendViaResend({
      to: userEmail,
      subject: params.title,
      text: params.message,
    });

    await db.insert(notifications).values({
      userId: params.userId,
      channel: "email",
      title: params.title,
      message: params.message,
      linkUrl: params.linkUrl ?? null,
      status: result.ok ? "sent" : "failed",
      errorMessage: result.error ?? null,
    });
  }
}

export async function sendDirectNoReplyEmail(params: {
  to: string;
  subject: string;
  text: string;
}): Promise<{ ok: boolean; error?: string }> {
  return sendViaResend(params);
}

export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
