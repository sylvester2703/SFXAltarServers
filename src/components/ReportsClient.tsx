"use client";

import { useState } from "react";
import { Download, Printer } from "lucide-react";

interface ReportRow {
  serverCode: string;
  fullName: string;
  status: string;
  seniorityLevel: string;
  eligibleSessions: number;
  attendedCount: number;
  absentCount: number;
  percentage: number | null;
  consecutiveAbsences: number;
  dutyCount: number;
}

export function ReportsClient({
  initialOverview,
  initialRows,
}: {
  initialOverview: {
    parishName: string;
    totalActiveServers: number;
    totalRegistrations: number;
    pendingLeaves: number;
    totalSessionsInRange: number;
    rules: { lateCountsAsPresent: boolean; excludeApprovedLeave: boolean };
  };
  initialRows: ReportRow[];
}) {
  const [startDate, setStartDate] = useState("2026-01-01");
  const [endDate, setEndDate] = useState("2026-12-31");
  const [rows, setRows] = useState<ReportRow[]>(initialRows);
  const [overview, setOverview] = useState(initialOverview);

  async function applyFilter(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/reports?startDate=${startDate}&endDate=${endDate}`);
    if (res.ok) {
      const data = await res.json();
      setRows(data.rows);
      setOverview(data.overview);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 bg-white border border-warmgrey-border p-5 no-print">
        <form onSubmit={applyFilter} className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-[11px] uppercase text-warmgrey mb-1">From Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="border border-warmgrey-border px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase text-warmgrey mb-1">To Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="border border-warmgrey-border px-3 py-1.5 text-sm"
            />
          </div>
          <button
            type="submit"
            className="bg-burgundy text-white px-4 py-2 text-xs font-semibold uppercase"
          >
            Apply Range
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/reports?format=pdf&startDate=${startDate}&endDate=${endDate}`}
            className="inline-flex items-center gap-1.5 bg-burgundy text-white px-3 py-2 text-xs font-semibold uppercase"
          >
            <Download className="w-3.5 h-3.5" />
            PDF
          </a>
          <a
            href={`/api/reports?format=xlsx&startDate=${startDate}&endDate=${endDate}`}
            className="inline-flex items-center gap-1.5 border border-burgundy text-burgundy px-3 py-2 text-xs font-semibold uppercase"
          >
            <Download className="w-3.5 h-3.5" />
            Excel
          </a>
          <a
            href={`/api/reports?format=csv&startDate=${startDate}&endDate=${endDate}`}
            className="inline-flex items-center gap-1.5 border border-warmgrey-border px-3 py-2 text-xs font-semibold uppercase"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 border border-warmgrey-border px-3 py-2 text-xs font-semibold uppercase"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
        </div>
      </div>

      <section className="grid grid-cols-2 sm:grid-cols-4 border border-warmgrey-border bg-white divide-y sm:divide-y-0 sm:divide-x divide-warmgrey-border">
        <div className="p-4">
          <div className="text-xs uppercase text-warmgrey">Active Servers</div>
          <div className="font-serif text-2xl font-semibold mt-1">
            {overview.totalActiveServers}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs uppercase text-warmgrey">Sessions in Range</div>
          <div className="font-serif text-2xl font-semibold mt-1">
            {overview.totalSessionsInRange}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs uppercase text-warmgrey">Registrations</div>
          <div className="font-serif text-2xl font-semibold mt-1">
            {overview.totalRegistrations}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs uppercase text-warmgrey">Pending Leave</div>
          <div className="font-serif text-2xl font-semibold mt-1">{overview.pendingLeaves}</div>
        </div>
      </section>

      <div className="bg-white border border-warmgrey-border overflow-x-auto">
        <table className="editorial-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Altar Server</th>
              <th>Eligible</th>
              <th>Attended</th>
              <th>Absent</th>
              <th>Attendance %</th>
              <th>Consecutive Absences</th>
              <th>Assigned Duties</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.serverCode}>
                <td className="font-mono text-xs font-semibold">{r.serverCode}</td>
                <td className="font-medium text-sm">{r.fullName}</td>
                <td className="text-sm">{r.eligibleSessions}</td>
                <td className="text-sm">{r.attendedCount}</td>
                <td className="text-sm">{r.absentCount}</td>
                <td className="text-sm font-semibold">
                  {r.percentage !== null ? `${r.percentage}%` : "N/A"}
                </td>
                <td className="text-sm">
                  {r.consecutiveAbsences >= 3 ? (
                    <span className="text-burgundy font-semibold">{r.consecutiveAbsences}</span>
                  ) : (
                    r.consecutiveAbsences
                  )}
                </td>
                <td className="text-sm">{r.dutyCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
