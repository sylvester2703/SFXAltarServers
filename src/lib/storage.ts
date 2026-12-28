import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { storedFiles } from "@/db/schema";
import { stripImageMetadata, signPayload, verifySignedPayload } from "./security";

export const MAX_IMAGE_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB
export const MAX_DOCUMENT_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

export const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

export const ALLOWED_DOCUMENT_MIMES = new Set([
  "application/pdf",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/jpeg",
  "image/png",
]);

function getStorageRoot(): string {
  const dir = process.env.LOCAL_STORAGE_DIR
    ? path.resolve(process.cwd(), process.env.LOCAL_STORAGE_DIR)
    : process.env.VERCEL
    ? "/tmp/sfx-storage"
    : path.resolve(process.cwd(), "data", "storage");
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function safeExtFromMime(mimeType: string, fallbackName: string): string {
  const map: Record<string, string> = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "application/pdf": ".pdf",
    "text/csv": ".csv",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
  };
  if (map[mimeType]) return map[mimeType];
  const ext = path.extname(fallbackName).replace(/[^a-zA-Z0-9.]/g, "");
  return ext || ".bin";
}

export async function savePublicImage(params: {
  buffer: Buffer;
  mimeType: string;
  originalName: string;
  folder: string;
}): Promise<{ filePath: string; publicUrl: string; exifStripped: boolean }> {
  if (!ALLOWED_IMAGE_MIMES.has(params.mimeType)) {
    throw new Error("Unsupported image format. Please upload JPEG, PNG, or WebP.");
  }
  if (params.buffer.byteLength > MAX_IMAGE_SIZE_BYTES) {
    throw new Error("Image exceeds maximum allowed size of 8 MB.");
  }

  const { cleaned, stripped } = stripImageMetadata(params.buffer, params.mimeType);
  const ext = safeExtFromMime(params.mimeType, params.originalName);
  const safeFolder = params.folder.replace(/[^a-zA-Z0-9_-]/g, "");
  const fileName = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${ext}`;

  const relPath = path.posix.join("public", safeFolder, fileName);
  try {
    const fullPath = path.join(getStorageRoot(), relPath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, cleaned);
  } catch {
    // Best-effort local disk cache; PostgreSQL stored_files is the durable store
  }

  const db = await getDb();
  await db
    .insert(storedFiles)
    .values({
      relPath,
      mimeType: params.mimeType,
      dataBase64: cleaned.toString("base64"),
      byteLength: cleaned.byteLength,
    })
    .onConflictDoUpdate({
      target: storedFiles.relPath,
      set: {
        mimeType: params.mimeType,
        dataBase64: cleaned.toString("base64"),
        byteLength: cleaned.byteLength,
      },
    });

  return {
    filePath: relPath,
    publicUrl: `/api/media/${relPath}`,
    exifStripped: stripped,
  };
}

export async function savePrivateDocument(params: {
  buffer: Buffer;
  mimeType: string;
  originalName: string;
  folder: string;
}): Promise<{ filePath: string; fileSizeBytes: number }> {
  if (!ALLOWED_DOCUMENT_MIMES.has(params.mimeType)) {
    throw new Error("Unsupported document format.");
  }
  if (params.buffer.byteLength > MAX_DOCUMENT_SIZE_BYTES) {
    throw new Error("Document exceeds maximum allowed size of 15 MB.");
  }

  const ext = safeExtFromMime(params.mimeType, params.originalName);
  const safeFolder = params.folder.replace(/[^a-zA-Z0-9_-]/g, "");
  const fileName = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${ext}`;
  const relPath = path.posix.join("private", safeFolder, fileName);
  try {
    const fullPath = path.join(getStorageRoot(), relPath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, params.buffer);
  } catch {
    // Best-effort local disk cache; PostgreSQL stored_files is the durable store
  }

  const db = await getDb();
  await db
    .insert(storedFiles)
    .values({
      relPath,
      mimeType: params.mimeType,
      dataBase64: params.buffer.toString("base64"),
      byteLength: params.buffer.byteLength,
    })
    .onConflictDoUpdate({
      target: storedFiles.relPath,
      set: {
        mimeType: params.mimeType,
        dataBase64: params.buffer.toString("base64"),
        byteLength: params.buffer.byteLength,
      },
    });

  return {
    filePath: relPath,
    fileSizeBytes: params.buffer.byteLength,
  };
}

export function readStoredFile(relPath: string): Buffer | null {
  const normalized = path.posix.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.resolve(getStorageRoot(), normalized);
  const root = getStorageRoot();
  if (!fullPath.startsWith(root)) {
    return null;
  }
  if (!fs.existsSync(fullPath)) {
    return null;
  }
  return fs.readFileSync(fullPath);
}

export async function readStoredFileAsync(relPath: string): Promise<Buffer | null> {
  const normalized = path.posix.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, "");
  const localBuf = readStoredFile(normalized);
  if (localBuf) return localBuf;

  const db = await getDb();
  const [row] = await db
    .select()
    .from(storedFiles)
    .where(eq(storedFiles.relPath, normalized))
    .limit(1);

  if (!row) return null;

  const buf = Buffer.from(row.dataBase64, "base64");
  try {
    const fullPath = path.resolve(getStorageRoot(), normalized);
    if (fullPath.startsWith(getStorageRoot())) {
      fs.mkdirSync(path.dirname(fullPath), { recursive: true });
      fs.writeFileSync(fullPath, buf);
    }
  } catch {
    // Ignore local cache write failures
  }
  return buf;
}

export async function deleteStoredFile(relPath: string): Promise<void> {
  const normalized = path.posix.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, "");
  const db = await getDb();
  await db.delete(storedFiles).where(eq(storedFiles.relPath, normalized));

  try {
    const fullPath = path.resolve(getStorageRoot(), normalized);
    if (fullPath.startsWith(getStorageRoot()) && fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  } catch {
    // Ignore local cache delete errors
  }
}

export function createSignedDocumentDownloadToken(documentId: string, userId: string): string {
  return signPayload({ documentId, userId, kind: "doc_download" }, 300); // 5 minutes expiry
}

export function verifySignedDocumentDownloadToken(
  token: string
): { documentId: string; userId: string } | null {
  const payload = verifySignedPayload<{ documentId: string; userId: string; kind: string }>(token);
  if (!payload || payload.kind !== "doc_download") return null;
  return { documentId: payload.documentId, userId: payload.userId };
}
