import { eq } from "drizzle-orm";
import Link from "next/link";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { websiteSettings } from "@/db/schema";
import { PublicHeader } from "@/components/PublicHeader";
import { PublicFooter } from "@/components/PublicFooter";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Parish Contact & Safeguarding",
};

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
            {settings?.parishName}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-burgundy">
            Contact & Safeguarding
          </h1>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <section className="bg-white border border-warmgrey-border p-6">
            <h2 className="font-serif text-2xl font-semibold text-charcoal mb-3">
              Parish Office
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
                  Mass Timings Summary
                </dt>
                <dd className="text-charcoal mt-0.5">{settings?.massTimingsSummary}</dd>
              </div>
            </dl>
          </section>

          <section className="bg-parchment border border-warmgrey-border p-6">
            <h2 className="font-serif text-2xl font-semibold text-burgundy mb-3">
              Child Safeguarding Policy
            </h2>
            <p className="text-sm text-charcoal/85 leading-relaxed mb-4">
              St. Francis Xavier Church, Chinchwad is committed to the safety and dignity of all
              minors in the Altar Servers Ministry. Personal records, birth dates, attendance, and
              contact details of altar servers are never published publicly.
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
