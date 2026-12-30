"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Trash2 } from "lucide-react";

interface RallyItem {
  altarServerId: string;
  fullName: string;
  serverCode: string;
  seniorityLevel: string;
  rallyYear: number;
  attending: boolean | null;
  standard: string;
  notes: string;
  updatedAt: string | null;
}

export function RallyClient({ initialYear }: { initialYear: number }) {
  const [year, setYear] = useState<number>(initialYear);
  const [items, setItems] = useState<RallyItem[]>([]);
  const [isStaff, setIsStaff] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "coming" | "not_coming" | "pending">("all");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Local draft state for each server form
  const [drafts, setDrafts] = useState<
    Record<string, { attending: string; standard: string; notes: string }>
  >({});

  const loadData = useCallback(async (targetYear: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/rally?year=${targetYear}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to load rally responses.");
      } else {
        const list: RallyItem[] = data.items ?? [];
        setItems(list);
        setIsStaff(Boolean(data.isStaff));
        const nextDrafts: Record<string, { attending: string; standard: string; notes: string }> = {};
        for (const item of list) {
          nextDrafts[item.altarServerId] = {
            attending:
              item.attending === true ? "yes" : item.attending === false ? "no" : "",
            standard: item.standard ?? "",
            notes: item.notes ?? "",
          };
        }
        setDrafts(nextDrafts);
      }
    } catch {
      setError("Network error while loading rally details.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(year);
  }, [year, loadData]);

  async function handleSave(item: RallyItem) {
    setError(null);
    setNotice(null);
    const draft = drafts[item.altarServerId];
    if (!draft || (draft.attending !== "yes" && draft.attending !== "no")) {
      setError(`Please select whether ${item.fullName} will attend the Rally (Yes or No).`);
      return;
    }
    if (!draft.standard.trim()) {
      setError(`Standard / Class is compulsory for ${item.fullName}.`);
      return;
    }

    setSavingId(item.altarServerId);
    try {
      const res = await fetch("/api/rally", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          altarServerId: item.altarServerId,
          rallyYear: year,
          attending: draft.attending === "yes",
          standard: draft.standard.trim(),
          notes: draft.notes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to save rally response.");
      } else {
        setNotice(`Rally response saved for ${item.fullName} (${year}).`);
        await loadData(year);
      }
    } catch {
      setError("Network error while saving rally response.");
    } finally {
      setSavingId(null);
    }
  }

  async function handleDelete(item: RallyItem) {
    if (!window.confirm(`Delete ${year} Rally response for ${item.fullName}?`)) return;
    setError(null);
    setNotice(null);
    setDeletingId(item.altarServerId);
    try {
      const res = await fetch(
        `/api/rally?altarServerId=${encodeURIComponent(item.altarServerId)}&year=${year}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to delete rally entry.");
      } else {
        setNotice(`Deleted ${year} Rally entry for ${item.fullName}.`);
        await loadData(year);
      }
    } catch {
      setError("Network error while deleting rally entry.");
    } finally {
      setDeletingId(null);
    }
  }

  const counts = useMemo(() => {
    let coming = 0;
    let notComing = 0;
    let pending = 0;
    for (const item of items) {
      if (item.attending === true) coming++;
      else if (item.attending === false) notComing++;
      else pending++;
    }
    return { coming, notComing, pending };
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (filter === "coming") return item.attending === true;
      if (filter === "not_coming") return item.attending === false;
      if (filter === "pending") return item.attending === null;
      return true;
    });
  }, [items, filter]);

  const yearOptions = Array.from(new Set([initialYear, initialYear + 1])).sort();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-warmgrey-border p-4">
        <div>
          <h2 className="font-serif text-lg font-semibold text-burgundy">
            Altar Servers Annual Rally — {year}
          </h2>
          <p className="text-xs text-warmgrey mt-0.5">
            {isStaff
              ? "View who is coming, who is not coming, and each Altar Server's Standard / Class."
              : "Please confirm attendance for the Annual Altar Servers Rally and enter your current Standard / Class (compulsory)."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="rallyYear" className="text-xs font-semibold uppercase text-warmgrey">
            Rally Year:
          </label>
          <select
            id="rallyYear"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="border border-warmgrey-border bg-white px-3 py-1.5 text-sm"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="border-l-4 border-burgundy bg-burgundy-muted px-4 py-3 text-sm text-burgundy">
          {error}
        </div>
      )}
      {notice && (
        <div className="border-l-4 border-emerald-700 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-warmgrey-border p-6 text-sm text-warmgrey">
          Loading rally responses...
        </div>
      ) : isStaff ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-warmgrey-border p-4">
              <div className="text-xs uppercase tracking-wider text-warmgrey font-semibold">
                Coming
              </div>
              <div className="font-serif text-3xl font-semibold text-emerald-800 mt-1">
                {counts.coming}
              </div>
            </div>
            <div className="bg-white border border-warmgrey-border p-4">
              <div className="text-xs uppercase tracking-wider text-warmgrey font-semibold">
                Not Coming
              </div>
              <div className="font-serif text-3xl font-semibold text-burgundy mt-1">
                {counts.notComing}
              </div>
            </div>
            <div className="bg-white border border-warmgrey-border p-4">
              <div className="text-xs uppercase tracking-wider text-warmgrey font-semibold">
                Not Responded
              </div>
              <div className="font-serif text-3xl font-semibold text-charcoal mt-1">
                {counts.pending}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: "all", label: `All (${items.length})` },
                { key: "coming", label: `Coming (${counts.coming})` },
                { key: "not_coming", label: `Not Coming (${counts.notComing})` },
                { key: "pending", label: `Not Responded (${counts.pending})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider border ${
                  filter === tab.key
                    ? "bg-burgundy text-white border-burgundy"
                    : "bg-white text-charcoal border-warmgrey-border hover:border-burgundy"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="bg-white border border-warmgrey-border overflow-x-auto">
            <table className="editorial-table">
              <thead>
                <tr>
                  <th>Altar Server</th>
                  <th>Level</th>
                  <th>Rally Status</th>
                  <th>Standard / Class</th>
                  <th>Notes</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center text-sm text-warmgrey py-6">
                      No records in this filter.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => (
                    <tr key={item.altarServerId}>
                      <td className="text-sm font-medium text-charcoal">
                        {item.fullName}{" "}
                        <span className="text-xs font-mono text-warmgrey">({item.serverCode})</span>
                      </td>
                      <td className="text-sm text-warmgrey capitalize">
                        {item.seniorityLevel.replace(/_/g, " ")}
                      </td>
                      <td className="text-sm font-semibold">
                        {item.attending === true ? (
                          <span className="text-emerald-800">Coming</span>
                        ) : item.attending === false ? (
                          <span className="text-burgundy">Not Coming</span>
                        ) : (
                          <span className="text-warmgrey font-normal">Not Responded</span>
                        )}
                      </td>
                      <td className="text-sm text-charcoal">{item.standard || "—"}</td>
                      <td className="text-xs text-warmgrey">{item.notes || "—"}</td>
                      <td className="text-xs whitespace-nowrap">
                        {item.attending !== null ? (
                          <button
                            type="button"
                            disabled={deletingId === item.altarServerId}
                            onClick={() => handleDelete(item)}
                            className="inline-flex items-center gap-1 text-burgundy hover:underline font-semibold disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            {deletingId === item.altarServerId ? "Deleting..." : "Delete"}
                          </button>
                        ) : (
                          <span className="text-warmgrey-light">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white border border-warmgrey-border p-6 text-sm text-warmgrey">
          No Altar Server profile is linked to this account yet.
        </div>
      ) : (
        <div className="space-y-6">
          {items.map((item) => {
            const draft = drafts[item.altarServerId] ?? {
              attending: "",
              standard: "",
              notes: "",
            };
            return (
              <div
                key={item.altarServerId}
                className="bg-white border border-warmgrey-border p-6 space-y-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-warmgrey-border pb-3">
                  <div>
                    <h3 className="font-serif text-xl font-semibold text-burgundy">
                      {item.fullName}
                    </h3>
                    <p className="text-xs font-mono text-warmgrey">{item.serverCode}</p>
                  </div>
                  {item.attending !== null && (
                    <span
                      className={`text-xs font-semibold uppercase tracking-wider px-2.5 py-1 border ${
                        item.attending
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-burgundy-muted text-burgundy border-burgundy/30"
                      }`}
                    >
                      Current Response: {item.attending ? "Coming" : "Not Coming"} ({item.standard})
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                      Will you attend the Annual Rally ({year})? *
                    </label>
                    <select
                      required
                      value={draft.attending}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [item.altarServerId]: { ...draft, attending: e.target.value },
                        }))
                      }
                      className="w-full border border-warmgrey-border bg-white px-3 py-2 text-sm"
                    >
                      <option value="">-- Select Yes or No --</option>
                      <option value="yes">Yes, I am coming for the Rally</option>
                      <option value="no">No, I am not coming</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                      Standard / Class (Compulsory) *
                    </label>
                    <input
                      required
                      value={draft.standard}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [item.altarServerId]: { ...draft, standard: e.target.value },
                        }))
                      }
                      placeholder="e.g., 6th Std, 10th Std, FY BCom"
                      className="w-full border border-warmgrey-border bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
                    Notes (Optional)
                  </label>
                  <input
                    value={draft.notes}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [item.altarServerId]: { ...draft, notes: e.target.value },
                      }))
                    }
                    placeholder="Any remarks for the Animators"
                    className="w-full border border-warmgrey-border bg-white px-3 py-2 text-sm"
                  />
                </div>

                <button
                  type="button"
                  disabled={savingId === item.altarServerId}
                  onClick={() => handleSave(item)}
                  className="bg-burgundy text-white px-5 py-2 text-xs font-semibold uppercase tracking-wider hover:bg-burgundy-light disabled:opacity-60"
                >
                  {savingId === item.altarServerId ? "Saving..." : "Save Rally Response"}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
