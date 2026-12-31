"use client";

import { useState } from "react";
import { parseParishSchedule, resolveParishEmail, resolveParishPhone } from "@/lib/parish-schedule";

interface SettingsData {
  parishName: string;
  ministryName: string;
  parishAddress: string;
  parishPhone: string;
  parishEmail: string;
  massTimingsSummary: string;
  whatsappGroupUrl: string | null;
  attendanceLateCountsPresent: boolean;
  attendanceExcludeLeave: boolean;
  enabledOptionalModules: {
    inventory: boolean;
    certificates: boolean;
    prayerRequests: boolean;
    faqs: boolean;
  };
}

interface UserRow {
  id: string;
  email: string;
  fullName: string;
  password: string | null;
  isSuspended: boolean;
  roles: string[];
}

interface InventoryRow {
  id: string;
  itemType: string;
  name: string;
  size: string | null;
  totalQuantity: number;
  availableQuantity: number;
}

export function SettingsAdminClient({
  initialSettings,
  initialUsers,
  initialInventory,
  isSuperAdmin,
  canEditParishSchedule,
  currentUserId,
}: {
  initialSettings: SettingsData;
  initialUsers: UserRow[];
  initialInventory: InventoryRow[];
  isSuperAdmin: boolean;
  canEditParishSchedule: boolean;
  currentUserId: string;
}) {
  const [settings, setSettings] = useState(initialSettings);
  const [scheduleForm, setScheduleForm] = useState(() =>
    parseParishSchedule(initialSettings.massTimingsSummary)
  );
  const [phoneInput, setPhoneInput] = useState(() =>
    resolveParishPhone(initialSettings.parishPhone)
  );
  const [emailInput, setEmailInput] = useState(() =>
    resolveParishEmail(initialSettings.parishEmail)
  );
  const [addressInput, setAddressInput] = useState(() => initialSettings.parishAddress);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [usersList, setUsersList] = useState(initialUsers);
  const [inventory, setInventory] = useState(initialInventory);
  const [invName, setInvName] = useState("");
  const [invSize, setInvSize] = useState("M");
  const [invQty, setInvQty] = useState(5);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editUserForm, setEditUserForm] = useState({ fullName: "", email: "", newPassword: "" });
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});
  const [msg, setMsg] = useState<string | null>(null);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "website_settings", ...settings }),
    });
    if (res.ok) setMsg("Website & attendance settings saved.");
  }

  async function saveParishSchedule(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setSavingSchedule(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "parish_schedule_and_contact",
          parishPhone: phoneInput,
          parishEmail: emailInput,
          parishAddress: addressInput,
          ...scheduleForm,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setMsg("Mass timings, Parish Office hours, and phone number updated.");
      } else {
        setMsg(data.error ?? "Failed to update parish timings.");
      }
    } finally {
      setSavingSchedule(false);
    }
  }

  async function toggleSuspend(userId: string, isSuspended: boolean) {
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "user_status", userId, isSuspended }),
    });
    if (res.ok) {
      setUsersList((prev) => prev.map((u) => (u.id === userId ? { ...u, isSuspended } : u)));
    }
  }

  async function deleteUserAccess(userRow: UserRow) {
    const ok = window.confirm(
      `Permanently delete portal access for ${userRow.fullName} (${userRow.email})? They will no longer be able to sign in.`
    );
    if (!ok) return;
    setMsg(null);
    const res = await fetch(`/api/admin/settings?userId=${encodeURIComponent(userRow.id)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error ?? "Failed to delete user access.");
      return;
    }
    setUsersList((prev) => prev.filter((u) => u.id !== userRow.id));
    setMsg(`Deleted portal access for ${userRow.email}.`);
  }

  async function addInventory(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "inventory_add",
        itemType: "cassock",
        name: invName,
        size: invSize,
        totalQuantity: invQty,
      }),
    });
    const data = await res.json();
    if (res.ok && data.item) {
      setInventory([...inventory, data.item]);
      setInvName("");
      setMsg("Inventory item added.");
    }
  }

  return (
    <div className="space-y-8">
      {msg && (
        <div className="border-l-4 border-burgundy bg-white border border-warmgrey-border p-3 text-sm">
          {msg}
        </div>
      )}

      {canEditParishSchedule && (
        <form
          onSubmit={saveParishSchedule}
          className="bg-white border border-warmgrey-border p-6 space-y-4"
        >
          <div>
            <h2 className="font-serif text-2xl font-semibold text-burgundy">
              Mass Timings, Parish Office Hours &amp; Phone Number
            </h2>
            <p className="text-xs text-warmgrey mt-0.5">
              Restricted to Parish Priest and Super Admin only.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-warmgrey font-semibold mb-1">
                Sunday Masses
              </label>
              <input
                required
                value={scheduleForm.sundayMasses}
                onChange={(e) =>
                  setScheduleForm({ ...scheduleForm, sundayMasses: e.target.value })
                }
                className="w-full border border-warmgrey-border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-warmgrey font-semibold mb-1">
                Weekdays (Mon – Fri) Masses
              </label>
              <input
                required
                value={scheduleForm.weekdayMasses}
                onChange={(e) =>
                  setScheduleForm({ ...scheduleForm, weekdayMasses: e.target.value })
                }
                className="w-full border border-warmgrey-border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-warmgrey font-semibold mb-1">
                Saturday Masses
              </label>
              <input
                required
                value={scheduleForm.saturdayMasses}
                onChange={(e) =>
                  setScheduleForm({ ...scheduleForm, saturdayMasses: e.target.value })
                }
                className="w-full border border-warmgrey-border px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-warmgrey font-semibold mb-1">
                Parish Office Hours &amp; Days Open (one line per day)
              </label>
              <textarea
                required
                rows={3}
                value={scheduleForm.officeHours}
                onChange={(e) =>
                  setScheduleForm({ ...scheduleForm, officeHours: e.target.value })
                }
                className="w-full border border-warmgrey-border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-warmgrey font-semibold mb-1">
                Parish Phone Number
              </label>
              <input
                required
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                className="w-full border border-warmgrey-border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-warmgrey font-semibold mb-1">
                Parish Email
              </label>
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                className="w-full border border-warmgrey-border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-warmgrey font-semibold mb-1">
                Church Address
              </label>
              <input
                required
                value={addressInput}
                onChange={(e) => setAddressInput(e.target.value)}
                className="w-full border border-warmgrey-border px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingSchedule}
            className="bg-burgundy text-white px-5 py-2 text-xs font-semibold uppercase tracking-wider disabled:opacity-60"
          >
            {savingSchedule ? "Saving..." : "Save Mass Timings & Office Hours"}
          </button>
        </form>
      )}

      {isSuperAdmin && (
        <form onSubmit={saveSettings} className="bg-white border border-warmgrey-border p-6 space-y-4">
          <h2 className="font-serif text-2xl font-semibold text-burgundy">
            Parish Identity, Attendance Rules & Optional Modules
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              value={settings.parishName}
              onChange={(e) => setSettings({ ...settings, parishName: e.target.value })}
              placeholder="Parish Name"
              className="border border-warmgrey-border px-3 py-2 text-sm"
            />
            <input
              value={settings.ministryName}
              onChange={(e) => setSettings({ ...settings, ministryName: e.target.value })}
              placeholder="Ministry Name"
              className="border border-warmgrey-border px-3 py-2 text-sm"
            />
            <input
              value={settings.parishPhone}
              onChange={(e) => setSettings({ ...settings, parishPhone: e.target.value })}
              placeholder="Parish Phone"
              className="border border-warmgrey-border px-3 py-2 text-sm"
            />
            <input
              value={settings.parishEmail}
              onChange={(e) => setSettings({ ...settings, parishEmail: e.target.value })}
              placeholder="Parish Email"
              className="border border-warmgrey-border px-3 py-2 text-sm"
            />
          </div>
          <input
            value={settings.parishAddress}
            onChange={(e) => setSettings({ ...settings, parishAddress: e.target.value })}
            placeholder="Parish Address"
            className="w-full border border-warmgrey-border px-3 py-2 text-sm"
          />
          <div>
            <label className="block text-xs uppercase tracking-wider text-warmgrey font-semibold mb-1">
              Altar Server WhatsApp Group Link (Official Group Invite URL)
            </label>
            <input
              type="url"
              value={settings.whatsappGroupUrl ?? ""}
              onChange={(e) => setSettings({ ...settings, whatsappGroupUrl: e.target.value })}
              placeholder="https://chat.whatsapp.com/..."
              className="w-full border border-warmgrey-border px-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-6 pt-2 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.attendanceLateCountsPresent}
                onChange={(e) =>
                  setSettings({ ...settings, attendanceLateCountsPresent: e.target.checked })
                }
              />
              <span>Late counts as Present in %</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.attendanceExcludeLeave}
                onChange={(e) =>
                  setSettings({ ...settings, attendanceExcludeLeave: e.target.checked })
                }
              />
              <span>Exclude Approved Leave from Denominator</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.enabledOptionalModules.inventory}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    enabledOptionalModules: {
                      ...settings.enabledOptionalModules,
                      inventory: e.target.checked,
                    },
                  })
                }
              />
              <span>Enable Cassock & Equipment Inventory</span>
            </label>
          </div>

          <button type="submit" className="bg-burgundy text-white px-4 py-2 text-xs font-semibold uppercase">
            Save Settings
          </button>
        </form>
      )}

      {settings.enabledOptionalModules.inventory && (
        <section className="bg-white border border-warmgrey-border p-6 space-y-4">
          <h2 className="font-serif text-xl font-semibold text-burgundy">
            Cassock & Uniform Inventory
          </h2>
          <form onSubmit={addInventory} className="flex flex-wrap gap-3">
            <input
              required
              placeholder="Item Name (e.g. Red Cassock)"
              value={invName}
              onChange={(e) => setInvName(e.target.value)}
              className="border border-warmgrey-border px-3 py-1.5 text-sm"
            />
            <input
              placeholder="Size"
              value={invSize}
              onChange={(e) => setInvSize(e.target.value)}
              className="border border-warmgrey-border px-3 py-1.5 text-sm w-24"
            />
            <input
              type="number"
              min={1}
              value={invQty}
              onChange={(e) => setInvQty(Number(e.target.value))}
              className="border border-warmgrey-border px-3 py-1.5 text-sm w-24"
            />
            <button type="submit" className="bg-burgundy text-white px-4 py-1.5 text-xs font-semibold uppercase">
              Add Item
            </button>
          </form>

          {inventory.length > 0 && (
            <table className="editorial-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Size</th>
                  <th>Available / Total</th>
                </tr>
              </thead>
              <tbody>
                {inventory.map((i) => (
                  <tr key={i.id}>
                    <td className="text-sm font-medium">{i.name}</td>
                    <td className="text-sm">{i.size ?? "—"}</td>
                    <td className="text-sm">
                      {i.availableQuantity} / {i.totalQuantity}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {isSuperAdmin && (
        <section className="bg-white border border-warmgrey-border p-6 space-y-4">
          <h2 className="font-serif text-xl font-semibold text-charcoal">
            User Accounts, Credentials &amp; Access Control
          </h2>
          <p className="text-xs text-warmgrey">
            Only Super Admin can view login credentials (ID &amp; Password) and edit account names, emails, or passwords.
          </p>

          {editingUserId && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setMsg(null);
                const res = await fetch("/api/admin/settings", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    kind: "user_update",
                    userId: editingUserId,
                    ...editUserForm,
                  }),
                });
                const data = await res.json();
                if (!res.ok) {
                  setMsg(data.error ?? "Failed to update account.");
                  return;
                }
                setUsersList((prev) =>
                  prev.map((u) =>
                    u.id === editingUserId
                      ? {
                          ...u,
                          fullName: data.user.fullName,
                          email: data.user.email,
                          password: data.user.password ?? u.password,
                        }
                      : u
                  )
                );
                setEditingUserId(null);
                setEditUserForm({ fullName: "", email: "", newPassword: "" });
                setMsg("Account details updated.");
              }}
              className="border border-burgundy/40 bg-ivory p-4 space-y-3"
            >
              <div className="text-xs font-semibold uppercase text-burgundy">
                Edit Account &amp; Password
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  placeholder="Full Name"
                  value={editUserForm.fullName}
                  onChange={(e) => setEditUserForm({ ...editUserForm, fullName: e.target.value })}
                  className="border border-warmgrey-border bg-white px-3 py-2 text-sm"
                />
                <input
                  required
                  type="email"
                  placeholder="Login Email / ID"
                  value={editUserForm.email}
                  onChange={(e) => setEditUserForm({ ...editUserForm, email: e.target.value })}
                  className="border border-warmgrey-border bg-white px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="New Password (leave blank to keep)"
                  value={editUserForm.newPassword}
                  onChange={(e) => setEditUserForm({ ...editUserForm, newPassword: e.target.value })}
                  className="border border-warmgrey-border bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="submit"
                  className="bg-burgundy text-white px-4 py-1.5 text-xs font-semibold uppercase"
                >
                  Save Account
                </button>
                <button
                  type="button"
                  onClick={() => setEditingUserId(null)}
                  className="border border-warmgrey-border px-4 py-1.5 text-xs font-semibold uppercase"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="editorial-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Login ID (Email)</th>
                  <th>Password</th>
                  <th>Roles</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {usersList.map((u) => {
                  const shown = Boolean(visiblePasswords[u.id]);
                  return (
                    <tr key={u.id}>
                      <td className="text-sm font-medium">{u.fullName}</td>
                      <td className="text-xs font-mono">{u.email}</td>
                      <td className="text-xs font-mono">
                        {u.password ? (
                          <div className="flex items-center gap-2">
                            <span>{shown ? u.password : "••••••••"}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setVisiblePasswords((prev) => ({ ...prev, [u.id]: !prev[u.id] }))
                              }
                              className="text-[11px] font-sans font-semibold text-burgundy hover:underline"
                            >
                              {shown ? "Hide" : "Show"}
                            </button>
                          </div>
                        ) : (
                          <span className="text-warmgrey font-sans">Set via Edit</span>
                        )}
                      </td>
                      <td className="text-xs uppercase">{u.roles.join(", ")}</td>
                      <td className="text-xs font-semibold">
                        {u.isSuspended ? "Suspended" : "Active"}
                      </td>
                      <td>
                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUserId(u.id);
                              setEditUserForm({
                                fullName: u.fullName,
                                email: u.email,
                                newPassword: "",
                              });
                            }}
                            className="text-xs font-semibold text-burgundy hover:underline"
                          >
                            Edit / Password
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleSuspend(u.id, !u.isSuspended)}
                            className="text-xs font-semibold text-burgundy hover:underline"
                          >
                            {u.isSuspended ? "Restore" : "Suspend"}
                          </button>
                          {u.id !== currentUserId && (
                            <button
                              type="button"
                              onClick={() => deleteUserAccess(u)}
                              className="text-xs font-semibold text-warmgrey hover:text-burgundy hover:underline"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
