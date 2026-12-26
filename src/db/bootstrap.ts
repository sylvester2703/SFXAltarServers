import { runMigrations } from "./migrate";
import { seedDatabase } from "./seed";

const globalForBoot = globalThis as unknown as {
  __dbBootPromise?: Promise<void>;
};

export async function ensureDatabaseReady(): Promise<void> {
  if (!globalForBoot.__dbBootPromise) {
    globalForBoot.__dbBootPromise = (async () => {
      await runMigrations();
      await seedDatabase();
    })();
  }
  return globalForBoot.__dbBootPromise;
}
