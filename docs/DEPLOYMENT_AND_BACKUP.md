# Production Deployment & Backup Guide

## 1. Production Deployment (Vercel + Supabase PostgreSQL)
1. Create a PostgreSQL database (e.g., Supabase or Neon) and copy the connection string into `DATABASE_URL`.
2. Set environment variables in your hosting provider:
   - `DATABASE_URL`
   - `SESSION_SECRET` (minimum 32 cryptographically random characters)
   - `NEXT_PUBLIC_APP_URL` (e.g. `https://altarservers.sfxchinchwad.org`)
   - `STORAGE_PROVIDER=supabase` (recommended for serverless hosting; configure `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_PUBLIC_BUCKET`, `SUPABASE_PRIVATE_BUCKET`)
   - Optional: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` for email notifications.
3. Run database migrations against production:
   ```bash
   npx tsx src/db/migrate.ts
   ```
4. Build and deploy:
   ```bash
   npm run build
   ```
5. Attach your custom parish domain with HTTPS enforced.

## 2. Backup & Restoration Procedures
- **PostgreSQL Automated Backups**: Enable daily automated snapshots in Supabase/Neon.
- **Manual Logical Backup (`pg_dump`)**:
  ```bash
  pg_dump "$DATABASE_URL" --format=custom --file="sfx_backup_$(date +%F).dump"
  ```
- **Restoration (`pg_restore`)**:
  ```bash
  pg_restore --clean --if-exists --dbname="$DATABASE_URL" sfx_backup_YYYY-MM-DD.dump
  ```
- **Local Embedded Mode Backup**: Archive `./data/pglite` and `./data/storage` together while the server is stopped.
