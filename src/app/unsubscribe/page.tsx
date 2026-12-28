"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { PublicHeader } from "@/components/PublicHeader";
import { PublicFooter } from "@/components/PublicFooter";

function UnsubscribeFormInner() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, reason }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to submit unsubscribe request.");
      } else {
        setResult(data.message);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-md w-full bg-white border border-warmgrey-border p-8">
      <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold mb-1">
        SFX ALTAR SERVERS
      </p>
      <h1 className="font-serif text-3xl font-semibold text-burgundy mb-2">
        Email Unsubscribe Request
      </h1>
      {!token ? (
        <p className="text-sm text-burgundy">
          Invalid unsubscribe link. Please use the Unsubscribe button from your email.
        </p>
      ) : result ? (
        <div className="border-l-4 border-gold bg-gold-muted p-4 text-sm text-charcoal space-y-3">
          <p>{result}</p>
          <Link href="/" className="inline-block text-xs font-semibold text-burgundy hover:underline">
            Return to Home Page &rarr;
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-sm text-charcoal/85">
            Submitting this request notifies the Admin and Animators. Email notifications will only
            be stopped once approved by an Animator or Admin.
          </p>
          {error && (
            <div className="border-l-4 border-burgundy bg-burgundy-muted p-3 text-sm text-burgundy">
              {error}
            </div>
          )}
          <div>
            <label htmlFor="reason" className="block text-xs font-semibold uppercase text-warmgrey mb-1">
              Reason (Optional)
            </label>
            <textarea
              id="reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Optional note for the Animators..."
              className="w-full border border-warmgrey-border p-2 text-sm bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-burgundy text-white py-2.5 text-xs font-semibold uppercase tracking-wider disabled:opacity-50"
          >
            {submitting ? "Submitting Request..." : "Request Unsubscribe"}
          </button>
          <p className="text-xs text-warmgrey pt-2">
            For queries, contact our Animators: Sylvester (9527561595), Eshita (9518386013),
            Ashton (9119461367).
          </p>
        </form>
      )}
    </div>
  );
}

export default function UnsubscribePage() {
  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader />
      <main id="main-content" className="flex-1 flex items-center justify-center px-4 py-12">
        <Suspense fallback={<div className="text-sm text-warmgrey">Loading...</div>}>
          <UnsubscribeFormInner />
        </Suspense>
      </main>
      <PublicFooter />
    </div>
  );
}
