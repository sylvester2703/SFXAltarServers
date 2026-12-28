import { getDb, getPgPool } from "./index";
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
          const check = await pool.query(
            "SELECT 1 FROM website_settings ws JOIN animator_profiles ap ON ap.full_name = 'Sylvester Gard' WHERE ws.id = 1 AND ws.ministry_name = 'SFX ALTAR SERVERS' AND ap.photo_url = '/images/animators/sylvester-gard.jpg' LIMIT 1"
          );
          const roleCheck = await pool.query(
            "SELECT 1 FROM duty_roles WHERE slug = 'sprinkler-bearer' AND is_active = true LIMIT 1"
          );
          const colCheck = await pool.query(
            "SELECT 1 FROM information_schema.columns WHERE table_name = 'registration_applications' AND column_name = 'father_email' LIMIT 1"
          );
          const priestUserCheck = await pool.query(
            "SELECT 1 FROM users WHERE email = 'priest@sfxchinchwad.org' AND full_name = 'Rev. Fr. Julian Misquitta' LIMIT 1"
          );
          const unsubTableCheck = await pool.query(
            "SELECT 1 FROM information_schema.tables WHERE table_name = 'email_unsubscribe_requests' LIMIT 1"
          );
          const storedFilesCheck = await pool.query(
            "SELECT 1 FROM information_schema.tables WHERE table_name = 'stored_files' LIMIT 1"
          );
          const encPassColCheck = await pool.query(
            "SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'encrypted_password' LIMIT 1"
          );
          const sylvesterActiveCheck = await pool.query(
            "SELECT 1 FROM users u JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id WHERE u.email = 'sylvester.gard@sfxchinchwad.org' AND u.is_active = true AND u.is_suspended = false AND r.name = 'animator' LIMIT 1"
          );
          if (
            check.rowCount &&
            check.rowCount > 0 &&
            roleCheck.rowCount &&
            roleCheck.rowCount > 0 &&
            colCheck.rowCount &&
            colCheck.rowCount > 0 &&
            priestUserCheck.rowCount &&
            priestUserCheck.rowCount > 0 &&
            unsubTableCheck.rowCount &&
            unsubTableCheck.rowCount > 0 &&
            storedFilesCheck.rowCount &&
            storedFilesCheck.rowCount > 0 &&
            encPassColCheck.rowCount &&
            encPassColCheck.rowCount > 0 &&
            sylvesterActiveCheck.rowCount &&
            sylvesterActiveCheck.rowCount > 0
          ) {
            // One-time check: if admin still has old default password or missing encrypted_password, run seedDatabase() once to update
            const adminCheck = await pool.query(
              "SELECT password_hash, encrypted_password FROM users WHERE email = 'admin@sfxchinchwad.org' LIMIT 1"
            );
            const adminHash = adminCheck.rows[0]?.password_hash as string | undefined;
            const adminEnc = adminCheck.rows[0]?.encrypted_password as string | null | undefined;
            if (!adminHash || !adminHash.startsWith("scrypt$")) {
              return;
            }
            const { verifyPassword } = await import("@/lib/security");
            if (
              adminEnc &&
              !verifyPassword("ParishDev@2026!", adminHash) &&
              !verifyPassword("SFXAltarServers@2027", adminHash)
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
        ];
        for (const stmt of statements) {
          await pool.query(stmt);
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
