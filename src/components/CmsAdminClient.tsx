"use client";

import { useState } from "react";
import { WhatsAppGroupShareButton } from "@/components/WhatsAppGroupShareButton";

interface NovenaDayRow {
  id: string;
  novenaId: string;
  dayNumber: number;
  celebrationDate: string | null;
  theme: string | null;
  massTime: string | null;
  reportingTime: string | null;
  celebrant: string | null;
  isPublished: boolean;
}

export function CmsAdminClient({
  aboutSections,
  priest,
  novenas,
  novenaDays,
  whatsappGroupUrl,
  parishName,
}: {
  aboutSections: Record<string, string>;
  priest: { fullName: string; spiritualMessage: string | null; guidanceNotes: string | null } | null;
  novenas: Array<{ id: string; title: string; activeYear: number }>;
  novenaDays: NovenaDayRow[];
  whatsappGroupUrl: string | null;
  parishName?: string;
}) {
  const [sections, setSections] = useState(aboutSections);
  const [priestForm, setPriestForm] = useState({
    fullName: priest?.fullName ?? "",
    spiritualMessage: priest?.spiritualMessage ?? "",
    guidanceNotes: priest?.guidanceNotes ?? "",
  });
  const [annForm, setAnnForm] = useState({
    title: "",
    content: "",
    category: "Important Notice",
    priority: "normal",
    targetAudience: "public",
    status: "published",
    isPinned: false,
  });
  const [selectedNovenaId, setSelectedNovenaId] = useState(novenas[0]?.id ?? "");
  const [days, setDays] = useState(novenaDays);
  const [msg, setMsg] = useState<string | null>(null);

  async function saveAbout(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/cms", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "about_page", sectionsJson: sections }),
    });
    if (res.ok) setMsg("About Us page updated (revision saved).");
  }

  async function savePriest(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/cms", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "priest_profile", ...priestForm }),
    });
    if (res.ok) setMsg("Parish Priest profile & spiritual message updated.");
  }

  async function publishAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/cms", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "announcement", announcement: annForm }),
    });
    if (res.ok) {
      setAnnForm({ ...annForm, title: "", content: "" });
      setMsg("Announcement saved.");
    }
  }

  async function saveNovenaDay(day: NovenaDayRow) {
    const res = await fetch("/api/admin/cms", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "novena_day", ...day }),
    });
    if (res.ok) setMsg(`Saved Novena Day ${day.dayNumber}.`);
  }

  return (
    <div className="space-y-8">
      {msg && (
        <div className="border-l-4 border-burgundy bg-white border border-warmgrey-border p-3 text-sm">
          {msg}
        </div>
      )}

      {/* Announcement Composer */}
      <form onSubmit={publishAnnouncement} className="bg-white border border-warmgrey-border p-6 space-y-4">
        <h2 className="font-serif text-2xl font-semibold text-burgundy">
          Publish Announcement or Notice
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            required
            placeholder="Notice Title"
            value={annForm.title}
            onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
            className="border border-warmgrey-border px-3 py-2 text-sm sm:col-span-2"
          />
          <select
            value={annForm.category}
            onChange={(e) => setAnnForm({ ...annForm, category: e.target.value })}
            className="border border-warmgrey-border px-3 py-2 text-sm bg-white"
          >
            <option>Important Notice</option>
            <option>Practice Session</option>
            <option>Upcoming Meeting</option>
            <option>Mass Timing Change</option>
            <option>Feast Announcement</option>
            <option>Novena Announcement</option>
            <option>Parent Notice</option>
          </select>
          <select
            value={annForm.targetAudience}
            onChange={(e) => setAnnForm({ ...annForm, targetAudience: e.target.value })}
            className="border border-warmgrey-border px-3 py-2 text-sm bg-white"
          >
            <option value="public">Public Website</option>
            <option value="all_internal">All Portal Members</option>
            <option value="servers">Altar Servers</option>
            <option value="parents">Parents</option>
            <option value="animators">Animators</option>
          </select>
        </div>
        <textarea
          required
          rows={3}
          placeholder="Announcement content..."
          value={annForm.content}
          onChange={(e) => setAnnForm({ ...annForm, content: e.target.value })}
          className="w-full border border-warmgrey-border p-2 text-sm"
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={annForm.isPinned}
            onChange={(e) => setAnnForm({ ...annForm, isPinned: e.target.checked })}
          />
          <span>Pin this announcement</span>
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="bg-burgundy text-white px-4 py-2 text-xs font-semibold uppercase">
            Publish Notice
          </button>
          <WhatsAppGroupShareButton
            whatsappGroupUrl={whatsappGroupUrl}
            parishName={parishName}
            title={annForm.title || "SFX ALTAR SERVERS Announcement"}
            messageBody={annForm.content || "Please check the Altar Servers Portal for details."}
            label="Share to Altar Server Group"
          />
        </div>
      </form>

      {/* Novena Schedule Editor */}
      <section className="bg-white border border-warmgrey-border p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-2xl font-semibold text-burgundy">
            Novena Annual Schedule Editor
          </h2>
          <select
            value={selectedNovenaId}
            onChange={(e) => setSelectedNovenaId(e.target.value)}
            className="border border-warmgrey-border px-3 py-1.5 text-sm bg-white"
          >
            {novenas.map((n) => (
              <option key={n.id} value={n.id}>
                {n.title} ({n.activeYear})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-3">
          {days
            .filter((d) => d.novenaId === selectedNovenaId)
            .map((d) => (
              <div
                key={d.id}
                className="grid grid-cols-1 sm:grid-cols-6 gap-2 items-center border-b border-warmgrey-border pb-3"
              >
                <div className="text-xs font-semibold text-burgundy">
                  {d.dayNumber === 10 ? "Feast Day" : `Day ${d.dayNumber}`}
                </div>
                <input
                  type="date"
                  value={d.celebrationDate ?? ""}
                  onChange={(e) =>
                    setDays((prev) =>
                      prev.map((x) => (x.id === d.id ? { ...x, celebrationDate: e.target.value } : x))
                    )
                  }
                  className="border border-warmgrey-border px-2 py-1 text-xs"
                />
                <input
                  placeholder="Theme"
                  value={d.theme ?? ""}
                  onChange={(e) =>
                    setDays((prev) =>
                      prev.map((x) => (x.id === d.id ? { ...x, theme: e.target.value } : x))
                    )
                  }
                  className="border border-warmgrey-border px-2 py-1 text-xs sm:col-span-2"
                />
                <input
                  type="time"
                  value={d.massTime ?? ""}
                  onChange={(e) =>
                    setDays((prev) =>
                      prev.map((x) => (x.id === d.id ? { ...x, massTime: e.target.value } : x))
                    )
                  }
                  className="border border-warmgrey-border px-2 py-1 text-xs"
                />
                <button
                  type="button"
                  onClick={() => saveNovenaDay(d)}
                  className="border border-burgundy text-burgundy px-2 py-1 text-xs font-semibold"
                >
                  Save
                </button>
              </div>
            ))}
        </div>
      </section>

      {/* About Us & Parish Priest */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={saveAbout} className="bg-white border border-warmgrey-border p-6 space-y-3">
          <h2 className="font-serif text-xl font-semibold text-burgundy">About Us CMS</h2>
          {["history", "mission", "vision", "animatorsMessage"].map((key) => (
            <div key={key}>
              <label className="block text-xs uppercase text-warmgrey mb-1">{key}</label>
              <textarea
                rows={2}
                value={sections[key] ?? ""}
                onChange={(e) => setSections({ ...sections, [key]: e.target.value })}
                className="w-full border border-warmgrey-border p-2 text-sm"
              />
            </div>
          ))}
          <button type="submit" className="bg-burgundy text-white px-4 py-2 text-xs font-semibold uppercase">
            Save About Us
          </button>
        </form>

        <form onSubmit={savePriest} className="bg-white border border-warmgrey-border p-6 space-y-3">
          <h2 className="font-serif text-xl font-semibold text-burgundy">
            Parish Priest & Spiritual Message
          </h2>
          <input
            value={priestForm.fullName}
            onChange={(e) => setPriestForm({ ...priestForm, fullName: e.target.value })}
            placeholder="Parish Priest Name"
            className="w-full border border-warmgrey-border px-3 py-2 text-sm"
          />
          <textarea
            rows={3}
            value={priestForm.spiritualMessage}
            onChange={(e) => setPriestForm({ ...priestForm, spiritualMessage: e.target.value })}
            placeholder="Spiritual Message"
            className="w-full border border-warmgrey-border p-2 text-sm"
          />
          <textarea
            rows={3}
            value={priestForm.guidanceNotes}
            onChange={(e) => setPriestForm({ ...priestForm, guidanceNotes: e.target.value })}
            placeholder="Guidance for Altar Servers"
            className="w-full border border-warmgrey-border p-2 text-sm"
          />
          <button type="submit" className="bg-burgundy text-white px-4 py-2 text-xs font-semibold uppercase">
            Update Priest Profile
          </button>
        </form>
      </div>
    </div>
  );
}
