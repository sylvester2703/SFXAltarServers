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

      // Fast path for already-initialized production databases (1 query instead of 35+)
      if (pool) {
        try {
          const check = await pool.query(
            "SELECT 1 FROM website_settings WHERE id = 1 LIMIT 1"
          );
          if (check.rowCount && check.rowCount > 0) {
            return;
          }
        } catch {
          // Schema not initialized yet; proceed to migrations + seed
        }

        // Advisory lock prevents concurrent cold-start Lambdas from racing on DDL/seed
        const client = await pool.connect();
        try {
          await client.query("SELECT pg_advisory_lock(84729101)");
          try {
            const recheck = await client.query(
              "SELECT 1 FROM website_settings WHERE id = 1 LIMIT 1"
            );
            if (recheck.rowCount && recheck.rowCount > 0) {
              return;
            }
          } catch {
            // Still needs migration
          }
          await runMigrations();
          await seedDatabase();
        } finally {
          await client.query("SELECT pg_advisory_unlock(84729101)").catch(() => {});
          client.release();
        }
        return;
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
