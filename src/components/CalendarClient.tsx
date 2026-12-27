"use client";

import { useMemo, useState } from "react";
import { Calendar as CalendarIcon, Download } from "lucide-react";

export interface CalendarEventItem {
  id: string;
  title: string;
  eventType: string;
  startAt: string;
  endAt: string | null;
  venue: string;
  description: string | null;
  isPublic: boolean;
  isCancelled: boolean;
}

type ViewMode = "list" | "monthly" | "weekly" | "annual";

export function CalendarClient({ initialEvents }: { initialEvents: CalendarEventItem[] }) {
  const [view, setView] = useState<ViewMode>("list");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });

  const types = useMemo(
    () => Array.from(new Set(initialEvents.map((e) => e.eventType))),
    [initialEvents]
  );

  const filtered = useMemo(() => {
    return initialEvents.filter((ev) => {
      if (typeFilter !== "all" && ev.eventType !== typeFilter) return false;
      if (view === "monthly") {
        return ev.startAt.slice(0, 7) === selectedMonth;
      }
      if (view === "annual") {
        return ev.startAt.slice(0, 4) === selectedMonth.slice(0, 4);
      }
      if (view === "weekly") {
        const now = Date.now();
        const t = new Date(ev.startAt).getTime();
        return t >= now - 86400000 && t <= now + 7 * 86400000;
      }
      return true;
    });
  }, [initialEvents, typeFilter, view, selectedMonth]);

  const monthDays = useMemo(() => {
    const [yStr, mStr] = selectedMonth.split("-");
    const year = Number(yStr) || 2026;
    const month = (Number(mStr) || 1) - 1;
    const first = new Date(year, month, 1);
    const totalDays = new Date(year, month + 1, 0).getDate();
    const startPad = first.getDay();
    const cells: Array<{ day: number | null; dateStr: string }> = [];
    for (let i = 0; i < startPad; i++) cells.push({ day: null, dateStr: "" });
    for (let d = 1; d <= totalDays; d++) {
      cells.push({
        day: d,
        dateStr: `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      });
    }
    return cells;
  }, [selectedMonth]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-warmgrey-border mb-6">
        <div className="flex flex-wrap items-center gap-2">
          {(["list", "monthly", "weekly", "annual"] as ViewMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setView(mode)}
              className={`px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider border ${
                view === mode
                  ? "bg-burgundy text-white border-burgundy"
                  : "bg-white text-charcoal border-warmgrey-border hover:border-burgundy"
              }`}
            >
              {mode}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {view === "monthly" && (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Select month"
              className="border border-warmgrey-border bg-white px-3 py-1.5 text-sm"
            />
          )}

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by event category"
            className="border border-warmgrey-border bg-white px-3 py-1.5 text-sm"
          >
            <option value="all">All Categories</option>
            {types.map((t) => (
              <option key={t} value={t}>
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </option>
            ))}
          </select>

          <a
            href="/api/calendar/ics"
            className="inline-flex items-center gap-1.5 border border-burgundy text-burgundy px-3 py-1.5 text-xs font-semibold hover:bg-burgundy-muted"
          >
            <Download className="w-3.5 h-3.5" />
            Export ICS
          </a>
        </div>
      </div>

      {view === "monthly" ? (
        <div className="grid grid-cols-7 border-t border-l border-warmgrey-border bg-white">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <div
              key={d}
              className="p-2 text-xs font-semibold uppercase tracking-wider text-warmgrey bg-ivory border-r border-b border-warmgrey-border"
            >
              {d}
            </div>
          ))}
          {monthDays.map((cell, idx) => {
            const dayEvents = cell.dateStr
              ? filtered.filter((e) => e.startAt.slice(0, 10) === cell.dateStr)
              : [];
            return (
              <div
                key={idx}
                className="min-h-24 p-2 border-r border-b border-warmgrey-border text-xs"
              >
                {cell.day && (
                  <>
                    <div className="font-semibold text-charcoal mb-1">{cell.day}</div>
                    <div className="space-y-1">
                      {dayEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className="bg-burgundy-muted border-l-2 border-burgundy px-1.5 py-0.5 text-[11px] text-burgundy font-medium truncate"
                          title={ev.title}
                        >
                          {ev.title}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-10 text-center border border-warmgrey-border bg-white text-sm text-warmgrey">
          <CalendarIcon className="w-5 h-5 mx-auto mb-2 text-warmgrey-light" />
          No events found for the selected view and filter.
        </div>
      ) : (
        <table className="editorial-table bg-white border border-warmgrey-border">
          <thead>
            <tr>
              <th>Date & Time (IST)</th>
              <th>Event</th>
              <th>Type</th>
              <th>Venue</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((ev) => (
              <tr key={ev.id}>
                <td className="whitespace-nowrap text-sm">
                  {new Intl.DateTimeFormat("en-GB", {
                    timeZone: "Asia/Kolkata",
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: true,
                  }).format(new Date(ev.startAt))}
                </td>
                <td>
                  <div className="font-medium text-charcoal">
                    {ev.title}
                    {ev.isCancelled && (
                      <span className="ml-2 text-xs text-burgundy font-semibold">[Cancelled]</span>
                    )}
                  </div>
                  {ev.description && (
                    <div className="text-xs text-warmgrey mt-0.5">{ev.description}</div>
                  )}
                </td>
                <td className="capitalize text-sm">{ev.eventType}</td>
                <td className="text-sm text-warmgrey">{ev.venue}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
