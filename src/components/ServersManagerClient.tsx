"use client";

import { useMemo, useState } from "react";
import { Download, Edit3, Plus, Printer, Trash2, Upload } from "lucide-react";
import { formatDateIST } from "@/lib/timezone";
import type { EnrichedServerRow } from "@/lib/servers-directory";

export type ServerRow = EnrichedServerRow;

export interface GroupRow {
  id: string;
  name: string;
}

export function ServersManagerClient({
  initialServers,
  groups,
  canManage,
  isAdmin = false,
}: {
  initialServers: ServerRow[];
  groups: GroupRow[];
  canManage: boolean;
  isAdmin?: boolean;
}) {
  const [servers, setServers] = useState<ServerRow[]>(initialServers);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("current");
  const [groupFilter, setGroupFilter] = useState("all");
  const [showAdd, setShowAdd] = useState(false);
  const [showBulk, setShowBulk] = useState(false);
  const [editingServer, setEditingServer] = useState<ServerRow | null>(null);
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [csvText, setCsvText] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const [newForm, setNewForm] = useState({
    fullName: "",
    dateOfBirth: "",
    joiningDate: new Date().toISOString().slice(0, 10),
    groupId: groups[0]?.id ?? "",
    seniorityLevel: "probation",
    status: "active",
    emergencyContactName: "",
    emergencyContactPhone: "",
  });

  const groupMap = useMemo(() => new Map(groups.map((g) => [g.id, g.name])), [groups]);

  const filtered = useMemo(() => {
    return servers.filter((s) => {
      if (statusFilter === "current") {
        if (s.status === "former" || s.status === "archived") return false;
      } else if (statusFilter !== "all" && s.status !== statusFilter) {
        return false;
      }
      if (groupFilter !== "all" && s.groupId !== groupFilter) return false;
      if (
        search &&
        !s.fullName.toLowerCase().includes(search.toLowerCase()) &&
        !s.serverCode.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [servers, search, statusFilter, groupFilter]);

  async function refreshList() {
    const res = await fetch("/api/servers");
    if (res.ok) {
      const data = await res.json();
      setServers(data.servers);
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    const res = await fetch("/api/servers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newForm),
    });
    const data = await res.json();
    if (!res.ok) {
      setMessage(data.error ?? "Failed to add server.");
      return;
    }
    setShowAdd(false);
    setNewForm({ ...newForm, fullName: "", emergencyContactName: "", emergencyContactPhone: "" });
    setMessage(`Added ${data.server.fullName} (${data.server.serverCode}).`);
    await refreshList();
  }

  async function handleBulkImport(e: React.FormEvent) {
    e.preventDefault();
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const bulk = lines.map((line) => {
      const [fullName, dateOfBirth, emergencyContactName, emergencyContactPhone] = line
        .split(",")
        .map((c) => c.trim());
      return {
        fullName,
        dateOfBirth: dateOfBirth || null,
        emergencyContactName: emergencyContactName || null,
        emergencyContactPhone: emergencyContactPhone || null,
        groupId: groups[0]?.id ?? null,
      };
    });
    const res = await fetch("/api/servers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bulk }),
    });
    const data = await res.json();
    if (res.ok) {
      setMessage(
        `Imported ${data.insertedCount} servers. Skipped duplicates: ${data.skippedDuplicates.length}.`
      );
      setShowBulk(false);
      setCsvText("");
      await refreshList();
    }
  }

  async function handleStatusChange(id: string, status: string) {
    setServers((prev) => prev.map((s) => (s.id === id ? { ...s, status } : s)));
    const res = await fetch("/api/servers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (!res.ok) {
      await refreshList();
    }
  }

  async function handleDelete(server: ServerRow) {
    const confirmed = window.confirm(
      `Are you sure you want to permanently delete ${server.fullName} (${server.serverCode})? This will also remove their attendance and duty records.`
    );
    if (!confirmed) return;

    setMessage(null);
    setServers((prev) => prev.filter((s) => s.id !== server.id));
    const res = await fetch(`/api/servers?id=${encodeURIComponent(server.id)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      setMessage(data.error ?? "Failed to delete altar server.");
      await refreshList();
      return;
    }
    setMessage(`Deleted ${server.fullName} (${server.serverCode}).`);
  }

  function exportCsv() {
    const header = ["Server Code", "Full Name", "Group", "Seniority", "Status", "Joining Date"];
    const rows = filtered.map((s) => [
      s.serverCode,
      `"${s.fullName.replace(/"/g, '""')}"`,
      `"${groupMap.get(s.groupId ?? "") ?? ""}"`,
      s.seniorityLevel,
      s.status,
      s.joiningDate ?? "",
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "altar-servers-roster.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {message && (
        <div className="border-l-4 border-burgundy bg-white border border-warmgrey-border p-3 text-sm">
          {message}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            placeholder="Search name or ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border border-warmgrey-border bg-white px-3 py-1.5 text-sm w-56"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-warmgrey-border bg-white px-3 py-1.5 text-sm"
          >
            <option value="current">Active & Under Training</option>
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="under_training">Under Training</option>
            <option value="newly_registered">Newly Registered</option>
            <option value="temporarily_inactive">Temporarily Inactive</option>
            <option value="former">Former</option>
            <option value="archived">Archived</option>
          </select>
          {groups.length > 0 && (
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="border border-warmgrey-border bg-white px-3 py-1.5 text-sm"
            >
              <option value="all">All Groups</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManage && (
            <>
              <button
                type="button"
                onClick={() => setShowAdd((v) => !v)}
                className="inline-flex items-center gap-1.5 bg-burgundy text-white px-3 py-1.5 text-xs font-semibold uppercase tracking-wider"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Server
              </button>
              <button
                type="button"
                onClick={() => setShowBulk((v) => !v)}
                className="inline-flex items-center gap-1.5 border border-burgundy text-burgundy bg-white px-3 py-1.5 text-xs font-semibold uppercase tracking-wider"
              >
                <Upload className="w-3.5 h-3.5" />
                Bulk CSV
              </button>
            </>
          )}
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 border border-warmgrey-border bg-white px-3 py-1.5 text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 border border-warmgrey-border bg-white px-3 py-1.5 text-xs font-semibold"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
        </div>
      </div>

      {showAdd && canManage && (
        <form onSubmit={handleAdd} className="bg-white border border-warmgrey-border p-5 space-y-4">
          <h2 className="font-serif text-xl font-semibold text-burgundy">Register Altar Server</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              required
              placeholder="Full Name *"
              value={newForm.fullName}
              onChange={(e) => setNewForm({ ...newForm, fullName: e.target.value })}
              className="border border-warmgrey-border px-3 py-2 text-sm"
            />
            <input
              type="date"
              value={newForm.dateOfBirth}
              onChange={(e) => setNewForm({ ...newForm, dateOfBirth: e.target.value })}
              className="border border-warmgrey-border px-3 py-2 text-sm"
            />
            <select
              value={newForm.groupId}
              onChange={(e) => setNewForm({ ...newForm, groupId: e.target.value })}
              className="border border-warmgrey-border px-3 py-2 text-sm"
            >
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <select
              value={newForm.seniorityLevel}
              onChange={(e) => setNewForm({ ...newForm, seniorityLevel: e.target.value })}
              className="border border-warmgrey-border px-3 py-2 text-sm"
            >
              <option value="probation">Probation</option>
              <option value="junior">Junior</option>
              <option value="senior">Senior</option>
              <option value="master_of_ceremonies">Master of Ceremonies</option>
            </select>
            <input
              placeholder="Emergency Contact Name"
              value={newForm.emergencyContactName}
              onChange={(e) => setNewForm({ ...newForm, emergencyContactName: e.target.value })}
              className="border border-warmgrey-border px-3 py-2 text-sm"
            />
            <input
              placeholder="Emergency Contact Phone"
              value={newForm.emergencyContactPhone}
              onChange={(e) => setNewForm({ ...newForm, emergencyContactPhone: e.target.value })}
              className="border border-warmgrey-border px-3 py-2 text-sm"
            />
          </div>
          <button type="submit" className="bg-burgundy text-white px-4 py-2 text-xs font-semibold uppercase">
            Save Server
          </button>
        </form>
      )}

      {showBulk && canManage && (
        <form onSubmit={handleBulkImport} className="bg-white border border-warmgrey-border p-5 space-y-3">
          <h2 className="font-serif text-xl font-semibold text-burgundy">Bulk CSV Import</h2>
          <p className="text-xs text-warmgrey">
            One server per line: <code>Full Name, YYYY-MM-DD, Emergency Contact, Phone</code>
          </p>
          <textarea
            rows={4}
            required
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full border border-warmgrey-border p-2 text-sm font-mono"
          />
          <button type="submit" className="bg-burgundy text-white px-4 py-2 text-xs font-semibold uppercase">
            Import Rows
          </button>
        </form>
      )}

      {editingServer && canManage && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setMessage(null);
            const res = await fetch("/api/servers", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                id: editingServer.id,
                fullName: editingServer.fullName,
                dateOfBirth: editingServer.dateOfBirth,
                joiningDate: editingServer.joiningDate,
                seniorityLevel: editingServer.seniorityLevel,
                status: editingServer.status,
                emergencyContactName: editingServer.emergencyContactName,
                emergencyContactPhone: editingServer.emergencyContactPhone,
                fatherEmail: editingServer.fatherEmail,
                motherEmail: editingServer.motherEmail,
                animatorNotes: editingServer.animatorNotes,
              }),
            });
            const data = await res.json();
            if (!res.ok) {
              setMessage(data.error ?? "Failed to update server details.");
              return;
            }
            setMessage(`Updated ${editingServer.fullName} (${editingServer.serverCode}).`);
            setEditingServer(null);
            await refreshList();
          }}
          className="bg-white border border-burgundy/40 p-5 space-y-4 no-print"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-burgundy">
              Edit Altar Server — {editingServer.serverCode}
            </h2>
            <button
              type="button"
              onClick={() => setEditingServer(null)}
              className="text-xs text-warmgrey hover:underline"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              required
              placeholder="Full Name *"
              value={editingServer.fullName}
              onChange={(e) => setEditingServer({ ...editingServer, fullName: e.target.value })}
              className="border border-warmgrey-border px-3 py-2 text-sm"
            />
            <input
              type="date"
              title="Date of Birth"
              value={editingServer.dateOfBirth ?? ""}
              onChange={(e) => setEditingServer({ ...editingServer, dateOfBirth: e.target.value })}
              className="border border-warmgrey-border px-3 py-2 text-sm"
            />
            <input
              type="date"
              title="Joining Date"
              value={editingServer.joiningDate ?? ""}
              onChange={(e) => setEditingServer({ ...editingServer, joiningDate: e.target.value })}
              className="border border-warmgrey-border px-3 py-2 text-sm"
            />
            <input
              placeholder="Parent / Emergency Contact Name"
              value={editingServer.emergencyContactName ?? ""}
              onChange={(e) =>
                setEditingServer({ ...editingServer, emergencyContactName: e.target.value })
              }
              className="border border-warmgrey-border px-3 py-2 text-sm"
            />
            <input
              placeholder="Parent / Emergency Phone"
              value={editingServer.emergencyContactPhone ?? ""}
              onChange={(e) =>
                setEditingServer({ ...editingServer, emergencyContactPhone: e.target.value })
              }
              className="border border-warmgrey-border px-3 py-2 text-sm"
            />
            <select
              value={editingServer.seniorityLevel}
              onChange={(e) =>
                setEditingServer({ ...editingServer, seniorityLevel: e.target.value })
              }
              className="border border-warmgrey-border px-3 py-2 text-sm bg-white"
            >
              <option value="probation">Probation</option>
              <option value="junior">Junior</option>
              <option value="senior">Senior</option>
              <option value="master_of_ceremonies">Master of Ceremonies</option>
            </select>
            <input
              type="email"
              placeholder="Father's Email"
              value={editingServer.fatherEmail ?? ""}
              onChange={(e) => setEditingServer({ ...editingServer, fatherEmail: e.target.value })}
              className="border border-warmgrey-border px-3 py-2 text-sm"
            />
            <input
              type="email"
              placeholder="Mother's Email"
              value={editingServer.motherEmail ?? ""}
              onChange={(e) => setEditingServer({ ...editingServer, motherEmail: e.target.value })}
              className="border border-warmgrey-border px-3 py-2 text-sm"
            />
            <input
              placeholder="Notes"
              value={editingServer.animatorNotes ?? ""}
              onChange={(e) =>
                setEditingServer({ ...editingServer, animatorNotes: e.target.value })
              }
              className="border border-warmgrey-border px-3 py-2 text-sm"
            />
          </div>
          <button type="submit" className="bg-burgundy text-white px-4 py-2 text-xs font-semibold uppercase">
            Save Changes
          </button>
        </form>
      )}

      <div className="bg-white border border-warmgrey-border overflow-x-auto">
        <table className="editorial-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Altar Server &amp; DOB</th>
              <th>Parent &amp; Contact Details</th>
              <th>Seniority &amp; Status</th>
              {isAdmin && <th>Server &amp; Parent Login Credentials</th>}
              {canManage && <th className="no-print">Action</th>}
            </tr>
          </thead>
          <tbody>
            {filtered.map((s) => {
              const pwdVisible = Boolean(showPasswords[s.id]);
              return (
                <tr key={s.id}>
                  <td className="font-mono text-xs font-semibold whitespace-nowrap">{s.serverCode}</td>
                  <td>
                    <div className="font-medium text-sm">{s.fullName}</div>
                    <div className="text-xs text-warmgrey mt-0.5">
                      DOB: {s.dateOfBirth ? formatDateIST(s.dateOfBirth) : "—"} · Joined:{" "}
                      {s.joiningDate ? formatDateIST(s.joiningDate) : "—"}
                    </div>
                    {s.animatorNotes && (
                      <div className="text-xs text-warmgrey mt-0.5">Note: {s.animatorNotes}</div>
                    )}
                  </td>
                  <td className="text-xs space-y-0.5">
                    <div className="font-medium text-charcoal">
                      {s.parentName ?? "—"}
                      {s.parentPhone ? ` · ${s.parentPhone}` : ""}
                    </div>
                    {s.fatherEmail && <div className="text-warmgrey">Father: {s.fatherEmail}</div>}
                    {s.motherEmail && <div className="text-warmgrey">Mother: {s.motherEmail}</div>}
                  </td>
                  <td className="text-xs uppercase">
                    <div>{s.seniorityLevel.replace(/_/g, " ")}</div>
                    <div className="text-warmgrey mt-0.5">{s.status.replace(/_/g, " ")}</div>
                  </td>
                  {isAdmin && (
                    <td className="text-xs font-mono space-y-1">
                      <div>
                        <span className="font-sans text-warmgrey">Server: </span>
                        {s.serverLoginEmail ?? "—"}
                        {s.serverLoginEmail && (
                          <span className="ml-1.5 text-burgundy">
                            / {pwdVisible ? s.serverPassword ?? "Set in Settings" : "••••••"}
                          </span>
                        )}
                      </div>
                      <div>
                        <span className="font-sans text-warmgrey">Parent: </span>
                        {s.parentLoginEmail ?? "—"}
                        {s.parentLoginEmail && (
                          <span className="ml-1.5 text-burgundy">
                            / {pwdVisible ? s.parentPassword ?? "Set in Settings" : "••••••"}
                          </span>
                        )}
                      </div>
                      {(s.serverLoginEmail || s.parentLoginEmail) && (
                        <button
                          type="button"
                          onClick={() =>
                            setShowPasswords((prev) => ({ ...prev, [s.id]: !prev[s.id] }))
                          }
                          className="font-sans text-[11px] font-semibold text-burgundy hover:underline"
                        >
                          {pwdVisible ? "Hide Passwords" : "Show Passwords"}
                        </button>
                      )}
                    </td>
                  )}
                  {canManage && (
                    <td className="no-print">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingServer(s)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-burgundy hover:underline"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <select
                          aria-label={`Change status for ${s.fullName}`}
                          value={s.status}
                          onChange={(e) => handleStatusChange(s.id, e.target.value)}
                          className="border border-warmgrey-border text-xs px-2 py-1 bg-white"
                        >
                          <option value="active">Active</option>
                          <option value="under_training">Under Training</option>
                          <option value="temporarily_inactive">Temporarily Inactive</option>
                          <option value="former">Former</option>
                          <option value="archived">Archived</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => handleDelete(s)}
                          aria-label={`Delete ${s.fullName}`}
                          title="Delete altar server"
                          className="p-1 text-warmgrey hover:text-burgundy border border-transparent hover:border-warmgrey-border"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
