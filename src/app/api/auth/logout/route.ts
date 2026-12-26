import { NextResponse } from "next/server";
import { getCurrentUser, revokeCurrentSession } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";

export async function POST() {
  const user = await getCurrentUser();
  await revokeCurrentSession();
  if (user) {
    await logAuditEvent({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "auth.logout",
      entityType: "user",
      entityId: user.id,
    });
  }
  return NextResponse.json({ success: true });
}
