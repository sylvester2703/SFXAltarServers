"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const STORAGE_KEY = "sfx_cookie_notice_dismissed";

export function CookieNotice() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (!window.localStorage.getItem(STORAGE_KEY)) {
        setVisible(true);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Cookie notice"
      className="no-print border-t border-warmgrey-border bg-white/95 px-4 sm:px-6 py-2.5 text-xs text-charcoal/85"
    >
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
        <p>
          This site uses only essential session cookies for portal sign-in (no advertising or
          tracking cookies).{" "}
          <Link href="/privacy" className="text-burgundy underline">
            Privacy Policy
          </Link>
        </p>
        <button
          type="button"
          onClick={() => {
            try {
              window.localStorage.setItem(STORAGE_KEY, "1");
            } catch {
              // Ignore
            }
            setVisible(false);
          }}
          className="border border-burgundy text-burgundy px-3 py-1 text-[11px] font-semibold uppercase tracking-wider hover:bg-burgundy hover:text-white transition-colors shrink-0"
        >
          Understood
        </button>
      </div>
    </div>
  );
}
