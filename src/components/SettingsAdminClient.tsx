"use client";

import { useState } from "react";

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
  currentUserId,
}: {
  initialSettings: SettingsData;
  initialUsers: UserRow[];
  initialInventory: InventoryRow[];
  isSuperAdmin: boolean;
  currentUserId: string;
}) {
  const [settings, setSettings] = useState(initialSettings);
  const [usersList, setUsersList] = useState(initialUsers);
  const [inventory, setInventory] = useState(initialInventory);
  const [invName, setInvName] = useState("");
  const [invSize, setInvSize] = useState("M");
  const [invQty, setInvQty] = useState(5);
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
        <section className="bg-white border border-warmgrey-border p-6">
          <h2 className="font-serif text-xl font-semibold text-charcoal mb-4">
            User Accounts & Access Control
          </h2>
          <div className="overflow-x-auto">
            <table className="editorial-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Roles</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {usersList.map((u) => (
                  <tr key={u.id}>
                    <td className="text-sm font-medium">{u.fullName}</td>
                    <td className="text-xs">{u.email}</td>
                    <td className="text-xs uppercase">{u.roles.join(", ")}</td>
                    <td className="text-xs font-semibold">
                      {u.isSuspended ? "Suspended" : "Active"}
                    </td>
                    <td>
                      <div className="flex items-center gap-3">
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
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
