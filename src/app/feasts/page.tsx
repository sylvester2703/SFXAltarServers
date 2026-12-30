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
  const dbFeasts = await db
    .select()
    .from(feasts)
    .where(eq(feasts.isPublished, true))
    .orderBy(desc(feasts.year), feasts.celebrationDate);

  const curated2027Feasts = [
    {
      id: "curated-2027-mary-mother-of-god",
      slug: "mary-mother-of-god-2027",
      title: "Solemnity of Mary, the Holy Mother of God",
      referenceDateLabel: "1 January",
      celebrationDate: "2027-01-01",
      year: 2027,
      description:
        "Solemnity honouring the Blessed Virgin Mary as Mother of God and welcoming the New Year in prayer.",
    },
    {
      id: "curated-2027-epiphany",
      slug: "epiphany-2027",
      title: "The Epiphany of the Lord",
      referenceDateLabel: "3 January",
      celebrationDate: "2027-01-03",
      year: 2027,
      description: "Celebration of the manifestation of Christ to the nations through the Magi.",
    },
    {
      id: "curated-2027-st-joseph",
      slug: "st-joseph-2027",
      title: "Solemnity of St. Joseph, Spouse of the Blessed Virgin Mary",
      referenceDateLabel: "19 March",
      celebrationDate: "2027-03-19",
      year: 2027,
      description: "Patronal feast honouring St. Joseph, protector of the Holy Family and the Church.",
    },
    {
      id: "curated-2027-annunciation",
      slug: "annunciation-2027",
      title: "Solemnity of the Annunciation of the Lord",
      referenceDateLabel: "25 March",
      celebrationDate: "2027-03-25",
      year: 2027,
      description: "Marian solemnity commemorating the Angel Gabriel's message to the Blessed Virgin Mary.",
    },
    {
      id: "curated-2027-our-lady-of-fatima",
      slug: "our-lady-of-fatima-2027",
      title: "Our Lady of Fatima",
      referenceDateLabel: "13 May",
      celebrationDate: "2027-05-13",
      year: 2027,
      description: "Marian feast commemorating the apparitions of Our Lady at Fatima and prayer for peace.",
    },
    {
      id: "curated-2027-pentecost",
      slug: "pentecost-2027",
      title: "Pentecost Sunday",
      referenceDateLabel: "16 May",
      celebrationDate: "2027-05-16",
      year: 2027,
      description: "Solemnity celebrating the descent of the Holy Spirit upon the Apostles.",
    },
    {
      id: "curated-2027-st-anthony",
      slug: "st-anthony-of-padua-2027",
      title: "Feast of St. Anthony of Padua",
      referenceDateLabel: "13 June",
      celebrationDate: "2027-06-13",
      year: 2027,
      description: "Feast of St. Anthony of Padua, Priest and Doctor of the Church, beloved by parishioners.",
    },
    {
      id: "curated-2027-john-the-baptist",
      slug: "nativity-john-the-baptist-2027",
      title: "Nativity of St. John the Baptist",
      referenceDateLabel: "24 June",
      celebrationDate: "2027-06-24",
      year: 2027,
      description: "Solemnity celebrating the birth of St. John the Baptist, precursor of Christ.",
    },
    {
      id: "curated-2027-peter-and-paul",
      slug: "ss-peter-and-paul-2027",
      title: "Solemnity of Ss. Peter and Paul, Apostles",
      referenceDateLabel: "29 June",
      celebrationDate: "2027-06-29",
      year: 2027,
      description: "Solemnity honouring the two great pillars of the Church, St. Peter and St. Paul.",
    },
    {
      id: "curated-2027-st-thomas",
      slug: "st-thomas-apostle-of-india-2027",
      title: "Feast of St. Thomas, Apostle of India",
      referenceDateLabel: "3 July",
      celebrationDate: "2027-07-03",
      year: 2027,
      description: "Solemnity in India honouring St. Thomas the Apostle, who brought the Gospel to India.",
    },
    {
      id: "curated-2027-assumption",
      slug: "assumption-of-mary-2027",
      title: "Solemnity of the Assumption of the Blessed Virgin Mary",
      referenceDateLabel: "15 August",
      celebrationDate: "2027-08-15",
      year: 2027,
      description: "Marian solemnity celebrating the Assumption of Mother Mary into heaven, coinciding with India's Independence Day.",
    },
    {
      id: "curated-2027-queenship-of-mary",
      slug: "queenship-of-mary-2027",
      title: "Queenship of the Blessed Virgin Mary",
      referenceDateLabel: "22 August",
      celebrationDate: "2027-08-22",
      year: 2027,
      description: "Marian memorial honouring Mother Mary as Queen of Heaven and Earth.",
    },
    {
      id: "curated-2027-nativity-of-mary-velankanni",
      slug: "nativity-of-mary-velankanni-2027",
      title: "Nativity of the Blessed Virgin Mary (Our Lady of Good Health, Velankanni)",
      referenceDateLabel: "8 September",
      celebrationDate: "2027-09-08",
      year: 2027,
      description: "Birthday of Mother Mary and Feast of Our Lady of Good Health, Velankanni, celebrated with a nine-day parish novena.",
    },
    {
      id: "curated-2027-our-lady-of-rosary",
      slug: "our-lady-of-the-rosary-2027",
      title: "Our Lady of the Rosary",
      referenceDateLabel: "7 October",
      celebrationDate: "2027-10-07",
      year: 2027,
      description: "Marian feast celebrating the Holy Rosary and devotion to Mother Mary.",
    },
    {
      id: "curated-2027-all-saints",
      slug: "all-saints-2027",
      title: "Solemnity of All Saints",
      referenceDateLabel: "1 November",
      celebrationDate: "2027-11-01",
      year: 2027,
      description: "Solemnity honouring all the saints of the Church in heaven.",
    },
    {
      id: "curated-2027-all-souls",
      slug: "all-souls-2027",
      title: "Commemoration of All the Faithful Departed (All Souls' Day)",
      referenceDateLabel: "2 November",
      celebrationDate: "2027-11-02",
      year: 2027,
      description: "Day of prayer and Holy Masses offered for all departed souls.",
    },
    {
      id: "curated-2027-christ-the-king",
      slug: "christ-the-king-2027",
      title: "Solemnity of Our Lord Jesus Christ, King of the Universe",
      referenceDateLabel: "21 November",
      celebrationDate: "2027-11-21",
      year: 2027,
      description: "Concluding Sunday of the liturgical year celebrating Christ the King.",
    },
    {
      id: "curated-2027-st-francis-xavier",
      slug: "st-francis-xavier-2027",
      title: "Solemnity of St. Francis Xavier (Parish Patron Feast)",
      referenceDateLabel: "3 December",
      celebrationDate: "2027-12-03",
      year: 2027,
      description: "Annual Parish Feast of St. Francis Xavier, Patron of our Church and Co-Patron of the Missions.",
    },
    {
      id: "curated-2027-immaculate-conception",
      slug: "immaculate-conception-2027",
      title: "Solemnity of the Immaculate Conception of the Blessed Virgin Mary",
      referenceDateLabel: "8 December",
      celebrationDate: "2027-12-08",
      year: 2027,
      description: "Marian solemnity celebrating Mother Mary preserved free from original sin.",
    },
    {
      id: "curated-2027-christmas",
      slug: "christmas-2027",
      title: "The Nativity of the Lord (Christmas)",
      referenceDateLabel: "25 December",
      celebrationDate: "2027-12-25",
      year: 2027,
      description: "Solemnity of the Birth of Jesus Christ with Midnight Mass and Christmas Day Masses.",
    },
  ];

  const existingKeys = new Set(
    dbFeasts.map((f) => `${f.year}:${f.celebrationDate ?? f.title.toLowerCase()}`)
  );
  const allFeasts = [
    ...dbFeasts,
    ...curated2027Feasts.filter(
      (cf) => !existingKeys.has(`${cf.year}:${cf.celebrationDate}`)
    ),
  ].sort((a, b) => {
    if (b.year !== a.year) return b.year - a.year;
    return (a.celebrationDate ?? "").localeCompare(b.celebrationDate ?? "");
  });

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
