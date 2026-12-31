import { asc, desc, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import {
  altarServerProfiles,
  dutyAssignments,
  dutyRoles,
  massServices,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { hasAnyRole } from "@/lib/rbac";
import { formatDateIST, formatTime12h } from "@/lib/timezone";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  await ensureDatabaseReady();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasAnyRole(user.roles, ["super_admin", "animator", "parish_priest"])) {
    return NextResponse.json(
      { error: "Only Animators, Admin, or Parish Priest can download duty rosters." },
      { status: 403 }
    );
  }

  const url = new URL(req.url);
  const serviceId = url.searchParams.get("serviceId")?.trim();
  const db = await getDb();

  const services = serviceId
    ? await db.select().from(massServices).where(eq(massServices.id, serviceId))
    : await db
        .select()
        .from(massServices)
        .orderBy(desc(massServices.serviceDate), asc(massServices.massTime));

  const serviceIds = services.map((s) => s.id);
  const rows =
    serviceIds.length > 0
      ? await db
          .select({
            massServiceId: dutyAssignments.massServiceId,
            serverName: altarServerProfiles.fullName,
            roleName: dutyRoles.name,
            displayOrder: dutyRoles.displayOrder,
          })
          .from(dutyAssignments)
          .innerJoin(altarServerProfiles, eq(dutyAssignments.altarServerId, altarServerProfiles.id))
          .innerJoin(dutyRoles, eq(dutyAssignments.dutyRoleId, dutyRoles.id))
          .where(inArray(dutyAssignments.massServiceId, serviceIds))
          .orderBy(asc(dutyRoles.displayOrder), asc(altarServerProfiles.fullName))
      : [];

  const dutiesByService = new Map<string, string[]>();
  for (const r of rows) {
    const list = dutiesByService.get(r.massServiceId) ?? [];
    list.push(`${r.roleName}: ${r.serverName}`);
    dutiesByService.set(r.massServiceId, list);
  }

  const doc = new jsPDF({ orientation: "landscape" });
  doc.setFontSize(14);
  doc.setTextColor(100, 30, 41);
  doc.text("St. Francis Xavier's Church, Chinchwad — SFX ALTAR SERVERS", 14, 15);
  doc.setFontSize(10);
  doc.setTextColor(60, 60, 60);
  doc.text("Confidential Mass Duty Roster (For Animators, Admin & Parish Priest)", 14, 21);

  autoTable(doc, {
    startY: 27,
    head: [["Date", "Mass & Time", "Reporting", "Venue", "Status", "Assigned Duties & Altar Servers"]],
    body: services.map((s) => [
      formatDateIST(s.serviceDate),
      `${s.title} (${formatTime12h(s.massTime)})`,
      formatTime12h(s.reportingTime),
      s.venue,
      s.status.toUpperCase(),
      (dutiesByService.get(s.id) ?? []).join("\n") || "No duties assigned yet",
    ]),
    styles: { fontSize: 8.5, cellPadding: 3 },
    headStyles: { fillColor: [100, 30, 41] },
    columnStyles: { 5: { cellWidth: 115 } },
  });

  const pdfBuffer = doc.output("arraybuffer");
  return new NextResponse(Buffer.from(pdfBuffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="sfx-mass-roster-with-duties.pdf"',
      "Cache-Control": "no-store",
    },
  });
}
