"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";

interface SubmittedAppSummary {
  referenceCode: string;
  childFullName: string;
  serverEmail: string;
}

export function RegistrationThankYouClient() {
  const [submittedApps, setSubmittedApps] = useState<SubmittedAppSummary[] | null>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("sfx_submitted_apps");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSubmittedApps(parsed);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  return (
    <div className="max-w-3xl mx-auto bg-white border border-warmgrey-border p-6 sm:p-10 space-y-6">
      <div className="flex items-start gap-3 border-b border-warmgrey-border pb-5">
        <CheckCircle2 className="w-7 h-7 text-burgundy shrink-0 mt-0.5" />
        <div>
          <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold mb-1">
            SFX ALTAR SERVERS · St. Francis Xavier Church, Chinchwad
          </p>
          <h1 className="font-serif text-3xl font-semibold text-burgundy">
            Thank You for Registering!
          </h1>
          <p className="text-sm text-charcoal mt-1">
            {submittedApps && submittedApps.length > 1
              ? `Your ${submittedApps.length} Altar Server applications have been received.`
              : "Your Altar Server application has been received."}
          </p>
        </div>
      </div>

      {submittedApps && submittedApps.length > 0 && (
        <div className="border-l-4 border-burgundy bg-ivory p-5 space-y-3">
          <p className="text-sm font-semibold text-charcoal">
            Please save your Application ID(s) for tracking:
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
        </div>
      )}

      <div className="space-y-2 text-sm text-charcoal/90">
        <h2 className="font-serif text-lg font-semibold text-burgundy">What Happens Next?</h2>
        <ul className="list-disc pl-5 space-y-1.5 text-sm text-warmgrey">
          <li>
            Our Animators will review and verify your application details.
          </li>
          <li>
            Once approved, login credentials and instructions will be sent to the parent email
            address(es) provided.
          </li>
          <li>
            For any enquiries or discrepancies, please contact our Animators: Sylvester
            (9527561595), Eshita (9518386013), or Ashton (9119461367).
          </li>
        </ul>
      </div>

      <div className="flex flex-wrap gap-3 pt-2">
        <Link
          href="/register"
          className="bg-burgundy text-white px-5 py-2.5 text-xs font-semibold uppercase tracking-wider hover:bg-burgundy-light"
        >
          Submit Another Application
        </Link>
        <Link
          href="/"
          className="border border-burgundy text-burgundy px-5 py-2.5 text-xs font-semibold uppercase tracking-wider hover:bg-burgundy-muted"
        >
          Return to Home
        </Link>
      </div>
    </div>
  );
}
