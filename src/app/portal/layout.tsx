import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { notifications } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { PortalShell } from "@/components/PortalShell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Portal",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await ensureDatabaseReady();
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const db = await getDb();
  const unread = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));

  return (
    <PortalShell user={user} unreadCount={unread.length}>
      {children}
    </PortalShell>
  );
}
