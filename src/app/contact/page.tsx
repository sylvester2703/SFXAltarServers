import { eq } from "drizzle-orm";
import Link from "next/link";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { websiteSettings } from "@/db/schema";
import { PublicHeader } from "@/components/PublicHeader";
import { PublicFooter } from "@/components/PublicFooter";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "Parish Contact & Address — St. Francis Xavier Church, Chinchwad",
  description:
    "Address, phone number (020 2747 2862), Google Maps location, and child safeguarding policy for St. Francis Xavier's Church, Kalbhor Nagar, MIDC, Chinchwad, Pune.",
  path: "/contact",
});

export default async function ContactPage() {
  await ensureDatabaseReady();
  const db = await getDb();
  const [settings] = await db.select().from(websiteSettings).where(eq(websiteSettings.id, 1)).limit(1);

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader
        parishName={settings?.parishName}
        ministryName={settings?.ministryName}
      />

      <main id="main-content" className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-12">
        <header className="border-b border-charcoal pb-4 mb-8">
          <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold mb-1">
            Diocese of Poona · {settings?.parishName}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-burgundy">
            Contact, Mass Timings & Safeguarding
          </h1>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <section className="bg-white border border-warmgrey-border p-6">
            <h2 className="font-serif text-2xl font-semibold text-charcoal mb-3">
              Parish Office & Location
            </h2>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs uppercase tracking-wider text-warmgrey font-semibold">
                  Address
                </dt>
                <dd className="text-charcoal mt-0.5">{settings?.parishAddress}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-warmgrey font-semibold">
                  Phone
                </dt>
                <dd className="text-charcoal mt-0.5">{settings?.parishPhone}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-warmgrey font-semibold">
                  Email
                </dt>
                <dd className="text-charcoal mt-0.5">{settings?.parishEmail}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-warmgrey font-semibold">
                  Mass Timings
                </dt>
                <dd className="text-charcoal mt-0.5 space-y-1">
                  <div>Sunday: 7:00 AM, 8:15 AM, 9:30 AM, 6:30 PM</div>
                  <div>Weekdays (Mon–Fri): 7:00 AM, 6:30 PM</div>
                  <div>Saturday: 7:00 AM, 6:30 PM (Anticipated Mass)</div>
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-warmgrey font-semibold">
                  Office Hours & Amenities
                </dt>
                <dd className="text-charcoal mt-0.5">
                  Mon 7:00–8:00 AM; Tue–Sat 9:00 AM–6:00 PM. Free parking lot, wheelchair-accessible
                  entrance and parking, and restrooms.
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-warmgrey font-semibold">
                  Animator Contacts (For Discrepancies &amp; Enquiries)
                </dt>
                <dd className="text-charcoal mt-1 space-y-1">
                  <div>Sylvester: 9527561595</div>
                  <div>Eshita: 9518386013</div>
                  <div>Ashton: 9119461367</div>
                </dd>
              </div>
              <div className="pt-2 flex flex-wrap gap-4">
                <a
                  href="https://maps.app.goo.gl/8imm1z5ZvYDC4LP99"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-burgundy font-semibold hover:underline"
                >
                  Open in Google Maps &rarr;
                </a>
                <a
                  href="https://www.poonadiocese.org/parish/pune/SaintFrancisXavier.aspx"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-burgundy font-semibold hover:underline"
                >
                  Diocese of Poona Parish Page &rarr;
                </a>
              </div>
            </dl>
          </section>

          <section className="bg-parchment border border-warmgrey-border p-6">
            <h2 className="font-serif text-2xl font-semibold text-burgundy mb-3">
              Child Safeguarding Policy
            </h2>
            <p className="text-sm text-charcoal/85 leading-relaxed mb-4">
              St. Francis Xavier&apos;s Church, Chinchwad is committed to the safety and dignity of
              all minors in SFX ALTAR SERVERS. Personal records, birth dates, attendance,
              and contact details of altar servers are never published publicly.
            </p>
            <p className="text-sm text-charcoal/85 leading-relaxed mb-4">
              Parents and guardians retain full visibility over their linked children&apos;s schedules
              and attendance and may grant or withdraw photo consent at any time via the{" "}
              <Link href="/login" className="text-burgundy font-semibold hover:underline">
                Parent Portal
              </Link>
              .
            </p>
          </section>
        </div>
      </main>

      <PublicFooter
        parishName={settings?.parishName}
        parishAddress={settings?.parishAddress}
        parishEmail={settings?.parishEmail}
      />
    </div>
  );
}
