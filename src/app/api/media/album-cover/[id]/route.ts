import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { galleryAlbums } from "@/db/schema";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await ensureDatabaseReady();
  const db = await getDb();

  const [album] = await db
    .select({ coverImageUrl: galleryAlbums.coverImageUrl })
    .from(galleryAlbums)
    .where(eq(galleryAlbums.id, id))
    .limit(1);

  if (!album?.coverImageUrl) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (album.coverImageUrl.startsWith("data:")) {
    const match = /^data:([^;]+);base64,(.+)$/.exec(album.coverImageUrl);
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

  return NextResponse.redirect(album.coverImageUrl);
}
