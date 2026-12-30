<div align="center">

<img src="public/images/logo.png" alt="SFX Altar Servers Logo" width="110" />

# SFX ALTAR SERVERS

**Official Parish Website & Administration Platform**
*St. Francis Xavier's Church, Chinchwad, Pune · Diocese of Poona*

[![Live Website](https://img.shields.io/badge/Live_Website-sfxaltarservers.vercel.app-641E29?style=for-the-badge&logo=vercel&logoColor=white)](https://sfxaltarservers.vercel.app)
[![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Drizzle_ORM-336791?style=for-the-badge&logo=postgresql&logoColor=white)](https://orm.drizzle.team/)

[Explore Features](#-key-features) · [Architecture](#-architecture--tech-stack) · [Local Setup](#-local-development) · [Documentation](#-parish-documentation)

</div>

---

## Overview

**SFX ALTAR SERVERS** is a full-stack, PostgreSQL-backed parish platform built for **St. Francis Xavier's Church, Chinchwad**. It combines a reverent, editorial public parish website with a secure, role-based internal portal for **Animators**, **Parish Clergy**, **Altar Servers**, and **Parents**.

> *Serving at the Altar with Reverence and Humility.*

---

## Key Features

<table>
  <tr>
    <td width="50%" valign="top">

### Public Parish Website
- **Homepage & Serving Schedule** — Interactive Mass schedule where clicking a Mass expands the assigned Altar Servers (without exposing internal duty roles publicly).
- **CCBI 2027 Liturgical Calendar** — Monthly, weekly, annual, and list views featuring daily **vestment colors** (Green, White, Red, Purple, Rose), **daily Mass readings**, `.ics` calendar export, and **CCBI Ordo 2027 PDF** download.
- **Feasts, Solemnities & Novenas** — Dedicated pages for major Roman Catholic & Indian feasts, plus the 9-day Novenas for **Our Lady of Good Health (Velankanni)** and **St. Francis Xavier**.
- **Online Registration** — Multi-child registration workflow with auto-generated `@sfxaltarservers.com` login IDs, guardian consent, instant tracking IDs, and a dedicated Thank You confirmation page.
- **Photo Gallery & Notices** — Parish-approved photo gallery with automatic EXIF/GPS metadata stripping and public parish announcements.

    </td>
    <td width="50%" valign="top">

### Role-Based Member Portal
- **Mass Schedules & Duty Rosters** — Assign specific liturgical duties (*Cross, Candle 1/2, Boat, Thurifer, Main 1/2, Staff, Miter, Sprinkler*) visible only to Animators, Admin, and Clergy, with one-click WhatsApp list sharing and parent email notices.
- **Attendance & Leave Management** — Track Mass attendance, practice sessions, and availability/leave requests from Altar Servers and Parents.
- **Annual Altar Servers Rally** — Altar Servers and Parents submit Rally attendance (`Coming` / `Not Coming`) with compulsory `Standard / Class`; Animators, Admin, and Parish Priest view live counts, filters, and manage entries.
- **Documents & Reports** — Liturgical training materials repository, plus Excel/PDF reporting via `exceljs` and `jspdf`.
- **Safeguarding & Account Security** — `scrypt` password hashing, HTTP-only signed sessions, parent-linked visibility, and Animator/Admin-reviewed email unsubscribe requests.

    </td>
  </tr>
</table>

---

## Architecture & Tech Stack

```mermaid
flowchart LR
    U[Public Visitors & Members] --> N[Next.js 15 App Router]
    N --> A[Auth & RBAC Middleware]
    A --> API[Server Actions & API Routes]
    API --> D[(PostgreSQL / PGlite via Drizzle ORM)]
    API --> M[Nodemailer SMTP / Resend]
    API --> S[File Storage + EXIF Stripper]
```

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Framework** | Next.js 15 (App Router), React 19 | Server-rendered public pages, SEO metadata, and portal routes |
| **Language & Styling** | TypeScript 5.8 (strict), Tailwind CSS 3.4 | Type-safe full-stack code with editorial burgundy/ivory design |
| **Database & ORM** | PostgreSQL (`pg`) + Drizzle ORM | Relational schema, migrations (`drizzle/`), and auto-bootstrap |
| **Local Zero-Config DB** | `@electric-sql/pglite` | Runs embedded PostgreSQL locally when `DATABASE_URL` is unset |
| **Email & Exports** | Nodemailer, ExcelJS, jsPDF, QRCode | Multipart HTML/text emails, `.xlsx`/`.pdf` reports, `.ics` feeds |
| **Testing & Quality** | Vitest, TypeScript (`tsc --noEmit`), ESLint | Unit & integration test suite and strict static checks |

---

## Role Access Matrix

| Role | Scope & Capabilities |
| :--- | :--- |
| **Super Admin** | Full system configuration, user & password management, CMS, schedules, Rally, reports, and approvals |
| **Animators** | Registration review, Mass duty rosters, attendance, Rally tracking, documents, announcements, and gallery |
| **Parish Priest** | Oversight of Altar Servers directory, schedules, reports, leave/availability, and Annual Rally attendance |
| **Altar Servers** | View personal schedules, attendance, training & meetings, documents, availability, and Rally RSVP |
| **Parents / Guardians** | View linked children's schedules & attendance, submit leave/availability, and submit Rally RSVP |

---

## Local Development

<details>
<summary><strong>Click to expand setup instructions &amp; available scripts</strong></summary>

### 1. Install & Configure
```bash
# Install dependencies
npm install

# Copy environment template
cp .env.example .env.local
```
> Set `SESSION_SECRET` (minimum 32 characters) in `.env.local`. Leave `DATABASE_URL` empty to use the built-in local PGlite database (`./data/pglite`), or provide a PostgreSQL connection string for production.

### 2. Migrate, Seed & Run
```bash
# Run database migrations
npm run db:migrate

# Seed initial parish configuration
npm run db:seed

# Start development server
npm run dev
```
Open `http://localhost:3000` for the public website and `http://localhost:3000/login` for the Member Portal.

### 3. Verification Commands
```bash
npm run typecheck   # Strict TypeScript check
npm run test        # Run Vitest unit & integration tests
npm run lint        # Run ESLint
npm run build       # Production Next.js build
```

</details>

---

## Parish Documentation

Simple-language user guides and technical references are maintained in [`docs/`](docs/):

- [Guide for Animators](docs/GUIDE_FOR_ANIMATORS.md)
- [Guide for System Administrator](docs/GUIDE_FOR_ADMIN.md)
- [Guide for Parish Priest](docs/GUIDE_FOR_PARISH_PRIEST.md)
- [Animator Technical Manual](docs/ANIMATOR_MANUAL.md)
- [Security & Child Safeguarding](docs/SECURITY_AND_PRIVACY.md)
- [Deployment & Backup Guide](docs/DEPLOYMENT_AND_BACKUP.md)
- [Operating Costs & Free-Tier Limits](docs/HOSTING_COSTS_AND_LIMITS.md)

---

<div align="center">

**St. Francis Xavier's Church, Chinchwad, Pune**
*For enquiries or discrepancies, contact the Altar Servers Animators: Sylvester · Eshita · Ashton*

</div>
