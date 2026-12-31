import { desc, eq } from "drizzle-orm";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { announcements, websiteSettings } from "@/db/schema";
import { PublicHeader } from "@/components/PublicHeader";
import { PublicFooter } from "@/components/PublicFooter";
import { formatDateIST } from "@/lib/timezone";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "Announcements & Notices — St. Francis Xavier Church, Chinchwad",
  description:
    "Official Altar Servers notices, practice schedules, novena updates, and parish announcements for St. Francis Xavier's Church, Chinchwad, Pune.",
  path: "/announcements",
});

export default async function AnnouncementsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  await ensureDatabaseReady();
  const db = await getDb();
  const { category } = await searchParams;

  const [settings] = await db.select().from(websiteSettings).where(eq(websiteSettings.id, 1)).limit(1);
  const all = await db
    .select()
    .from(announcements)
    .where(eq(announcements.status, "published"))
    .orderBy(desc(announcements.isPinned), desc(announcements.publishAt), desc(announcements.createdAt));

  const now = new Date();
  const publicItems = all.filter((a) => {
    if (a.targetAudience !== "public") return false;
    if (a.expiresAt && new Date(a.expiresAt) < now) return false;
    if (category && category !== "all" && a.category !== category) return false;
    return true;
  });

  const categories = Array.from(
    new Set(all.filter((a) => a.targetAudience === "public").map((a) => a.category))
  );

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader
        parishName={settings?.parishName}
        ministryName={settings?.ministryName}
      />

      <main id="main-content" className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-12">
        <header className="border-b border-charcoal pb-4 mb-6">
          <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold mb-1">
            Parish Communications
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-burgundy">
            Announcements & Notices
          </h1>
        </header>

        <div className="flex flex-wrap gap-2 mb-8">
          <a
            href="/announcements"
            className={`px-3 py-1.5 text-xs font-semibold border ${
              !category || category === "all"
                ? "bg-burgundy text-white border-burgundy"
                : "bg-white text-charcoal border-warmgrey-border hover:border-burgundy"
            }`}
          >
            All Categories
          </a>
          {categories.map((cat) => (
            <a
              key={cat}
              href={`/announcements?category=${encodeURIComponent(cat)}`}
              className={`px-3 py-1.5 text-xs font-semibold border ${
                category === cat
                  ? "bg-burgundy text-white border-burgundy"
                  : "bg-white text-charcoal border-warmgrey-border hover:border-burgundy"
              }`}
            >
              {cat}
            </a>
          ))}
        </div>

        {publicItems.length === 0 ? (
          <p className="text-warmgrey text-sm py-8 border-t border-warmgrey-border">
            No announcements match the selected filter.
          </p>
        ) : (
          <div className="divide-y divide-warmgrey-border border-t border-warmgrey-border">
            {publicItems.map((item) => (
              <article key={item.id} className="py-6">
                <div className="flex flex-wrap items-center gap-3 text-xs text-warmgrey mb-1.5">
                  <span className="uppercase tracking-wider font-semibold text-burgundy">
                    {item.category}
                  </span>
                  {item.isPinned && (
                    <span className="px-2 py-0.5 bg-gold-muted text-gold-dark font-semibold">
                      Pinned
                    </span>
                  )}
                  {item.priority === "urgent" && (
                    <span className="px-2 py-0.5 bg-burgundy text-white font-semibold">
                      Urgent
                    </span>
                  )}
                  <span>
                    Published: {item.publishAt ? formatDateIST(item.publishAt) : formatDateIST(item.createdAt)}
                  </span>
                </div>
                <h2 className="font-serif text-2xl font-semibold text-charcoal">{item.title}</h2>
                <p className="text-charcoal/85 mt-2 whitespace-pre-line leading-relaxed">
                  {item.content}
                </p>
              </article>
            ))}
          </div>
        )}
      </main>

      <PublicFooter
        parishName={settings?.parishName}
        parishAddress={settings?.parishAddress}
        parishEmail={settings?.parishEmail}
      />
    </div>
  );
}
