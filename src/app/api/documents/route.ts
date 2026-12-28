import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { documents } from "@/db/schema";
import { getCurrentUser, requirePermission } from "@/lib/auth";
import { hasAnyRole } from "@/lib/rbac";
import {
  createSignedDocumentDownloadToken,
  deleteStoredFile,
  readStoredFileAsync,
  savePrivateDocument,
  verifySignedDocumentDownloadToken,
} from "@/lib/storage";
import { logAuditEvent } from "@/lib/audit";

export async function GET(req: Request) {
  try {
    await ensureDatabaseReady();
    const url = new URL(req.url);
    const downloadId = url.searchParams.get("download");
    const token = url.searchParams.get("token");

    const db = await getDb();

    if (downloadId && token) {
      const verified = verifySignedDocumentDownloadToken(token);
      if (!verified || verified.documentId !== downloadId) {
        return NextResponse.json({ error: "Invalid or expired download link." }, { status: 403 });
      }
      const [doc] = await db.select().from(documents).where(eq(documents.id, downloadId)).limit(1);
      if (!doc) return NextResponse.json({ error: "Document not found." }, { status: 404 });

      const buf = await readStoredFileAsync(doc.filePath);
      if (!buf) {
        return NextResponse.json(
          {
            error:
              "This file is no longer in temporary storage (it was uploaded before cloud database storage was enabled). Please ask an Animator or Admin to re-upload this document.",
          },
          { status: 404 }
        );
      }

      return new NextResponse(new Uint8Array(buf), {
        headers: {
          "Content-Type": doc.mimeType,
          "Content-Disposition": `attachment; filename="${doc.fileName}"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

    const allDocs = await db.select().from(documents).orderBy(desc(documents.createdAt));
    const isStaff = hasAnyRole(user.roles, ["super_admin", "animator"]);
    const isPriest = user.roles.includes("parish_priest");

    const visible = allDocs
      .filter((d) => {
        if (isStaff) return true;
        if (d.visibility === "priest_animators") return isPriest;
        if (d.visibility === "animators_only") return false;
        return true;
      })
      .map((d) => ({
        ...d,
        downloadUrl: `/api/documents?download=${d.id}&token=${createSignedDocumentDownloadToken(
          d.id,
          user.id
        )}`,
      }));

    return NextResponse.json({ documents: visible });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const actor = await requirePermission("documents:manage");
    const formData = await req.formData();

    const file = formData.get("file") as File | null;
    const title = String(formData.get("title") ?? "").trim();
    const category = String(formData.get("category") ?? "Administrative").trim();
    const visibility = String(formData.get("visibility") ?? "internal").trim();
    const description = String(formData.get("description") ?? "").trim();

    if (!file || !title) {
      return NextResponse.json({ error: "Title and file are required." }, { status: 400 });
    }

    const arrayBuf = await file.arrayBuffer();
    const saved = await savePrivateDocument({
      buffer: Buffer.from(arrayBuf),
      mimeType: file.type,
      originalName: file.name,
      folder: "documents",
    });

    const db = await getDb();
    const [created] = await db
      .insert(documents)
      .values({
        title,
        category,
        description: description || null,
        filePath: saved.filePath,
        fileName: file.name,
        mimeType: file.type,
        fileSizeBytes: saved.fileSizeBytes,
        visibility,
        uploadedBy: actor.id,
      })
      .returning();

    await logAuditEvent({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "document.uploaded",
      entityType: "document",
      entityId: created?.id,
      afterJson: { title, category, visibility },
    });

    return NextResponse.json({ document: created }, { status: 201 });
  } catch (err) {
    const status = (err as { status?: number }).status ?? 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}

export async function DELETE(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    const canDelete = hasAnyRole(user.roles, ["super_admin", "animator", "parish_priest"]);
    if (!canDelete) {
      return NextResponse.json(
        { error: "Only Animators, Super Admin, and the Parish Priest can delete documents." },
        { status: 403 }
      );
    }

    const url = new URL(req.url);
    let id = url.searchParams.get("id");
    if (!id) {
      try {
        const body = await req.json();
        id = body?.id;
      } catch {
        // Ignore empty body
      }
    }

    if (!id) {
      return NextResponse.json({ error: "Document ID is required." }, { status: 400 });
    }

    const db = await getDb();
    const [existing] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    await db.delete(documents).where(eq(documents.id, id));
    await deleteStoredFile(existing.filePath);

    await logAuditEvent({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "document.deleted",
      entityType: "document",
      entityId: id,
      beforeJson: { title: existing.title, fileName: existing.fileName },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    const status = (err as { status?: number }).status ?? 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}
