import { eq } from "drizzle-orm";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { websiteSettings } from "@/db/schema";
import { PublicHeader } from "@/components/PublicHeader";
import { PublicFooter } from "@/components/PublicFooter";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "Privacy Policy & Child Safeguarding — St. Francis Xavier Church, Chinchwad",
  description:
    "Privacy policy, minor data protection, guardian consent, and session cookie usage for SFX ALTAR SERVERS at St. Francis Xavier's Church, Chinchwad.",
  path: "/privacy",
});

export default async function PrivacyPage() {
  await ensureDatabaseReady();
  const db = await getDb();
  const [settings] = await db.select().from(websiteSettings).where(eq(websiteSettings.id, 1)).limit(1);

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader
        parishName={settings?.parishName}
        ministryName={settings?.ministryName}
      />

      <main id="main-content" className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-12 space-y-8">
        <header className="border-b border-charcoal pb-4">
          <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold mb-1">
            Child Safeguarding &amp; Data Protection
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-burgundy">
            Privacy Policy
          </h1>
        </header>

        <section className="bg-white border border-warmgrey-border p-6 sm:p-8 space-y-5 text-sm sm:text-base text-charcoal/90 leading-relaxed">
          <div>
            <h2 className="font-serif text-xl font-semibold text-burgundy mb-2">
              1. Purpose of Data Collection
            </h2>
            <p>
              St. Francis Xavier&apos;s Church, Chinchwad — SFX ALTAR SERVERS collects only the
              information necessary to coordinate Mass duty rosters, track attendance, manage leave
              requests, and communicate parish notices with Altar Servers and their parents or
              guardians.
            </p>
          </div>

          <div>
            <h2 className="font-serif text-xl font-semibold text-burgundy mb-2">
              2. Protection of Minor Records
            </h2>
            <p>
              Altar Servers&apos; dates of birth, parent contact details, individual attendance
              histories, and leave records are strictly private and visible only to authorized
              parish Animators, the Parish Priest, the Super Administrator, and the child&apos;s
              linked parent or guardian. No personal details of minors are published publicly.
            </p>
          </div>

          <div>
            <h2 className="font-serif text-xl font-semibold text-burgundy mb-2">
              3. Photographs &amp; Media Consent
            </h2>
            <p>
              Public gallery photographs are uploaded only with guardian consent verification,
              without publishing children&apos;s names or personal details, and with embedded EXIF/GPS
              location metadata removed before storage.
            </p>
          </div>

          <div>
            <h2 className="font-serif text-xl font-semibold text-burgundy mb-2">
              4. Essential Cookies Only
            </h2>
            <p>
              This platform uses only an essential, HTTP-only authentication cookie
              (<code className="font-mono text-xs">sfx_session</code>) when you sign in to the
              internal portal. We do not use advertising cookies or third-party behavioral tracking.
            </p>
          </div>

          <div>
            <h2 className="font-serif text-xl font-semibold text-burgundy mb-2">
              5. Data Corrections &amp; Contact
            </h2>
            <p>
              Parents or guardians may request corrections or removal of records at any time by
              contacting the Animators (Sylvester: 9527561595, Eshita: 9518386013, Ashton:
              9119461367) or the Parish Priest (9028094525 — temporary number while serving at the parish).
            </p>
          </div>
        </section>
      </main>

      <PublicFooter
        parishName={settings?.parishName}
        parishAddress={settings?.parishAddress}
        parishEmail={settings?.parishEmail}
      />
    </div>
  );
}
