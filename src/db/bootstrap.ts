import { getDb, getPgPool, getPgliteClient } from "./index";
import { runMigrations } from "./migrate";
import { seedDatabase } from "./seed";

const globalForBoot = globalThis as unknown as {
  __dbBootPromise?: Promise<void>;
};

export async function ensureDatabaseReady(): Promise<void> {
  if (!globalForBoot.__dbBootPromise) {
    globalForBoot.__dbBootPromise = (async () => {
      await getDb();
      const pool = getPgPool();

      if (pool) {
        try {
          const fastCheck = await pool.query(`
            SELECT
              EXISTS(
                SELECT 1 FROM website_settings ws
                JOIN animator_profiles ap ON ap.full_name = 'Sylvester Gard'
                WHERE ws.id = 1 AND ws.ministry_name = 'SFX ALTAR SERVERS'
                  AND ap.photo_url = '/images/animators/sylvester-gard.jpg'
              ) AS base_ok,
              EXISTS(SELECT 1 FROM duty_roles WHERE slug = 'sprinkler-bearer' AND is_active = true) AS role_ok,
              EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'registration_applications' AND column_name = 'father_email') AS col_ok,
              EXISTS(SELECT 1 FROM users WHERE email = 'priest@sfxchinchwad.org' AND full_name = 'Rev. Fr. Julian Misquitta') AS priest_ok,
              EXISTS(SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'email_unsubscribe_requests') AS unsub_ok,
              EXISTS(SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'stored_files') AS files_ok,
              EXISTS(SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'rally_responses') AS rally_ok,
              EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'altar_server_profiles' AND column_name = 'secondary_phone') AS sec_ok,
              EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'encrypted_password') AS enc_ok,
              EXISTS(
                SELECT 1 FROM users u
                JOIN user_roles ur ON ur.user_id = u.id
                JOIN roles r ON r.id = ur.role_id
                WHERE u.email = 'sylvester.gard@sfxchinchwad.org'
                  AND u.is_active = true AND u.is_suspended = false AND r.name = 'animator'
              ) AS sylvester_ok,
              (SELECT password_hash FROM users WHERE email = 'admin@sfxchinchwad.org' LIMIT 1) AS admin_hash,
              (SELECT encrypted_password FROM users WHERE email = 'admin@sfxchinchwad.org' LIMIT 1) AS admin_enc
          `);

          const row = fastCheck.rows[0] as
            | {
                base_ok: boolean;
                role_ok: boolean;
                col_ok: boolean;
                priest_ok: boolean;
                unsub_ok: boolean;
                files_ok: boolean;
                rally_ok: boolean;
                sec_ok: boolean;
                enc_ok: boolean;
                sylvester_ok: boolean;
                admin_hash?: string;
                admin_enc?: string | null;
              }
            | undefined;

          if (
            row?.base_ok &&
            row.role_ok &&
            row.col_ok &&
            row.priest_ok &&
            row.unsub_ok &&
            row.files_ok &&
            row.rally_ok &&
            row.sec_ok &&
            row.enc_ok &&
            row.sylvester_ok
          ) {
            if (!row.admin_hash || !row.admin_hash.startsWith("scrypt$")) {
              return;
            }
            const { verifyPassword } = await import("@/lib/security");
            if (
              row.admin_enc &&
              !verifyPassword("ParishDev@2026!", row.admin_hash) &&
              !verifyPassword("SFXAltarServers@2027", row.admin_hash)
            ) {
              return;
            }
          }
        } catch {
          // Schema not initialized yet; proceed to migrations + seed
        }
      }

      try {
        await runMigrations();
      } catch (migErr) {
        if (!pool) {
          throw migErr;
        }
      }

      if (pool) {
        const statements = [
          `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "encrypted_password" text`,
          `ALTER TABLE "registration_applications" ADD COLUMN IF NOT EXISTS "father_email" text`,
          `ALTER TABLE "registration_applications" ADD COLUMN IF NOT EXISTS "mother_email" text`,
          `ALTER TABLE "altar_server_profiles" ADD COLUMN IF NOT EXISTS "father_email" text`,
          `ALTER TABLE "altar_server_profiles" ADD COLUMN IF NOT EXISTS "mother_email" text`,
          `ALTER TABLE "altar_server_profiles" ADD COLUMN IF NOT EXISTS "secondary_phone" text`,
          `ALTER TABLE "altar_server_profiles" ADD COLUMN IF NOT EXISTS "secondary_email" text`,
          `CREATE TABLE IF NOT EXISTS "email_unsubscribe_requests" (
            "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
            "email" text NOT NULL,
            "reason" text,
            "status" text DEFAULT 'pending' NOT NULL,
            "reviewed_by" uuid,
            "reviewed_at" timestamp with time zone,
            "created_at" timestamp with time zone DEFAULT now() NOT NULL
          )`,
          `CREATE TABLE IF NOT EXISTS "stored_files" (
            "rel_path" text PRIMARY KEY NOT NULL,
            "mime_type" text NOT NULL,
            "data_base64" text NOT NULL,
            "byte_length" integer NOT NULL,
            "created_at" timestamp with time zone DEFAULT now() NOT NULL
          )`,
          `CREATE TABLE IF NOT EXISTS "rally_responses" (
            "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
            "altar_server_id" uuid NOT NULL REFERENCES "altar_server_profiles"("id") ON DELETE CASCADE,
            "rally_year" integer NOT NULL,
            "attending" boolean NOT NULL,
            "standard" text NOT NULL,
            "notes" text,
            "updated_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
            "updated_at" timestamp with time zone DEFAULT now() NOT NULL
          )`,
          `CREATE UNIQUE INDEX IF NOT EXISTS "rally_server_year_unique" ON "rally_responses" ("altar_server_id", "rally_year")`,
        ];
        for (const stmt of statements) {
          await pool.query(stmt);
        }
      } else {
        const pglite = getPgliteClient();
        if (pglite) {
          await pglite.exec(`
            ALTER TABLE "altar_server_profiles" ADD COLUMN IF NOT EXISTS "secondary_phone" text;
            ALTER TABLE "altar_server_profiles" ADD COLUMN IF NOT EXISTS "secondary_email" text;
            CREATE TABLE IF NOT EXISTS "rally_responses" (
              "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
              "altar_server_id" uuid NOT NULL REFERENCES "altar_server_profiles"("id") ON DELETE CASCADE,
              "rally_year" integer NOT NULL,
              "attending" boolean NOT NULL,
              "standard" text NOT NULL,
              "notes" text,
              "updated_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
              "updated_at" timestamp with time zone DEFAULT now() NOT NULL
            );
            CREATE UNIQUE INDEX IF NOT EXISTS "rally_server_year_unique" ON "rally_responses" ("altar_server_id", "rally_year");
          `);
        }
      }
      await seedDatabase();
    })().catch((err) => {
      globalForBoot.__dbBootPromise = undefined;
      throw err;
    });
  }
  return globalForBoot.__dbBootPromise;
}
