import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { contentPages, novenaDays, novenas, priestProfiles, websiteSettings } from "@/db/schema";
import { requirePageRoles } from "@/lib/auth";
import { CmsAdminClient } from "@/components/CmsAdminClient";

export const dynamic = "force-dynamic";

export default async function CmsAdminPage() {
  await requirePageRoles(["super_admin", "animator", "parish_priest"]);
  const db = await getDb();

  const [[about], [priest], novenaList, dayList, [settings]] = await Promise.all([
    db.select().from(contentPages).where(eq(contentPages.slug, "about-us")).limit(1),
    db.select().from(priestProfiles).where(eq(priestProfiles.isCurrent, true)).limit(1),
    db.select().from(novenas),
    db.select().from(novenaDays).orderBy(asc(novenaDays.dayNumber)),
    db.select().from(websiteSettings).where(eq(websiteSettings.id, 1)).limit(1),
  ]);

  return (
    <div className="space-y-6">
      <header className="border-b border-charcoal pb-4">
        <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold">
          Content Management System
        </p>
        <h1 className="font-serif text-3xl font-semibold text-burgundy mt-1">
          Content, Announcements & Novena Schedules
        </h1>
      </header>

      <CmsAdminClient
        aboutSections={(about?.sectionsJson ?? {}) as Record<string, string>}
        priest={priest ?? null}
        novenas={novenaList}
        novenaDays={dayList}
        whatsappGroupUrl={settings?.whatsappGroupUrl ?? null}
        parishName={settings?.parishName}
      />
    </div>
  );
}
