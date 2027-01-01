import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { emailUnsubscribeRequests, notificationPreferences, notifications, websiteSettings } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { hasAnyRole } from "@/lib/rbac";
import { NotificationsClient } from "@/components/NotificationsClient";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const user = (await getCurrentUser())!;
  const db = await getDb();

  const isManager = hasAnyRole(user.roles, ["super_admin", "animator", "parish_priest"]);
  const [items, prefs, [settings], unsubRows] = await Promise.all([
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
    db.select().from(websiteSettings).where(eq(websiteSettings.id, 1)).limit(1),
    isManager
      ? db
          .select()
          .from(emailUnsubscribeRequests)
          .orderBy(desc(emailUnsubscribeRequests.createdAt))
          .limit(50)
      : Promise.resolve([]),
  ]);

  const serialized = items.map((i) => ({
    ...i,
    readAt: i.readAt ? i.readAt.toISOString() : null,
    createdAt: i.createdAt.toISOString(),
  }));

  let savedPrefs = prefs[0];
  if (!savedPrefs) {
    const [createdPrefs] = await db
      .insert(notificationPreferences)
      .values({
        userId: user.id,
        inAppEnabled: true,
        emailEnabled: true,
        pushEnabled: false,
        whatsappOptIn: true,
      })
      .onConflictDoNothing()
      .returning();
    savedPrefs = createdPrefs;
  }

  return (
    <div className="space-y-6">
      <header className="border-b border-charcoal pb-4">
        <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold">
          Communication Centre
        </p>
        <h1 className="font-serif text-3xl font-semibold text-burgundy mt-1">
          Notifications & Preferences
        </h1>
      </header>

      <NotificationsClient
        initialItems={serialized}
        initialPrefs={
          savedPrefs ?? {
            inAppEnabled: true,
            emailEnabled: true,
            pushEnabled: false,
            whatsappOptIn: true,
          }
        }
        initialUnsubscribeRequests={unsubRows}
        canShareWhatsApp={isManager}
        whatsappGroupUrl={settings?.whatsappGroupUrl ?? null}
        parishName={settings?.parishName}
      />
    </div>
  );
}
