"use client";

import { useState } from "react";

interface ChildApplicant {
  firstName: string;
  surname: string;
  dateOfBirth: string;
  sacramentStatus: string;
}

interface SubmittedAppSummary {
  referenceCode: string;
  childFullName: string;
  serverEmail: string;
}

const emptyChild = (): ChildApplicant => ({
  firstName: "",
  surname: "",
  dateOfBirth: "",
  sacramentStatus: "First Holy Communion Received",
});

export function RegistrationForm() {
  const [children, setChildren] = useState<ChildApplicant[]>([emptyChild()]);
  const [form, setForm] = useState({
    parentFullName: "",
    parentPhone: "",
    fatherEmail: "",
    motherEmail: "",
    address: "",
    guardianConsentGiven: false,
    photoConsentGiven: false,
    consentSignedBy: "",
    honeypot: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedApps, setSubmittedApps] = useState<SubmittedAppSummary[] | null>(null);

  const cleanPart = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "") || "name";
  const getPreviewEmail = (child: ChildApplicant) =>
    child.firstName || child.surname
      ? `${cleanPart(child.firstName)}_${cleanPart(child.surname)}@sfxaltarservers.com`
      : "name_surname@sfxaltarservers.com";

  function updateChild(index: number, patch: Partial<ChildApplicant>) {
    setChildren((prev) => prev.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  }

  function addChild() {
    setChildren((prev) => (prev.length < 10 ? [...prev, emptyChild()] : prev));
  }

  function removeChild(index: number) {
    setChildren((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  }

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
    if (!form.fatherEmail.trim() && !form.motherEmail.trim()) {
      setError("Please enter at least one email address (Father's or Mother's).");
      return;
    }
    setSubmitting(true);

    try {
      const res = await fetch("/api/registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          children,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Submission failed.");
      } else {
        setSubmittedApps(
          Array.isArray(data.applications) && data.applications.length > 0
            ? data.applications
            : [
                {
                  referenceCode: data.referenceCode,
                  childFullName: `${children[0]?.firstName ?? ""} ${children[0]?.surname ?? ""}`.trim(),
                  serverEmail: data.serverEmail ?? "",
                },
              ]
        );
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

        {submittedApps ? (
          <div className="border-l-4 border-burgundy bg-ivory p-5 space-y-4">
            <h3 className="font-serif text-xl font-semibold text-burgundy">
              {submittedApps.length > 1
                ? `${submittedApps.length} Applications Submitted Successfully`
                : "Application Submitted Successfully"}
            </h3>
            <p className="text-sm text-charcoal">
              Please retain your application reference code(s) for tracking:
            </p>
            <div className="space-y-3">
              {submittedApps.map((app) => (
                <div
                  key={app.referenceCode}
                  className="bg-white border border-warmgrey-border p-3 text-sm space-y-1"
                >
                  <div className="font-semibold text-charcoal">{app.childFullName}</div>
                  <div>
                    Application ID:{" "}
                    <span className="font-mono font-bold text-charcoal">{app.referenceCode}</span>
                  </div>
                  {app.serverEmail && (
                    <div>
                      Altar Server Login ID (active once approved):{" "}
                      <span className="font-mono font-semibold text-burgundy">
                        {app.serverEmail}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <p className="text-xs text-warmgrey">
              Your application(s) will be reviewed by our Animators. Portal access is granted
              only after verification and approval.
            </p>
            <button
              type="button"
              onClick={() => {
                setSubmittedApps(null);
                setChildren([emptyChild()]);
              }}
              className="border border-burgundy text-burgundy px-4 py-2 text-xs font-semibold uppercase"
            >
              Submit Another Application
            </button>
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

            <div className="space-y-4">
              {children.map((child, idx) => {
                const previewEmail = getPreviewEmail(child);
                return (
                  <div
                    key={idx}
                    className="border border-warmgrey-border bg-ivory/40 p-4 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-burgundy">
                        {children.length > 1
                          ? `Altar Server #${idx + 1}`
                          : "Altar Server Details"}
                      </span>
                      {children.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeChild(idx)}
                          className="text-xs font-semibold text-warmgrey hover:text-burgundy hover:underline"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label
                          htmlFor={`firstName-${idx}`}
                          className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1"
                        >
                          First Name *
                        </label>
                        <input
                          id={`firstName-${idx}`}
                          required
                          value={child.firstName}
                          onChange={(e) => updateChild(idx, { firstName: e.target.value })}
                          className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`surname-${idx}`}
                          className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1"
                        >
                          Surname *
                        </label>
                        <input
                          id={`surname-${idx}`}
                          required
                          value={child.surname}
                          onChange={(e) => updateChild(idx, { surname: e.target.value })}
                          className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`dateOfBirth-${idx}`}
                          className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1"
                        >
                          Date of Birth *
                        </label>
                        <input
                          id={`dateOfBirth-${idx}`}
                          type="date"
                          required
                          value={child.dateOfBirth}
                          onChange={(e) => updateChild(idx, { dateOfBirth: e.target.value })}
                          className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor={`sacramentStatus-${idx}`}
                        className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1"
                      >
                        Sacramental Preparation
                      </label>
                      <input
                        id={`sacramentStatus-${idx}`}
                        value={child.sacramentStatus}
                        onChange={(e) => updateChild(idx, { sacramentStatus: e.target.value })}
                        className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                      />
                    </div>

                    <div className="bg-white border border-warmgrey-border p-3">
                      <span className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                        Generated Portal Login ID
                      </span>
                      <div className="border border-warmgrey-border px-3 py-1.5 text-sm bg-parchment font-mono text-burgundy truncate">
                        {previewEmail}
                      </div>
                    </div>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={addChild}
                className="border border-burgundy text-burgundy px-4 py-2 text-xs font-semibold uppercase hover:bg-burgundy hover:text-white transition-colors"
              >
                + Add Another Altar Server
              </button>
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
                <label htmlFor="fatherEmail" className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                  Father&apos;s Email Address
                </label>
                <input
                  id="fatherEmail"
                  type="email"
                  value={form.fatherEmail}
                  onChange={(e) => setForm({ ...form, fatherEmail: e.target.value })}
                  placeholder="Optional if Mother's email is provided"
                  className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                />
              </div>

              <div>
                <label htmlFor="motherEmail" className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                  Mother&apos;s Email Address
                </label>
                <input
                  id="motherEmail"
                  type="email"
                  value={form.motherEmail}
                  onChange={(e) => setForm({ ...form, motherEmail: e.target.value })}
                  placeholder="Optional if Father's email is provided"
                  className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                />
              </div>

              <div className="sm:col-span-2">
                <p className="text-xs text-warmgrey">
                  * At least one email address (Father&apos;s or Mother&apos;s) is compulsory. If both
                  are entered, automated notifications will be sent to both.
                </p>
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
                  their participation in SFX ALTAR SERVERS training and Mass duties. *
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
