import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { websiteSettings } from "@/db/schema";
import { PublicHeader } from "@/components/PublicHeader";
import { PublicFooter } from "@/components/PublicFooter";
import { RegistrationThankYouClient } from "@/components/RegistrationThankYouClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Thank You — Altar Server Registration | St. Francis Xavier Church, Chinchwad",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function RegisterThankYouPage() {
  await ensureDatabaseReady();
  const db = await getDb();
  const [settings] = await db
    .select()
    .from(websiteSettings)
    .where(eq(websiteSettings.id, 1))
    .limit(1);

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader
        parishName={settings?.parishName}
        ministryName={settings?.ministryName}
      />

      <main id="main-content" className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-12">
        <RegistrationThankYouClient />
      </main>

      <PublicFooter
        parishName={settings?.parishName}
        parishAddress={settings?.parishAddress}
        parishEmail={settings?.parishEmail}
      />
    </div>
  );
}
