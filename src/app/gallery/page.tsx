import { and, asc, desc, eq, sql } from "drizzle-orm";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { galleryAlbums, galleryMedia, websiteSettings } from "@/db/schema";
import { PublicHeader } from "@/components/PublicHeader";
import { PublicFooter } from "@/components/PublicFooter";
import { GalleryClient } from "@/components/GalleryClient";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "Photo & Video Gallery — St. Francis Xavier Church, Chinchwad",
  description:
    "Parish-approved photographs of Altar Servers, feast celebrations, Velankanni & St. Francis Xavier novenas, Christmas, and Easter at St. Francis Xavier's Church, Chinchwad.",
  path: "/gallery",
});

export default async function GalleryPage({
  searchParams,
}: {
  searchParams: Promise<{ album?: string }>;
}) {
  await ensureDatabaseReady();
  const db = await getDb();
  const { album } = await searchParams;

  const [[settings], albums, mediaRows] = await Promise.all([
    db.select().from(websiteSettings).where(eq(websiteSettings.id, 1)).limit(1),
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
      .where(and(eq(galleryAlbums.isPublic, true), eq(galleryAlbums.isApproved, true)))
      .orderBy(desc(galleryAlbums.eventYear), desc(galleryAlbums.createdAt)),
    db
      .select({
        id: galleryMedia.id,
        albumId: galleryMedia.albumId,
        mediaType: galleryMedia.mediaType,
        fileUrl: sql<string>`CASE WHEN ${galleryMedia.fileUrl} LIKE 'data:%' THEN '/api/media/gallery/' || ${galleryMedia.id}::text ELSE ${galleryMedia.fileUrl} END`,
        caption: galleryMedia.caption,
        altText: galleryMedia.altText,
      })
      .from(galleryMedia)
      .where(eq(galleryMedia.isApproved, true))
      .orderBy(asc(galleryMedia.displayOrder), desc(galleryMedia.createdAt)),
  ]);

  const serialized = albums.map((a) => ({
    id: a.id,
    title: a.title,
    slug: a.slug,
    category: a.category,
    description: a.description,
    eventDate: a.eventDate,
    eventYear: a.eventYear,
    coverImageUrl: a.coverImageUrl,
    media: mediaRows
      .filter((m) => m.albumId === a.id)
      .map((m) => ({
        id: m.id,
        albumId: m.albumId,
        mediaType: m.mediaType,
        fileUrl: m.fileUrl,
        caption: m.caption,
        altText: m.altText,
      })),
  }));

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader
        parishName={settings?.parishName}
        ministryName={settings?.ministryName}
      />

      <main id="main-content" className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-12">
        <header className="border-b border-charcoal pb-4 mb-8">
          <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold mb-1">
            Parish Memories & Liturgical Life
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-burgundy">
            Photo & Video Gallery
          </h1>
          <p className="text-xs text-warmgrey mt-2">
            All published photographs are parish-approved with guardian consent verified and
            location metadata removed.
          </p>
        </header>

        <GalleryClient albums={serialized} initialAlbumSlug={album} />
      </main>

      <PublicFooter
        parishName={settings?.parishName}
        parishAddress={settings?.parishAddress}
        parishEmail={settings?.parishEmail}
      />
    </div>
  );
}
