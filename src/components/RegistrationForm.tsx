"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface ApplicationDraft {
  firstName: string;
  surname: string;
  dateOfBirth: string;
  sacramentStatus: string;
  parentFullName: string;
  parentPhone: string;
  fatherEmail: string;
  motherEmail: string;
  address: string;
  guardianConsentGiven: boolean;
  photoConsentGiven: boolean;
  consentSignedBy: string;
}

interface SubmittedAppSummary {
  referenceCode: string;
  childFullName: string;
  serverEmail: string;
}

const emptyApplication = (): ApplicationDraft => ({
  firstName: "",
  surname: "",
  dateOfBirth: "",
  sacramentStatus: "First Holy Communion Received",
  parentFullName: "",
  parentPhone: "",
  fatherEmail: "",
  motherEmail: "",
  address: "",
  guardianConsentGiven: false,
  photoConsentGiven: false,
  consentSignedBy: "",
});

export function RegistrationForm() {
  const router = useRouter();
  const [applications, setApplications] = useState<ApplicationDraft[]>([emptyApplication()]);
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedApps, setSubmittedApps] = useState<SubmittedAppSummary[] | null>(null);

  const cleanPart = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "") || "name";
  const getPreviewEmail = (app: ApplicationDraft) =>
    app.firstName || app.surname
      ? `${cleanPart(app.firstName)}_${cleanPart(app.surname)}@sfxaltarservers.com`
      : "name_surname@sfxaltarservers.com";

  function updateApp(index: number, patch: Partial<ApplicationDraft>) {
    setApplications((prev) => prev.map((a, i) => (i === index ? { ...a, ...patch } : a)));
  }

  function addAnotherServer() {
    setApplications((prev) => (prev.length < 15 ? [...prev, emptyApplication()] : prev));
  }

  function removeApp(index: number) {
    setApplications((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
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
    for (let i = 0; i < applications.length; i++) {
      const app = applications[i]!;
      const prefix = applications.length > 1 ? `Altar Server #${i + 1}: ` : "";
      if (!app.firstName.trim()) {
        setError(`${prefix}Please enter the Altar Server's first name.`);
        return;
      }
      if (!app.surname.trim()) {
        setError(`${prefix}Please enter the Altar Server's surname.`);
        return;
      }
      if (!app.dateOfBirth.trim()) {
        setError(`${prefix}Please enter the Date of Birth.`);
        return;
      }
      if (!app.parentFullName.trim()) {
        setError(`${prefix}Please enter the Parent / Guardian Full Name.`);
        return;
      }
      if (!app.parentPhone.trim()) {
        setError(`${prefix}Please enter the Parent Phone Number.`);
        return;
      }
      if (!app.fatherEmail.trim() && !app.motherEmail.trim()) {
        setError(`${prefix}Please enter at least one email address (Father's or Mother's).`);
        return;
      }
      if (!app.sacramentStatus.trim()) {
        setError(`${prefix}Please enter Sacramental Preparation status.`);
        return;
      }
      if (!app.address.trim()) {
        setError(`${prefix}Please enter the Residential Address.`);
        return;
      }
      if (!app.guardianConsentGiven) {
        setError(`${prefix}Please confirm Parent / Guardian consent.`);
        return;
      }
      if (!app.consentSignedBy.trim()) {
        setError(`${prefix}Please enter the Parent / Guardian Digital Signature.`);
        return;
      }
    }
    setSubmitting(true);

    try {
      const res = await fetch("/api/registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applications,
          honeypot,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Submission failed.");
      } else {
        const apps: SubmittedAppSummary[] =
          Array.isArray(data.applications) && data.applications.length > 0
            ? data.applications
            : [
                {
                  referenceCode: data.referenceCode,
                  childFullName: `${applications[0]?.firstName ?? ""} ${applications[0]?.surname ?? ""}`.trim(),
                  serverEmail: data.serverEmail ?? "",
                },
              ];
        try {
          sessionStorage.setItem("sfx_submitted_apps", JSON.stringify(apps));
        } catch {
          // Ignore storage errors
        }
        setSubmittedApps(apps);
        router.push("/register/thank-you");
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
                setApplications([emptyApplication()]);
              }}
              className="border border-burgundy text-burgundy px-4 py-2 text-xs font-semibold uppercase"
            >
              Submit Another Application
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Honeypot */}
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              className="hidden"
              aria-hidden="true"
            />

            {error && (
              <div role="alert" className="border-l-4 border-burgundy bg-burgundy-muted p-3 text-sm text-burgundy">
                {error}
              </div>
            )}

            {applications.map((app, idx) => {
              const previewLoginEmail = getPreviewEmail(app);
              return (
                <div
                  key={idx}
                  className="border border-warmgrey-border bg-ivory/30 p-4 sm:p-5 space-y-4"
                >
                  {applications.length > 1 && (
                    <div className="flex items-center justify-between border-b border-warmgrey-border pb-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-burgundy">
                        Altar Server Application #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeApp(idx)}
                        className="text-xs font-semibold text-warmgrey hover:text-burgundy hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  )}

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
                        value={app.firstName}
                        onChange={(e) => updateApp(idx, { firstName: e.target.value })}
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
                        value={app.surname}
                        onChange={(e) => updateApp(idx, { surname: e.target.value })}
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
                        value={app.dateOfBirth}
                        onChange={(e) => updateApp(idx, { dateOfBirth: e.target.value })}
                        className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                      />
                    </div>
                  </div>

                  <div className="bg-ivory border border-warmgrey-border p-4">
                    <span className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                      Generated Portal Login ID
                    </span>
                    <div className="border border-warmgrey-border px-3 py-2 text-sm bg-parchment font-mono text-burgundy truncate">
                      {previewLoginEmail}
                    </div>
                    <p className="text-xs text-warmgrey mt-2">
                      Your portal login ID ({previewLoginEmail}) will become active after an Animator
                      approves this application. You can change your password after your first sign-in.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor={`parentFullName-${idx}`}
                        className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1"
                      >
                        Parent / Guardian Full Name *
                      </label>
                      <input
                        id={`parentFullName-${idx}`}
                        required
                        value={app.parentFullName}
                        onChange={(e) => updateApp(idx, { parentFullName: e.target.value })}
                        className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`parentPhone-${idx}`}
                        className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1"
                      >
                        Parent Phone Number *
                      </label>
                      <input
                        id={`parentPhone-${idx}`}
                        type="tel"
                        required
                        value={app.parentPhone}
                        onChange={(e) => updateApp(idx, { parentPhone: e.target.value })}
                        className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor={`fatherEmail-${idx}`}
                        className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1"
                      >
                        Father&apos;s Email Address
                      </label>
                      <input
                        id={`fatherEmail-${idx}`}
                        type="email"
                        value={app.fatherEmail}
                        onChange={(e) => updateApp(idx, { fatherEmail: e.target.value })}
                        placeholder="Optional if Mother's email is provided"
                        className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`motherEmail-${idx}`}
                        className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1"
                      >
                        Mother&apos;s Email Address
                      </label>
                      <input
                        id={`motherEmail-${idx}`}
                        type="email"
                        value={app.motherEmail}
                        onChange={(e) => updateApp(idx, { motherEmail: e.target.value })}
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

                    <div className="sm:col-span-2">
                      <label
                        htmlFor={`sacramentStatus-${idx}`}
                        className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1"
                      >
                        Sacramental Preparation *
                      </label>
                      <input
                        id={`sacramentStatus-${idx}`}
                        required
                        value={app.sacramentStatus}
                        onChange={(e) => updateApp(idx, { sacramentStatus: e.target.value })}
                        className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor={`address-${idx}`}
                      className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1"
                    >
                      Residential Address (Chinchwad / Parish Zone) *
                    </label>
                    <input
                      id={`address-${idx}`}
                      required
                      value={app.address}
                      onChange={(e) => updateApp(idx, { address: e.target.value })}
                      className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                    />
                  </div>

                  <div className="border-t border-warmgrey-border pt-4 space-y-3">
                    <label className="flex items-start gap-2.5 text-sm">
                      <input
                        type="checkbox"
                        required
                        checked={app.guardianConsentGiven}
                        onChange={(e) =>
                          updateApp(idx, { guardianConsentGiven: e.target.checked })
                        }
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
                        checked={app.photoConsentGiven}
                        onChange={(e) => updateApp(idx, { photoConsentGiven: e.target.checked })}
                        className="mt-1"
                      />
                      <span>
                        I grant permission for parish-approved liturgical event photographs (without
                        personal details) to appear in the parish gallery. (Optional; may be withdrawn at
                        any time.)
                      </span>
                    </label>

                    <div>
                      <label
                        htmlFor={`consentSignedBy-${idx}`}
                        className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1"
                      >
                        Parent / Guardian Digital Signature (Full Name) *
                      </label>
                      <input
                        id={`consentSignedBy-${idx}`}
                        required
                        value={app.consentSignedBy}
                        onChange={(e) => updateApp(idx, { consentSignedBy: e.target.value })}
                        className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
                      />
                    </div>
                  </div>
                </div>
              );
            })}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={addAnotherServer}
                className="border border-burgundy text-burgundy px-5 py-2.5 text-sm font-semibold hover:bg-burgundy hover:text-white transition-colors"
              >
                + Add Another Altar Server
              </button>

              <button
                type="submit"
                disabled={submitting}
                className="bg-burgundy text-white px-6 py-2.5 text-sm font-semibold hover:bg-burgundy-dark disabled:opacity-50"
              >
                {submitting
                  ? "Submitting Application..."
                  : applications.length > 1
                  ? `Submit ${applications.length} Registrations`
                  : "Submit Registration"}
              </button>
            </div>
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
