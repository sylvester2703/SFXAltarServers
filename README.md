# Altar Servers Management & Administration Platform
**St. Francis Xavier Church, Chinchwad**

A full-stack, PostgreSQL-backed web application and internal ministry management portal designed for a Roman Catholic parish.

---

## 1. Architecture Overview

- **Frontend & Server**: Next.js 15 (App Router), React 19, TypeScript (strict mode), Tailwind CSS.
- **Database**: PostgreSQL with Drizzle ORM (`src/db/schema.ts`), SQL migrations (`drizzle/`), and Row-Level / Server-Side Authorization.
  - **Local Zero-Config Mode**: When `DATABASE_URL` is unset, runs an embedded PostgreSQL engine (`@electric-sql/pglite`) persisted to `./data/pglite`.
  - **Production Mode**: Connects to any PostgreSQL database (Supabase, Neon, RDS, self-hosted) via `DATABASE_URL`.
- **Storage**: Local disk (`./data/storage`) or Supabase Storage (`public-media` & `private-documents`), with automatic EXIF/GPS metadata stripping for uploaded photos and expiring signed URLs for private documents.
- **Timezone**: Timestamps stored in UTC; displayed in `Asia/Kolkata` (IST).

---

## 2. Initial Parish Configuration & Synthetic Development Data

- **Parish**: St. Francis Xavier Church, Chinchwad
- **Initial Animators**: Sylvester Gard, Eshita Mascarenhas, Ashton John
- **Synthetic Development Accounts** (password for all dev accounts: `ParishDev@2026!`):
  - Super Admin & Animator: `admin@sfxchinchwad.org`
  - Animators: `sylvester.gard@sfxchinchwad.org`, `eshita.mascarenhas@sfxchinchwad.org`, `ashton.john@sfxchinchwad.org`
  - Parish Priest: `priest@sfxchinchwad.org`
  - Altar Server (Team Leader): `server.aarav@sfxchinchwad.org`
  - Altar Server: `server.diya@sfxchinchwad.org`
  - Parent (linked to 2 sample children): `parent.dsouza@sfxchinchwad.org`

> **Important**: Change all development passwords and replace synthetic sample records before collecting real parishioner or minor data.

---

## 3. Local Development Setup

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env.local
# Edit SESSION_SECRET (min 32 characters). Leave DATABASE_URL empty for local PGlite PostgreSQL.

# 3. Run migrations and seed synthetic data
npm run db:migrate
npm run db:seed

# 4. Start development server
npm run dev
```

Visit `http://localhost:3000` for the public website and `http://localhost:3000/login` for the internal portal.

---

## 4. Verification & Testing

```bash
npm run typecheck
npm run test
npm run build
```

---

## 5. Additional Documentation

- [Guide for Ministry Animators (Simple Language)](docs/GUIDE_FOR_ANIMATORS.md)
- [Guide for the System Administrator (Simple Language)](docs/GUIDE_FOR_ADMIN.md)
- [Guide for the Parish Priest (Simple Language)](docs/GUIDE_FOR_PARISH_PRIEST.md)
- [Animator User Manual (Technical Reference)](docs/ANIMATOR_MANUAL.md)
- [Security & Child Safeguarding](docs/SECURITY_AND_PRIVACY.md)
- [Production Deployment & Backup Guide](docs/DEPLOYMENT_AND_BACKUP.md)
- [Operating Costs & Free-Tier Limits](docs/HOSTING_COSTS_AND_LIMITS.md)
