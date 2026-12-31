import { asc, eq } from "drizzle-orm";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { priestProfiles, websiteSettings } from "@/db/schema";
import { PublicHeader } from "@/components/PublicHeader";
import { PublicFooter } from "@/components/PublicFooter";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "Parish Priest & Spiritual Guidance — St. Francis Xavier Church, Chinchwad",
  description:
    "Spiritual guidance and message from Parish Priest Rev. Fr. Julian Misquitta at St. Francis Xavier's Church, Chinchwad, Pune.",
  path: "/priest",
});

export default async function PriestPage() {
  await ensureDatabaseReady();
  const db = await getDb();

  const [settings] = await db.select().from(websiteSettings).where(eq(websiteSettings.id, 1)).limit(1);
  const priests = await db
    .select()
    .from(priestProfiles)
    .where(eq(priestProfiles.isCurrent, true))
    .orderBy(asc(priestProfiles.displayOrder));

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader
        parishName={settings?.parishName}
        ministryName={settings?.ministryName}
      />

      <main id="main-content" className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-12">
        <header className="border-b border-charcoal pb-4 mb-10">
          <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold mb-1">
            Pastoral Oversight
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-burgundy">
            Parish Priest & Spiritual Guidance
          </h1>
        </header>

        <div className="space-y-10">
          {priests.map((priest) => (
            <article key={priest.id} className="bg-white border border-warmgrey-border p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row gap-6 items-start">
                {priest.photoUrl ? (
                  <img
                    src={priest.photoUrl}
                    alt={priest.fullName}
                    loading="lazy"
                    decoding="async"
                    className="w-36 aspect-[4/5] object-cover border border-warmgrey-border shrink-0"
                  />
                ) : null}
                <div>
                  <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold">
                    {priest.roleTitle}
                  </p>
                  <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-burgundy mt-1">
                    {priest.fullName}
                  </h2>
                  {priest.spiritualMessage && (
                    <div className="mt-4">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                        Spiritual Message
                      </h3>
                      <p className="text-charcoal/90 whitespace-pre-line leading-relaxed">
                        {priest.spiritualMessage}
                      </p>
                    </div>
                  )}
                  {priest.guidanceNotes && (
                    <div className="mt-5 pt-4 border-t border-warmgrey-border">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                        Guidance for Altar Servers
                      </h3>
                      <p className="text-sm text-charcoal/85 whitespace-pre-line leading-relaxed">
                        {priest.guidanceNotes}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </main>

      <PublicFooter
        parishName={settings?.parishName}
        parishAddress={settings?.parishAddress}
        parishEmail={settings?.parishEmail}
      />
    </div>
  );
}
