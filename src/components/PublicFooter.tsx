import Link from "next/link";
import { currentYearIST } from "@/lib/timezone";

export function PublicFooter({
  parishName = "St. Francis Xavier Church, Chinchwad",
  parishAddress = "Chinchwad, Pune, Maharashtra",
  parishEmail = "parish@sfxchinchwad.org",
}: {
  parishName?: string;
  parishAddress?: string;
  parishEmail?: string;
}) {
  return (
    <footer className="bg-charcoal text-ivory/90 mt-auto border-t-4 border-gold no-print">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-3 gap-10">
        <div>
          <h2 className="font-serif text-xl font-semibold text-white mb-2">
            SFX ALTAR SERVERS
          </h2>
          <p className="text-sm text-ivory/75 leading-relaxed">
            {parishName}
            <br />
            {parishAddress}
          </p>
          <p className="text-xs text-ivory/60 mt-4">
            Contact: {parishEmail}
            <br />
            <a
              href="https://maps.app.goo.gl/8imm1z5ZvYDC4LP99"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gold-light hover:underline inline-block mt-1"
            >
              View Church on Google Maps &rarr;
            </a>
          </p>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-widest text-gold mb-3">
            Parish & Liturgical Life
          </h3>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href="/novenas/velankanni" className="hover:text-white hover:underline">
                Velankanni Novena
              </Link>
            </li>
            <li>
              <Link href="/novenas/st-francis-xavier" className="hover:text-white hover:underline">
                St. Francis Xavier Novena
              </Link>
            </li>
            <li>
              <Link href="/feasts" className="hover:text-white hover:underline">
                Feasts & Solemnities
              </Link>
            </li>
            <li>
              <Link href="/calendar" className="hover:text-white hover:underline">
                Liturgical Calendar
              </Link>
            </li>
            <li>
              <Link href="/gallery" className="hover:text-white hover:underline">
                Photo & Video Gallery
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-widest text-gold mb-3">
            Safeguarding &amp; Information
          </h3>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href="/about" className="hover:text-white hover:underline">
                About SFX Altar Servers
              </Link>
            </li>
            <li>
              <Link href="/animators" className="hover:text-white hover:underline">
                Meet Our Animators
              </Link>
            </li>
            <li>
              <Link href="/register" className="hover:text-white hover:underline">
                New Altar Server Registration
              </Link>
            </li>
            <li>
              <Link href="/login" className="hover:text-white hover:underline">
                Internal Portal Sign In
              </Link>
            </li>
            <li>
              <Link href="/contact" className="hover:text-white hover:underline">
                Contact & Safeguarding
              </Link>
            </li>
            <li>
              <Link href="/privacy" className="hover:text-white hover:underline">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link href="/terms" className="hover:text-white hover:underline">
                Terms of Use
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10 py-4 px-4 sm:px-6 text-xs text-ivory/60">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row justify-between gap-2">
          <span>
            &copy; {currentYearIST()} {parishName} — SFX ALTAR SERVERS. All rights reserved.
          </span>
          <span>
            Child safeguarding & data privacy enforced. Minor records are strictly private.
          </span>
        </div>
        <div className="max-w-[1440px] mx-auto mt-1 text-[10px] text-ivory/45">
          Made by Sylvester Gard
        </div>
      </div>
    </footer>
  );
}
