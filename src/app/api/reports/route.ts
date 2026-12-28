import { asc, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import {
  altarServerProfiles,
  attendanceRecords,
  attendanceSessions,
  dutyAssignments,
  leaveRequests,
  registrationApplications,
  websiteSettings,
} from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { calculateAttendanceSummary, countConsecutiveAbsences } from "@/lib/attendance";
import { logAuditEvent } from "@/lib/audit";

export async function GET(req: Request) {
  try {
    await ensureDatabaseReady();
    const actor = await requirePermission("reports:generate");
    const url = new URL(req.url);
    const format = url.searchParams.get("format") ?? "json"; // json | csv | xlsx | pdf
    const startDate = url.searchParams.get("startDate") ?? "2000-01-01";
    const endDate = url.searchParams.get("endDate") ?? "2099-12-31";

    const db = await getDb();
    const [settings] = await db.select().from(websiteSettings).where(eq(websiteSettings.id, 1)).limit(1);
    const rules = {
      lateCountsAsPresent: settings?.attendanceLateCountsPresent ?? true,
      excludeApprovedLeave: settings?.attendanceExcludeLeave ?? true,
    };

    const [servers, sessions, records, assignments, leaves, registrations] = await Promise.all([
      db.select().from(altarServerProfiles).orderBy(asc(altarServerProfiles.serverCode)),
      db.select().from(attendanceSessions).orderBy(desc(attendanceSessions.sessionDate)),
      db.select().from(attendanceRecords),
      db.select().from(dutyAssignments),
      db.select().from(leaveRequests),
      db.select().from(registrationApplications),
    ]);

    const filteredSessionIds = new Set(
      sessions
        .filter((s) => s.sessionDate >= startDate && s.sessionDate <= endDate)
        .map((s) => s.id)
    );
    const sessionDateMap = new Map(sessions.map((s) => [s.id, s.sessionDate]));

    const serverReportRows = servers
      .filter((s) => s.status !== "archived")
      .map((s) => {
        const sRecords = records
          .filter((r) => r.altarServerId === s.id && filteredSessionIds.has(r.sessionId))
          .sort((a, b) =>
            (sessionDateMap.get(b.sessionId) ?? "").localeCompare(
              sessionDateMap.get(a.sessionId) ?? ""
            )
          );
        const summary = calculateAttendanceSummary(sRecords, rules);
        const consecutiveAbsences = countConsecutiveAbsences(sRecords);
        const dutyCount = assignments.filter((a) => a.altarServerId === s.id).length;
        return {
          serverCode: s.serverCode,
          fullName: s.fullName,
          status: s.status,
          seniorityLevel: s.seniorityLevel,
          eligibleSessions: summary.eligibleSessions,
          attendedCount: summary.attendedCount,
          absentCount: summary.absentCount,
          percentage: summary.percentage,
          consecutiveAbsences,
          dutyCount,
        };
      });

    const overview = {
      generatedAt: new Date().toISOString(),
      parishName: settings?.parishName ?? "St. Francis Xavier Church, Chinchwad",
      filters: { startDate, endDate },
      rules,
      totalActiveServers: servers.filter((s) => s.status === "active").length,
      totalRegistrations: registrations.length,
      pendingLeaves: leaves.filter((l) => l.status === "pending").length,
      totalSessionsInRange: filteredSessionIds.size,
    };

    if (format === "csv") {
      await logAuditEvent({
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: "report.exported_csv",
        entityType: "report",
      });
      const header = [
        "Server ID",
        "Name",
        "Status",
        "Eligible Sessions",
        "Attended",
        "Absent",
        "Attendance %",
        "Consecutive Absences",
        "Assigned Duties",
      ];
      const csvLines = [
        `# ${overview.parishName} — Attendance & Duty Report`,
        `# Generated: ${overview.generatedAt} | Range: ${startDate} to ${endDate}`,
        header.join(","),
        ...serverReportRows.map((r) =>
          [
            r.serverCode,
            `"${r.fullName.replace(/"/g, '""')}"`,
            r.status,
            r.eligibleSessions,
            r.attendedCount,
            r.absentCount,
            r.percentage !== null ? `${r.percentage}%` : "N/A",
            r.consecutiveAbsences,
            r.dutyCount,
          ].join(",")
        ),
      ];
      return new NextResponse(csvLines.join("\n"), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="sfx-altar-servers-attendance-report.csv"',
        },
      });
    }

    if (format === "xlsx") {
      await logAuditEvent({
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: "report.exported_xlsx",
        entityType: "report",
      });
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Attendance & Duties");
      ws.addRow([overview.parishName, "SFX ALTAR SERVERS Report"]);
      ws.addRow([`Generated: ${overview.generatedAt}`, `Range: ${startDate} to ${endDate}`]);
      ws.addRow([]);
      ws.addRow([
        "Server ID",
        "Full Name",
        "Status",
        "Seniority",
        "Eligible Sessions",
        "Attended",
        "Absent",
        "Attendance %",
        "Assigned Duties",
      ]);
      for (const r of serverReportRows) {
        ws.addRow([
          r.serverCode,
          r.fullName,
          r.status,
          r.seniorityLevel,
          r.eligibleSessions,
          r.attendedCount,
          r.absentCount,
          r.percentage !== null ? `${r.percentage}%` : "N/A",
          r.dutyCount,
        ]);
      }
      const buffer = await wb.xlsx.writeBuffer();
      return new NextResponse(buffer as ArrayBuffer, {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": 'attachment; filename="sfx-altar-servers-attendance-report.xlsx"',
        },
      });
    }

    if (format === "pdf") {
      await logAuditEvent({
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: "report.exported_pdf",
        entityType: "report",
      });
      const doc = new jsPDF();
      doc.setFontSize(15);
      doc.text(overview.parishName, 14, 18);
      doc.setFontSize(11);
      doc.text("SFX ALTAR SERVERS — Attendance & Duty Distribution Report", 14, 25);
      doc.setFontSize(9);
      doc.text(`Generated: ${overview.generatedAt} | Period: ${startDate} to ${endDate}`, 14, 31);
      doc.text(
        `Rules: Late counts as present = ${rules.lateCountsAsPresent ? "Yes" : "No"}, Exclude approved leave = ${rules.excludeApprovedLeave ? "Yes" : "No"}`,
        14,
        36
      );

      autoTable(doc, {
        startY: 42,
        head: [["ID", "Name", "Eligible", "Attended", "Absent", "Rate", "Duties"]],
        body: serverReportRows.map((r) => [
          r.serverCode,
          r.fullName,
          String(r.eligibleSessions),
          String(r.attendedCount),
          String(r.absentCount),
          r.percentage !== null ? `${r.percentage}%` : "N/A",
          String(r.dutyCount),
        ]),
      });

      const pdfBuffer = doc.output("arraybuffer");
      return new NextResponse(pdfBuffer, {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": 'attachment; filename="sfx-altar-servers-attendance-report.pdf"',
        },
      });
    }

    return NextResponse.json({ overview, rows: serverReportRows });
  } catch (err) {
    const status = (err as { status?: number }).status ?? 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}
