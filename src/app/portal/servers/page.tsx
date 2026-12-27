import { asc } from "drizzle-orm";
import { getDb } from "@/db";
import { altarServerProfiles, groups } from "@/db/schema";
import { requirePagePermission } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { ServersManagerClient } from "@/components/ServersManagerClient";

export const dynamic = "force-dynamic";

export default async function ServersPage() {
  const user = await requirePagePermission("servers:view_all");
  const db = await getDb();

  const [servers, groupList] = await Promise.all([
    db.select().from(altarServerProfiles).orderBy(asc(altarServerProfiles.serverCode)),
    db.select().from(groups).orderBy(asc(groups.name)),
  ]);

  return (
    <div className="space-y-6">
      <header className="border-b border-charcoal pb-4">
        <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold">
          Ministry Directory (Restricted Access)
        </p>
        <h1 className="font-serif text-3xl font-semibold text-burgundy mt-1">
          Altar Servers Management
        </h1>
      </header>

      <ServersManagerClient
        initialServers={servers}
        groups={groupList}
        canManage={hasPermission(user.roles, "servers:manage")}
      />
    </div>
  );
}
