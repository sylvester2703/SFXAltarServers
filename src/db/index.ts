import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { Pool } from "pg";
import { PGlite } from "@electric-sql/pglite";
import path from "node:path";
import fs from "node:fs";
import * as schema from "./schema";

export type AppDatabase = ReturnType<typeof drizzlePg<typeof schema>>;

const globalForDb = globalThis as unknown as {
  __db?: AppDatabase;
  __pgPool?: Pool;
  __pglite?: PGlite;
  __dbInitPromise?: Promise<AppDatabase>;
};

function createLocalDataDir(): string {
  const baseDir = process.env.VERCEL ? "/tmp/sfx-data" : path.resolve(process.cwd(), "data");
  const dir = path.join(baseDir, "pglite");
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

export async function getDb(): Promise<AppDatabase> {
  if (globalForDb.__db) {
    return globalForDb.__db;
  }
  if (globalForDb.__dbInitPromise) {
    return globalForDb.__dbInitPromise;
  }

  globalForDb.__dbInitPromise = (async () => {
    const databaseUrl = process.env.DATABASE_URL?.trim();
    if (databaseUrl && databaseUrl !== "pglite://memory") {
      const isLocal =
        databaseUrl.includes("localhost") ||
        databaseUrl.includes("127.0.0.1");
      let connStr = databaseUrl;
      if (!isLocal) {
        try {
          const parsedUrl = new URL(databaseUrl);
          if (parsedUrl.searchParams.has("sslmode")) {
            parsedUrl.searchParams.delete("sslmode");
            connStr = parsedUrl.toString();
          }
        } catch {
          // Keep original connectionString if URL parsing fails
        }
      }
      const pool = new Pool({
        connectionString: connStr,
        max: process.env.VERCEL ? 1 : 10,
        idleTimeoutMillis: process.env.VERCEL ? 1000 : 10000,
        connectionTimeoutMillis: 15000,
        allowExitOnIdle: Boolean(process.env.VERCEL),
        ssl: isLocal ? undefined : { rejectUnauthorized: false },
      });
      globalForDb.__pgPool = pool;
      const db = drizzlePg(pool, { schema });
      globalForDb.__db = db;
      return db;
    }

    const pglitePath =
      databaseUrl === "pglite://memory" ? undefined : createLocalDataDir();
    const client = new PGlite(pglitePath);
    await client.waitReady;
    globalForDb.__pglite = client;
    const db = drizzlePglite(client, { schema }) as unknown as AppDatabase;
    globalForDb.__db = db;
    return db;
  })();

  return globalForDb.__dbInitPromise;
}

export function getPgliteClient(): PGlite | undefined {
  return globalForDb.__pglite;
}

export function getPgPool(): Pool | undefined {
  return globalForDb.__pgPool;
}

export async function resetDbForTests(): Promise<void> {
  if (globalForDb.__pglite) {
    await globalForDb.__pglite.close();
  }
  if (globalForDb.__pgPool) {
    await globalForDb.__pgPool.end();
  }
  globalForDb.__db = undefined;
  globalForDb.__pglite = undefined;
  globalForDb.__pgPool = undefined;
  globalForDb.__dbInitPromise = undefined;
}
