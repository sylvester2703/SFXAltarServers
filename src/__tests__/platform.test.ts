import { describe, expect, it } from "vitest";
import { calculateAttendanceSummary, countConsecutiveAbsences } from "@/lib/attendance";
import { detectScheduleConflicts, recommendFairAssignments } from "@/lib/scheduling";
import {
  decryptAccountPassword,
  encryptAccountPassword,
  generateTotpSecret,
  hashPassword,
  stripImageMetadata,
  verifyPassword,
  verifyTotpCode,
} from "@/lib/security";
import { canAccessServerRecord, hasPermission } from "@/lib/rbac";
import { getNextServerCode, nextUniqueServerEmail } from "@/lib/server-code";
import { formatApiError, formatZodError } from "@/lib/errors";
import { z } from "zod";

describe("Attendance Calculations", () => {
  it("prevents division by zero when there are no eligible sessions", () => {
    const res = calculateAttendanceSummary([
      { status: "not_assigned" },
      { status: "approved_leave" },
    ]);
    expect(res.eligibleSessions).toBe(0);
    expect(res.percentage).toBeNull();
  });

  it("applies lateCountsAsPresent and excludeApprovedLeave rules accurately", () => {
    const records = [
      { status: "present" },
      { status: "late" },
      { status: "absent" },
      { status: "approved_leave" },
    ];
    const withLate = calculateAttendanceSummary(records, {
      lateCountsAsPresent: true,
      excludeApprovedLeave: true,
    });
    expect(withLate.eligibleSessions).toBe(3);
    expect(withLate.attendedCount).toBe(2);
    expect(withLate.percentage).toBe(66.7);

    const withoutLate = calculateAttendanceSummary(records, {
      lateCountsAsPresent: false,
      excludeApprovedLeave: false,
    });
    expect(withoutLate.eligibleSessions).toBe(4);
    expect(withoutLate.attendedCount).toBe(1);
    expect(withoutLate.percentage).toBe(25);
  });

  it("counts consecutive absences correctly", () => {
    const streak = countConsecutiveAbsences([
      { status: "absent" },
      { status: "approved_leave" },
      { status: "absent" },
      { status: "present" },
      { status: "absent" },
    ]);
    expect(streak).toBe(2);
  });
});

describe("Scheduling Conflict Detection & Fair Opportunity", () => {
  it("allows multiple duties in the same Mass while detecting approved leave, overlapping Mass, and missing roles", () => {
    const conflicts = detectScheduleConflicts({
      serviceDate: "2026-12-27",
      massTime: "08:00",
      assignments: [
        {
          altarServerId: "s1",
          serverName: "Server One",
          serverStatus: "active",
          serverSeniority: "probation",
          dutyRoleName: "Cross Bearer",
          roleMinSeniority: "probation",
        },
        {
          altarServerId: "s1",
          serverName: "Server One",
          serverStatus: "active",
          serverSeniority: "probation",
          dutyRoleName: "Sprinkler Bearer",
          roleMinSeniority: "probation",
        },
      ],
      sameDayOtherAssignments: [
        { altarServerId: "s1", massTime: "08:30", serviceTitle: "Evening Mass" },
      ],
      approvedLeaveServerIds: new Set(["s1"]),
      unavailableServerIds: new Set(),
      requiredRoleNames: ["Main 1"],
    });

    const codes = conflicts.map((c) => c.code);
    expect(codes).not.toContain("DOUBLE_BOOKED");
    expect(codes).toContain("APPROVED_LEAVE");
    expect(codes).toContain("OVERLAPPING_MASS");
    expect(codes).toContain("MISSING_REQUIRED_ROLE");
  });

  it("ranks eligible candidates with transparent reasons", () => {
    const recs = recommendFairAssignments({
      roleMinSeniority: "junior",
      candidates: [
        {
          id: "a",
          fullName: "Busy Server",
          serverCode: "SFX-AS-001",
          status: "active",
          seniorityLevel: "senior",
          attendancePercentage: 90,
          recentAssignmentCount: 5,
          isOnApprovedLeave: false,
          isMarkedUnavailable: false,
          alreadyAssignedInService: false,
          hasOverlappingMass: false,
        },
        {
          id: "b",
          fullName: "Fresh Server",
          serverCode: "SFX-AS-002",
          status: "active",
          seniorityLevel: "junior",
          attendancePercentage: 95,
          recentAssignmentCount: 0,
          isOnApprovedLeave: false,
          isMarkedUnavailable: false,
          alreadyAssignedInService: false,
          hasOverlappingMass: false,
        },
      ],
    });
    expect(recs[0]?.altarServerId).toBe("b");
    expect(recs[0]?.reasons.length).toBeGreaterThan(2);
  });
});

