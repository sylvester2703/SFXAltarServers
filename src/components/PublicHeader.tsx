"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useState } from "react";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/animators", label: "Animators" },
  { href: "/priest", label: "Parish Priest" },
  { href: "/calendar", label: "Calendar" },
  { href: "/novenas/velankanni", label: "Novenas" },
  { href: "/announcements", label: "Notices" },
  { href: "/gallery", label: "Gallery" },
  { href: "/register", label: "Join SFX ALTAR SERVERS" },
];

export function PublicHeader({
  parishName = "St. Francis Xavier's Church, Chinchwad",
  ministryName = "SFX ALTAR SERVERS",
}: {
  parishName?: string;
  ministryName?: string;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="bg-white border-b border-warmgrey-border no-print">
      {/* Main editorial navigation */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-6">
        <Link href="/" className="flex items-center gap-3.5 group shrink-0">
          <img
            src="/images/logo.png"
            alt="St. Francis Xavier Church Altar Servers Logo"
            className="w-14 h-14 sm:w-16 sm:h-16 object-contain shrink-0"
          />
          <div>
            <div className="font-serif text-2xl sm:text-3xl font-semibold text-burgundy leading-tight">
              {ministryName}
            </div>
            <div className="text-xs sm:text-sm font-medium text-warmgrey tracking-wider uppercase">
              {parishName}
            </div>
          </div>
        </Link>

        <div className="hidden lg:flex flex-col items-end gap-2">
          <div className="flex items-center gap-4 text-xs">
            <Link href="/contact" className="text-warmgrey hover:text-burgundy hover:underline">
              Parish Contact
            </Link>
            <Link
              href="/login"
              className="bg-burgundy text-white px-3 py-1 font-semibold hover:bg-burgundy-light"
            >
              Member Portal
            </Link>
          </div>
          <nav aria-label="Primary navigation" className="flex items-center gap-5">
            {NAV_LINKS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href.split("/").slice(0, 2).join("/"));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`text-sm font-medium pb-1 transition-colors border-b-2 whitespace-nowrap ${
                    active
                      ? "text-burgundy border-burgundy"
                      : "text-charcoal border-transparent hover:text-burgundy hover:border-gold"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="Toggle navigation menu"
          className="lg:hidden p-2 border border-warmgrey-border text-charcoal"
        >
          {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {open && (
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden border-t border-warmgrey-border bg-ivory px-4 py-3 space-y-1"
        >
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className="block py-2 text-sm font-medium text-charcoal hover:text-burgundy border-b border-warmgrey-border/60 last:border-b-0"
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/login"
            onClick={() => setOpen(false)}
            className="block py-2.5 mt-2 text-sm font-semibold text-burgundy"
          >
            Sign in to Member Portal
          </Link>
        </nav>
      )}
    </header>
  );
}
