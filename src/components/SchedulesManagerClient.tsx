"use client";

import { useState } from "react";
import { AlertTriangle, Check, Sparkles, Trash2 } from "lucide-react";
import { WhatsAppGroupShareButton } from "@/components/WhatsAppGroupShareButton";
import { formatTime12h } from "@/lib/timezone";

interface ServiceItem {
  id: string;
  title: string;
  serviceDate: string;
  massTime: string;
  reportingTime: string;
  venue: string;
  status: string;
}

interface DutyRoleItem {
  id: string;
  name: string;
  minSeniority: string;
}

interface AssignmentItem {
  id: string;
  dutyRoleId: string;
  altarServerId: string;
  status: string;
  assignmentReason: string | null;
  roleName: string;
  serverName: string;
  serverCode: string;
}

interface ConflictItem {
  severity: "error" | "warning";
  code: string;
  message: string;
}

interface RecommendationItem {
  altarServerId: string;
  fullName: string;
  serverCode: string;
  score: number;
  reasons: string[];
  hasBlockingConflict: boolean;
}

export function SchedulesManagerClient({
  initialServices,
  dutyRoles,
  canManage,
  canDownloadFullPdf = false,
  myServerId,
  whatsappGroupUrl,
  parishName,
}: {
  initialServices: ServiceItem[];
  dutyRoles: DutyRoleItem[];
  canManage: boolean;
  canDownloadFullPdf?: boolean;
  myServerId: string | null;
  whatsappGroupUrl: string | null;
  parishName?: string;
}) {
  const [services, setServices] = useState<ServiceItem[]>(initialServices);
  const [activeService, setActiveService] = useState<ServiceItem | null>(null);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [servers, setServers] = useState<Array<{ id: string; fullName: string; serverCode: string }>>([]);
  const [conflicts, setConflicts] = useState<ConflictItem[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendationItem[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [showNew, setShowNew] = useState(false);
  const [newSvc, setNewSvc] = useState({
    title: "",
    serviceDate: new Date().toISOString().slice(0, 10),
    massTime: "08:15",
    reportingTime: "07:55",
    venue: "St. Francis Xavier's Church, Chinchwad",
    dressCode: "Standard",
  });

  function formatDMY(iso: string): string {
    const [y, m, d] = iso.split("-");
    return d && m && y ? `${d}/${m}/${y}` : iso;
  }

  const [assignRoleId, setAssignRoleId] = useState(dutyRoles[0]?.id ?? "");
  const [assignServerId, setAssignServerId] = useState("");
  const [assignReason, setAssignReason] = useState("");

  async function openService(id: string, recRoleId?: string) {
    const q = recRoleId ? `&recommendRoleId=${recRoleId}` : "";
    const res = await fetch(`/api/schedules?serviceId=${id}${q}`);
    const data = await res.json();
    if (!res.ok) {
      setMessage(data.error ?? "Unable to load schedule.");
      return;
    }
    setActiveService(data.service);
    setAssignments(data.assignments);
    setServers(data.servers);
    setConflicts(data.conflicts ?? []);
    setRecommendations(data.recommendations ?? null);
    if (!assignServerId && data.servers?.[0]) {
      setAssignServerId(data.servers[0].id);
    }
  }

  async function handleCreateService(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/schedules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newSvc),
    });
    const data = await res.json();
    if (!res.ok) {
      setMessage(data.error ?? "Failed to create service.");
      return;
    }
    setServices([data.service, ...services]);
    setShowNew(false);
    setNewSvc({ ...newSvc, title: "" });
    await openService(data.service.id);
  }

  async function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    if (!activeService || !assignRoleId || !assignServerId) return;
    const res = await fetch("/api/schedules", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "assign",
        massServiceId: activeService.id,
        dutyRoleId: assignRoleId,
        altarServerId: assignServerId,
        assignmentReason: assignReason || "Animator assignment",
      }),
    });
    if (res.ok) {
      setAssignReason("");
      setMessage("Duty assigned to Altar Server.");
      await openService(activeService.id);
    } else {
      const data = await res.json().catch(() => null);
      setMessage(data?.error ?? "Failed to assign duty.");
    }
  }

  async function handleRemoveAssignment(assignmentId: string) {
    if (!activeService) return;
    const res = await fetch("/api/schedules", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "remove_assignment", assignmentId }),
    });
    if (res.ok) {
      setMessage("Duty assignment removed.");
    } else {
      setMessage("Failed to remove duty assignment.");
    }
    await openService(activeService.id);
  }

  async function handleStatusUpdate(status: string) {
    if (!activeService) return;
    const res = await fetch("/api/schedules", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_status",
        massServiceId: activeService.id,
        status,
      }),
    });
    if (res.ok) {
      setMessage(`Schedule status updated to ${status.toUpperCase()}.`);
      await openService(activeService.id);
    }
  }

  async function handleAcknowledge(assignmentId: string, action: "acknowledge" | "request_replacement") {
    if (!activeService) return;
    const res = await fetch("/api/schedules", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, assignmentId }),
    });
    if (res.ok) {
      setMessage(
        action === "acknowledge"
          ? "Mass duty acknowledged! Thank you."
          : "Replacement request submitted to Animators."
      );
      await openService(activeService.id);
    } else {
      setMessage("Failed to update duty status.");
    }
  }

  async function handleNotifyAssigned() {
    if (!activeService) return;
    setMessage(null);
    const res = await fetch("/api/schedules", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "notify_assigned", massServiceId: activeService.id }),
    });
    const data = await res.json();
    if (res.ok) {
      const sentList =
        Array.isArray(data.emailedTo) && data.emailedTo.length > 0
          ? ` Emails sent to: ${data.emailedTo.join(", ")}.`
          : "";
      const errList =
        Array.isArray(data.emailErrors) && data.emailErrors.length > 0
          ? ` Email errors: ${data.emailErrors.join("; ")}`
          : "";
      setMessage(
        `Portal notifications dispatched (${data.notifiedCount ?? 0} total).${sentList}${errList}`
      );
    } else {
      setMessage(data.error ?? "Failed to send notifications.");
    }
  }

  async function handleDeleteService() {
    if (!activeService) return;
    const confirmed = window.confirm(
      `Delete Mass roster "${activeService.title}" (${formatDMY(activeService.serviceDate)}) and all its duty assignments?`
    );
    if (!confirmed) return;
    setMessage(null);
    const deletingId = activeService.id;
    const deletingTitle = activeService.title;
    const res = await fetch(`/api/schedules?id=${encodeURIComponent(deletingId)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      setMessage(data.error ?? "Failed to delete Mass roster.");
      return;
    }
    const remaining = services.filter((s) => s.id !== deletingId);
    setServices(remaining);
    setActiveService(null);
    setAssignments([]);
    setConflicts([]);
    setRecommendations([]);
    if (remaining[0]) {
      await openService(remaining[0].id);
    }
    setMessage(`Deleted Mass roster "${deletingTitle}".`);
  }

  return (
    <div className="space-y-6">
      {message && (
        <div className="border-l-4 border-burgundy bg-white border border-warmgrey-border p-3 text-sm">
          {message}
        </div>
      )}

      {canManage && (
        <div>
          <button
            type="button"
            onClick={() => setShowNew((v) => !v)}
            className="bg-burgundy text-white px-4 py-2 text-xs font-semibold uppercase tracking-wider"
          >
            Create Mass Service
          </button>
        </div>
      )}

      {showNew && canManage && (
        <form onSubmit={handleCreateService} className="bg-white border border-warmgrey-border p-5 space-y-4">
          <h2 className="font-serif text-xl font-semibold text-burgundy">New Mass Service</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              required
              placeholder="Service Title (e.g. Sunday 8:15 AM Mass)"
              value={newSvc.title}
              onChange={(e) => setNewSvc({ ...newSvc, title: e.target.value })}
              className="border border-warmgrey-border px-3 py-2 text-sm"
            />
            <input
              type="date"
              required
              value={newSvc.serviceDate}
              onChange={(e) => setNewSvc({ ...newSvc, serviceDate: e.target.value })}
              className="border border-warmgrey-border px-3 py-2 text-sm"
            />
            <div>
              <label className="block text-[11px] uppercase text-warmgrey mb-1">Mass Time</label>
              <input
                type="time"
                required
                value={newSvc.massTime}
                onChange={(e) => setNewSvc({ ...newSvc, massTime: e.target.value })}
                className="w-full border border-warmgrey-border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase text-warmgrey mb-1">Reporting Time</label>
              <input
                type="time"
                required
                value={newSvc.reportingTime}
                onChange={(e) => setNewSvc({ ...newSvc, reportingTime: e.target.value })}
                className="w-full border border-warmgrey-border px-3 py-2 text-sm"
              />
            </div>
          </div>
          <button type="submit" className="bg-burgundy text-white px-4 py-2 text-xs font-semibold uppercase">
            Save Mass Service
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white border border-warmgrey-border">
          <div className="p-3 border-b border-warmgrey-border text-xs font-semibold uppercase tracking-wider text-warmgrey">
            Scheduled Mass Services
          </div>
          <ul className="divide-y divide-warmgrey-border max-h-[32rem] overflow-y-auto">
            {services.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => openService(s.id)}
                  className={`w-full text-left p-3 text-sm hover:bg-ivory ${
                    activeService?.id === s.id ? "bg-burgundy-muted border-l-2 border-burgundy" : ""
                  }`}
                >
                  <div className="font-medium text-charcoal">{s.title}</div>
                  <div className="text-xs text-warmgrey mt-0.5">
                    {formatDMY(s.serviceDate)} · {formatTime12h(s.massTime)} · {s.status.toUpperCase()}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-8 bg-white border border-warmgrey-border p-5 space-y-5">
          {!activeService ? (
            <p className="text-sm text-warmgrey py-8 text-center">
              Select a Mass service to view or manage liturgical duty assignments.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-warmgrey-border pb-4">
                <div>
                  <h2 className="font-serif text-2xl font-semibold text-burgundy">
                    {activeService.title}
                  </h2>
                  <p className="text-xs text-warmgrey mt-0.5">
                    {formatDMY(activeService.serviceDate)} · Mass {formatTime12h(activeService.massTime)} · Report{" "}
                    {formatTime12h(activeService.reportingTime)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {canDownloadFullPdf && (
                    <>
                      <a
                        href={`/api/schedules/pdf?serviceId=${encodeURIComponent(activeService.id)}`}
                        className="border border-burgundy text-burgundy px-3 py-1 text-xs font-semibold hover:bg-burgundy-muted"
                      >
                        Download Mass PDF (with Duties)
                      </a>
                      <a
                        href="/api/schedules/pdf"
                        className="border border-warmgrey-border text-charcoal px-3 py-1 text-xs font-semibold hover:border-burgundy"
                      >
                        Download All Rosters PDF
                      </a>
                    </>
                  )}
                  {canManage && (
                    <>
                    <WhatsAppGroupShareButton
                      whatsappGroupUrl={whatsappGroupUrl}
                      parishName={parishName}
                      title={`${activeService.title} (${formatDMY(activeService.serviceDate)})`}
                      messageBody={`Mass: ${formatTime12h(activeService.massTime)} | Report: ${formatTime12h(activeService.reportingTime)}\nAltar Servers Serving:\n${Array.from(
                        new Set(assignments.map((a) => a.serverName))
                      )
                        .map((name) => `• ${name}`)
                        .join("\n")}`}
                      label="Send List to WhatsApp Group"
                    />
                    <button
                      type="button"
                      onClick={handleNotifyAssigned}
                      className="border border-burgundy text-burgundy px-3 py-1.5 text-xs font-semibold uppercase tracking-wider hover:bg-burgundy-muted"
                    >
                      Email Assigned Servers
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStatusUpdate("review")}
                      className="border border-warmgrey-border px-3 py-1 text-xs font-semibold"
                    >
                      Send to Review
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStatusUpdate("published")}
                      className="bg-burgundy text-white px-3 py-1 text-xs font-semibold"
                    >
                      Publish Roster
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteService}
                      className="inline-flex items-center gap-1 border border-warmgrey-border text-warmgrey hover:text-burgundy hover:border-burgundy px-3 py-1 text-xs font-semibold"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Roster
                    </button>
                  </>
                )}
                </div>
              </div>

              {conflicts.length > 0 && (
                <div className="border-l-4 border-burgundy bg-burgundy-muted p-4 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase text-burgundy">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Scheduling Conflict Warnings ({conflicts.length})</span>
                  </div>
                  <ul className="text-xs text-charcoal space-y-1 mt-1">
                    {conflicts.map((c, idx) => (
                      <li key={idx}>• {c.message}</li>
                    ))}
                  </ul>
                </div>
              )}

              <table className="editorial-table">
                <thead>
                  <tr>
                    {canManage && <th>Liturgical Role</th>}
                    <th>Altar Server</th>
                    {canManage && <th>Reason</th>}
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {assignments.map((a) => (
                    <tr key={a.id}>
                      {canManage && <td className="font-medium text-sm">{a.roleName}</td>}
                      <td className="text-sm">
                        {a.serverName}{" "}
                        <span className="text-xs font-mono text-warmgrey">({a.serverCode})</span>
                      </td>
                      {canManage && (
                        <td className="text-xs text-warmgrey">{a.assignmentReason ?? "—"}</td>
                      )}
                      <td className="text-xs uppercase font-semibold">{a.status}</td>
                      <td>
                        <div className="flex gap-2">
                          {myServerId === a.altarServerId && a.status === "assigned" && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleAcknowledge(a.id, "acknowledge")}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-burgundy hover:underline"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Acknowledge
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAcknowledge(a.id, "request_replacement")}
                                className="text-xs text-warmgrey hover:underline"
                              >
                                Request Replacement
                              </button>
                            </>
                          )}
                          {canManage && (
                            <button
                              type="button"
                              onClick={() => handleRemoveAssignment(a.id)}
                              aria-label="Remove assignment"
                              className="text-warmgrey hover:text-burgundy"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {canManage && (
                <div className="border-t border-warmgrey-border pt-4 space-y-4">
                  <form onSubmit={handleAssign} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                    <div>
                      <label className="block text-[11px] uppercase text-warmgrey mb-1">Role</label>
                      <select
                        value={assignRoleId}
                        onChange={(e) => setAssignRoleId(e.target.value)}
                        className="w-full border border-warmgrey-border px-2.5 py-2 text-sm bg-white"
                      >
                        {dutyRoles.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase text-warmgrey mb-1">
                        Altar Server
                      </label>
                      <select
                        value={assignServerId}
                        onChange={(e) => setAssignServerId(e.target.value)}
                        className="w-full border border-warmgrey-border px-2.5 py-2 text-sm bg-white"
                      >
                        {servers.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.fullName} ({s.serverCode})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase text-warmgrey mb-1">
                        Reason (Optional)
                      </label>
                      <input
                        value={assignReason}
                        onChange={(e) => setAssignReason(e.target.value)}
                        placeholder="Rotation / Readiness"
                        className="w-full border border-warmgrey-border px-2.5 py-2 text-sm bg-white"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="bg-burgundy text-white px-3 py-2 text-xs font-semibold uppercase"
                      >
                        Assign
                      </button>
                      <button
                        type="button"
                        onClick={() => openService(activeService.id, assignRoleId)}
                        className="inline-flex items-center gap-1 border border-gold text-gold-dark px-3 py-2 text-xs font-semibold"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Suggest
                      </button>
                    </div>
                  </form>

                  {recommendations && (
                    <div className="bg-ivory border border-warmgrey-border p-4">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-burgundy mb-2">
                        Fair Opportunity Recommendations (Animator Retains Final Decision)
                      </h3>
                      <ul className="divide-y divide-warmgrey-border text-xs">
                        {recommendations.slice(0, 5).map((rec) => (
                          <li key={rec.altarServerId} className="py-2 flex items-center justify-between gap-3">
                            <div>
                              <span className="font-semibold text-charcoal">
                                {rec.fullName} ({rec.serverCode})
                              </span>
                              <span className="text-warmgrey ml-2">
                                — {rec.reasons.join(" · ")}
                              </span>
                            </div>
                            <button
                              type="button"
                              disabled={rec.hasBlockingConflict}
                              onClick={() => {
                                setAssignServerId(rec.altarServerId);
                                setAssignReason(rec.reasons.slice(0, 2).join("; "));
                              }}
                              className="border border-burgundy text-burgundy px-2.5 py-1 font-semibold disabled:opacity-40 shrink-0"
                            >
                              Select ({rec.score})
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
