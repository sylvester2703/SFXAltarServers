import { desc, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { galleryAlbums, galleryMedia } from "@/db/schema";
import { requirePagePermission } from "@/lib/auth";
import { GalleryAdminClient } from "@/components/GalleryAdminClient";

export const dynamic = "force-dynamic";

export default async function GalleryAdminPage() {
  await requirePagePermission("gallery:manage");
  const db = await getDb();
  const [albums, media] = await Promise.all([
    db
      .select({
        id: galleryAlbums.id,
        title: galleryAlbums.title,
        category: galleryAlbums.category,
        description: galleryAlbums.description,
        eventDate: galleryAlbums.eventDate,
        eventYear: galleryAlbums.eventYear,
        isPublic: galleryAlbums.isPublic,
        isApproved: galleryAlbums.isApproved,
      })
      .from(galleryAlbums)
      .orderBy(desc(galleryAlbums.eventYear), desc(galleryAlbums.createdAt)),
    db
      .select({
        id: galleryMedia.id,
        albumId: galleryMedia.albumId,
        fileUrl: sql<string>`CASE WHEN ${galleryMedia.fileUrl} LIKE 'data:%' THEN '/api/media/gallery/' || ${galleryMedia.id}::text ELSE ${galleryMedia.fileUrl} END`,
        caption: galleryMedia.caption,
      })
      .from(galleryMedia)
      .orderBy(desc(galleryMedia.createdAt)),
  ]);

  return (
    <div className="space-y-6">
      <header className="border-b border-charcoal pb-4">
        <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold">
          Media & Safeguarding
        </p>
        <h1 className="font-serif text-3xl font-semibold text-burgundy mt-1">
          Gallery Administration
        </h1>
      </header>

      <GalleryAdminClient initialAlbums={albums} initialMedia={media} />
    </div>
  );
}
