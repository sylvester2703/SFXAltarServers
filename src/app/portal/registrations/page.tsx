import { desc } from "drizzle-orm";
import { getDb } from "@/db";
import { groups, registrationApplications } from "@/db/schema";
import { requirePagePermission } from "@/lib/auth";
import { RegistrationsReviewClient } from "@/components/RegistrationsReviewClient";

export const dynamic = "force-dynamic";

export default async function RegistrationsPage() {
  await requirePagePermission("registrations:review");
  const db = await getDb();

  const [applications, groupList] = await Promise.all([
    db.select().from(registrationApplications).orderBy(desc(registrationApplications.createdAt)),
    db.select().from(groups),
  ]);

  return (
    <div className="space-y-6">
      <header className="border-b border-charcoal pb-4">
        <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold">
          Onboarding & Verification
        </p>
        <h1 className="font-serif text-3xl font-semibold text-burgundy mt-1">
          New Altar Server Registrations
        </h1>
      </header>

      <RegistrationsReviewClient initialApps={applications} groups={groupList} />
    </div>
  );
}
