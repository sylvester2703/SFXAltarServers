import { desc, eq } from "drizzle-orm";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { feasts, massServices, websiteSettings } from "@/db/schema";
import { PublicHeader } from "@/components/PublicHeader";
import { PublicFooter } from "@/components/PublicFooter";
import { formatDateIST, formatTime12h } from "@/lib/timezone";
import { buildPageMetadata } from "@/lib/seo";

function cleanReferenceLabel(label: string | null | undefined): string {
  if (!label) return "";
  return label
    .replace(/\(Parish schedule editable annually\)/gi, "")
    .replace(/Configurable annually by SFX Altar Servers Animators/gi, "")
    .replace(/Configurable annually/gi, "")
    .replace(/\s*·\s*$/g, "")
    .replace(/^\s*·\s*/g, "")
    .trim();
}

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "Feasts & Solemnities — St. Francis Xavier Church, Chinchwad",
  description:
    "Feast day Mass timings and liturgical celebrations at St. Francis Xavier's Church, Chinchwad, Pune — St. Francis Xavier Feast, Velankanni Feast, Christmas, and Holy Week.",
  path: "/feasts",
});

export default async function FeastsPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  await ensureDatabaseReady();
  const db = await getDb();
  const { year } = await searchParams;

  const [settings] = await db.select().from(websiteSettings).where(eq(websiteSettings.id, 1)).limit(1);
  const allFeasts = await db
    .select()
    .from(feasts)
    .where(eq(feasts.isPublished, true))
    .orderBy(desc(feasts.year), feasts.celebrationDate);

  const years = Array.from(new Set(allFeasts.map((f) => f.year))).sort((a, b) => b - a);
  const selectedYear = year ? Number(year) : undefined;
  const visible = selectedYear ? allFeasts.filter((f) => f.year === selectedYear) : allFeasts;

  const publishedServices = await db
    .select()
    .from(massServices)
    .where(eq(massServices.status, "published"));

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader
        parishName={settings?.parishName}
        ministryName={settings?.ministryName}
      />

      <main id="main-content" className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-12">
        <header className="border-b border-charcoal pb-4 mb-6">
          <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold mb-1">
            Liturgical Celebrations & Archives
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-burgundy">
            Feasts & Solemnities
          </h1>
        </header>

        <div className="flex flex-wrap gap-2 mb-8">
          <a
            href="/feasts"
            className={`px-3 py-1.5 text-xs font-semibold border ${
              !selectedYear
                ? "bg-burgundy text-white border-burgundy"
                : "bg-white text-charcoal border-warmgrey-border"
            }`}
          >
            All Years
          </a>
          {years.map((y) => (
            <a
              key={y}
              href={`/feasts?year=${y}`}
              className={`px-3 py-1.5 text-xs font-semibold border ${
                selectedYear === y
                  ? "bg-burgundy text-white border-burgundy"
                  : "bg-white text-charcoal border-warmgrey-border"
              }`}
            >
              {y}
            </a>
          ))}
        </div>

        <div className="space-y-8">
          {visible.map((feast) => {
            const linkedServices = publishedServices.filter((s) => s.feastId === feast.id);
            const cleanedRef = cleanReferenceLabel(feast.referenceDateLabel);
            const parishDate = feast.celebrationDate
              ? `Parish Date: ${formatDateIST(feast.celebrationDate)}`
              : "";
            const subtitle = [cleanedRef, parishDate].filter(Boolean).join(" · ");
            return (
              <article key={feast.id} className="bg-white border border-warmgrey-border p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-serif text-2xl font-semibold text-burgundy">{feast.title}</h2>
                </div>
                {subtitle && (
                  <p className="text-xs text-gold-dark font-semibold mt-1">{subtitle}</p>
                )}
                {feast.description && (
                  <p className="text-sm text-charcoal/85 mt-3">{feast.description}</p>
                )}

                {linkedServices.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-warmgrey-border">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-warmgrey mb-2">
                      Scheduled Liturgical Services
                    </h3>
                    <ul className="space-y-1 text-sm">
                      {linkedServices.map((s) => (
                        <li key={s.id} className="flex flex-wrap gap-3">
                          <span className="font-medium">{s.title}</span>
                          <span className="text-warmgrey">
                            {formatDateIST(s.serviceDate)} · Mass {formatTime12h(s.massTime)} (Report{" "}
                            {formatTime12h(s.reportingTime)})
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            );
          })}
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
