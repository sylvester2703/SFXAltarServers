import { asc, eq, gte, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import {
  altarServerProfiles,
  dutyAssignments,
  massServices,
} from "@/db/schema";
import { formatDateIST, formatTime12h, todayISODateIST } from "@/lib/timezone";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureDatabaseReady();
  const db = await getDb();
  const today = todayISODateIST();

  const services = await db
    .select()
    .from(massServices)
    .where(gte(massServices.serviceDate, today))
    .orderBy(asc(massServices.serviceDate), asc(massServices.massTime));

  const published = services.filter((s) => s.status === "published");
  const serviceIds = published.map((s) => s.id);

  // Public schedule PDF: ONLY Altar Server names (NO duty roles exposed)
  const rosterRows =
    serviceIds.length > 0
      ? await db
          .select({
            massServiceId: dutyAssignments.massServiceId,
            serverName: altarServerProfiles.fullName,
          })
          .from(dutyAssignments)
          .innerJoin(altarServerProfiles, eq(dutyAssignments.altarServerId, altarServerProfiles.id))
          .where(inArray(dutyAssignments.massServiceId, serviceIds))
          .orderBy(asc(altarServerProfiles.fullName))
      : [];

  const serversByService = new Map<string, string[]>();
  for (const r of rosterRows) {
    const list = serversByService.get(r.massServiceId) ?? [];
    if (!list.includes(r.serverName)) list.push(r.serverName);
    serversByService.set(r.massServiceId, list);
  }

  const doc = new jsPDF({ orientation: "portrait" });
  doc.setFontSize(14);
  doc.setTextColor(100, 30, 41);
  doc.text("St. Francis Xavier's Church, Chinchwad — SFX ALTAR SERVERS", 14, 15);
  doc.setFontSize(10);
  doc.setTextColor(60, 60, 60);
  doc.text("Altar Servers Serving Schedule (Parents & Altar Servers Copy)", 14, 21);

  autoTable(doc, {
    startY: 27,
    head: [["Date", "Mass & Time", "Reporting Time", "Altar Servers Serving"]],
    body:
      published.length > 0
        ? published.map((s) => [
            formatDateIST(s.serviceDate),
            `${s.title} (${formatTime12h(s.massTime)})`,
            formatTime12h(s.reportingTime),
            (serversByService.get(s.id) ?? []).join(", ") || "To be assigned",
          ])
        : [["—", "No upcoming published Masses", "—", "—"]],
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: [100, 30, 41] },
  });

  const pdfBuffer = doc.output("arraybuffer");
  return new NextResponse(Buffer.from(pdfBuffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="sfx-altar-servers-schedule.pdf"',
      "Cache-Control": "no-store",
    },
  });
}
