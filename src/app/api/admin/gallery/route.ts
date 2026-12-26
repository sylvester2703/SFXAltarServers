import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { galleryAlbums, galleryMedia } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { savePublicImage } from "@/lib/storage";
import { logAuditEvent } from "@/lib/audit";

export async function GET() {
  try {
    await ensureDatabaseReady();
    await requirePermission("gallery:manage");
    const db = await getDb();
    const [albums, media] = await Promise.all([
      db.select().from(galleryAlbums).orderBy(desc(galleryAlbums.eventYear), desc(galleryAlbums.createdAt)),
      db.select().from(galleryMedia).orderBy(desc(galleryMedia.createdAt)),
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
      const albumId = String(fd.get("albumId") ?? "");
      const caption = String(fd.get("caption") ?? "").trim();
      const minorConsentVerified = fd.get("minorConsentVerified") === "true";

      if (!file || !albumId) {
        return NextResponse.json({ error: "Album and image file are required." }, { status: 400 });
      }
      if (!minorConsentVerified) {
        return NextResponse.json(
          { error: "Minor consent verification is required before uploading gallery photos." },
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

      const [media] = await db
        .insert(galleryMedia)
        .values({
          albumId,
          mediaType: "image",
          fileUrl: saved.publicUrl,
          caption: caption || null,
          altText: caption || "Parish gallery photograph",
          exifStripped: saved.exifStripped,
          minorConsentVerified: true,
          isApproved: true,
          uploadedBy: actor.id,
        })
        .returning();

      await logAuditEvent({
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: "gallery.photo_uploaded",
        entityType: "gallery_media",
        entityId: media?.id,
        afterJson: { albumId, exifStripped: saved.exifStripped },
      });

      return NextResponse.json({ media }, { status: 201 });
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
    const actor = await requirePermission("gallery:approve");
    const body = await req.json();
    const db = await getDb();

    if (body.albumId) {
      await db
        .update(galleryAlbums)
        .set({
          isPublic: Boolean(body.isPublic),
          isApproved: Boolean(body.isApproved),
          approvedBy: actor.id,
          updatedAt: new Date(),
        })
        .where(eq(galleryAlbums.id, body.albumId));
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    const status = (err as { status?: number }).status ?? 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}
