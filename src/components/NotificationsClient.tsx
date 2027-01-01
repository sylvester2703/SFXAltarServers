"use client";

import { useState } from "react";
import { WhatsAppGroupShareButton } from "@/components/WhatsAppGroupShareButton";

interface NotifRow {
  id: string;
  channel: string;
  title: string;
  message: string;
  status: string;
  readAt: string | null;
  createdAt: string;
}

interface UnsubscribeRow {
  id: string;
  email: string;
  reason: string | null;
  status: string;
}

export function NotificationsClient({
  initialItems,
  initialPrefs,
  initialUnsubscribeRequests,
  canShareWhatsApp,
  whatsappGroupUrl,
  parishName,
}: {
  initialItems: NotifRow[];
  initialPrefs: {
    inAppEnabled: boolean;
    emailEnabled: boolean;
    pushEnabled: boolean;
    whatsappOptIn: boolean;
  };
  initialUnsubscribeRequests: UnsubscribeRow[];
  canShareWhatsApp: boolean;
  whatsappGroupUrl: string | null;
  parishName?: string;
}) {
  const [items, setItems] = useState(initialItems);
  const [prefs, setPrefs] = useState(initialPrefs);
  const [unsubRequests, setUnsubRequests] = useState(initialUnsubscribeRequests);
  const [shareText, setShareText] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const [occasion, setOccasion] = useState("New Year");
  const [wishAudience, setWishAudience] = useState("servers_and_parents");
  const [wishSubject, setWishSubject] = useState(
    "Happy New Year — St. Francis Xavier's Church, Chinchwad (SFX ALTAR SERVERS)"
  );
  const [wishMessage, setWishMessage] = useState(
    "Dear Altar Servers and Parents,\n\nWishing you and your family a blessed, joyful, and grace-filled New Year! Thank you for your faithful service at the altar of St. Francis Xavier's Church, Chinchwad."
  );
  const [sendingWishes, setSendingWishes] = useState(false);

  function applyOccasionPreset(nextOccasion: string) {
    setOccasion(nextOccasion);
    if (nextOccasion === "New Year") {
      setWishSubject("Happy New Year — St. Francis Xavier's Church, Chinchwad (SFX ALTAR SERVERS)");
      setWishMessage(
        "Dear Altar Servers and Parents,\n\nWishing you and your family a blessed, joyful, and grace-filled New Year! Thank you for your faithful service at the altar of St. Francis Xavier's Church, Chinchwad."
      );
    } else if (nextOccasion === "Christmas") {
      setWishSubject("Merry Christmas — St. Francis Xavier's Church, Chinchwad (SFX ALTAR SERVERS)");
      setWishMessage(
        "Dear Altar Servers and Parents,\n\nMay the joy and peace of the Christ Child fill your home this Christmas! Thank you for your dedication and reverence at the altar."
      );
    } else if (nextOccasion === "Easter") {
      setWishSubject("Happy Easter — St. Francis Xavier's Church, Chinchwad (SFX ALTAR SERVERS)");
      setWishMessage(
        "Dear Altar Servers and Parents,\n\nWishing you a blessed and joyful Easter! May the Risen Lord bless your family abundantly."
      );
    } else if (nextOccasion === "St. Francis Xavier Feast") {
      setWishSubject("Happy Feast of St. Francis Xavier — Parish Patron Feast");
      setWishMessage(
        "Dear Altar Servers and Parents,\n\nWishing you a blessed Feast of our Parish Patron, St. Francis Xavier! May his missionary zeal inspire our young servers."
      );
    } else if (nextOccasion === "Velankanni Feast") {
      setWishSubject("Happy Feast of Our Lady of Good Health, Velankanni");
      setWishMessage(
        "Dear Altar Servers and Parents,\n\nWishing you a blessed Feast of Our Lady of Good Health, Velankanni! May Mother Mary intercede for you and your family."
      );
    } else {
      setWishSubject("Greetings from SFX ALTAR SERVERS — St. Francis Xavier's Church, Chinchwad");
      setWishMessage("Dear Altar Servers and Parents,\n\n");
    }
  }

  async function handleSendWishes(e: React.FormEvent) {
    e.preventDefault();
    if (sendingWishes) return;
    setMsg(null);
    setSendingWishes(true);
    try {
      const res = await fetch("/api/notifications/wishes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          occasion,
          subject: wishSubject,
          message: wishMessage,
          audience: wishAudience,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error ?? "Failed to send occasion wishes.");
        return;
      }
      const errText =
        Array.isArray(data.errors) && data.errors.length > 0
          ? ` Errors: ${data.errors.join("; ")}`
          : "";
      setMsg(
        `Occasion wishes sent! Delivered to ${data.sentCount} of ${data.totalRecipients} recipient(s).${errText}`
      );
    } finally {
      setSendingWishes(false);
    }
  }

  async function decideUnsubscribe(id: string, decision: "approved" | "rejected") {
    const res = await fetch("/api/unsubscribe", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, decision }),
    });
    if (res.ok) {
      setUnsubRequests((prev) =>
        prev.map((u) => (u.id === id ? { ...u, status: decision } : u))
      );
      setMsg(`Unsubscribe request ${decision}.`);
    } else {
      setMsg("Failed to update unsubscribe request.");
    }
  }

  async function markRead(id: string) {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_read", id }),
    });
    if (res.ok) {
      setItems((prev) =>
        prev.map((i) => (i.id === id ? { ...i, readAt: new Date().toISOString(), status: "read" } : i))
      );
      setMsg("Notification marked as read.");
    }
  }

  async function savePrefs(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_preferences", ...prefs }),
    });
    if (res.ok) {
      setMsg("Notification preferences saved.");
    } else {
      setMsg("Failed to save notification preferences.");
    }
  }

  return (
    <div className="space-y-8">
      {msg && (
        <div className="border-l-4 border-burgundy bg-white border border-warmgrey-border p-3 text-sm">
          {msg}
        </div>
      )}

      {canShareWhatsApp && (
        <form
          onSubmit={handleSendWishes}
          className="bg-white border border-warmgrey-border p-6 space-y-4"
        >
          <div>
            <h2 className="font-serif text-xl font-semibold text-burgundy">
              Send Occasion Wishes (Email Greeting)
            </h2>
            <p className="text-xs text-warmgrey mt-0.5">
              For Admin, Animators, and Parish Priest to send festival or occasion greetings (New Year, Christmas, Easter, Parish Feasts, etc.).
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                Occasion
              </label>
              <select
                value={occasion}
                onChange={(e) => applyOccasionPreset(e.target.value)}
                className="w-full border border-warmgrey-border bg-white px-3 py-2 text-sm"
              >
                <option value="New Year">New Year</option>
                <option value="Christmas">Christmas</option>
                <option value="Easter">Easter</option>
                <option value="St. Francis Xavier Feast">St. Francis Xavier Feast</option>
                <option value="Velankanni Feast">Velankanni Feast</option>
                <option value="Custom">Custom Occasion</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                Send To
              </label>
              <select
                value={wishAudience}
                onChange={(e) => setWishAudience(e.target.value)}
                className="w-full border border-warmgrey-border bg-white px-3 py-2 text-sm"
              >
                <option value="servers_and_parents">Altar Servers &amp; Parents</option>
                <option value="parents_only">Parents Only</option>
                <option value="all_members">All Portal Members (incl. Animators &amp; Priest)</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
              Email Subject
            </label>
            <input
              required
              value={wishSubject}
              onChange={(e) => setWishSubject(e.target.value)}
              className="w-full border border-warmgrey-border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
              Greeting Message
            </label>
            <textarea
              required
              rows={4}
              value={wishMessage}
              onChange={(e) => setWishMessage(e.target.value)}
              className="w-full border border-warmgrey-border px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={sendingWishes}
            className="bg-burgundy text-white px-5 py-2 text-xs font-semibold uppercase tracking-wider hover:bg-burgundy-light disabled:opacity-60"
          >
            {sendingWishes ? "Sending Wishes..." : "Send Occasion Wishes Email"}
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <section className="lg:col-span-8 bg-white border border-warmgrey-border p-5">
          <h2 className="font-serif text-xl font-semibold text-charcoal border-b border-warmgrey-border pb-2 mb-4">
            Notification Inbox & Delivery Log
          </h2>
          {items.length === 0 ? (
            <p className="text-sm text-warmgrey">No notifications recorded yet.</p>
          ) : (
            <ul className="divide-y divide-warmgrey-border">
              {items.map((n) => (
                <li key={n.id} className="py-3 flex items-start justify-between gap-4">
                  <div>
                    <div className="text-xs uppercase text-gold-dark font-semibold">
                      {n.channel} · {n.status}
                    </div>
                    <div className="font-medium text-sm text-charcoal">{n.title}</div>
                    <p className="text-xs text-charcoal/80 mt-0.5">{n.message}</p>
                  </div>
                  {!n.readAt && (
                    <button
                      type="button"
                      onClick={() => markRead(n.id)}
                      className="text-xs font-semibold text-burgundy hover:underline shrink-0"
                    >
                      Mark Read
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="lg:col-span-4 space-y-6">
          <form onSubmit={savePrefs} className="bg-white border border-warmgrey-border p-5 space-y-3">
            <h2 className="font-serif text-xl font-semibold text-burgundy">Preferences</h2>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={prefs.inAppEnabled}
                onChange={(e) => setPrefs({ ...prefs, inAppEnabled: e.target.checked })}
              />
              <span>In-App Notifications</span>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={prefs.emailEnabled}
                onChange={(e) => setPrefs({ ...prefs, emailEnabled: e.target.checked })}
              />
              <span>Email Notifications</span>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={prefs.whatsappOptIn}
                onChange={(e) => setPrefs({ ...prefs, whatsappOptIn: e.target.checked })}
              />
              <span>Official WhatsApp Updates (Opt-In)</span>
            </label>
            <button
              type="submit"
              className="bg-burgundy text-white px-4 py-2 text-xs font-semibold uppercase"
            >
              Save Preferences
            </button>
          </form>

          {canShareWhatsApp && (
            <div className="bg-parchment border border-warmgrey-border p-5 space-y-3">
              <h2 className="font-serif text-xl font-semibold text-charcoal">
                Altar Server WhatsApp Group
              </h2>
              <p className="text-xs text-warmgrey">
                {whatsappGroupUrl
                  ? "Configured to route directly to the Altar Server WhatsApp Group."
                  : "Set your Altar Server WhatsApp Group invite link in Settings → Website Settings."}
              </p>
              <textarea
                rows={3}
                placeholder="Type official announcement for the Altar Server Group..."
                value={shareText}
                onChange={(e) => setShareText(e.target.value)}
                className="w-full border border-warmgrey-border p-2 text-sm bg-white"
              />
              <WhatsAppGroupShareButton
                whatsappGroupUrl={whatsappGroupUrl}
                parishName={parishName}
                title="SFX ALTAR SERVERS Notice"
                messageBody={shareText || "Please check the Altar Servers Portal for the latest update."}
                label="Send to Altar Server Group"
              />
            </div>
          )}
        </aside>
      </div>

      {canShareWhatsApp && (
        <section className="bg-white border border-warmgrey-border p-5">
          <h2 className="font-serif text-xl font-semibold text-burgundy border-b border-warmgrey-border pb-2 mb-4">
            Email Unsubscribe Requests (Requires Approval)
          </h2>
          {unsubRequests.length === 0 ? (
            <p className="text-sm text-warmgrey">No unsubscribe requests received.</p>
          ) : (
            <table className="editorial-table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {unsubRequests.map((u) => (
                  <tr key={u.id}>
                    <td className="text-sm font-medium">{u.email}</td>
                    <td className="text-xs text-warmgrey">{u.reason ?? "—"}</td>
                    <td className="text-xs uppercase font-semibold">{u.status}</td>
                    <td>
                      {u.status === "pending" && (
                        <div className="flex gap-3 text-xs font-semibold">
                          <button
                            type="button"
                            onClick={() => decideUnsubscribe(u.id, "approved")}
                            className="text-burgundy hover:underline"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => decideUnsubscribe(u.id, "rejected")}
                            className="text-warmgrey hover:underline"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
    </div>
  );
}
