import { eq } from "drizzle-orm";
import Link from "next/link";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { websiteSettings } from "@/db/schema";
import { PublicHeader } from "@/components/PublicHeader";
import { PublicFooter } from "@/components/PublicFooter";
import { buildPageMetadata } from "@/lib/seo";
import { parseParishSchedule, resolveParishEmail, resolveParishPhone } from "@/lib/parish-schedule";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "Parish Contact & Address — St. Francis Xavier Church, Chinchwad",
  description:
    "Address, phone number (9028094525), Google Maps location, and child safeguarding policy for St. Francis Xavier's Church, Chinchwad, Pune.",
  path: "/contact",
});

export default async function ContactPage() {
  await ensureDatabaseReady();
  const db = await getDb();
  const [settings] = await db.select().from(websiteSettings).where(eq(websiteSettings.id, 1)).limit(1);
  const parishSchedule = parseParishSchedule(settings?.massTimingsSummary);
  const parishPhone = resolveParishPhone(settings?.parishPhone);
  const parishEmail = resolveParishEmail(settings?.parishEmail);
  const officeHourLines = parishSchedule.officeHours
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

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

        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <section className="bg-white border border-warmgrey-border p-6">
              <h2 className="font-serif text-2xl font-semibold text-burgundy border-b border-warmgrey-border pb-2 mb-4">
                Parish Office &amp; Location
              </h2>
              <dl className="space-y-4 text-sm">
                <div>
                  <dt className="text-xs uppercase tracking-wider text-gold-dark font-semibold">
                    Church Address
                  </dt>
                  <dd className="text-charcoal mt-0.5 leading-relaxed">{settings?.parishAddress}</dd>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <dt className="text-xs uppercase tracking-wider text-gold-dark font-semibold">
                      Parish Phone
                    </dt>
                    <dd className="text-charcoal mt-0.5 font-medium">{parishPhone}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wider text-gold-dark font-semibold">
                      Email
                    </dt>
                    <dd className="text-charcoal mt-0.5 break-all">{parishEmail}</dd>
                  </div>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wider text-gold-dark font-semibold">
                    Parish Office Hours
                  </dt>
                  <dd className="text-charcoal mt-1 space-y-0.5">
                    {officeHourLines.map((line, i) => (
                      <div key={i}>{line}</div>
                    ))}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wider text-gold-dark font-semibold">
                    Amenities
                  </dt>
                  <dd className="text-charcoal mt-0.5">
                    Free parking lot, wheelchair-accessible entrance and parking, and restrooms.
                  </dd>
                </div>
                <div className="pt-2 flex flex-wrap gap-3">
                  <a
                    href="https://maps.app.goo.gl/8imm1z5ZvYDC4LP99"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-burgundy text-white px-4 py-2 text-xs font-semibold uppercase tracking-wider hover:bg-burgundy-light"
                  >
                    Open Church Location in Google Maps &rarr;
                  </a>
                  <a
                    href="https://www.poonadiocese.org/parish/pune/SaintFrancisXavier.aspx"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="border border-burgundy text-burgundy px-4 py-2 text-xs font-semibold uppercase tracking-wider hover:bg-burgundy-muted"
                  >
                    Diocese of Poona &rarr;
                  </a>
                </div>
              </dl>
            </section>

            <section className="bg-white border border-warmgrey-border p-6">
              <h2 className="font-serif text-2xl font-semibold text-burgundy border-b border-warmgrey-border pb-2 mb-4">
                Mass Timings &amp; Animator Contacts
              </h2>
              <div className="space-y-5 text-sm">
                <div>
                  <h3 className="text-xs uppercase tracking-wider text-gold-dark font-semibold mb-2">
                    Holy Mass Timings
                  </h3>
                  <div className="divide-y divide-warmgrey-border border border-warmgrey-border bg-ivory/50">
                    <div className="p-2.5 flex justify-between gap-4">
                      <span className="font-semibold text-charcoal">Sunday</span>
                      <span className="text-charcoal text-right">
                        {parishSchedule.sundayMasses}
                      </span>
                    </div>
                    <div className="p-2.5 flex justify-between gap-4">
                      <span className="font-semibold text-charcoal">Weekdays (Mon – Fri)</span>
                      <span className="text-charcoal text-right">
                        {parishSchedule.weekdayMasses}
                      </span>
                    </div>
                    <div className="p-2.5 flex justify-between gap-4">
                      <span className="font-semibold text-charcoal">Saturday</span>
                      <span className="text-charcoal text-right">
                        {parishSchedule.saturdayMasses}
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs uppercase tracking-wider text-gold-dark font-semibold mb-2">
                    Animator Contacts (For Discrepancies &amp; Enquiries)
                  </h3>
                  <ul className="divide-y divide-warmgrey-border border border-warmgrey-border bg-ivory/50">
                    <li className="p-2.5 flex justify-between">
                      <span className="font-medium text-charcoal">Sylvester</span>
                      <span className="font-mono text-charcoal">9527561595</span>
                    </li>
                    <li className="p-2.5 flex justify-between">
                      <span className="font-medium text-charcoal">Eshita</span>
                      <span className="font-mono text-charcoal">9518386013</span>
                    </li>
                    <li className="p-2.5 flex justify-between">
                      <span className="font-medium text-charcoal">Ashton</span>
                      <span className="font-mono text-charcoal">9119461367</span>
                    </li>
                  </ul>
                </div>
              </div>
            </section>
          </div>

          <section className="bg-parchment border border-warmgrey-border p-6">
            <h2 className="font-serif text-2xl font-semibold text-burgundy mb-3">
              Child Safeguarding Policy
            </h2>
            <p className="text-sm text-charcoal/85 leading-relaxed mb-4">
              St. Francis Xavier&apos;s Church, Chinchwad is committed to the safety and dignity of
              all minors in SFX ALTAR SERVERS. Personal records, birth dates, attendance,
              and contact details of altar servers are never published publicly.
            </p>
            <p className="text-sm text-charcoal/85 leading-relaxed">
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
