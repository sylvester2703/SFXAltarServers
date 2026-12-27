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
            "SELECT 1 FROM website_settings ws JOIN animator_profiles ap ON ap.full_name = 'Sylvester Gard' WHERE ws.id = 1 AND ws.parish_phone <> 'Parish Office (Update in Settings)' AND ap.photo_url = '/images/animators/sylvester-gard.jpg' LIMIT 1"
          );
          const colCheck = await pool.query(
            "SELECT 1 FROM information_schema.columns WHERE table_name = 'registration_applications' AND column_name = 'server_email' LIMIT 1"
          );
          if (check.rowCount && check.rowCount > 0 && colCheck.rowCount && colCheck.rowCount > 0) {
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
