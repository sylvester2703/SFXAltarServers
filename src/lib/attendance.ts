export type AttendanceStatus =
  | "present"
  | "absent"
  | "late"
  | "excused"
  | "approved_leave"
  | "not_assigned"
  | "pending_verification";

export interface AttendanceCalculationRules {
  lateCountsAsPresent: boolean;
  excludeApprovedLeave: boolean;
}

export interface AttendanceSummary {
  totalSessions: number;
  eligibleSessions: number;
  attendedCount: number;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  excusedCount: number;
  approvedLeaveCount: number;
  pendingCount: number;
  percentage: number | null; // null when eligibleSessions === 0 (prevents division by zero)
}

export function calculateAttendanceSummary(
  records: Array<{ status: string }>,
  rules: AttendanceCalculationRules = {
    lateCountsAsPresent: true,
    excludeApprovedLeave: true,
  }
): AttendanceSummary {
  let presentCount = 0;
  let lateCount = 0;
  let absentCount = 0;
  let excusedCount = 0;
  let approvedLeaveCount = 0;
  let pendingCount = 0;
  let eligibleSessions = 0;
  let attendedCount = 0;

  for (const rec of records) {
    switch (rec.status) {
      case "present":
        presentCount++;
        eligibleSessions++;
        attendedCount++;
        break;
      case "late":
        lateCount++;
        eligibleSessions++;
        if (rules.lateCountsAsPresent) {
          attendedCount++;
        }
        break;
      case "absent":
        absentCount++;
        eligibleSessions++;
        break;
      case "excused":
        excusedCount++;
        break;
      case "approved_leave":
        approvedLeaveCount++;
        if (!rules.excludeApprovedLeave) {
          eligibleSessions++;
        }
        break;
      case "pending_verification":
        pendingCount++;
        break;
      case "not_assigned":
      default:
        break;
    }
  }

  const percentage =
    eligibleSessions > 0 ? Math.round((attendedCount / eligibleSessions) * 1000) / 10 : null;

  return {
    totalSessions: records.length,
    eligibleSessions,
    attendedCount,
    presentCount,
    lateCount,
    absentCount,
    excusedCount,
    approvedLeaveCount,
    pendingCount,
    percentage,
  };
}

export function countConsecutiveAbsences(
  recordsOrderedNewestFirst: Array<{ status: string }>
): number {
  let streak = 0;
  for (const rec of recordsOrderedNewestFirst) {
    if (rec.status === "absent") {
      streak++;
    } else if (rec.status === "not_assigned" || rec.status === "approved_leave" || rec.status === "excused") {
      continue;
    } else {
      break;
    }
  }
  return streak;
}
