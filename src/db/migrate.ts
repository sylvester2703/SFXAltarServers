import { migrate as migratePg } from "drizzle-orm/node-postgres/migrator";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import path from "node:path";
import { getDb, getPgPool, getPgliteClient } from "./index";

export async function runMigrations(): Promise<void> {
  const db = await getDb();
  const migrationsFolder = path.resolve(process.cwd(), "drizzle");

  const pglite = getPgliteClient();
  if (pglite) {
    await migratePglite(db as never, { migrationsFolder });
    return;
  }

  const pool = getPgPool();
  if (pool) {
    await migratePg(db as never, { migrationsFolder });
  }
}

if (require.main === module) {
  runMigrations()
    .then(() => {
      console.log("Database migrations completed.");
      process.exit(0);
    })
    .catch((err) => {
      console.error("Migration failed:", err);
      process.exit(1);
    });
}
