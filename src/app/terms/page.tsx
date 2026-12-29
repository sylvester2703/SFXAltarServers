import { eq } from "drizzle-orm";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { websiteSettings } from "@/db/schema";
import { PublicHeader } from "@/components/PublicHeader";
import { PublicFooter } from "@/components/PublicFooter";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "Terms of Use — St. Francis Xavier Church, Chinchwad",
  description:
    "Terms of use and portal guidelines for Altar Servers, parents, and Animators at St. Francis Xavier's Church, Chinchwad, Pune.",
  path: "/terms",
});

export default async function TermsPage() {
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
            Parish Platform Guidelines
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-burgundy">
            Terms of Use
          </h1>
        </header>

        <section className="bg-white border border-warmgrey-border p-6 sm:p-8 space-y-5 text-sm sm:text-base text-charcoal/90 leading-relaxed">
          <div>
            <h2 className="font-serif text-xl font-semibold text-burgundy mb-2">
              1. Authorized Use
            </h2>
            <p>
              This platform is operated for St. Francis Xavier&apos;s Church, Chinchwad — SFX ALTAR
              SERVERS. Portal accounts are issued only after Animator verification and approval and
              must be used solely for parish altar service coordination.
            </p>
          </div>

          <div>
            <h2 className="font-serif text-xl font-semibold text-burgundy mb-2">
              2. Safeguarding &amp; Respectful Conduct
            </h2>
            <p>
              Users must not share internal rosters, private contact information, or parish
              documents outside authorized parish channels. All administrative actions are logged
              for accountability and child safeguarding.
            </p>
          </div>

          <div>
            <h2 className="font-serif text-xl font-semibold text-burgundy mb-2">
              3. Schedule &amp; Attendance Accuracy
            </h2>
            <p>
              Mass timings and duty rosters are subject to parish updates. For any discrepancies or
              urgent schedule changes, please contact the Animators directly (Sylvester: 9527561595,
              Eshita: 9518386013, Ashton: 9119461367).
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
