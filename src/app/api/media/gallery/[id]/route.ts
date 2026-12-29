import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { galleryMedia } from "@/db/schema";
import { readStoredFileAsync } from "@/lib/storage";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await ensureDatabaseReady();
  const db = await getDb();

  const [item] = await db
    .select({ fileUrl: galleryMedia.fileUrl })
    .from(galleryMedia)
    .where(eq(galleryMedia.id, id))
    .limit(1);

  if (!item?.fileUrl) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (item.fileUrl.startsWith("data:")) {
    const match = /^data:([^;]+);base64,(.+)$/.exec(item.fileUrl);
    if (!match) {
      return NextResponse.json({ error: "Invalid image data" }, { status: 400 });
    }
    const mimeType = match[1]!;
    const buf = Buffer.from(match[2]!, "base64");
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Cache-Control": "public, max-age=86400, immutable",
      },
    });
  }

  if (item.fileUrl.startsWith("/api/media/")) {
    const relPath = item.fileUrl.slice("/api/media/".length);
    const buf = await readStoredFileAsync(relPath);
    if (!buf) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "public, max-age=86400",
      },
    });
  }

  return NextResponse.redirect(item.fileUrl);
}
