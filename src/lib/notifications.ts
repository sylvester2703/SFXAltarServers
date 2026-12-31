import { and, eq } from "drizzle-orm";
import nodemailer from "nodemailer";
import { getDb } from "@/db";
import {
  emailUnsubscribeRequests,
  notificationPreferences,
  notifications,
  users,
} from "@/db/schema";

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function sendViaResend(params: {
  to: string;
  subject: string;
  text: string;
}): Promise<{ ok: boolean; error?: string }> {
  const db = await getDb();
  const normalizedEmail = params.to.trim().toLowerCase();

  // Respect approved unsubscribes
  const [unsub] = await db
    .select({ id: emailUnsubscribeRequests.id })
    .from(emailUnsubscribeRequests)
    .where(
      and(
        eq(emailUnsubscribeRequests.email, normalizedEmail),
        eq(emailUnsubscribeRequests.status, "approved")
      )
    )
    .limit(1);

  if (unsub) {
    return { ok: false, error: "Recipient has an approved email unsubscribe." };
  }

  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.replace(/\s+/g, "").trim();
  const apiKey = process.env.RESEND_API_KEY?.trim();

  if (!smtpHost && !apiKey) {
    return {
      ok: false,
      error: "Email is not configured (set SMTP_HOST/SMTP_USER/SMTP_PASS or RESEND_API_KEY).",
    };
  }

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "https://sfxaltarservers.vercel.app").replace(/\/$/, "");
  const logoUrl = `${
    baseUrl.startsWith("https://") ? baseUrl : "https://sfxaltarservers.vercel.app"
  }/images/logo.png`;

  const queryFooterText =
    "For any queries or discrepancies, please contact our Animators:\n" +
    "Sylvester: 9527561595 | Eshita: 9518386013 | Ashton: 9119461367";

  const fullText = `${params.text}\n\n${queryFooterText}\n\n—\nSt. Francis Xavier's Church, Chinchwad — SFX ALTAR SERVERS\nTo stop receiving email updates, please reply to this email or contact our Animators.`;

  const html = `
    <div style="font-family: Georgia, serif; color: #252525; max-width: 600px; margin: 0 auto; border: 1px solid #E2DDD2; padding: 24px; background: #FAF8F2;">
      <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-bottom: 2px solid #641E29; padding-bottom: 12px; margin-bottom: 16px;">
        <tr>
          <td width="64" valign="middle" style="padding-right: 12px;">
            <img src="${logoUrl}" alt="SFX Altar Servers Logo" width="52" height="52" style="display: block; width: 52px; height: 52px; border: 0; object-fit: contain;" />
          </td>
          <td valign="middle">
            <div style="font-size: 11px; letter-spacing: 1px; text-transform: uppercase; color: #8D7642; font-weight: bold;">St. Francis Xavier's Church, Chinchwad</div>
            <div style="font-size: 20px; color: #641E29; font-weight: bold;">SFX ALTAR SERVERS</div>
          </td>
        </tr>
      </table>
      <div style="font-family: Arial, sans-serif; font-size: 14px; line-height: 1.6; white-space: pre-line;">${escapeHtml(params.text)}</div>
      <div style="margin-top: 20px; padding: 12px; background: #FFFFFF; border: 1px solid #E2DDD2; font-family: Arial, sans-serif; font-size: 12px;">
        <strong>For any queries or discrepancies, please contact our Animators:</strong><br/>
        Sylvester: 9527561595 &middot; Eshita: 9518386013 &middot; Ashton: 9119461367
      </div>
      <div style="margin-top: 18px; padding-top: 10px; border-top: 1px solid #E2DDD2; font-family: Arial, sans-serif; font-size: 11px; color: #76736E;">
        St. Francis Xavier's Church, Chinchwad — SFX ALTAR SERVERS. To stop receiving email updates, please reply to this email or contact our Animators.
      </div>
    </div>
  `;

  if (smtpHost && smtpUser && smtpPass) {
    const smtpPort = Number(process.env.SMTP_PORT || "587");
    const isGmail = smtpHost.toLowerCase().includes("gmail");
    const smtpFrom = isGmail
      ? `St. Francis Xavier Altar Servers <${smtpUser}>`
      : process.env.SMTP_FROM?.trim() || `St. Francis Xavier Altar Servers <${smtpUser}>`;
    const replyTo = process.env.PARISH_REPLY_EMAIL?.trim() || smtpUser;
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: { user: smtpUser, pass: smtpPass },
      });
      await transporter.sendMail({
        from: smtpFrom,
        replyTo,
        to: normalizedEmail,
        subject: params.subject,
        text: fullText,
        html,
      });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: `SMTP error: ${(err as Error).message}` };
    }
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
        to: [normalizedEmail],
        subject: params.subject,
        text: fullText,
        html,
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
  skipEmailIfIn?: string[];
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

  const normalizedUserEmail = userEmail?.trim().toLowerCase();
  const alreadyEmailed = Boolean(
    normalizedUserEmail &&
      params.skipEmailIfIn?.some((e) => e.trim().toLowerCase() === normalizedUserEmail)
  );

  if ((!prefs || prefs.emailEnabled) && userEmail && !alreadyEmailed) {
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
