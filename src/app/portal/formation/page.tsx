import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { meetings, trainingModules, trainingProgress } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { FormationManagerClient } from "@/components/FormationManagerClient";
import { LiturgicalItemsGuide } from "@/components/LiturgicalItemsGuide";

export const dynamic = "force-dynamic";

export default async function FormationPage() {
  const user = (await getCurrentUser())!;
  const db = await getDb();

  const [modules, meetingsList] = await Promise.all([
    db.select().from(trainingModules).orderBy(asc(trainingModules.displayOrder)),
    db.select().from(meetings).orderBy(desc(meetings.meetingDate)),
  ]);

  const progressRows = user.altarServerId
    ? await db
        .select()
        .from(trainingProgress)
        .where(eq(trainingProgress.altarServerId, user.altarServerId))
    : [];

  const progressMap: Record<string, string> = {};
  for (const r of progressRows) {
    progressMap[r.moduleId] = r.status;
  }

  return (
    <div className="space-y-6">
      <header className="border-b border-charcoal pb-4">
        <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold">
          Liturgical Learning & Gatherings
        </p>
        <h1 className="font-serif text-3xl font-semibold text-burgundy mt-1">
          Training, Formation & Meetings
        </h1>
      </header>

      <FormationManagerClient
        initialModules={modules}
        initialMeetings={meetingsList}
        progressMap={progressMap}
        canManage={hasPermission(user.roles, "training:manage")}
        myServerId={user.altarServerId}
      />

      <LiturgicalItemsGuide />
    </div>
  );
}
