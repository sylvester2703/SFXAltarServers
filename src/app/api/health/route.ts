import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";

export async function GET() {
  try {
    await ensureDatabaseReady();
    const db = await getDb();
    const res = await db.execute(sql`SELECT count(*)::int AS cnt FROM users`);
    const row = res.rows[0] as { cnt?: number } | undefined;
    return NextResponse.json({
      ok: true,
      mode: process.env.DATABASE_URL ? "postgres" : "pglite",
      usersCount: row?.cnt ?? 0,
    });
  } catch (err) {
    const e = err as { message?: string; code?: string };
    return NextResponse.json(
      { ok: false, error: e.message ?? "Unknown DB error", code: e.code ?? null },
      { status: 500 }
    );
  }
}
