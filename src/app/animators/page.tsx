import { asc, eq } from "drizzle-orm";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { animatorProfiles, websiteSettings } from "@/db/schema";
import { PublicHeader } from "@/components/PublicHeader";
import { PublicFooter } from "@/components/PublicFooter";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "Meet Our Animators — SFX Chinchwad Altar Servers",
  description:
    "Meet the Altar Servers Animators at St. Francis Xavier's Church, Chinchwad, Pune — Sylvester Gard, Eshita Mascarenhas, and Ashton John.",
  path: "/animators",
});

export default async function AnimatorsPage() {
  await ensureDatabaseReady();
  const db = await getDb();

  const [settings] = await db.select().from(websiteSettings).where(eq(websiteSettings.id, 1)).limit(1);
  const allAnimators = await db
    .select()
    .from(animatorProfiles)
    .orderBy(asc(animatorProfiles.displayOrder), asc(animatorProfiles.fullName));

  const active = allAnimators.filter((a) => a.isActive);
  const former = allAnimators.filter((a) => !a.isActive);

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader
        parishName={settings?.parishName}
        ministryName={settings?.ministryName}
      />

      <main id="main-content" className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-12">
        <header className="border-b border-charcoal pb-4 mb-10">
          <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold mb-1">
            Altar Servers Leadership
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-burgundy">
            Meet Our Animators
          </h1>
          <p className="text-sm text-warmgrey mt-2 max-w-2xl">
            Our animators guide, train, and accompany SFX ALTAR SERVERS at{" "}
            {settings?.parishName ?? "St. Francis Xavier's Church, Chinchwad"}.
          </p>
          <div className="mt-4 bg-white border border-warmgrey-border p-4 text-sm">
            <span className="font-semibold text-burgundy">
              For any discrepancies or enquiries, please contact our Animators:
            </span>{" "}
            Sylvester (9527561595) · Eshita (9518386013) · Ashton (9119461367)
          </div>
        </header>

        <div className="space-y-10">
          {active.map((anim) => (
            <article
              key={anim.id}
              className="grid grid-cols-1 md:grid-cols-12 gap-6 pb-8 border-b border-warmgrey-border items-start"
            >
              <div className="md:col-span-3">
                {anim.photoUrl ? (
                  <img
                    src={anim.photoUrl}
                    alt={`Portrait of ${anim.fullName}`}
                    className="w-full aspect-[4/5] object-cover border border-warmgrey-border"
                  />
                ) : (
                  <div className="w-full aspect-[4/5] bg-parchment border border-warmgrey-border flex items-center justify-center">
                    <span className="font-serif text-3xl text-burgundy/60">
                      {anim.fullName
                        .split(" ")
                        .map((n) => n[0])
                        .join("")
                        .slice(0, 2)}
                    </span>
                  </div>
                )}
              </div>

              <div className="md:col-span-9">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-burgundy">
                    {anim.fullName}
                  </h2>
                  {anim.yearJoined && (
                    <span className="text-xs uppercase tracking-wider text-warmgrey">
                      Serving since {anim.yearJoined}
                    </span>
                  )}
                </div>
                <p className="text-sm font-semibold text-gold-dark uppercase tracking-wider mt-0.5">
                  {anim.designation}
                </p>

                {anim.responsibilities && (
                  <div className="mt-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-warmgrey">
                      Areas of Responsibility
                    </h3>
                    <p className="text-sm text-charcoal mt-1">{anim.responsibilities}</p>
                  </div>
                )}

                {anim.bio && (
                  <p className="text-charcoal/85 mt-3 leading-relaxed">{anim.bio}</p>
                )}

                {anim.showPublicContact && anim.publicEmail && (
                  <p className="text-sm text-burgundy mt-3">
                    Email: {anim.publicEmail}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>

        {former.length > 0 && (
          <section className="mt-12">
            <h2 className="font-serif text-2xl font-semibold text-charcoal border-b border-warmgrey-border pb-2 mb-4">
              Former Animators
            </h2>
            <ul className="divide-y divide-warmgrey-border">
              {former.map((anim) => (
                <li key={anim.id} className="py-3 flex items-baseline justify-between">
                  <div>
                    <span className="font-medium text-charcoal">{anim.fullName}</span>
                    <span className="text-sm text-warmgrey ml-2">— {anim.designation}</span>
                  </div>
                  {anim.yearJoined && (
                    <span className="text-xs text-warmgrey">Joined {anim.yearJoined}</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      <PublicFooter
        parishName={settings?.parishName}
        parishAddress={settings?.parishAddress}
        parishEmail={settings?.parishEmail}
      />
    </div>
  );
}
