import { asc, eq } from "drizzle-orm";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { events, websiteSettings } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { PublicHeader } from "@/components/PublicHeader";
import { PublicFooter } from "@/components/PublicFooter";
import { CalendarClient } from "@/components/CalendarClient";
import { buildPageMetadata } from "@/lib/seo";
import { getRomanCatholicSaintFeasts } from "@/lib/roman-catholic-feasts";
import { getCcbiOrdoCalendarEvents } from "@/lib/ccbi-ordo-2027";
import { currentYearIST } from "@/lib/timezone";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "Liturgical & Parish Calendar — St. Francis Xavier Church, Chinchwad",
  description:
    "Monthly and annual liturgical calendar for St. Francis Xavier's Church, Chinchwad — feast days, novenas, practices, and Altar Servers events.",
  path: "/calendar",
});

export default async function CalendarPage() {
  await ensureDatabaseReady();
  const db = await getDb();
  const user = await getCurrentUser();

  const [settings] = await db.select().from(websiteSettings).where(eq(websiteSettings.id, 1)).limit(1);
  const rows = user
    ? await db.select().from(events).orderBy(asc(events.startAt))
    : await db.select().from(events).where(eq(events.isPublic, true)).orderBy(asc(events.startAt));

  const dbEvents = rows
    .filter(
      (r) =>
        r.title !== "Sunday Holy Mass — Morning Service" &&
        !(r.description ?? "").includes("sample schedule — edit via portal")
    )
    .map((r) => ({
      id: r.id,
      title: r.title,
      eventType: r.eventType,
      startAt: r.startAt.toISOString(),
      endAt: r.endAt ? r.endAt.toISOString() : null,
      venue: r.venue,
      description: r.description,
      isPublic: r.isPublic,
      isCancelled: r.isCancelled,
    }));

  const year = currentYearIST();
  const ordoEvents = getCcbiOrdoCalendarEvents();
  const ordoDateSet = new Set(ordoEvents.map((e) => e.startAt.slice(0, 10)));
  const saintFeasts = getRomanCatholicSaintFeasts([year, year + 1]).filter(
    (sf) => !ordoDateSet.has(sf.startAt.slice(0, 10))
  );
  const serialized = [...dbEvents, ...ordoEvents, ...saintFeasts].sort((a, b) =>
    a.startAt.localeCompare(b.startAt)
  );

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader
        parishName={settings?.parishName}
        ministryName={settings?.ministryName}
      />

      <main id="main-content" className="flex-1 max-w-[1440px] mx-auto w-full px-4 sm:px-6 py-12">
        <header className="border-b border-charcoal pb-4 mb-8">
          <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold mb-1">
            Parish Schedule & Liturgical Year
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-burgundy">
            Liturgical &amp; Parish Calendar
          </h1>
        </header>

        <CalendarClient initialEvents={serialized} />
      </main>

      <PublicFooter
        parishName={settings?.parishName}
        parishAddress={settings?.parishAddress}
        parishEmail={settings?.parishEmail}
      />
    </div>
  );
}
