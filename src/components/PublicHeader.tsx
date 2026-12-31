"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, X } from "lucide-react";
import { useEffect, useState } from "react";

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
  { href: "/contact", label: "Parish Contact" },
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
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (pathname === "/login") {
      setIsLoggedIn(false);
      return;
    }
    let hasTabSession = false;
    try {
      hasTabSession = sessionStorage.getItem("sfx_tab_active") === "1";
    } catch {
      hasTabSession = false;
    }
    if (!hasTabSession) {
      setIsLoggedIn(false);
      void fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
      return;
    }
    let cancelled = false;
    fetch("/api/auth/me", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return false;
        const data = await res.json().catch(() => null);
        return Boolean(data?.user?.id);
      })
      .then((loggedIn) => {
        if (!cancelled) setIsLoggedIn(loggedIn);
      })
      .catch(() => {
        if (!cancelled) setIsLoggedIn(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      try {
        sessionStorage.removeItem("sfx_tab_active");
      } catch {
        // Ignore storage errors
      }
      await fetch("/api/auth/logout", { method: "POST" });
      setIsLoggedIn(false);
      window.location.assign("/login");
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <header className="bg-white border-b border-warmgrey-border no-print">
      {/* Main editorial navigation */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-3.5 group shrink-0">
          <img
            src="/images/logo.png"
            alt="St. Francis Xavier Church Altar Servers Logo"
            className="w-16 h-16 sm:w-20 sm:h-20 object-contain shrink-0"
          />
          <div>
            <div className="font-serif text-2xl sm:text-3xl xl:text-4xl font-semibold text-burgundy leading-none">
              {ministryName}
            </div>
            <div className="text-xs sm:text-sm xl:text-base font-medium text-warmgrey tracking-wider uppercase mt-1">
              {parishName}
            </div>
          </div>
        </Link>

        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-x-5 gap-y-2 flex-wrap justify-end">
          {NAV_LINKS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href.split("/").slice(0, 2).join("/"));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`text-base xl:text-[17px] font-medium pb-1 transition-colors border-b-2 whitespace-nowrap ${
                  active
                    ? "text-burgundy border-burgundy"
                    : "text-charcoal border-transparent hover:text-burgundy hover:border-gold"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          {isLoggedIn ? (
            <div className="flex items-center gap-2.5">
              <Link
                href="/portal"
                className="border border-burgundy text-burgundy px-3.5 py-2 text-base font-semibold hover:bg-burgundy-muted whitespace-nowrap"
              >
                Member Portal
              </Link>
              <button
                type="button"
                disabled={loggingOut}
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 bg-burgundy text-white px-4 py-2 text-base font-semibold hover:bg-burgundy-light whitespace-nowrap disabled:opacity-60"
              >
                <LogOut className="w-4 h-4" />
                {loggingOut ? "Logging out..." : "Logout"}
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="bg-burgundy text-white px-4 py-2 text-base font-semibold hover:bg-burgundy-light whitespace-nowrap"
            >
              Login
            </Link>
          )}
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
          {isLoggedIn ? (
            <div className="pt-2 space-y-1">
              <Link
                href="/portal"
                onClick={() => setOpen(false)}
                className="block py-2 text-sm font-semibold text-burgundy"
              >
                Member Portal
              </Link>
              <button
                type="button"
                disabled={loggingOut}
                onClick={() => {
                  setOpen(false);
                  void handleLogout();
                }}
                className="w-full text-left py-2 text-sm font-semibold text-burgundy inline-flex items-center gap-1.5"
              >
                <LogOut className="w-4 h-4" />
                {loggingOut ? "Logging out..." : "Logout"}
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="block py-2.5 mt-2 text-sm font-semibold text-burgundy"
            >
              Login to Member Portal
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}
