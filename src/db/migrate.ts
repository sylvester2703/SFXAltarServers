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
