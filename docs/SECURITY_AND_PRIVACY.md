# Security & Child Safeguarding Documentation

## 1. Authentication & Session Security
- Passwords hashed with Node.js `crypto.scryptSync` + 16-byte random salt and verified with `crypto.timingSafeEqual`.
- HTTP-only, `SameSite=Lax`, `Secure` (in production) session cookies backed by SHA-256 hashed tokens in PostgreSQL `sessions`.
- Login rate limiting: 8 failed attempts within 15 minutes temporarily blocks further attempts.
- Optional RFC 6238 TOTP Multi-Factor Authentication (`mfaEnabled`, `mfaSecret`).

## 2. Role-Based Access Control (RBAC)
- Every API route and server page enforces server-side authentication and permission checks (`src/lib/rbac.ts`, `src/lib/auth.ts`).
- Privileged roles (`super_admin`, `animator`, `parish_priest`) cannot be selected during public registration.

## 3. Child Safeguarding Controls
- **No public minor PII**: Public pages never expose children's birth dates, addresses, phone numbers, emails, or individual attendance.
- **No public attendance rankings**: Attendance summaries are strictly private to Animators, Parish Clergy, the individual server, and their linked Parent/Guardian.
- **Parent-Child Isolation**: Parents can only view and submit leave/consent for children explicitly linked via `guardian_links`.
- **No Biometrics or Location Tracking**: Facial recognition and GPS tracking are intentionally excluded.
- **Gallery EXIF/GPS Stripping**: Uploaded JPEG and PNG photos pass through `stripImageMetadata()` before storage, removing `APP1`–`APP15` EXIF/GPS/XMP segments and PNG `eXIf`/`tEXt` chunks.
- **Consent Verification**: Gallery uploads require explicit minor consent verification; parents may grant or withdraw photo consent.
- **Immutable Audit Trail**: Logins, role changes, attendance corrections, registrations, leave decisions, CMS edits, and exports are recorded in `audit_logs`.

## 4. Indian Data Protection Compliance Note
Before collecting real personal data of minors and parents, the Parish Priest and Ministry Animators should review applicable requirements under India's Digital Personal Data Protection Act (DPDPA) — specifically verifiable parental consent, purpose limitation, and data retention policies.
