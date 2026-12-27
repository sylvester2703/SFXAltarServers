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
            "SELECT 1 FROM website_settings WHERE id = 1 AND parish_phone <> 'Parish Office (Update in Settings)' LIMIT 1"
          );
          if (check.rowCount && check.rowCount > 0) {
            return;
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
