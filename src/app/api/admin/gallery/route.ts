import { desc, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { galleryAlbums, galleryMedia } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { MAX_IMAGE_SIZE_BYTES, ALLOWED_IMAGE_MIMES, savePublicImage } from "@/lib/storage";
import { logAuditEvent } from "@/lib/audit";

export async function GET() {
  try {
    await ensureDatabaseReady();
    await requirePermission("gallery:manage");
    const db = await getDb();
    const [albums, media] = await Promise.all([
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
    return NextResponse.json({ albums, media });
  } catch (err) {
    const status = (err as { status?: number }).status ?? 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const actor = await requirePermission("gallery:manage");
    const contentType = req.headers.get("content-type") ?? "";
    const db = await getDb();

    if (contentType.includes("multipart/form-data")) {
      const fd = await req.formData();
      const file = fd.get("file") as File | null;
      let albumId = String(fd.get("albumId") ?? "");
      const customAlbumTitle = String(fd.get("customAlbumTitle") ?? "").trim();
      const customAlbumCategory = String(fd.get("customAlbumCategory") ?? "Other activities").trim();
      const caption = String(fd.get("caption") ?? "").trim();
      const minorConsentVerified = fd.get("minorConsentVerified") === "true";

      if (!file || (!albumId && !customAlbumTitle)) {
        return NextResponse.json({ error: "Album or event name and image file are required." }, { status: 400 });
      }
      if (albumId === "__custom__") {
        if (!customAlbumTitle) {
          return NextResponse.json({ error: "Please enter the Event / Photo Name." }, { status: 400 });
        }
        const slugBase =
          customAlbumTitle
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "") || "event";
        const [newAlbum] = await db
          .insert(galleryAlbums)
          .values({
            slug: `${slugBase}-${Date.now()}`,
            title: customAlbumTitle,
            category: customAlbumCategory || "Other activities",
            eventYear: new Date().getFullYear(),
            description: caption || null,
            isPublic: true,
            isApproved: true,
            createdBy: actor.id,
          })
          .returning();
        albumId = newAlbum!.id;
      }
      if (!minorConsentVerified) {
        return NextResponse.json(
          { error: "Minor consent verification is required before uploading gallery photos." },
          { status: 400 }
        );
      }
      if (!ALLOWED_IMAGE_MIMES.has(file.type)) {
        return NextResponse.json(
          { error: "Unsupported image format. Please upload JPEG, PNG, or WebP." },
          { status: 400 }
        );
      }
      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        return NextResponse.json(
          { error: "Image exceeds maximum allowed size of 8 MB." },
          { status: 400 }
        );
      }

      const buf = Buffer.from(await file.arrayBuffer());
      const saved = await savePublicImage({
        buffer: buf,
        mimeType: file.type,
        originalName: file.name,
        folder: "gallery",
      });
      const fileUrl = saved.publicUrl;
      const exifStripped = saved.exifStripped;

      const [media] = await db
        .insert(galleryMedia)
        .values({
          albumId,
          mediaType: "image",
          fileUrl,
          caption: caption || null,
          altText: caption || "Parish gallery photograph",
          exifStripped,
          minorConsentVerified: true,
          isApproved: true,
          uploadedBy: actor.id,
        })
        .returning();

      // Set album cover automatically if it doesn't have one yet
      const [album] = await db
        .select()
        .from(galleryAlbums)
        .where(eq(galleryAlbums.id, albumId))
        .limit(1);
      if (album && !album.coverImageUrl) {
        await db
          .update(galleryAlbums)
          .set({ coverImageUrl: fileUrl, updatedAt: new Date() })
          .where(eq(galleryAlbums.id, albumId));
      }

      await logAuditEvent({
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: "gallery.photo_uploaded",
        entityType: "gallery_media",
        entityId: media?.id,
        afterJson: { albumId, exifStripped },
      });

      return NextResponse.json({ media, albumId }, { status: 201 });
    }

    const body = await req.json();
    const slug = String(body.title ?? "album")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

    const [album] = await db
      .insert(galleryAlbums)
      .values({
        title: body.title,
        slug: `${slug}-${Date.now().toString().slice(-4)}`,
        category: body.category,
        description: body.description ?? null,
        eventDate: body.eventDate ?? null,
        eventYear: Number(body.eventYear) || new Date().getFullYear(),
        isPublic: body.isPublic !== false,
        isApproved: true,
        approvedBy: actor.id,
        createdBy: actor.id,
      })
      .returning();

    await logAuditEvent({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "gallery.album_created",
      entityType: "gallery_album",
      entityId: album?.id,
    });

    return NextResponse.json({ album }, { status: 201 });
  } catch (err) {
    const status = (err as { status?: number }).status ?? 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}

export async function PATCH(req: Request) {
  try {
    await ensureDatabaseReady();
    const actor = await requirePermission("gallery:manage");
    const body = await req.json();
    const db = await getDb();

    if (body.albumId) {
      const updateFields: Partial<typeof galleryAlbums.$inferInsert> = {
        updatedAt: new Date(),
      };
      if (body.title !== undefined) updateFields.title = String(body.title).trim();
      if (body.category !== undefined) updateFields.category = String(body.category).trim();
      if (body.description !== undefined) updateFields.description = body.description || null;
      if (body.eventDate !== undefined) updateFields.eventDate = body.eventDate || null;
      if (body.eventYear !== undefined) updateFields.eventYear = Number(body.eventYear) || new Date().getFullYear();
      if (body.isPublic !== undefined) updateFields.isPublic = Boolean(body.isPublic);
      if (body.isApproved !== undefined) {
        updateFields.isApproved = Boolean(body.isApproved);
        updateFields.approvedBy = actor.id;
      }

      const [updated] = await db
        .update(galleryAlbums)
        .set(updateFields)
        .where(eq(galleryAlbums.id, body.albumId))
        .returning();

      await logAuditEvent({
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: "gallery.album_updated",
        entityType: "gallery_album",
        entityId: body.albumId,
        afterJson: { title: updated?.title, category: updated?.category },
      });

      return NextResponse.json({ album: updated });
    }

    return NextResponse.json({ error: "Album ID is required." }, { status: 400 });
  } catch (err) {
    const status = (err as { status?: number }).status ?? 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}

export async function DELETE(req: Request) {
  try {
    await ensureDatabaseReady();
    const actor = await requirePermission("gallery:manage");
    const url = new URL(req.url);
    const albumId = url.searchParams.get("albumId");
    const mediaId = url.searchParams.get("mediaId");
    const db = await getDb();

    if (mediaId) {
      await db.delete(galleryMedia).where(eq(galleryMedia.id, mediaId));
      await logAuditEvent({
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: "gallery.photo_deleted",
        entityType: "gallery_media",
        entityId: mediaId,
      });
      return NextResponse.json({ success: true });
    }

    if (albumId) {
      await db.delete(galleryAlbums).where(eq(galleryAlbums.id, albumId));
      await logAuditEvent({
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: "gallery.album_deleted",
        entityType: "gallery_album",
        entityId: albumId,
      });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "albumId or mediaId is required." }, { status: 400 });
  } catch (err) {
    const status = (err as { status?: number }).status ?? 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}
