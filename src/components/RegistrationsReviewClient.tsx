"use client";

import Link from "next/link";
import { useState } from "react";
import { formatDateIST } from "@/lib/timezone";

interface AppRow {
  id: string;
  referenceCode: string;
  childFullName: string;
  dateOfBirth: string;
  parentFullName: string;
  parentPhone: string;
  parentEmail: string;
  guardianConsentGiven: boolean;
  photoConsentGiven: boolean;
  status: string;
  reviewNotes: string | null;
}

export function RegistrationsReviewClient({
  initialApps,
  groups,
}: {
  initialApps: AppRow[];
  groups: Array<{ id: string; name: string }>;
}) {
  const [apps, setApps] = useState(initialApps);
  const [selectedGroup, setSelectedGroup] = useState(groups[0]?.id ?? "");
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [failedEmailAppId, setFailedEmailAppId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function handleDecision(id: string, decision: "approved" | "rejected") {
    setMessage(null);
    setProcessingId(id);
    const res = await fetch("/api/registrations/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, decision, groupId: selectedGroup }),
    });
    const data = await res.json();
    setProcessingId(null);
    if (!res.ok) {
      setMessage(data.error ?? "Action failed.");
      return;
    }
    setApps((prev) =>
      prev.map((a) =>
        a.id === id
          ? {
              ...a,
              status: decision,
              reviewNotes:
                decision === "approved"
                  ? `Approved. Assigned Server ID: ${data.serverCode}`
                  : "Rejected",
            }
          : a
      )
    );
    if (decision === "approved") {
      const hasErrors = Array.isArray(data.emailErrors) && data.emailErrors.length > 0;
      setFailedEmailAppId(hasErrors ? id : null);
      const sentInfo =
        Array.isArray(data.emailSentTo) && data.emailSentTo.length > 0
          ? ` · Email sent to: ${data.emailSentTo.join(", ")}`
          : "";
      const errInfo = hasErrors ? ` · Email error: ${data.emailErrors.join("; ")}` : "";
      setMessage(
        `Approved! Server ID: ${data.serverCode}${
          data.serverEmail ? ` · Login ID: ${data.serverEmail}` : ""
        }.${
          data.tempParentPassword
            ? ` Initial password: ${data.tempParentPassword}`
            : ""
        }${sentInfo}${errInfo}`
      );
    } else {
      setFailedEmailAppId(null);
      setMessage("Application rejected.");
    }
  }

  async function handleResendEmail(id: string) {
    setMessage(null);
    setResendingId(id);
    try {
      const res = await fetch("/api/registrations/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action: "resend_email" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error ?? "Failed to resend email.");
        return;
      }
      const hasErrors = Array.isArray(data.emailErrors) && data.emailErrors.length > 0;
      setFailedEmailAppId(hasErrors ? id : null);
      const sentInfo =
        Array.isArray(data.emailSentTo) && data.emailSentTo.length > 0
          ? `Email resent to: ${data.emailSentTo.join(", ")}`
          : "No email sent";
      const errInfo = hasErrors ? ` · Email error: ${data.emailErrors.join("; ")}` : "";
      setMessage(`${sentInfo}${errInfo}`);
    } finally {
      setResendingId(null);
    }
  }

  async function handleDelete(app: AppRow) {
    if (!window.confirm(`Delete registration entry for ${app.childFullName} (${app.referenceCode})?`)) {
      return;
    }
    setMessage(null);
    setProcessingId(app.id);
    const res = await fetch(`/api/registrations/review?id=${encodeURIComponent(app.id)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    setProcessingId(null);
    if (!res.ok) {
      setMessage(data.error ?? "Failed to delete registration.");
      return;
    }
    setApps((prev) => prev.filter((a) => a.id !== app.id));
    setMessage(`Deleted registration ${app.referenceCode} (${app.childFullName}).`);
  }

  return (
    <div className="space-y-6">
      {message && (
        <div className="border-l-4 border-burgundy bg-white border border-warmgrey-border p-4 text-sm flex flex-wrap items-center justify-between gap-3">
          <span>{message}</span>
          <div className="flex flex-wrap items-center gap-3">
            {failedEmailAppId && (
              <button
                type="button"
                disabled={resendingId === failedEmailAppId}
                onClick={() => handleResendEmail(failedEmailAppId)}
                className="bg-burgundy text-white px-3 py-1 text-xs font-semibold uppercase hover:bg-burgundy-light disabled:opacity-50"
              >
                {resendingId === failedEmailAppId ? "Sending..." : "Retry Sending Mail"}
              </button>
            )}
            <Link href="/portal/servers" className="text-xs font-semibold text-burgundy hover:underline">
              View Altar Servers List &rarr;
            </Link>
          </div>
        </div>
      )}

      {groups.length > 0 && (
        <div className="flex items-center gap-3">
          <label className="text-xs font-semibold uppercase text-warmgrey">
            Optional Group for Approvals:
          </label>
          <select
            value={selectedGroup}
            onChange={(e) => setSelectedGroup(e.target.value)}
            className="border border-warmgrey-border bg-white px-3 py-1.5 text-sm"
          >
            <option value="">None</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="bg-white border border-warmgrey-border overflow-x-auto">
        <table className="editorial-table">
          <thead>
            <tr>
              <th>Reference</th>
              <th>Applicant</th>
              <th>Parent / Guardian</th>
              <th>Consents</th>
              <th>Status</th>
              <th>Review</th>
            </tr>
          </thead>
          <tbody>
            {apps.map((a) => (
              <tr key={a.id}>
                <td className="font-mono text-xs font-semibold">{a.referenceCode}</td>
                <td>
                  <div className="font-medium text-sm">{a.childFullName}</div>
                  <div className="text-xs text-warmgrey">
                    DOB: {a.dateOfBirth ? formatDateIST(a.dateOfBirth) : "—"}
                  </div>
                </td>
                <td className="text-xs">
                  <div className="font-medium text-charcoal">{a.parentFullName}</div>
                  <div className="text-warmgrey">{a.parentEmail} · {a.parentPhone}</div>
                </td>
                <td className="text-xs">
                  <div>Guardian: {a.guardianConsentGiven ? "Yes" : "No"}</div>
                  <div>Photo: {a.photoConsentGiven ? "Yes" : "No"}</div>
                </td>
                <td className="text-xs uppercase font-semibold">{a.status}</td>
                <td>
                  {a.status === "pending" || a.status === "under_review" ? (
                    <div className="flex flex-wrap gap-3 text-xs font-semibold">
                      <button
                        type="button"
                        disabled={processingId === a.id}
                        onClick={() => handleDecision(a.id, "approved")}
                        className="text-burgundy hover:underline disabled:opacity-50"
                      >
                        {processingId === a.id ? "Processing..." : "Approve"}
                      </button>
                      <button
                        type="button"
                        disabled={processingId === a.id}
                        onClick={() => handleDecision(a.id, "rejected")}
                        className="text-warmgrey hover:underline disabled:opacity-50"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={processingId === a.id}
                        onClick={() => handleDelete(a)}
                        className="text-red-800 hover:underline disabled:opacity-50"
                      >
                        Delete
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-xs text-warmgrey">{a.reviewNotes ?? "Processed"}</span>
                      {a.status === "approved" && (
                        <button
                          type="button"
                          disabled={resendingId === a.id || processingId === a.id}
                          onClick={() => handleResendEmail(a.id)}
                          className="text-xs font-semibold text-burgundy hover:underline disabled:opacity-50"
                        >
                          {resendingId === a.id ? "Sending..." : "Resend Email"}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={processingId === a.id}
                        onClick={() => handleDelete(a)}
                        className="text-xs font-semibold text-red-800 hover:underline disabled:opacity-50"
                      >
                        {processingId === a.id ? "Deleting..." : "Delete"}
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
