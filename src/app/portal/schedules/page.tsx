import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { dutyRoles, massServices, websiteSettings } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { hasAnyRole } from "@/lib/rbac";
import { SchedulesManagerClient } from "@/components/SchedulesManagerClient";

export const dynamic = "force-dynamic";

export default async function SchedulesPage() {
  const user = (await getCurrentUser())!;
  const db = await getDb();
  const canManage = hasAnyRole(user.roles, ["super_admin", "animator"]);
  const canDownloadFullPdf = hasAnyRole(user.roles, ["super_admin", "animator", "parish_priest"]);

  const [services, rolesList, [settings]] = await Promise.all([
    canManage
      ? db.select().from(massServices).orderBy(desc(massServices.serviceDate), asc(massServices.massTime))
      : db
          .select()
          .from(massServices)
          .where(eq(massServices.status, "published"))
          .orderBy(desc(massServices.serviceDate), asc(massServices.massTime)),
    db.select().from(dutyRoles).where(eq(dutyRoles.isActive, true)).orderBy(asc(dutyRoles.displayOrder)),
    db.select().from(websiteSettings).where(eq(websiteSettings.id, 1)).limit(1),
  ]);

  return (
    <div className="space-y-6">
      <header className="border-b border-charcoal pb-4">
        <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold">
          Liturgical Rosters
        </p>
        <h1 className="font-serif text-3xl font-semibold text-burgundy mt-1">
          Mass Duty & Service Schedules
        </h1>
      </header>

      <SchedulesManagerClient
        initialServices={services}
        dutyRoles={rolesList}
        canManage={canManage}
        canDownloadFullPdf={canDownloadFullPdf}
        myServerId={user.altarServerId}
        whatsappGroupUrl={settings?.whatsappGroupUrl ?? null}
        parishName={settings?.parishName}
      />
    </div>
  );
}
