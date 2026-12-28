import { asc } from "drizzle-orm";
import { getDb } from "@/db";
import { groups } from "@/db/schema";
import { requirePagePermission } from "@/lib/auth";
import { fetchEnrichedServers } from "@/lib/servers-directory";
import { ServersManagerClient } from "@/components/ServersManagerClient";

export const dynamic = "force-dynamic";

export default async function ServersPage() {
  const user = await requirePagePermission("servers:view_all");
  const db = await getDb();

  const isAdmin = user.roles.includes("super_admin");
  const [servers, groupList] = await Promise.all([
    fetchEnrichedServers(isAdmin),
    db.select().from(groups).orderBy(asc(groups.name)),
  ]);

  return (
    <div className="space-y-6">
      <header className="border-b border-charcoal pb-4">
        <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold">
          Directory (Animators, Parish Priest &amp; Admin)
        </p>
        <h1 className="font-serif text-3xl font-semibold text-burgundy mt-1">
          Altar Servers Management
        </h1>
      </header>

      <ServersManagerClient
        initialServers={servers}
        groups={groupList}
        canManage={isAdmin}
        isAdmin={isAdmin}
      />
    </div>
  );
}
