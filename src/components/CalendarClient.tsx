"use client";

import { useMemo, useState } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Download, FileText } from "lucide-react";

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
  vestmentColor?: string;
  readings?: string;
}

function getVestmentDotClass(color?: string): string {
  if (!color) return "bg-warmgrey-light";
  const c = color.toLowerCase();
  if (c.includes("green")) return "bg-emerald-700";
  if (c.includes("red")) return "bg-red-800";
  if (c.includes("rose")) return "bg-pink-700";
  if (c.includes("purple")) return "bg-purple-800";
  if (c.includes("white")) return "bg-white border border-charcoal-light";
  return "bg-warmgrey-light";
}

function getVestmentBorderClass(color?: string): string {
  if (!color) return "border-l-burgundy";
  const c = color.toLowerCase();
  if (c.includes("green")) return "border-l-emerald-700";
  if (c.includes("red")) return "border-l-red-800";
  if (c.includes("rose")) return "border-l-pink-700";
  if (c.includes("purple")) return "border-l-purple-800";
  if (c.includes("white")) return "border-l-charcoal-light";
  return "border-l-burgundy";
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

type ViewMode = "monthly" | "list" | "weekly" | "annual";

export function CalendarClient({ initialEvents }: { initialEvents: CalendarEventItem[] }) {
  const [view, setView] = useState<ViewMode>("monthly");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });

  function shiftMonth(delta: number) {
    const [yStr, mStr] = selectedMonth.split("-");
    const d = new Date(Number(yStr) || 2026, (Number(mStr) || 1) - 1 + delta, 1);
    setSelectedMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }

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
          {(["monthly", "list", "weekly", "annual"] as ViewMode[]).map((mode) => (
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
            <div className="inline-flex items-center border border-warmgrey-border bg-white">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                title="Previous month"
                className="p-1.5 hover:bg-ivory border-r border-warmgrey-border text-charcoal"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                aria-label="Select month"
                className="px-2.5 py-1 text-sm bg-transparent focus:outline-none"
              />
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                title="Next month"
                className="p-1.5 hover:bg-ivory border-l border-warmgrey-border text-charcoal"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="border border-warmgrey-border bg-ivory px-2.5 py-1 font-semibold text-burgundy">
              Sundays: Cycle B
            </span>
            <span className="border border-warmgrey-border bg-ivory px-2.5 py-1 font-semibold text-charcoal">
              Weekdays: Year I
            </span>
          </div>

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
            href="/docs/CCBI_Ordo_2027.pdf"
            download="CCBI_Ordo_2027.pdf"
            className="inline-flex items-center gap-1.5 bg-burgundy text-white px-3 py-1.5 text-xs font-semibold hover:bg-burgundy-light"
          >
            <FileText className="w-3.5 h-3.5" />
            Download Ordo 2027 (PDF)
          </a>

          <a
            href="/api/calendar/ics"
            className="inline-flex items-center gap-1.5 border border-burgundy text-burgundy px-3 py-1.5 text-xs font-semibold hover:bg-burgundy-muted"
          >
            <Download className="w-3.5 h-3.5" />
            Export ICS
          </a>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-warmgrey mb-6 pb-3 border-b border-warmgrey-border">
        <span className="font-semibold uppercase tracking-wider text-charcoal">
          Vestment Key:
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-700 inline-block" />
          Green (Ordinary Time)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-white border border-charcoal-light inline-block" />
          White (Feasts &amp; Solemnities)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-red-800 inline-block" />
          Red (Martyrs &amp; Holy Spirit)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-purple-800 inline-block" />
          Purple (Advent &amp; Lent)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-pink-700 inline-block" />
          Rose (Gaudete / Laetare)
        </span>
      </div>

      {view === "monthly" ? (
        <div className="grid grid-cols-1 md:grid-cols-7 border-t border-l border-warmgrey-border bg-white">
          {WEEKDAYS.map((d) => (
            <div
              key={d}
              className="hidden md:block p-2 text-xs font-semibold uppercase tracking-wider text-warmgrey bg-ivory border-r border-b border-warmgrey-border"
            >
              {d}
            </div>
          ))}
          {monthDays.map((cell, idx) => {
            const dayEvents = cell.dateStr
              ? filtered.filter((e) => e.startAt.slice(0, 10) === cell.dateStr)
              : [];
            const weekdayName = WEEKDAYS[idx % 7];
            return (
              <div
                key={idx}
                className={`${
                  cell.day ? "min-h-28 p-2.5" : "hidden md:block min-h-28 p-2 bg-ivory/40"
                } border-r border-b border-warmgrey-border text-xs`}
              >
                {cell.day && (
                  <>
                    <div className="flex items-center justify-between font-semibold text-charcoal mb-1.5 pb-1 border-b border-warmgrey-border/60">
                      <span>{cell.day}</span>
                      <span className="md:hidden text-[11px] font-normal uppercase tracking-wider text-warmgrey">
                        {weekdayName}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {dayEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className={`bg-ivory/70 border-l-2 ${getVestmentBorderClass(
                            ev.vestmentColor
                          )} px-2 py-1.5 space-y-1`}
                        >
                          <div className="font-semibold text-charcoal text-[11px] leading-snug">
                            {ev.title}
                            {ev.isCancelled && (
                              <span className="ml-1 text-[10px] text-burgundy">[Cancelled]</span>
                            )}
                          </div>
                          {ev.vestmentColor && (
                            <div className="inline-flex items-center gap-1 text-[10px] font-medium text-charcoal-light">
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 inline-block ${getVestmentDotClass(
                                  ev.vestmentColor
                                )}`}
                              />
                              <span>Vestment: {ev.vestmentColor}</span>
                            </div>
                          )}
                          {ev.readings ? (
                            <div className="text-[10px] leading-snug text-warmgrey">
                              <span className="font-semibold text-charcoal-light">Readings:</span>{" "}
                              {ev.readings}
                            </div>
                          ) : (
                            ev.description && (
                              <div className="text-[10px] leading-snug text-warmgrey">
                                {ev.description}
                              </div>
                            )
                          )}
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
              <th>Date (IST)</th>
              <th>Event &amp; Readings</th>
              <th>Vestment</th>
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
                  }).format(new Date(ev.startAt))}
                </td>
                <td>
                  <div className="font-medium text-charcoal">
                    {ev.title}
                    {ev.isCancelled && (
                      <span className="ml-2 text-xs text-burgundy font-semibold">[Cancelled]</span>
                    )}
                  </div>
                  {ev.readings ? (
                    <div className="text-xs text-warmgrey mt-0.5">
                      <span className="font-semibold text-charcoal-light">Readings:</span>{" "}
                      {ev.readings}
                    </div>
                  ) : (
                    ev.description && (
                      <div className="text-xs text-warmgrey mt-0.5">{ev.description}</div>
                    )
                  )}
                </td>
                <td className="whitespace-nowrap text-xs text-charcoal">
                  {ev.vestmentColor ? (
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <span
                        className={`w-2.5 h-2.5 rounded-full inline-block ${getVestmentDotClass(
                          ev.vestmentColor
                        )}`}
                      />
                      {ev.vestmentColor}
                    </span>
                  ) : (
                    <span className="text-warmgrey-light">—</span>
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
