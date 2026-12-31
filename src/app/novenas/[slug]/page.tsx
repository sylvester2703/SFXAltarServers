import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { novenaDays, novenas, websiteSettings } from "@/db/schema";
import { PublicHeader } from "@/components/PublicHeader";
import { PublicFooter } from "@/components/PublicFooter";
import { formatDateIST, formatTime12h } from "@/lib/timezone";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const isVelankanni = slug.includes("velankanni");
  const title = isVelankanni
    ? "Our Lady of Good Health (Velankanni) Novena — St. Francis Xavier Church, Chinchwad"
    : "St. Francis Xavier Novena — St. Francis Xavier Church, Chinchwad";
  const description = isVelankanni
    ? "Nine-day Novena schedule, Mass timings, and prayers for Our Lady of Good Health (Velankanni) at St. Francis Xavier's Church, Chinchwad, Pune."
    : "Nine-day Novena schedule, Mass timings, and prayers for St. Francis Xavier Feast at St. Francis Xavier's Church, Chinchwad, Pune.";

  return buildPageMetadata({
    title,
    description,
    path: `/novenas/${slug}`,
  });
}

export default async function NovenaPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await ensureDatabaseReady();
  const { slug } = await params;
  const db = await getDb();

  const [settings] = await db.select().from(websiteSettings).where(eq(websiteSettings.id, 1)).limit(1);
  const [novena] = await db.select().from(novenas).where(eq(novenas.slug, slug)).limit(1);

  if (!novena || !novena.isPublished) {
    notFound();
  }

  const days = await db
    .select()
    .from(novenaDays)
    .where(and(eq(novenaDays.novenaId, novena.id), eq(novenaDays.year, novena.activeYear)))
    .orderBy(asc(novenaDays.dayNumber));

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader
        parishName={settings?.parishName}
        ministryName={settings?.ministryName}
      />

      <main id="main-content" className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-12">
        <div className="flex flex-wrap gap-3 mb-6 text-xs font-semibold uppercase tracking-wider">
          <Link
            href="/novenas/velankanni"
            className={`px-3 py-1.5 border ${
              slug === "velankanni"
                ? "bg-burgundy text-white border-burgundy"
                : "bg-white text-charcoal border-warmgrey-border"
            }`}
          >
            Our Lady of Good Health — Velankanni
          </Link>
          <Link
            href="/novenas/st-francis-xavier"
            className={`px-3 py-1.5 border ${
              slug === "st-francis-xavier"
                ? "bg-burgundy text-white border-burgundy"
                : "bg-white text-charcoal border-warmgrey-border"
            }`}
          >
            St. Francis Xavier Novena
          </Link>
          <Link
            href="/feasts"
            className="px-3 py-1.5 border bg-white text-charcoal border-warmgrey-border hover:border-burgundy"
          >
            Other Feasts & Celebrations
          </Link>
        </div>

        <header className="border-b border-charcoal pb-4 mb-8">
          <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold mb-1">
            {novena.traditionalDateLabel.replace(/\s*\(Parish schedule editable annually\)/gi, "")}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-burgundy">
            {novena.title}
          </h1>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-10">
          <section>
            <h2 className="font-serif text-xl font-semibold text-charcoal mb-2">
              Introduction & Spiritual Significance
            </h2>
            <p className="text-sm text-charcoal/85 leading-relaxed mb-3">{novena.introduction}</p>
            <p className="text-sm text-charcoal/85 leading-relaxed">
              {novena.spiritualSignificance}
            </p>
          </section>

          <section className="bg-white border border-warmgrey-border p-5">
            <h2 className="font-serif text-xl font-semibold text-burgundy mb-2">
              Parish-Approved Novena Prayers
            </h2>
            <p className="text-sm text-charcoal/85 whitespace-pre-line leading-relaxed">
              {novena.prayersText}
            </p>
          </section>
        </div>

        <section>
          <div className="flex items-baseline justify-between border-b border-charcoal pb-2 mb-4">
            <h2 className="font-serif text-2xl font-semibold text-charcoal">
              Nine-Day Novena & Feast Schedule ({novena.activeYear})
            </h2>
            <span className="text-xs text-warmgrey">
              Configurable annually by SFX Altar Servers Animators
            </span>
          </div>

          <div className="overflow-x-auto bg-white border border-warmgrey-border">
            <table className="editorial-table">
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Date</th>
                  <th>Theme</th>
                  <th>Mass Time</th>
                  <th>Reporting</th>
                  <th>Celebrant & Notes</th>
                </tr>
              </thead>
              <tbody>
                {days
                  .filter((d) => d.isPublished)
                  .map((d) => (
                    <tr key={d.id}>
                      <td className="font-semibold text-burgundy whitespace-nowrap">
                        {d.dayNumber === 10 ? "Feast Day" : `Day ${d.dayNumber}`}
                      </td>
                      <td className="whitespace-nowrap text-sm">
                        {d.celebrationDate ? formatDateIST(d.celebrationDate) : "TBA"}
                      </td>
                      <td className="text-sm">{d.theme ?? "—"}</td>
                      <td className="whitespace-nowrap text-sm">{formatTime12h(d.massTime)}</td>
                      <td className="whitespace-nowrap text-sm">
                        {formatTime12h(d.reportingTime)}
                      </td>
                      <td className="text-xs text-warmgrey">
                        {d.celebrant && <div>Celebrant: {d.celebrant}</div>}
                        {d.specialInstructions && <div>{d.specialInstructions}</div>}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <PublicFooter
        parishName={settings?.parishName}
        parishAddress={settings?.parishAddress}
        parishEmail={settings?.parishEmail}
      />
    </div>
  );
}
