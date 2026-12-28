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
            "SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'encrypted_password' LIMIT 1"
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
            encPassColCheck.rowCount > 0
          ) {
            // One-time check: if admin still has old default password, run seedDatabase() once to update
            const adminCheck = await pool.query(
              "SELECT password_hash FROM users WHERE email = 'admin@sfxchinchwad.org' LIMIT 1"
            );
            const adminHash = adminCheck.rows[0]?.password_hash as string | undefined;
            if (!adminHash || !adminHash.startsWith("scrypt$")) {
              return;
            }
            const { verifyPassword } = await import("@/lib/security");
            if (!verifyPassword("ParishDev@2026!", adminHash)) {
              return;
            }
          }
        } catch {
          // Schema not initialized yet; proceed to migrations + seed
        }
      }

      await runMigrations();
      await seedDatabase();
    })().catch((err) => {
      globalForBoot.__dbBootPromise = undefined;
      throw err;
    });
  }
  return globalForBoot.__dbBootPromise;
}
