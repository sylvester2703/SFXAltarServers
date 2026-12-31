import { asc, eq } from "drizzle-orm";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { inventoryItems, roles, userRoles, users, websiteSettings } from "@/db/schema";
import { requirePageRoles } from "@/lib/auth";
import { decryptAccountPassword } from "@/lib/security";
import { SettingsAdminClient } from "@/components/SettingsAdminClient";

export const dynamic = "force-dynamic";

export default async function SettingsAdminPage() {
  await ensureDatabaseReady();
  const actor = await requirePageRoles(["super_admin", "animator", "parish_priest"]);
  const db = await getDb();

  const isStaffManager =
    actor.roles.includes("super_admin") || actor.roles.includes("animator");
  const canEditParishSchedule =
    actor.roles.includes("super_admin") || actor.roles.includes("parish_priest");

  const [[settings], allUsers, allUserRoles, allRoles, invList] = await Promise.all([
    db.select().from(websiteSettings).where(eq(websiteSettings.id, 1)).limit(1),
    isStaffManager ? db.select().from(users).orderBy(asc(users.fullName)) : Promise.resolve([]),
    isStaffManager ? db.select().from(userRoles) : Promise.resolve([]),
    isStaffManager ? db.select().from(roles) : Promise.resolve([]),
    isStaffManager ? db.select().from(inventoryItems) : Promise.resolve([]),
  ]);

  const isSuperAdmin = actor.roles.includes("super_admin");
  const roleNameById = new Map(allRoles.map((r) => [r.id, r.name]));
  const serializedUsers = allUsers.map((u) => ({
    id: u.id,
    email: u.email,
    fullName: u.fullName,
    password: isSuperAdmin ? decryptAccountPassword(u.encryptedPassword) : null,
    isSuspended: u.isSuspended,
    roles: allUserRoles
      .filter((ur) => ur.userId === u.id)
      .map((ur) => roleNameById.get(ur.roleId) ?? "unknown"),
  }));

  return (
    <div className="space-y-6">
      <header className="border-b border-charcoal pb-4">
        <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold">
          Platform Administration
        </p>
        <h1 className="font-serif text-3xl font-semibold text-burgundy mt-1">
          Website Settings, Users & Optional Modules
        </h1>
      </header>

      <SettingsAdminClient
        initialSettings={
          settings ?? {
            parishName: "St. Francis Xavier Church, Chinchwad",
            ministryName: "SFX ALTAR SERVERS",
            parishAddress: "Chinchwad, Pune, Maharashtra",
            parishPhone: "",
            parishEmail: "",
            massTimingsSummary: "",
            whatsappGroupUrl: null,
            attendanceLateCountsPresent: true,
            attendanceExcludeLeave: true,
            enabledOptionalModules: {
              inventory: true,
              certificates: true,
              prayerRequests: false,
              faqs: true,
            },
          }
        }
        initialUsers={serializedUsers}
        initialInventory={invList}
        isSuperAdmin={actor.roles.includes("super_admin")}
        canEditParishSchedule={canEditParishSchedule}
        currentUserId={actor.id}
      />
    </div>
  );
}
