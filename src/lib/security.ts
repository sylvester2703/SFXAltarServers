import crypto from "node:crypto";

const SESSION_SECRET_FALLBACK = "dev-only-insecure-secret-change-in-production-min-32-chars";

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (process.env.NODE_ENV === "production" && (!secret || secret.length < 32)) {
    throw new Error("SESSION_SECRET must be set to at least 32 characters in production.");
  }
  return secret && secret.length >= 16 ? secret : SESSION_SECRET_FALLBACK;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function generateRandomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function getCipherKey(): Buffer {
  return crypto.createHash("sha256").update(getSecret()).digest();
}

export function encryptAccountPassword(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getCipherKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `aesgcm$${iv.toString("base64url")}$${tag.toString("base64url")}$${encrypted.toString("base64url")}`;
}

export function decryptAccountPassword(payload: string | null | undefined): string | null {
  if (!payload || !payload.startsWith("aesgcm$")) return null;
  const parts = payload.split("$");
  if (parts.length !== 4) return null;
  try {
    const iv = Buffer.from(parts[1]!, "base64url");
    const tag = Buffer.from(parts[2]!, "base64url");
    const data = Buffer.from(parts[3]!, "base64url");
    const decipher = crypto.createDecipheriv("aes-256-gcm", getCipherKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export function signPayload(payload: Record<string, unknown>, expiresInSeconds: number): string {
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const body = Buffer.from(JSON.stringify({ ...payload, exp })).toString("base64url");
  const sig = crypto.createHmac("sha256", getSecret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifySignedPayload<T extends Record<string, unknown>>(
  token: string
): (T & { exp: number }) | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  const expectedSig = crypto.createHmac("sha256", getSecret()).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T & {
      exp?: number;
    };
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed as T & { exp: number };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// RFC 6238 TOTP (Optional MFA)
// ---------------------------------------------------------------------------
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function generateTotpSecret(): string {
  const bytes = crypto.randomBytes(20);
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function base32Decode(input: string): Buffer {
  const cleaned = input.replace(/=+$/, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const char of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function verifyTotpCode(secret: string, code: string, window = 1): boolean {
  const normalized = code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(normalized)) return false;
  const key = base32Decode(secret);
  const currentStep = Math.floor(Date.now() / 1000 / 30);

  for (let offset = -window; offset <= window; offset++) {
    const counter = BigInt(currentStep + offset);
    const buf = Buffer.alloc(8);
    buf.writeBigUInt64BE(counter);
    const hmac = crypto.createHmac("sha1", key).update(buf).digest();
    const lastByte = hmac[hmac.length - 1] ?? 0;
    const pos = lastByte & 0x0f;
    const binary =
      (((hmac[pos] ?? 0) & 0x7f) << 24) |
      (((hmac[pos + 1] ?? 0) & 0xff) << 16) |
      (((hmac[pos + 2] ?? 0) & 0xff) << 8) |
      ((hmac[pos + 3] ?? 0) & 0xff);
    const otp = String(binary % 1_000_000).padStart(6, "0");
    if (crypto.timingSafeEqual(Buffer.from(otp), Buffer.from(normalized))) {
      return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// Image Metadata (EXIF / GPS / IPTC / XMP) Stripper
// ---------------------------------------------------------------------------

/**
 * Strips EXIF, GPS, XMP, and IPTC metadata segments from JPEG and PNG buffers
 * before public storage, protecting minor privacy.
 */
export function stripImageMetadata(buffer: Buffer, mimeType: string): {
  cleaned: Buffer;
  stripped: boolean;
} {
  if (mimeType === "image/jpeg" || mimeType === "image/jpg") {
    if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) {
      return { cleaned: buffer, stripped: false };
    }
    const chunks: Buffer[] = [buffer.subarray(0, 2)]; // SOI
    let offset = 2;
    while (offset + 1 < buffer.length) {
      if (buffer[offset] !== 0xff) break;
      const marker = buffer[offset + 1] ?? 0;
      if (marker === 0xda) {
        // Start of Scan: copy rest of image stream
        chunks.push(buffer.subarray(offset));
        break;
      }
      if (marker === 0xd9) {
        chunks.push(buffer.subarray(offset, offset + 2));
        break;
      }
      if (offset + 3 >= buffer.length) break;
      const segLength = buffer.readUInt16BE(offset + 2);
      const segEnd = offset + 2 + segLength;
      if (segEnd > buffer.length) break;
      // Strip APP1..APP15 (0xE1..0xEF) and COM (0xFE), keeping APP0 (JFIF, 0xE0)
      const isMetadataMarker = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
      if (!isMetadataMarker) {
        chunks.push(buffer.subarray(offset, segEnd));
      }
      offset = segEnd;
    }
    return { cleaned: Buffer.concat(chunks), stripped: true };
  }

  if (mimeType === "image/png") {
    const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    if (buffer.length < 8 || !buffer.subarray(0, 8).equals(PNG_SIG)) {
      return { cleaned: buffer, stripped: false };
    }
    const chunks: Buffer[] = [PNG_SIG];
    let offset = 8;
    const stripTypes = new Set(["eXIf", "tEXt", "zTXt", "iTXt"]);
    while (offset + 12 <= buffer.length) {
      const length = buffer.readUInt32BE(offset);
      const type = buffer.subarray(offset + 4, offset + 8).toString("ascii");
      const totalLen = 12 + length;
      if (offset + totalLen > buffer.length) break;
      if (!stripTypes.has(type)) {
        chunks.push(buffer.subarray(offset, offset + totalLen));
      }
      offset += totalLen;
      if (type === "IEND") break;
    }
    return { cleaned: Buffer.concat(chunks), stripped: true };
  }

  return { cleaned: buffer, stripped: false };
}
