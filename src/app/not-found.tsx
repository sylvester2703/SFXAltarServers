import Link from "next/link";
import { PublicHeader } from "@/components/PublicHeader";
import { PublicFooter } from "@/components/PublicFooter";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader />

      <main
        id="main-content"
        className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-16 flex flex-col justify-center"
      >
        <div className="bg-white border border-warmgrey-border p-8 sm:p-10">
          <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold mb-2">
            Page Not Found · 404
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-burgundy mb-3">
            This page could not be found
          </h1>
          <p className="text-sm sm:text-base text-charcoal/80 leading-relaxed mb-6">
            The link you followed may have moved or been updated. You can return to the main
            parish Altar Servers page or view upcoming liturgical schedules and notices below.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/"
              className="bg-burgundy text-white px-5 py-2.5 text-sm font-semibold hover:bg-burgundy-dark transition-colors"
            >
              Return Home
            </Link>
            <Link
              href="/calendar"
              className="border border-burgundy text-burgundy px-5 py-2.5 text-sm font-semibold hover:bg-burgundy-muted transition-colors"
            >
              Liturgical Calendar
            </Link>
            <Link
              href="/announcements"
              className="border border-warmgrey-border text-charcoal px-5 py-2.5 text-sm font-semibold hover:bg-ivory transition-colors"
            >
              Parish Notices
            </Link>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
