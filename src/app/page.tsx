import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import {
  animatorProfiles,
  announcements,
  events,
  feasts,
  galleryAlbums,
  novenas,
  websiteSettings,
} from "@/db/schema";
import { PublicHeader } from "@/components/PublicHeader";
import { PublicFooter } from "@/components/PublicFooter";
import { formatDateIST, formatDateTimeIST } from "@/lib/timezone";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await ensureDatabaseReady();
  const db = await getDb();

  const [settingsRow] = await db.select().from(websiteSettings).where(eq(websiteSettings.id, 1)).limit(1);
  const parishName = settingsRow?.parishName ?? "St. Francis Xavier Church, Chinchwad";
  const ministryName = settingsRow?.ministryName ?? "Altar Servers Ministry";

  const upcomingEvents = await db
    .select()
    .from(events)
    .where(eq(events.isPublic, true))
    .orderBy(events.startAt)
    .limit(5);

  const publicNotices = await db
    .select()
    .from(announcements)
    .where(eq(announcements.status, "published"))
    .orderBy(desc(announcements.isPinned), desc(announcements.publishAt))
    .limit(4);

  const publicAnimators = await db
    .select()
    .from(animatorProfiles)
    .where(eq(animatorProfiles.isActive, true))
    .orderBy(animatorProfiles.displayOrder)
    .limit(3);

  const recentAlbums = await db
    .select()
    .from(galleryAlbums)
    .where(eq(galleryAlbums.isPublic, true))
    .orderBy(desc(galleryAlbums.eventYear), desc(galleryAlbums.createdAt))
    .limit(3);

  const [nextFeast] = await db
    .select()
    .from(feasts)
    .where(eq(feasts.isPublished, true))
    .orderBy(feasts.celebrationDate)
    .limit(1);

  const activeNovenas = await db
    .select()
    .from(novenas)
    .where(eq(novenas.isPublished, true))
    .limit(2);

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader parishName={parishName} ministryName={ministryName} />

      <main id="main-content" className="flex-1">
        {/* Restrained Institutional Introduction */}
        <section className="bg-white border-b border-warmgrey-border">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 md:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold uppercase tracking-widest text-gold-dark mb-2">
                {parishName}
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold text-burgundy leading-tight mb-4">
                Serving at the Altar with Reverence and Humility
              </h1>
              <p className="text-base sm:text-lg text-charcoal/85 leading-relaxed mb-6 max-w-2xl">
                Welcome to the official digital home of the {ministryName}. Here our parish
                community, parents, animators, and altar servers find Mass duty schedules,
                liturgical formation, novena timetables, and parish notices.
              </p>
              <div className="flex flex-wrap gap-4">
                <Link
                  href="/register"
                  className="bg-burgundy text-white px-5 py-2.5 text-sm font-semibold hover:bg-burgundy-dark transition-colors"
                >
                  Apply to Join the Ministry
                </Link>
                <Link
                  href="/calendar"
                  className="border border-burgundy text-burgundy px-5 py-2.5 text-sm font-semibold hover:bg-burgundy-muted transition-colors"
                >
                  View Liturgical Calendar
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 border-l-2 border-gold pl-6 py-2">
              <p className="text-xs uppercase tracking-widest text-warmgrey mb-2">
                Upcoming Solemnity & Novenas
              </p>
              {nextFeast ? (
                <div className="mb-4">
                  <h2 className="font-serif text-2xl font-semibold text-charcoal">
                    {nextFeast.title}
                  </h2>
                  <p className="text-sm text-warmgrey mt-1">
                    {nextFeast.referenceDateLabel}
                    {nextFeast.celebrationDate
                      ? ` · Parish Date: ${formatDateIST(nextFeast.celebrationDate)}`
                      : ""}
                  </p>
                </div>
              ) : null}
              <div className="space-y-2 text-sm border-t border-warmgrey-border pt-3">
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
            </div>
          </div>
        </section>

        {/* Events & Announcements Editorial Columns */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-2 gap-12">
          <div>
            <div className="flex items-baseline justify-between border-b border-charcoal pb-2 mb-5">
              <h2 className="font-serif text-2xl font-semibold text-charcoal">
                Upcoming Celebrations & Events
              </h2>
              <Link href="/calendar" className="text-xs font-semibold text-burgundy hover:underline">
                Full Calendar
              </Link>
            </div>
            {upcomingEvents.length === 0 ? (
              <p className="text-sm text-warmgrey">No upcoming public events scheduled yet.</p>
            ) : (
              <ul className="divide-y divide-warmgrey-border">
                {upcomingEvents.map((ev) => (
                  <li key={ev.id} className="py-3.5">
                    <div className="text-xs uppercase tracking-wider text-gold-dark font-semibold">
                      {formatDateTimeIST(ev.startAt)} · {ev.eventType}
                    </div>
                    <div className="font-medium text-charcoal mt-0.5">{ev.title}</div>
                    <div className="text-sm text-warmgrey">{ev.venue}</div>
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
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="flex items-baseline justify-between border-b border-charcoal pb-2 mb-6">
              <h2 className="font-serif text-2xl font-semibold text-charcoal">
                Ministry Animators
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
                    {anim.yearJoined ? ` · Since ${anim.yearJoined}` : ""}
                  </p>
                  {anim.responsibilities && (
                    <p className="text-sm text-charcoal/85 mt-2">{anim.responsibilities}</p>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Recent Gallery & Parish Contact */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7">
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

          <div className="lg:col-span-5 bg-parchment border border-warmgrey-border p-6">
            <h2 className="font-serif text-2xl font-semibold text-burgundy mb-2">
              Parish Office & Ministry Contact
            </h2>
            <p className="text-sm text-charcoal/85 mb-3">{settingsRow?.parishAddress}</p>
            <p className="text-sm text-charcoal/85">
              <span className="font-semibold">Email:</span> {settingsRow?.parishEmail}
            </p>
            <p className="text-sm text-charcoal/85 mt-1">
              <span className="font-semibold">Phone:</span> {settingsRow?.parishPhone}
            </p>
            <div className="mt-5 pt-4 border-t border-warmgrey-border flex items-center justify-between">
              <Link href="/about" className="text-sm font-semibold text-burgundy hover:underline">
                About the Ministry
              </Link>
              <Link href="/register" className="text-sm font-semibold text-burgundy hover:underline">
                Join as Altar Server &rarr;
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter
        parishName={parishName}
        parishAddress={settingsRow?.parishAddress}
        parishEmail={settingsRow?.parishEmail}
      />
    </div>
  );
}
