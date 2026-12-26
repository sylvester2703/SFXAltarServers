export type SeniorityLevel = "probation" | "junior" | "senior" | "master_of_ceremonies";

const SENIORITY_RANK: Record<SeniorityLevel, number> = {
  probation: 1,
  junior: 2,
  senior: 3,
  master_of_ceremonies: 4,
};

export interface ConflictWarning {
  severity: "error" | "warning";
  code:
    | "DOUBLE_BOOKED"
    | "OVERLAPPING_MASS"
    | "APPROVED_LEAVE"
    | "UNAVAILABLE"
    | "INACTIVE_SERVER"
    | "INSUFFICIENT_SENIORITY"
    | "MISSING_REQUIRED_ROLE";
  message: string;
  altarServerId?: string;
}

export interface ServerCandidate {
  id: string;
  fullName: string;
  serverCode: string;
  status: string;
  seniorityLevel: SeniorityLevel;
  attendancePercentage: number | null;
  recentAssignmentCount: number;
  isOnApprovedLeave: boolean;
  isMarkedUnavailable: boolean;
  alreadyAssignedInService: boolean;
  hasOverlappingMass: boolean;
}

export interface FairRecommendation {
  altarServerId: string;
  fullName: string;
  serverCode: string;
  score: number;
  reasons: string[];
  hasBlockingConflict: boolean;
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function detectScheduleConflicts(params: {
  serviceDate: string;
  massTime: string;
  assignments: Array<{
    altarServerId: string;
    serverName: string;
    serverStatus: string;
    serverSeniority: SeniorityLevel;
    dutyRoleName: string;
    roleMinSeniority: SeniorityLevel;
  }>;
  sameDayOtherAssignments: Array<{
    altarServerId: string;
    massTime: string;
    serviceTitle: string;
  }>;
  approvedLeaveServerIds: Set<string>;
  unavailableServerIds: Set<string>;
  requiredRoleNames?: string[];
}): ConflictWarning[] {
  const warnings: ConflictWarning[] = [];
  const seenServersInService = new Set<string>();
  const assignedRoles = new Set<string>();
  const targetMins = parseMinutes(params.massTime);

  for (const a of params.assignments) {
    assignedRoles.add(a.dutyRoleName);

    if (seenServersInService.has(a.altarServerId)) {
      warnings.push({
        severity: "error",
        code: "DOUBLE_BOOKED",
        altarServerId: a.altarServerId,
        message: `${a.serverName} is assigned more than once in this Mass service.`,
      });
    }
    seenServersInService.add(a.altarServerId);

    if (a.serverStatus !== "active" && a.serverStatus !== "under_training") {
      warnings.push({
        severity: "error",
        code: "INACTIVE_SERVER",
        altarServerId: a.altarServerId,
        message: `${a.serverName} currently has status "${a.serverStatus}" and is not active.`,
      });
    }

    if (params.approvedLeaveServerIds.has(a.altarServerId)) {
      warnings.push({
        severity: "error",
        code: "APPROVED_LEAVE",
        altarServerId: a.altarServerId,
        message: `${a.serverName} has approved leave on ${params.serviceDate}.`,
      });
    }

    if (params.unavailableServerIds.has(a.altarServerId)) {
      warnings.push({
        severity: "warning",
        code: "UNAVAILABLE",
        altarServerId: a.altarServerId,
        message: `${a.serverName} indicated unavailability for ${params.serviceDate}.`,
      });
    }

    if (SENIORITY_RANK[a.serverSeniority] < SENIORITY_RANK[a.roleMinSeniority]) {
      warnings.push({
        severity: "warning",
        code: "INSUFFICIENT_SENIORITY",
        altarServerId: a.altarServerId,
        message: `${a.serverName} (${a.serverSeniority}) is below recommended level (${a.roleMinSeniority}) for ${a.dutyRoleName}.`,
      });
    }

    for (const other of params.sameDayOtherAssignments) {
      if (other.altarServerId === a.altarServerId) {
        const diff = Math.abs(parseMinutes(other.massTime) - targetMins);
        if (diff < 90) {
          warnings.push({
            severity: "warning",
            code: "OVERLAPPING_MASS",
            altarServerId: a.altarServerId,
            message: `${a.serverName} is also scheduled for "${other.serviceTitle}" at ${other.massTime}.`,
          });
        }
      }
    }
  }

  for (const reqRole of params.requiredRoleNames ?? []) {
    if (!assignedRoles.has(reqRole)) {
      warnings.push({
        severity: "warning",
        code: "MISSING_REQUIRED_ROLE",
        message: `Required liturgical role "${reqRole}" has not been assigned yet.`,
      });
    }
  }

  return warnings;
}

export function recommendFairAssignments(params: {
  candidates: ServerCandidate[];
  roleMinSeniority: SeniorityLevel;
}): FairRecommendation[] {
  const results: FairRecommendation[] = [];

  for (const c of params.candidates) {
    const reasons: string[] = [];
    let score = 50;
    const hasBlockingConflict =
      c.status !== "active" ||
      c.isOnApprovedLeave ||
      c.alreadyAssignedInService ||
      c.hasOverlappingMass;

    if (c.status !== "active") {
      reasons.push(`Status is ${c.status}`);
      score -= 100;
    }
    if (c.isOnApprovedLeave) {
      reasons.push("On approved leave");
      score -= 100;
    }
    if (c.alreadyAssignedInService) {
      reasons.push("Already assigned in this Mass");
      score -= 100;
    }
    if (c.hasOverlappingMass) {
      reasons.push("Assigned to an overlapping Mass");
      score -= 80;
    }
    if (c.isMarkedUnavailable) {
      reasons.push("Marked unavailable");
      score -= 40;
    } else {
      reasons.push("Available");
      score += 10;
    }

    if (SENIORITY_RANK[c.seniorityLevel] >= SENIORITY_RANK[params.roleMinSeniority]) {
      reasons.push(`Meets role seniority (${c.seniorityLevel})`);
      score += 15;
    } else {
      reasons.push(`Below recommended seniority (${params.roleMinSeniority})`);
      score -= 20;
    }

    if (c.attendancePercentage !== null) {
      const attBonus = Math.round(c.attendancePercentage * 0.25);
      score += attBonus;
      reasons.push(`Attendance rate: ${c.attendancePercentage}%`);
    } else {
      reasons.push("No attendance sessions recorded yet");
    }

    // Fair distribution: fewer recent assignments yields higher priority
    const fairnessBonus = Math.max(0, 25 - c.recentAssignmentCount * 5);
    score += fairnessBonus;
    reasons.push(`Recent duties (last 30 days): ${c.recentAssignmentCount}`);

    results.push({
      altarServerId: c.id,
      fullName: c.fullName,
      serverCode: c.serverCode,
      score,
      reasons,
      hasBlockingConflict,
    });
  }

  return results.sort((a, b) => b.score - a.score);
}
