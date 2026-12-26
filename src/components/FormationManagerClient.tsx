"use client";

import { useState } from "react";

interface ModuleItem {
  id: string;
  title: string;
  category: string;
  contentMarkdown: string;
  checklistItems: string[];
  approvedBy: string | null;
}

interface MeetingItem {
  id: string;
  title: string;
  meetingDate: string;
  startTime: string;
  venue: string;
  agenda: string | null;
  minutes: string | null;
  decisions: string | null;
}

export function FormationManagerClient({
  initialModules,
  initialMeetings,
  progressMap,
  canManage,
  myServerId,
}: {
  initialModules: ModuleItem[];
  initialMeetings: MeetingItem[];
  progressMap: Record<string, string>;
  canManage: boolean;
  myServerId: string | null;
}) {
  const [modules, setModules] = useState(initialModules);
  const [meetings, setMeetings] = useState(initialMeetings);
  const [progress, setProgress] = useState(progressMap);
  const [tab, setTab] = useState<"training" | "meetings">("training");
  const [msg, setMsg] = useState<string | null>(null);

  const [newMeeting, setNewMeeting] = useState({
    title: "",
    meetingDate: new Date().toISOString().slice(0, 10),
    startTime: "10:00",
    venue: "Parish Hall",
    agenda: "",
  });

  async function markProgress(moduleId: string, status: string) {
    const res = await fetch("/api/formation", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ moduleId, status }),
    });
    if (res.ok) {
      setProgress((prev) => ({ ...prev, [moduleId]: status }));
    }
  }

  async function handleCreateMeeting(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/formation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "meeting", ...newMeeting }),
    });
    const data = await res.json();
    if (res.ok) {
      setMeetings([data.meeting, ...meetings]);
      setNewMeeting({ ...newMeeting, title: "", agenda: "" });
      setMsg("Meeting created.");
    }
  }

  return (
    <div className="space-y-6">
      {msg && (
        <div className="border-l-4 border-burgundy bg-white border border-warmgrey-border p-3 text-sm">
          {msg}
        </div>
      )}

      <div className="flex gap-2 border-b border-warmgrey-border pb-3">
        <button
          type="button"
          onClick={() => setTab("training")}
          className={`px-4 py-1.5 text-xs font-semibold uppercase tracking-wider border ${
            tab === "training"
              ? "bg-burgundy text-white border-burgundy"
              : "bg-white text-charcoal border-warmgrey-border"
          }`}
        >
          Altar Server Formation ({modules.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("meetings")}
          className={`px-4 py-1.5 text-xs font-semibold uppercase tracking-wider border ${
            tab === "meetings"
              ? "bg-burgundy text-white border-burgundy"
              : "bg-white text-charcoal border-warmgrey-border"
          }`}
        >
          Meetings & Minutes ({meetings.length})
        </button>
      </div>

      {tab === "training" ? (
        <div className="space-y-6">
          {modules.map((mod) => (
            <article key={mod.id} className="bg-white border border-warmgrey-border p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-warmgrey-border pb-3 mb-3">
                <div>
                  <span className="text-xs uppercase tracking-wider text-gold-dark font-semibold">
                    {mod.category}
                  </span>
                  <h2 className="font-serif text-2xl font-semibold text-burgundy">{mod.title}</h2>
                </div>
                {myServerId && (
                  <select
                    value={progress[mod.id] ?? "not_started"}
                    onChange={(e) => markProgress(mod.id, e.target.value)}
                    className="border border-warmgrey-border px-2.5 py-1 text-xs bg-white"
                  >
                    <option value="not_started">Not Started</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
                )}
              </div>
              <p className="text-sm text-charcoal/85 whitespace-pre-line leading-relaxed">
                {mod.contentMarkdown}
              </p>
              {mod.checklistItems?.length > 0 && (
                <ul className="mt-4 space-y-1 text-xs text-charcoal/80 border-t border-warmgrey-border pt-3">
                  {mod.checklistItems.map((item, idx) => (
                    <li key={idx}>• {item}</li>
                  ))}
                </ul>
              )}
              {mod.approvedBy && (
                <p className="text-[11px] text-warmgrey mt-3">Approved by: {mod.approvedBy}</p>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {canManage && (
            <form onSubmit={handleCreateMeeting} className="bg-white border border-warmgrey-border p-5 space-y-4">
              <h2 className="font-serif text-xl font-semibold text-burgundy">Schedule Meeting</h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  required
                  placeholder="Meeting Title"
                  value={newMeeting.title}
                  onChange={(e) => setNewMeeting({ ...newMeeting, title: e.target.value })}
                  className="border border-warmgrey-border px-3 py-2 text-sm sm:col-span-2"
                />
                <input
                  type="date"
                  required
                  value={newMeeting.meetingDate}
                  onChange={(e) => setNewMeeting({ ...newMeeting, meetingDate: e.target.value })}
                  className="border border-warmgrey-border px-3 py-2 text-sm"
                />
                <input
                  type="time"
                  required
                  value={newMeeting.startTime}
                  onChange={(e) => setNewMeeting({ ...newMeeting, startTime: e.target.value })}
                  className="border border-warmgrey-border px-3 py-2 text-sm"
                />
              </div>
              <input
                placeholder="Venue"
                value={newMeeting.venue}
                onChange={(e) => setNewMeeting({ ...newMeeting, venue: e.target.value })}
                className="w-full border border-warmgrey-border px-3 py-2 text-sm"
              />
              <textarea
                rows={2}
                placeholder="Meeting Agenda..."
                value={newMeeting.agenda}
                onChange={(e) => setNewMeeting({ ...newMeeting, agenda: e.target.value })}
                className="w-full border border-warmgrey-border p-2 text-sm"
              />
              <button type="submit" className="bg-burgundy text-white px-4 py-2 text-xs font-semibold uppercase">
                Save Meeting
              </button>
            </form>
          )}

          <div className="space-y-4">
            {meetings.map((m) => (
              <article key={m.id} className="bg-white border border-warmgrey-border p-5">
                <div className="text-xs uppercase tracking-wider text-gold-dark font-semibold">
                  {m.meetingDate} · {m.startTime} · {m.venue}
                </div>
                <h3 className="font-serif text-xl font-semibold text-burgundy mt-1">{m.title}</h3>
                {m.agenda && (
                  <p className="text-sm text-charcoal/85 whitespace-pre-line mt-2">{m.agenda}</p>
                )}
                {m.minutes && (
                  <div className="mt-3 pt-3 border-t border-warmgrey-border text-sm">
                    <span className="font-semibold">Minutes:</span> {m.minutes}
                  </div>
                )}
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
