"use client";

import { useState } from "react";
import Link from "next/link";
import { PublicHeader } from "@/components/PublicHeader";
import { PublicFooter } from "@/components/PublicFooter";
import { PasswordInput } from "@/components/PasswordInput";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [mfaRequired, setMfaRequired] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [resetMode, setResetMode] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          totpCode: mfaRequired ? totpCode : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Sign in failed.");
      } else if (data.mfaRequired) {
        setMfaRequired(true);
      } else {
        try {
          sessionStorage.setItem("sfx_tab_active", "1");
        } catch {
          // Ignore storage errors
        }
        window.location.assign(data.redirectTo ?? "/portal");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResetRequest(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: resetEmail }),
    });
    const data = await res.json();
    setResetMessage(data.message ?? data.error);
  }

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader />

      <main id="main-content" className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white border border-warmgrey-border p-8">
          <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold mb-1">
            St. Francis Xavier Church, Chinchwad
          </p>
          <h1 className={`font-serif text-3xl font-semibold text-burgundy ${resetMode ? "mb-2" : "mb-6"}`}>
            {resetMode ? "Reset Password" : "SFX Altar Servers Portal Sign In"}
          </h1>
          {resetMode && (
            <p className="text-sm text-warmgrey mb-6">
              Enter your registered email address to request a password reset.
            </p>
          )}

          {!resetMode ? (
            <form onSubmit={handleLogin} className="space-y-4">
              {error && (
                <div role="alert" className="border-l-4 border-burgundy bg-burgundy-muted p-3 text-sm text-burgundy">
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="email" className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                  Email Address
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                />
              </div>

              <div>
                <label htmlFor="password" className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                  Password
                </label>
                <PasswordInput
                  id="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                />
              </div>

              {mfaRequired && (
                <div>
                  <label htmlFor="totpCode" className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                    6-Digit Authenticator Code
                  </label>
                  <input
                    id="totpCode"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-burgundy text-white py-2.5 text-sm font-semibold hover:bg-burgundy-dark disabled:opacity-50"
              >
                {loading ? "Signing In..." : "Sign In"}
              </button>

              <div className="flex items-center justify-between text-xs pt-2">
                <button
                  type="button"
                  onClick={() => setResetMode(true)}
                  className="text-burgundy hover:underline"
                >
                  Forgot password?
                </button>
                <Link href="/register" className="text-warmgrey hover:text-burgundy">
                  New Server Registration
                </Link>
              </div>
            </form>
          ) : (
            <form onSubmit={handleResetRequest} className="space-y-4">
              {resetMessage && (
                <div className="border-l-4 border-gold bg-gold-muted p-3 text-sm text-charcoal">
                  {resetMessage}
                </div>
              )}
              <div>
                <label htmlFor="resetEmail" className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                  Registered Email
                </label>
                <input
                  id="resetEmail"
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                />
              </div>
              <button
                type="submit"
                className="w-full bg-burgundy text-white py-2.5 text-sm font-semibold hover:bg-burgundy-dark"
              >
                Request Reset
              </button>
              <button
                type="button"
                onClick={() => setResetMode(false)}
                className="w-full text-xs text-warmgrey hover:text-burgundy pt-1"
              >
                Back to Sign In
              </button>
            </form>
          )}
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
