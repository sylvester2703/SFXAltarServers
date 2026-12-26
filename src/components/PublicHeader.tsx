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
  { href: "/register", label: "Join Ministry" },
];

export function PublicHeader({
  parishName = "St. Francis Xavier Church, Chinchwad",
  ministryName = "Altar Servers Ministry",
}: {
  parishName?: string;
  ministryName?: string;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="bg-white border-b border-warmgrey-border no-print">
      {/* Subtle institutional top bar */}
      <div className="bg-burgundy text-ivory text-xs tracking-wide">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-1.5 flex items-center justify-between">
          <span>{parishName}</span>
          <div className="flex items-center gap-4">
            <Link href="/contact" className="hover:underline text-ivory/90">
              Parish Contact
            </Link>
            <Link href="/login" className="font-semibold text-gold-light hover:underline">
              Member Portal
            </Link>
          </div>
        </div>
      </div>

      {/* Main editorial navigation */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-3 group">
          <svg
            width="36"
            height="36"
            viewBox="0 0 36 36"
            aria-hidden="true"
            className="text-burgundy shrink-0"
          >
            <circle cx="18" cy="18" r="16.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
            <path d="M18 7V29M11 14H25" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" />
            <circle cx="18" cy="14" r="2.2" fill="#B49A60" />
          </svg>
          <div>
            <div className="font-serif text-xl sm:text-2xl font-semibold text-burgundy leading-tight">
              {ministryName}
            </div>
            <div className="text-xs text-warmgrey tracking-wider uppercase">
              {parishName}
            </div>
          </div>
        </Link>

        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-5">
          {NAV_LINKS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href.split("/").slice(0, 2).join("/"));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`text-sm font-medium pb-1 transition-colors border-b-2 ${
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
