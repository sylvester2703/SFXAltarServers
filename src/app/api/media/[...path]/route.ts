import { NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { readStoredFileAsync } from "@/lib/storage";

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await params;
  if (!segments || segments.length < 2 || segments[0] !== "public") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await ensureDatabaseReady();
  const relPath = segments.join("/");
  const buf = await readStoredFileAsync(relPath);
  if (!buf) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const ext = relPath.slice(relPath.lastIndexOf(".")).toLowerCase();
  const contentType = MIME_BY_EXT[ext] ?? "application/octet-stream";

  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=86400",
    },
  });
}
