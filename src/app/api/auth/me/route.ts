import { NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  await ensureDatabaseReady();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  }
  return NextResponse.json({ user });
}
