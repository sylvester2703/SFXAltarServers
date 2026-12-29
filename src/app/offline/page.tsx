import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Offline",
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-ivory px-4">
      <div className="max-w-md bg-white border border-warmgrey-border p-8 text-center">
        <h1 className="font-serif text-3xl font-semibold text-burgundy mb-2">
          Connection Unavailable
        </h1>
        <p className="text-sm text-charcoal/80 mb-6">
          You appear to be offline. Sensitive altar server records require an active connection to
          ensure accurate schedules and attendance.
        </p>
        <Link
          href="/"
          className="inline-block bg-burgundy text-white px-5 py-2 text-sm font-semibold"
        >
          Retry Connection
        </Link>
      </div>
    </main>
  );
}
