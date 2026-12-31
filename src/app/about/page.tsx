import { eq } from "drizzle-orm";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { contentPages, priestProfiles, websiteSettings } from "@/db/schema";
import { PublicHeader } from "@/components/PublicHeader";
import { PublicFooter } from "@/components/PublicFooter";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "About Altar Servers — St. Francis Xavier Church, Chinchwad",
  description:
    "Learn about the Altar Servers at St. Francis Xavier's Church, Chinchwad, Pune — mission, spiritual formation, liturgical responsibilities, and parish history.",
  path: "/about",
});

export default async function AboutPage() {
  await ensureDatabaseReady();
  const db = await getDb();

  const [settings] = await db.select().from(websiteSettings).where(eq(websiteSettings.id, 1)).limit(1);
  const [page] = await db.select().from(contentPages).where(eq(contentPages.slug, "about-us")).limit(1);
  const [priest] = await db
    .select()
    .from(priestProfiles)
    .where(eq(priestProfiles.isCurrent, true))
    .limit(1);

  const sections = (page?.sectionsJson ?? {}) as Record<string, string>;

  const orderedSections = [
    { key: "history", title: "History of SFX Altar Servers" },
    { key: "mission", title: "Our Mission" },
    { key: "vision", title: "Our Vision" },
    { key: "objectives", title: "Spiritual Objectives" },
    { key: "responsibilities", title: "Responsibilities of an Altar Server" },
    { key: "patronSaint", title: "Patron Saints of Altar Servers" },
    { key: "animatorsMessage", title: "Message from the Animators" },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader
        parishName={settings?.parishName}
        ministryName={settings?.ministryName}
      />

      <main id="main-content" className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-12">
        <header className="border-b border-charcoal pb-4 mb-8">
          <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold mb-1">
            {settings?.parishName}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-burgundy">
            {page?.title ?? "About SFX Altar Servers"}
          </h1>
        </header>

        <div className="space-y-8">
          {orderedSections.map((sec) =>
            sections[sec.key] ? (
              <section key={sec.key} className="border-b border-warmgrey-border pb-6">
                <h2 className="font-serif text-2xl font-semibold text-charcoal mb-2">
                  {sec.title}
                </h2>
                <p className="text-charcoal/85 whitespace-pre-line leading-relaxed">
                  {(sections[sec.key] ?? "")
                    .replace(/\s*\(Parish-specific historical milestones can be added by Animators in the CMS\.\)/gi, "")
                    .trim()}
                </p>
              </section>
            ) : null
          )}

          {priest ? (
            <section className="bg-white border border-warmgrey-border p-6">
              <h2 className="font-serif text-2xl font-semibold text-burgundy mb-1">
                Message from the Parish Priest
              </h2>
              <p className="text-xs uppercase tracking-wider text-warmgrey mb-3">
                {priest.fullName} · {priest.roleTitle}
              </p>
              <p className="text-charcoal/85 whitespace-pre-line leading-relaxed">
                {priest.spiritualMessage}
              </p>
            </section>
          ) : null}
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
