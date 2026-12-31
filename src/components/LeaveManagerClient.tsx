"use client";

import { useState } from "react";
import { formatDateIST } from "@/lib/timezone";

interface LeaveRow {
  id: string;
  altarServerId: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: string;
  reviewComment: string | null;
  serverName: string;
  serverCode: string;
}

interface AvailabilityRow {
  id: string;
  altarServerId: string;
  targetDate: string;
  isAvailable: boolean;
  notes: string | null;
  serverName: string;
  serverCode: string;
}

export function LeaveManagerClient({
  initialLeaves,
  initialAvailabilities,
  eligibleServers,
  isReviewer,
  canViewAll,
}: {
  initialLeaves: LeaveRow[];
  initialAvailabilities: AvailabilityRow[];
  eligibleServers: Array<{ id: string; fullName: string; serverCode: string }>;
  isReviewer: boolean;
  canViewAll: boolean;
}) {
  const [leaves, setLeaves] = useState<LeaveRow[]>(initialLeaves);
  const [availabilities, setAvailabilities] = useState<AvailabilityRow[]>(initialAvailabilities);
  const [serverId, setServerId] = useState(eligibleServers[0]?.id ?? "");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const [availDate, setAvailDate] = useState(new Date().toISOString().slice(0, 10));
  const [isAvailable, setIsAvailable] = useState(true);
  const [availNotes, setAvailNotes] = useState("");
  const [submittingLeave, setSubmittingLeave] = useState(false);
  const [savingAvail, setSavingAvail] = useState(false);

  async function refresh() {
    const res = await fetch("/api/leave");
    if (res.ok) {
      const data = await res.json();
      setLeaves(data.leaves ?? []);
      setAvailabilities(data.availabilities ?? []);
    }
  }

  async function handleSubmitLeave(e: React.FormEvent) {
    e.preventDefault();
    if (submittingLeave) return;
    setSubmittingLeave(true);
    setMessage(null);
    try {
      const res = await fetch("/api/leave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ altarServerId: serverId, startDate, endDate, reason }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error ?? "Failed to submit leave request.");
        return;
      }
      setReason("");
      setMessage("Leave request submitted successfully.");
      await refresh();
    } finally {
      setSubmittingLeave(false);
    }
  }

  async function handleAvailability(e: React.FormEvent) {
    e.preventDefault();
    if (savingAvail) return;
    setSavingAvail(true);
    setMessage(null);
    try {
      const res = await fetch("/api/leave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "availability",
          altarServerId: serverId,
          targetDate: availDate,
          isAvailable,
          notes: availNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error ?? "Failed to save availability.");
        return;
      }
      setAvailNotes("");
      setMessage(`Availability saved for ${formatDateIST(availDate)}!`);
      await refresh();
    } finally {
      setSavingAvail(false);
    }
  }

  async function handleDecision(id: string, status: "approved" | "rejected" | "withdrawn") {
    setMessage(null);
    const res = await fetch("/api/leave", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      setMessage(`Leave request marked as ${status}.`);
      await refresh();
    } else {
      const data = await res.json().catch(() => null);
      setMessage(data?.error ?? "Failed to update leave request.");
    }
  }

  return (
    <div className="space-y-8">
      {message && (
        <div className="border-l-4 border-burgundy bg-white border border-warmgrey-border p-3 text-sm">
          {message}
        </div>
      )}

      {eligibleServers.length === 0 ? (
        <div className="bg-white border border-warmgrey-border p-5 text-sm text-warmgrey">
          No Altar Server profile is linked to this account yet. Please contact an Animator (Sylvester: 9527561595, Eshita: 9518386013, Ashton: 9119461367) to link your profile so you can submit Availability and Leave requests.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleSubmitLeave} className="bg-white border border-warmgrey-border p-5 space-y-4">
            <h2 className="font-serif text-xl font-semibold text-burgundy">Submit Leave Request</h2>
            <select
              value={serverId}
              onChange={(e) => setServerId(e.target.value)}
              className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
            >
              {eligibleServers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.serverCode})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] uppercase text-warmgrey mb-1">From</label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full border border-warmgrey-border px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase text-warmgrey mb-1">To</label>
                <input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full border border-warmgrey-border px-3 py-2 text-sm"
                />
              </div>
            </div>
            <textarea
              required
              rows={2}
              placeholder="Reason for leave..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full border border-warmgrey-border p-2 text-sm"
            />
            <button
              type="submit"
              disabled={submittingLeave}
              className="bg-burgundy text-white px-4 py-2 text-xs font-semibold uppercase disabled:opacity-50"
            >
              {submittingLeave ? "Submitting..." : "Submit Request"}
            </button>
          </form>

          <form onSubmit={handleAvailability} className="bg-white border border-warmgrey-border p-5 space-y-4">
            <h2 className="font-serif text-xl font-semibold text-charcoal">
              Major Celebration Availability
            </h2>
            {eligibleServers.length > 1 && (
              <select
                value={serverId}
                onChange={(e) => setServerId(e.target.value)}
                className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
              >
                {eligibleServers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.serverCode})
                  </option>
                ))}
              </select>
            )}
            <input
              type="date"
              required
              value={availDate}
              onChange={(e) => setAvailDate(e.target.value)}
              className="w-full border border-warmgrey-border px-3 py-2 text-sm"
            />
            <select
              value={isAvailable ? "yes" : "no"}
              onChange={(e) => setIsAvailable(e.target.value === "yes")}
              className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
            >
              <option value="yes">Available to Serve</option>
              <option value="no">Unavailable on this Date</option>
            </select>
            <input
              type="text"
              placeholder="Optional note (e.g., Available for 6:30 PM Mass)"
              value={availNotes}
              onChange={(e) => setAvailNotes(e.target.value)}
              className="w-full border border-warmgrey-border px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={savingAvail}
              className="border border-burgundy text-burgundy px-4 py-2 text-xs font-semibold uppercase disabled:opacity-50"
            >
              {savingAvail ? "Saving..." : "Save Availability"}
            </button>
          </form>
        </div>
      )}

      <div className="bg-white border border-warmgrey-border overflow-x-auto">
        <div className="px-4 py-3 border-b border-warmgrey-border">
          <h2 className="font-serif text-xl font-semibold text-burgundy">
            {canViewAll ? "Altar Server Availability Submissions" : "Your Submitted Availability"}
          </h2>
        </div>
        <table className="editorial-table">
          <thead>
            <tr>
              <th>Altar Server</th>
              <th>Date</th>
              <th>Availability</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {availabilities.length === 0 ? (
              <tr>
                <td colSpan={4} className="text-sm text-warmgrey text-center py-6">
                  No availability entries submitted yet.
                </td>
              </tr>
            ) : (
              availabilities.map((a) => (
                <tr key={a.id}>
                  <td className="text-sm font-medium">
                    {a.serverName} <span className="text-xs font-mono text-warmgrey">({a.serverCode})</span>
                  </td>
                  <td className="text-sm whitespace-nowrap">{formatDateIST(a.targetDate)}</td>
                  <td className="text-xs uppercase font-semibold">
                    {a.isAvailable ? (
                      <span className="text-burgundy">Available to Serve</span>
                    ) : (
                      <span className="text-warmgrey">Unavailable</span>
                    )}
                  </td>
                  <td className="text-sm text-warmgrey">{a.notes ?? "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="bg-white border border-warmgrey-border overflow-x-auto">
        <div className="px-4 py-3 border-b border-warmgrey-border">
          <h2 className="font-serif text-xl font-semibold text-burgundy">Leave Requests</h2>
        </div>
        <table className="editorial-table">
          <thead>
            <tr>
              <th>Altar Server</th>
              <th>Dates</th>
              <th>Reason</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {leaves.map((l) => (
              <tr key={l.id}>
                <td className="text-sm font-medium">
                  {l.serverName} <span className="text-xs font-mono text-warmgrey">({l.serverCode})</span>
                </td>
                <td className="text-sm whitespace-nowrap">
                  {formatDateIST(l.startDate)} to {formatDateIST(l.endDate)}
                </td>
                <td className="text-sm">{l.reason}</td>
                <td className="text-xs uppercase font-semibold">{l.status}</td>
                <td>
                  <div className="flex gap-2 text-xs font-semibold">
                    {isReviewer && l.status === "pending" && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDecision(l.id, "approved")}
                          className="text-burgundy hover:underline"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDecision(l.id, "rejected")}
                          className="text-warmgrey hover:underline"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {l.status === "pending" && (
                      <button
                        type="button"
                        onClick={() => handleDecision(l.id, "withdrawn")}
                        className="text-warmgrey hover:underline"
                      >
                        Withdraw
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
