"use client";

import { useState } from "react";

export function RegistrationForm() {
  const [form, setForm] = useState({
    childFullName: "",
    dateOfBirth: "",
    serverEmail: "",
    serverPassword: "",
    confirmPassword: "",
    parentFullName: "",
    parentPhone: "",
    parentEmail: "",
    address: "",
    sacramentStatus: "First Holy Communion Received",
    guardianConsentGiven: false,
    photoConsentGiven: false,
    consentSignedBy: "",
    honeypot: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refCode, setRefCode] = useState<string | null>(null);

  const [trackRef, setTrackRef] = useState("");
  const [trackResult, setTrackResult] = useState<{
    referenceCode: string;
    status: string;
    reviewNotes?: string | null;
  } | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (form.serverPassword !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);

    try {
      const res = await fetch("/api/registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Submission failed.");
      } else {
        setRefCode(data.referenceCode);
      }
    } catch {
      setError("Network error while submitting application.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTrack(e: React.FormEvent) {
    e.preventDefault();
    setTrackError(null);
    setTrackResult(null);
    const res = await fetch(`/api/registrations?ref=${encodeURIComponent(trackRef)}`);
    const data = await res.json();
    if (!res.ok) {
      setTrackError(data.error ?? "Not found.");
    } else {
      setTrackResult(data.application);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
      <div className="lg:col-span-8 bg-white border border-warmgrey-border p-6 sm:p-8">
        <h2 className="font-serif text-2xl font-semibold text-burgundy mb-4">
          New Altar Server Application
        </h2>

        {refCode ? (
          <div className="border-l-4 border-burgundy bg-ivory p-5">
            <h3 className="font-serif text-xl font-semibold text-burgundy">
              Application Submitted Successfully
            </h3>
            <p className="text-sm text-charcoal mt-2">
              Please retain your application reference code for tracking:
            </p>
            <p className="font-mono text-lg font-bold text-charcoal mt-2">{refCode}</p>
            <p className="text-xs text-warmgrey mt-3">
              Your application will be reviewed by our Ministry Animators. Portal access is granted
              only after verification and approval.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Honeypot */}
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={form.honeypot}
              onChange={(e) => setForm({ ...form, honeypot: e.target.value })}
              className="hidden"
              aria-hidden="true"
            />

            {error && (
              <div role="alert" className="border-l-4 border-burgundy bg-burgundy-muted p-3 text-sm text-burgundy">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="childFullName" className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                  Child&apos;s Full Name *
                </label>
                <input
                  id="childFullName"
                  required
                  value={form.childFullName}
                  onChange={(e) => setForm({ ...form, childFullName: e.target.value })}
                  className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                />
              </div>

              <div>
                <label htmlFor="dateOfBirth" className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                  Date of Birth *
                </label>
                <input
                  id="dateOfBirth"
                  type="date"
                  required
                  value={form.dateOfBirth}
                  onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                  className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-ivory border border-warmgrey-border p-4">
              <div>
                <label htmlFor="serverEmail" className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                  Altar Server Login Email *
                </label>
                <input
                  id="serverEmail"
                  type="email"
                  required
                  value={form.serverEmail}
                  onChange={(e) => setForm({ ...form, serverEmail: e.target.value })}
                  className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                />
              </div>
              <div>
                <label htmlFor="serverPassword" className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                  Create Password (min 8 chars) *
                </label>
                <input
                  id="serverPassword"
                  type="password"
                  required
                  minLength={8}
                  value={form.serverPassword}
                  onChange={(e) => setForm({ ...form, serverPassword: e.target.value })}
                  className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                />
              </div>
              <div>
                <label htmlFor="confirmPassword" className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                  Confirm Password *
                </label>
                <input
                  id="confirmPassword"
                  type="password"
                  required
                  minLength={8}
                  value={form.confirmPassword}
                  onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                  className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                />
              </div>
              <p className="sm:col-span-3 text-xs text-warmgrey">
                Your portal login will only be activated after an Animator reviews and approves this application (with standard Altar Server permissions).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="parentFullName" className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                  Parent / Guardian Full Name *
                </label>
                <input
                  id="parentFullName"
                  required
                  value={form.parentFullName}
                  onChange={(e) => setForm({ ...form, parentFullName: e.target.value })}
                  className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                />
              </div>

              <div>
                <label htmlFor="parentPhone" className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                  Parent Phone Number *
                </label>
                <input
                  id="parentPhone"
                  type="tel"
                  required
                  value={form.parentPhone}
                  onChange={(e) => setForm({ ...form, parentPhone: e.target.value })}
                  className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="parentEmail" className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                  Parent Email Address *
                </label>
                <input
                  id="parentEmail"
                  type="email"
                  required
                  value={form.parentEmail}
                  onChange={(e) => setForm({ ...form, parentEmail: e.target.value })}
                  className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                />
              </div>

              <div>
                <label htmlFor="sacramentStatus" className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                  Sacramental Preparation
                </label>
                <input
                  id="sacramentStatus"
                  value={form.sacramentStatus}
                  onChange={(e) => setForm({ ...form, sacramentStatus: e.target.value })}
                  className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="address" className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                Residential Address (Chinchwad / Parish Zone)
              </label>
              <input
                id="address"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
              />
            </div>

            <div className="border-t border-warmgrey-border pt-4 space-y-3">
              <label className="flex items-start gap-2.5 text-sm">
                <input
                  type="checkbox"
                  required
                  checked={form.guardianConsentGiven}
                  onChange={(e) => setForm({ ...form, guardianConsentGiven: e.target.checked })}
                  className="mt-1"
                />
                <span>
                  I confirm that I am the parent or legal guardian of the applicant and consent to
                  their participation in Altar Servers Ministry training and Mass duties. *
                </span>
              </label>

              <label className="flex items-start gap-2.5 text-sm">
                <input
                  type="checkbox"
                  checked={form.photoConsentGiven}
                  onChange={(e) => setForm({ ...form, photoConsentGiven: e.target.checked })}
                  className="mt-1"
                />
                <span>
                  I grant permission for parish-approved liturgical event photographs (without
                  personal details) to appear in the parish gallery. (Optional; may be withdrawn at
                  any time.)
                </span>
              </label>

              <div>
                <label htmlFor="consentSignedBy" className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                  Parent / Guardian Digital Signature (Full Name) *
                </label>
                <input
                  id="consentSignedBy"
                  required
                  value={form.consentSignedBy}
                  onChange={(e) => setForm({ ...form, consentSignedBy: e.target.value })}
                  className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="bg-burgundy text-white px-6 py-2.5 text-sm font-semibold hover:bg-burgundy-dark disabled:opacity-50"
            >
              {submitting ? "Submitting Application..." : "Submit Registration"}
            </button>
          </form>
        )}
      </div>

      <aside className="lg:col-span-4 space-y-6">
        <div className="bg-parchment border border-warmgrey-border p-6">
          <h2 className="font-serif text-xl font-semibold text-burgundy mb-2">
            Track Existing Application
          </h2>
          <form onSubmit={handleTrack} className="space-y-3">
            <input
              type="text"
              placeholder="e.g. SFX-2026-A1B2C3"
              value={trackRef}
              onChange={(e) => setTrackRef(e.target.value)}
              required
              className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
            />
            <button
              type="submit"
              className="w-full border border-burgundy text-burgundy py-2 text-xs font-semibold uppercase tracking-wider hover:bg-burgundy-muted"
            >
              Check Status
            </button>
          </form>
          {trackError && <p className="text-xs text-burgundy mt-3">{trackError}</p>}
          {trackResult && (
            <div className="mt-4 pt-3 border-t border-warmgrey-border text-sm">
              <div>
                <span className="text-warmgrey">Reference:</span>{" "}
                <span className="font-mono font-semibold">{trackResult.referenceCode}</span>
              </div>
              <div className="mt-1">
                <span className="text-warmgrey">Status:</span>{" "}
                <span className="font-semibold uppercase text-burgundy">{trackResult.status}</span>
              </div>
              {trackResult.reviewNotes && (
                <p className="text-xs text-charcoal/80 mt-2">{trackResult.reviewNotes}</p>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
