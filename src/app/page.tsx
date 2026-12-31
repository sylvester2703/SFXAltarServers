import Link from "next/link";
import { and, asc, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import {
  altarServerProfiles,
  animatorProfiles,
  announcements,
  dutyAssignments,
  events,
  feasts,
  galleryAlbums,
  massServices,
  novenas,
  priestProfiles,
  websiteSettings,
} from "@/db/schema";
import { PublicHeader } from "@/components/PublicHeader";
import { PublicFooter } from "@/components/PublicFooter";
import { HomeServingSchedule } from "@/components/HomeServingSchedule";
import { formatDateIST, formatDateTimeIST, formatTime12h, todayISODateIST } from "@/lib/timezone";
import { parseParishSchedule, resolveParishEmail, resolveParishPhone } from "@/lib/parish-schedule";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "St. Francis Xavier Church, Chinchwad — Altar Servers (SFX Chinchwad)",
  description:
    "Official Altar Servers platform of St. Francis Xavier's Church, Chinchwad, Pune (Diocese of Poona). View Sunday & weekday Mass timings, serving rosters, Velankanni & St. Francis Xavier novenas, feasts, and online registration.",
  path: "/",
});

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await ensureDatabaseReady();
  const db = await getDb();

  const today = todayISODateIST();
  const startOfTodayIST = new Date(`${today}T00:00:00+05:30`);

  const [
    [settingsRow],
    [priest],
    publishedServices,
    upcomingEvents,
    publicNotices,
    publicAnimators,
    recentAlbums,
    [nextFeast],
    activeNovenas,
  ] = await Promise.all([
    db.select().from(websiteSettings).where(eq(websiteSettings.id, 1)).limit(1),
    db.select().from(priestProfiles).where(eq(priestProfiles.isCurrent, true)).limit(1),
    db
      .select()
      .from(massServices)
      .where(eq(massServices.status, "published"))
      .orderBy(asc(massServices.serviceDate), asc(massServices.massTime)),
    db
      .select()
      .from(events)
      .where(and(eq(events.isPublic, true), gte(events.startAt, startOfTodayIST)))
      .orderBy(events.startAt)
      .limit(5),
    db
      .select()
      .from(announcements)
      .where(eq(announcements.status, "published"))
      .orderBy(desc(announcements.isPinned), desc(announcements.publishAt))
      .limit(4),
    db
      .select()
      .from(animatorProfiles)
      .where(eq(animatorProfiles.isActive, true))
      .orderBy(animatorProfiles.displayOrder)
      .limit(3),
    db
      .select({
        id: galleryAlbums.id,
        title: galleryAlbums.title,
        slug: galleryAlbums.slug,
        category: galleryAlbums.category,
        description: galleryAlbums.description,
        eventDate: galleryAlbums.eventDate,
        eventYear: galleryAlbums.eventYear,
        coverImageUrl: sql<string | null>`CASE WHEN ${galleryAlbums.coverImageUrl} LIKE 'data:%' THEN '/api/media/album-cover/' || ${galleryAlbums.id}::text ELSE ${galleryAlbums.coverImageUrl} END`,
      })
      .from(galleryAlbums)
      .where(eq(galleryAlbums.isPublic, true))
      .orderBy(desc(galleryAlbums.eventYear), desc(galleryAlbums.createdAt))
      .limit(3),
    db
      .select()
      .from(feasts)
      .where(and(eq(feasts.isPublished, true), gte(feasts.celebrationDate, today)))
      .orderBy(asc(feasts.celebrationDate))
      .limit(1),
    db.select().from(novenas).where(eq(novenas.isPublished, true)).limit(2),
  ]);

  const parishName = settingsRow?.parishName ?? "St. Francis Xavier's Church, Chinchwad";
  const ministryName = settingsRow?.ministryName ?? "SFX ALTAR SERVERS";
  const parishSchedule = parseParishSchedule(settingsRow?.massTimingsSummary);
  const parishPhone = resolveParishPhone(settingsRow?.parishPhone);
  const parishEmail = resolveParishEmail(settingsRow?.parishEmail);
  const officeHourLines = parishSchedule.officeHours
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const upcomingServices = publishedServices
    .filter((s) => s.serviceDate >= today)
    .slice(0, 12);

  const serviceIds = upcomingServices.map((s) => s.id);
  // Public serving roster: ONLY server names and which day/Mass they serve — NO duty roles exposed publicly
  const publicRosterRows =
    serviceIds.length > 0
      ? await db
          .select({
            massServiceId: dutyAssignments.massServiceId,
            serverName: altarServerProfiles.fullName,
          })
          .from(dutyAssignments)
          .innerJoin(altarServerProfiles, eq(dutyAssignments.altarServerId, altarServerProfiles.id))
          .where(inArray(dutyAssignments.massServiceId, serviceIds))
      : [];

  const serversByServiceId = new Map<string, string[]>();
  for (const row of publicRosterRows) {
    const list = serversByServiceId.get(row.massServiceId) ?? [];
    if (!list.includes(row.serverName)) {
      list.push(row.serverName);
    }
    serversByServiceId.set(row.massServiceId, list);
  }

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader parishName={parishName} ministryName={ministryName} />

      <main id="main-content" className="flex-1">
        {/* Authentic Church Photograph & Institutional Introduction */}
        <section className="bg-white border-b border-warmgrey-border">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10 md:py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold uppercase tracking-widest text-gold-dark mb-2">
                Diocese of Poona · {parishName}
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold text-burgundy leading-tight mb-3">
                St. Francis Xavier&apos;s Church, Chinchwad — Altar Servers
              </h1>
              <p className="font-serif text-lg sm:text-xl text-charcoal/90 italic mb-3">
                Serving at the Altar with Reverence and Humility
              </p>
              <p className="text-base text-charcoal/85 leading-relaxed mb-4 max-w-2xl">
                St. Francis Xavier&apos;s Church, Chinchwad (SFX Church Chinchwad) is a Roman Catholic
                parish under the Diocese of Poona, located on Service Road in Kalbhor Nagar, MIDC,
                Chinchwad, Pune.
                {priest && (
                  <span className="block mt-1 font-medium text-charcoal">
                    Parish Priest: {priest.fullName}.
                  </span>
                )}
              </p>
              <div className="flex flex-wrap gap-4 mt-5">
                <Link
                  href="/register"
                  className="bg-burgundy text-white px-5 py-2.5 text-sm font-semibold hover:bg-burgundy-dark transition-colors"
                >
                  Apply to Join SFX ALTAR SERVERS
                </Link>
                <Link
                  href="/calendar"
                  className="border border-burgundy text-burgundy px-5 py-2.5 text-sm font-semibold hover:bg-burgundy-muted transition-colors"
                >
                  View Liturgical Calendar
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <figure className="border border-warmgrey-border bg-ivory">
                <img
                  src="/images/church.jpg"
                  alt="St. Francis Xavier Church Chinchwad"
                  width={1200}
                  height={900}
                  fetchPriority="high"
                  className="w-full aspect-[4/3] object-cover"
                />
                <figcaption className="px-4 py-2.5 text-xs border-t border-warmgrey-border">
                  <a
                    href="https://maps.app.goo.gl/8imm1z5ZvYDC4LP99"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-burgundy font-medium hover:underline"
                  >
                    St. Francis Xavier Church Chinchwad
                  </a>
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        {/* Mass Timings & Public Serving Schedule (Names & Days only, no roles) */}
        <section className="max-w-[1440px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 bg-white border border-warmgrey-border p-6">
            <h2 className="font-serif text-2xl font-semibold text-burgundy border-b border-warmgrey-border pb-2 mb-4">
              Parish Mass Timings
            </h2>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-gold-dark">
                  Sunday Masses
                </dt>
                <dd className="text-charcoal mt-0.5">{parishSchedule.sundayMasses}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-gold-dark">
                  Weekdays (Monday – Friday)
                </dt>
                <dd className="text-charcoal mt-0.5">{parishSchedule.weekdayMasses}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-gold-dark">
                  Saturday
                </dt>
                <dd className="text-charcoal mt-0.5">{parishSchedule.saturdayMasses}</dd>
              </div>
              <div className="pt-3 border-t border-warmgrey-border text-xs text-warmgrey">
                <div>
                  <span className="font-semibold text-charcoal">Parish Office Hours:</span>
                  {officeHourLines.map((line, i) => (
                    <div key={i} className={i === 0 ? "mt-0.5" : ""}>
                      {line}
                    </div>
                  ))}
                </div>
                <div className="mt-2 space-y-1">
                  <div>Holiday and feast Mass timings may vary.</div>
                  <div className="font-bold text-charcoal">Call {parishPhone}</div>
                </div>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-7 bg-white border border-warmgrey-border p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-warmgrey-border pb-2 mb-4">
              <h2 className="font-serif text-2xl font-semibold text-charcoal">
                Altar Servers Serving Schedule
              </h2>
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="/api/schedules/public-pdf"
                  className="bg-burgundy text-white px-3 py-1 text-xs font-semibold hover:bg-burgundy-light"
                >
                  Download Schedule (PDF)
                </a>
                <Link href="/login" className="text-xs font-semibold text-burgundy hover:underline">
                  Sign in for Duty Details
                </Link>
              </div>
            </div>
            {upcomingServices.length === 0 ? (
              <p className="text-sm text-warmgrey py-4">
                Upcoming Mass serving schedules will appear here once published by the Animators.
              </p>
            ) : (
              <HomeServingSchedule
                services={upcomingServices.map((svc) => ({
                  id: svc.id,
                  title: svc.title,
                  dateLabel: formatDateIST(svc.serviceDate),
                  timeLabel: formatTime12h(svc.massTime),
                  servers: serversByServiceId.get(svc.id) ?? [],
                }))}
              />
            )}
          </div>
        </section>

        {/* Events & Announcements */}
        <section className="max-w-[1440px] mx-auto px-4 sm:px-6 pb-12 grid grid-cols-1 lg:grid-cols-2 gap-12">
          <div>
            <div className="flex items-baseline justify-between border-b border-charcoal pb-2 mb-5">
              <h2 className="font-serif text-2xl font-semibold text-charcoal">
                Upcoming Celebrations & Novenas
              </h2>
              <Link href="/calendar" className="text-xs font-semibold text-burgundy hover:underline">
                Full Calendar
              </Link>
            </div>
            {nextFeast && (
              <div className="border-l-2 border-gold pl-4 mb-5">
                <div className="text-xs uppercase tracking-wider text-gold-dark font-semibold">
                  Upcoming Feast
                </div>
                <div className="font-serif text-xl font-semibold text-burgundy">
                  {nextFeast.title}
                </div>
                <div className="text-xs text-warmgrey">
                  {nextFeast.referenceDateLabel}
                  {nextFeast.celebrationDate
                    ? ` · ${formatDateIST(nextFeast.celebrationDate)}`
                    : ""}
                </div>
              </div>
            )}
            <div className="space-y-2 text-sm border-b border-warmgrey-border pb-4 mb-4">
              {activeNovenas.map((n) => (
                <div key={n.id} className="flex items-baseline justify-between gap-2">
                  <Link
                    href={`/novenas/${n.slug}`}
                    className="font-medium text-burgundy hover:underline"
                  >
                    {n.title}
                  </Link>
                  <span className="text-xs text-warmgrey shrink-0">Year {n.activeYear}</span>
                </div>
              ))}
            </div>
            {upcomingEvents.length > 0 && (
              <ul className="divide-y divide-warmgrey-border">
                {upcomingEvents.map((ev) => (
                  <li key={ev.id} className="py-3">
                    <div className="text-xs uppercase tracking-wider text-gold-dark font-semibold">
                      {formatDateTimeIST(ev.startAt)} · {ev.eventType}
                    </div>
                    <div className="font-medium text-charcoal mt-0.5">{ev.title}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <div className="flex items-baseline justify-between border-b border-charcoal pb-2 mb-5">
              <h2 className="font-serif text-2xl font-semibold text-charcoal">
                Announcements & Notices
              </h2>
              <Link
                href="/announcements"
                className="text-xs font-semibold text-burgundy hover:underline"
              >
                All Notices
              </Link>
            </div>
            {publicNotices.filter((n) => n.targetAudience === "public").length === 0 ? (
              <p className="text-sm text-warmgrey">No public notices posted at this time.</p>
            ) : (
              <ul className="divide-y divide-warmgrey-border">
                {publicNotices
                  .filter((n) => n.targetAudience === "public")
                  .map((notice) => (
                    <li key={notice.id} className="py-3.5">
                      <div className="flex items-center gap-2 text-xs text-warmgrey">
                        <span className="uppercase tracking-wider font-semibold text-burgundy">
                          {notice.category}
                        </span>
                        {notice.isPinned && (
                          <span className="text-gold-dark font-semibold">· Pinned</span>
                        )}
                        {notice.publishAt && <span>· {formatDateIST(notice.publishAt)}</span>}
                      </div>
                      <h3 className="font-serif text-lg font-semibold text-charcoal mt-0.5">
                        {notice.title}
                      </h3>
                      <p className="text-sm text-charcoal/80 line-clamp-2 mt-1">{notice.content}</p>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </section>

        {/* Animator Team Introduction */}
        <section className="bg-white border-y border-warmgrey-border py-12">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6">
            <div className="flex items-baseline justify-between border-b border-charcoal pb-2 mb-6">
              <h2 className="font-serif text-2xl font-semibold text-charcoal">
                Altar Server Animators
              </h2>
              <Link href="/animators" className="text-xs font-semibold text-burgundy hover:underline">
                Meet All Animators
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {publicAnimators.map((anim) => (
                <article key={anim.id} className="border-t-2 border-gold pt-4">
                  <h3 className="font-serif text-xl font-semibold text-burgundy">
                    {anim.fullName}
                  </h3>
                  <p className="text-xs uppercase tracking-wider text-warmgrey mt-0.5">
                    {anim.designation}
                  </p>
                  {anim.responsibilities && (
                    <p className="text-sm text-charcoal/85 mt-2">{anim.responsibilities}</p>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Recent Gallery & Parish Location / Amenities */}
        <section className="max-w-[1440px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-6">
            <div className="flex items-baseline justify-between border-b border-charcoal pb-2 mb-5">
              <h2 className="font-serif text-2xl font-semibold text-charcoal">
                Parish Gallery Albums
              </h2>
              <Link href="/gallery" className="text-xs font-semibold text-burgundy hover:underline">
                Open Gallery
              </Link>
            </div>
            <div className="divide-y divide-warmgrey-border">
              {recentAlbums.map((alb) => (
                <div key={alb.id} className="py-3 flex items-baseline justify-between gap-4">
                  <div>
                    <Link
                      href={`/gallery?album=${alb.slug}`}
                      className="font-medium text-burgundy hover:underline"
                    >
                      {alb.title}
                    </Link>
                    <p className="text-xs text-warmgrey mt-0.5">
                      {alb.category} · {alb.eventYear}
                    </p>
                  </div>
                  <span className="text-xs text-warmgrey shrink-0">
                    {alb.eventDate ? formatDateIST(alb.eventDate) : alb.eventYear}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 bg-parchment border border-warmgrey-border p-6">
            <h2 className="font-serif text-2xl font-semibold text-burgundy mb-2">
              Location, Contact & Parish Amenities
            </h2>
            <p className="text-sm text-charcoal/85 mb-2">
              <span className="font-semibold">Address:</span> {settingsRow?.parishAddress}
            </p>
            <p className="text-sm text-charcoal/85">
              <span className="font-semibold">Phone:</span> {parishPhone} ·{" "}
              <span className="font-semibold">Email:</span> {parishEmail}
            </p>
            <p className="text-xs text-warmgrey mt-2">
              Amenities: Free parking lot, wheelchair-accessible entrance and parking, and restrooms.
            </p>
            <div className="mt-4 pt-4 border-t border-warmgrey-border flex flex-wrap items-center justify-between gap-3 text-sm">
              <a
                href="https://maps.app.goo.gl/8imm1z5ZvYDC4LP99"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-burgundy hover:underline"
              >
                Open in Google Maps &rarr;
              </a>
              <a
                href="https://www.poonadiocese.org/parish/pune/SaintFrancisXavier.aspx"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-burgundy hover:underline"
              >
                Diocese of Poona Listing &rarr;
              </a>
              <Link href="/contact" className="font-semibold text-burgundy hover:underline">
                Full Contact Details
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter
        parishName={parishName}
        parishAddress={settingsRow?.parishAddress}
        parishEmail={parishEmail}
      />
    </div>
  );
}