describe("Security, RBAC & Safeguarding", () => {
  it("hashes and verifies passwords with scrypt", () => {
    const hash = hashPassword("ParishTest@2026");
    expect(verifyPassword("ParishTest@2026", hash)).toBe(true);
    expect(verifyPassword("WrongPass", hash)).toBe(false);
  });

  it("strips JPEG APP1 EXIF/GPS segment", () => {
    const fakeJpeg = Buffer.concat([
      Buffer.from([0xff, 0xd8]), // SOI
      Buffer.from([0xff, 0xe1, 0x00, 0x08, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00]), // APP1 EXIF
      Buffer.from([0xff, 0xda, 0x00, 0x02, 0x00]), // SOS
    ]);
    const { cleaned, stripped } = stripImageMetadata(fakeJpeg, "image/jpeg");
    expect(stripped).toBe(true);
    expect(cleaned.includes(Buffer.from("Exif"))).toBe(false);
  });

  it("enforces parent-child isolation and role permissions", () => {
    expect(hasPermission(["parent"], "attendance:mark")).toBe(false);
    expect(hasPermission(["animator"], "attendance:mark")).toBe(true);

    expect(
      canAccessServerRecord({
        viewerRoles: ["parent"],
        linkedChildServerIds: ["child-1"],
        targetServerId: "child-1",
      })
    ).toBe(true);

    expect(
      canAccessServerRecord({
        viewerRoles: ["parent"],
        linkedChildServerIds: ["child-1"],
        targetServerId: "other-child-2",
      })
    ).toBe(false);
  });

  it("generates valid base32 TOTP secret", () => {
    const secret = generateTotpSecret();
    expect(secret.length).toBeGreaterThanOrEqual(16);
    expect(verifyTotpCode(secret, "000000")).toBeTypeOf("boolean");
  });

  it("generates unique server codes even after deletions and unique emails for same name/surname", () => {
    // Gap after deletion of SFX-AS-001 and SFX-AS-002 when SFX-AS-003 still exists
    expect(getNextServerCode(["SFX-AS-001", "SFX-AS-003"])).toBe("SFX-AS-004");
    expect(getNextServerCode([])).toBe("SFX-AS-001");

    const taken = new Set(["john_doe@sfxaltarservers.com", "john_doe2@sfxaltarservers.com"]);
    expect(nextUniqueServerEmail("john_doe@sfxaltarservers.com", taken)).toBe(
      "john_doe3@sfxaltarservers.com"
    );
  });

  it("explains missing fields and database errors clearly", () => {
    const schema = z.object({ fullName: z.string().min(2), email: z.string().email() });
    const parsed = schema.safeParse({ email: "not-an-email" });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const msg = formatZodError(parsed.error);
      expect(msg).toContain("Full Name");
      expect(msg).toContain("Email Address");
    }

    const dbErr = formatApiError({ code: "23505", message: "duplicate key value violates unique constraint" });
    expect(dbErr.status).toBe(409);
    expect(dbErr.message).not.toContain("violates unique constraint");

    const cipher = encryptAccountPassword("SFX@1234");
    expect(decryptAccountPassword(cipher)).toBe("SFX@1234");
  });
});
