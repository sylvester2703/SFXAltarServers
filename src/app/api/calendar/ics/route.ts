import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import { events } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getRomanCatholicSaintFeasts } from "@/lib/roman-catholic-feasts";
import { getCcbiOrdoCalendarEvents } from "@/lib/ccbi-ordo-2027";
import { currentYearIST } from "@/lib/timezone";

function toIcsDate(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeIcsText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

export async function GET() {
  await ensureDatabaseReady();
  const db = await getDb();
  const user = await getCurrentUser();

  const rows = user
    ? await db.select().from(events).orderBy(asc(events.startAt))
    : await db.select().from(events).where(eq(events.isPublic, true)).orderBy(asc(events.startAt));

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//St Francis Xavier Church Chinchwad//SFX ALTAR SERVERS//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:SFX ALTAR SERVERS",
    "X-WR-TIMEZONE:Asia/Kolkata",
  ];

  const year = currentYearIST();
  const ordoEvents = getCcbiOrdoCalendarEvents();
  const ordoDateSet = new Set(ordoEvents.map((e) => e.startAt.slice(0, 10)));
  const saintFeasts = getRomanCatholicSaintFeasts([year, year + 1]).filter(
    (sf) => !ordoDateSet.has(sf.startAt.slice(0, 10))
  );
  const allEvents = [
    ...rows
      .filter(
        (ev) =>
          ev.title !== "Sunday Holy Mass — Morning Service" &&
          !(ev.description ?? "").includes("sample schedule — edit via portal")
      )
      .map((ev) => ({
        id: ev.id,
        title: ev.title,
        venue: ev.venue,
        description: ev.description,
        startAt: ev.startAt,
        endAt: ev.endAt,
        isCancelled: ev.isCancelled,
      })),
    ...ordoEvents.map((oe) => ({
      id: oe.id,
      title: oe.title,
      venue: oe.venue,
      description: oe.description,
      startAt: new Date(oe.startAt),
      endAt: null,
      isCancelled: false,
    })),
    ...saintFeasts.map((sf) => ({
      id: sf.id,
      title: sf.title,
      venue: sf.venue,
      description: sf.description,
      startAt: new Date(sf.startAt),
      endAt: null,
      isCancelled: false,
    })),
  ];

  for (const ev of allEvents) {
    if (ev.isCancelled) continue;
    const start = new Date(ev.startAt);
    const end = ev.endAt ? new Date(ev.endAt) : new Date(start.getTime() + 60 * 60 * 1000);
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${ev.id}@sfxchinchwad.org`);
    lines.push(`DTSTAMP:${toIcsDate(new Date())}`);
    lines.push(`DTSTART:${toIcsDate(start)}`);
    lines.push(`DTEND:${toIcsDate(end)}`);
    lines.push(`SUMMARY:${escapeIcsText(ev.title)}`);
    lines.push(`LOCATION:${escapeIcsText(ev.venue)}`);
    if (ev.description) {
      lines.push(`DESCRIPTION:${escapeIcsText(ev.description)}`);
    }
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");

  return new NextResponse(lines.join("\r\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="sfx-altar-servers-calendar.ics"',
    },
  });
}
