import { eq } from "drizzle-orm";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { websiteSettings } from "@/db/schema";
import { PublicHeader } from "@/components/PublicHeader";
import { PublicFooter } from "@/components/PublicFooter";
import { RegistrationForm } from "@/components/RegistrationForm";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "Join Altar Servers Registration — St. Francis Xavier Church, Chinchwad",
  description:
    "Online Altar Server registration form for St. Francis Xavier's Church, Chinchwad, Pune. Submit applications with parent/guardian consent and track approval status.",
  path: "/register",
});

export default async function RegisterPage() {
  await ensureDatabaseReady();
  const db = await getDb();
  const [settings] = await db.select().from(websiteSettings).where(eq(websiteSettings.id, 1)).limit(1);

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader
        parishName={settings?.parishName}
        ministryName={settings?.ministryName}
      />

      <main id="main-content" className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-12">
        <header className="border-b border-charcoal pb-4 mb-8">
          <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold mb-1">
            Join SFX ALTAR SERVERS
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-burgundy">
            Altar Server Registration
          </h1>
          <p className="text-sm text-warmgrey mt-1 max-w-2xl">
            Parents and guardians may apply on behalf of parish children who have received First
            Holy Communion and wish to serve at the altar.
          </p>
        </header>

        <RegistrationForm />
      </main>

      <PublicFooter
        parishName={settings?.parishName}
        parishAddress={settings?.parishAddress}
        parishEmail={settings?.parishEmail}
      />
    </div>
  );
}
