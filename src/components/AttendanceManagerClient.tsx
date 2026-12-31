"use client";

import { useState } from "react";
import { Check, QrCode } from "lucide-react";

interface SessionItem {
  id: string;
  title: string;
  sessionType: string;
  sessionDate: string;
  status: string;
  qrEnabled: boolean;
}

interface ServerItem {
  id: string;
  serverCode: string;
  fullName: string;
}

interface RecordDraft {
  altarServerId: string;
  status: string;
  arrivalTime: string;
  notes: string;
  correctionReason: string;
}

export function AttendanceManagerClient({
  initialSessions,
  canApprove,
}: {
  initialSessions: SessionItem[];
  canApprove: boolean;
}) {
  const [sessions, setSessions] = useState<SessionItem[]>(initialSessions);
  const [activeSession, setActiveSession] = useState<SessionItem | null>(null);
  const [servers, setServers] = useState<ServerItem[]>([]);
  const [drafts, setDrafts] = useState<Record<string, RecordDraft>>({});
  const [expectedIds, setExpectedIds] = useState<Set<string>>(new Set());
  const [leaveIds, setLeaveIds] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Create session state
  const [showNew, setShowNew] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newType, setNewType] = useState("mass");
  const [newDate, setNewDate] = useState(new Date().toISOString().slice(0, 10));
  const [enableQr, setEnableQr] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrTokenInfo, setQrTokenInfo] = useState<{ sessionId: string; token: string } | null>(null);

  async function openSession(sessionId: string) {
    setMessage(null);
    const res = await fetch(`/api/attendance?sessionId=${sessionId}`);
    const data = await res.json();
    if (!res.ok) {
      setMessage(data.error ?? "Unable to load session.");
      return;
    }
    setActiveSession(data.session);
    setServers(data.servers);
    const exp = new Set<string>(data.expectedServerIds ?? []);
    const lvs = new Set<string>(data.approvedLeaveServerIds ?? []);
    setExpectedIds(exp);
    setLeaveIds(lvs);

    const recordMap = new Map<string, { status: string; arrivalTime: string | null; notes: string | null }>(
      (data.records ?? []).map((r: { altarServerId: string; status: string; arrivalTime: string | null; notes: string | null }) => [
        r.altarServerId,
        r,
      ])
    );

    const nextDrafts: Record<string, RecordDraft> = {};
    for (const s of data.servers as ServerItem[]) {
      const existing = recordMap.get(s.id);
      const defaultStatus = existing
        ? existing.status
        : lvs.has(s.id)
        ? "approved_leave"
        : exp.size > 0 && !exp.has(s.id)
        ? "not_assigned"
        : "present";
      nextDrafts[s.id] = {
        altarServerId: s.id,
        status: defaultStatus,
        arrivalTime: existing?.arrivalTime ?? "",
        notes: existing?.notes ?? "",
        correctionReason: "",
      };
    }
    setDrafts(nextDrafts);
  }

  async function handleCreateSession(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle,
          sessionType: newType,
          sessionDate: newDate,
          enableQr,
          qrValidityMinutes: 45,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error ?? "Failed to create session.");
        return;
      }
      setSessions([data.session, ...sessions]);
      setShowNew(false);
      setNewTitle("");
      if (data.qrDataUrl) {
        setQrDataUrl(data.qrDataUrl);
        setQrTokenInfo({ sessionId: data.session.id, token: data.qrRawToken });
      }
      setMessage(`Attendance session "${data.session.title}" created.`);
      await openSession(data.session.id);
    } finally {
      setSaving(false);
    }
  }

  function markAllExpectedPresent() {
    setDrafts((prev) => {
      const copy = { ...prev };
      for (const s of servers) {
        const isExpected = expectedIds.size === 0 || expectedIds.has(s.id);
        if (isExpected && !leaveIds.has(s.id) && copy[s.id]) {
          copy[s.id] = { ...copy[s.id]!, status: "present" };
        }
      }
      return copy;
    });
  }

  async function saveAttendance(submit: boolean) {
    if (!activeSession || saving) return;
    setSaving(true);
    setMessage(null);
    try {
      const records = Object.values(drafts);
      const res = await fetch("/api/attendance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: activeSession.id,
          submit,
          records,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error ?? "Failed to save attendance.");
        return;
      }
      setMessage(
        submit
          ? `Attendance submitted and recorded for "${activeSession.title}"!`
          : `Attendance draft saved for "${activeSession.title}".`
      );
      await openSession(activeSession.id);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {message && (
        <div
          role="status"
          aria-live="polite"
          className="border-l-4 border-burgundy bg-white border border-warmgrey-border p-3 text-sm font-medium text-charcoal"
        >
          {message}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setShowNew((v) => !v)}
          className="bg-burgundy text-white px-4 py-2 text-xs font-semibold uppercase tracking-wider"
        >
          New Attendance Session
        </button>
      </div>

      {showNew && (
        <form onSubmit={handleCreateSession} className="bg-white border border-warmgrey-border p-5 space-y-4">
          <h2 className="font-serif text-xl font-semibold text-burgundy">
            Create Attendance Session
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              required
              placeholder="Session Title (e.g. Monthly Meeting, Practice, Sunday Mass)"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="border border-warmgrey-border px-3 py-2 text-sm"
            />
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value)}
              className="border border-warmgrey-border px-3 py-2 text-sm"
            >
              <option value="mass">Mass</option>
              <option value="practice">Practice</option>
              <option value="meeting">Meeting</option>
              <option value="training">Training</option>
              <option value="novena">Novena</option>
              <option value="feast">Feast</option>
              <option value="procession">Procession</option>
              <option value="retreat">Retreat</option>
            </select>
            <input
              type="date"
              required
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="border border-warmgrey-border px-3 py-2 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={enableQr}
              onChange={(e) => setEnableQr(e.target.checked)}
            />
            <span>Generate expiring QR check-in code (valid 45 minutes)</span>
          </label>
          <button type="submit" className="bg-burgundy text-white px-4 py-2 text-xs font-semibold uppercase">
            Create Session
          </button>
        </form>
      )}

      {qrDataUrl && (
        <div className="bg-white border border-warmgrey-border p-5 flex flex-col sm:flex-row items-center gap-6">
          <img src={qrDataUrl} alt="Session QR Code" className="w-40 h-40 border border-warmgrey-border" />
          <div className="text-sm">
            <div className="flex items-center gap-2 font-semibold text-burgundy">
              <QrCode className="w-4 h-4" />
              <span>QR Attendance Active (45 min expiry)</span>
            </div>
            <p className="text-xs text-warmgrey mt-1">
              Altar servers must be signed in to submit QR check-in. Duplicate scans are blocked.
            </p>
            {qrTokenInfo && (
              <p className="font-mono text-xs bg-ivory p-2 mt-2 border border-warmgrey-border">
                Session: {qrTokenInfo.sessionId} · Token: {qrTokenInfo.token}
              </p>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white border border-warmgrey-border">
          <div className="p-3 border-b border-warmgrey-border text-xs font-semibold uppercase tracking-wider text-warmgrey">
            Attendance Sessions
          </div>
          <ul className="divide-y divide-warmgrey-border max-h-96 overflow-y-auto">
            {sessions.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => openSession(s.id)}
                  className={`w-full text-left p-3 text-sm hover:bg-ivory ${
                    activeSession?.id === s.id ? "bg-burgundy-muted border-l-2 border-burgundy" : ""
                  }`}
                >
                  <div className="font-medium text-charcoal">{s.title}</div>
                  <div className="text-xs text-warmgrey mt-0.5">
                    {s.sessionDate} · {s.sessionType} · {s.status.toUpperCase()}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-8 bg-white border border-warmgrey-border p-4 sm:p-5">
          {!activeSession ? (
            <p className="text-sm text-warmgrey py-8 text-center">
              Select an attendance session on the left or create a new one to mark attendance.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-warmgrey-border pb-3">
                <div>
                  <h2 className="font-serif text-xl font-semibold text-burgundy">
                    {activeSession.title}
                  </h2>
                  <p className="text-xs text-warmgrey">
                    {activeSession.sessionDate} · Status: {activeSession.status.toUpperCase()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={markAllExpectedPresent}
                  className="inline-flex items-center gap-1 border border-burgundy text-burgundy px-3 py-1.5 text-xs font-semibold"
                >
                  <Check className="w-3.5 h-3.5" />
                  Mark Expected Present
                </button>
              </div>

              {/* Mobile-friendly compact attendance rows */}
              <div className="divide-y divide-warmgrey-border">
                {servers.map((s) => {
                  const d = drafts[s.id];
                  if (!d) return null;
                  return (
                    <div
                      key={s.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-sm font-medium text-charcoal">
                          {s.fullName}{" "}
                          <span className="text-xs font-mono text-warmgrey">({s.serverCode})</span>
                        </div>
                        {leaveIds.has(s.id) && (
                          <div className="text-xs text-gold-dark font-semibold">
                            Approved Leave on this date
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`Attendance status for ${s.fullName}`}
                          value={d.status}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [s.id]: { ...d, status: e.target.value },
                            }))
                          }
                          className="border border-warmgrey-border px-2.5 py-1.5 text-xs bg-white font-medium"
                        >
                          <option value="present">Present</option>
                          <option value="late">Late</option>
                          <option value="absent">Absent</option>
                          <option value="excused">Excused</option>
                          <option value="approved_leave">Approved Leave</option>
                          <option value="not_assigned">Not Assigned</option>
                          <option value="pending_verification">Pending Verification</option>
                        </select>

                        <input
                          type="time"
                          aria-label={`Arrival time for ${s.fullName}`}
                          value={d.arrivalTime}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [s.id]: { ...d, arrivalTime: e.target.value },
                            }))
                          }
                          className="border border-warmgrey-border px-2 py-1 text-xs"
                        />

                        {activeSession.status === "submitted" && (
                          <input
                            type="text"
                            placeholder="Correction reason *"
                            value={d.correctionReason}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [s.id]: { ...d, correctionReason: e.target.value },
                              }))
                            }
                            className="border border-warmgrey-border px-2 py-1 text-xs w-40"
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-3 pt-4 border-t border-warmgrey-border">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => saveAttendance(false)}
                  className="border border-burgundy text-burgundy px-4 py-2 text-xs font-semibold uppercase disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Draft"}
                </button>
                {canApprove && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => saveAttendance(true)}
                    className="bg-burgundy text-white px-4 py-2 text-xs font-semibold uppercase disabled:opacity-50"
                  >
                    {saving ? "Submitting..." : "Submit Attendance"}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
