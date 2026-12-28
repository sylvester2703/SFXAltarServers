import { ZodError, ZodIssue } from "zod";

const FIELD_LABELS: Record<string, string> = {
  firstName: "First Name",
  surname: "Surname",
  fullName: "Full Name",
  dateOfBirth: "Date of Birth",
  joiningDate: "Joining Date",
  parentFullName: "Parent / Guardian Full Name",
  parentPhone: "Parent / Guardian Phone Number",
  fatherEmail: "Father's Email",
  motherEmail: "Mother's Email",
  parentEmail: "Parent Email",
  email: "Email Address",
  password: "Password",
  currentPassword: "Current Password",
  newPassword: "New Password",
  confirmPassword: "Confirm Password",
  totpCode: "2FA Verification Code",
  guardianConsentGiven: "Parent / Guardian Consent",
  consentSignedBy: "Guardian Signature Name",
  altarServerId: "Altar Server",
  startDate: "Start Date",
  endDate: "End Date",
  reason: "Reason",
  title: "Title",
  content: "Content",
  category: "Category",
  priority: "Priority",
  targetAudience: "Target Audience",
  status: "Status",
  serviceDate: "Mass Date",
  massTime: "Mass Time",
  reportingTime: "Reporting Time",
  venue: "Venue",
  celebrant: "Celebrant",
  sessionId: "Attendance Session",
  records: "Attendance Records",
  emergencyContactName: "Emergency Contact Name",
  emergencyContactPhone: "Emergency Contact Phone",
  seniorityLevel: "Seniority Level",
  address: "Home Address",
  sacramentStatus: "Sacrament Status",
};

function humanizeField(path: (string | number)[]): string {
  const lastKey = [...path].reverse().find((p) => typeof p === "string") as string | undefined;
  if (!lastKey) return "This field";
  if (FIELD_LABELS[lastKey]) return FIELD_LABELS[lastKey];
  return lastKey
    .replace(/([A-Z])/g, " $1")
    .replace(/_/g, " ")
    .replace(/^./, (c) => c.toUpperCase())
    .trim();
}

function isGenericZodMessage(msg: string): boolean {
  return (
    msg === "Required" ||
    msg === "Invalid input" ||
    msg.startsWith("Expected ") ||
    msg.startsWith("String must contain ") ||
    msg.startsWith("Invalid ")
  );
}

function formatZodIssue(issue: ZodIssue): string {
  const label = humanizeField(issue.path);

  if (issue.message && !isGenericZodMessage(issue.message)) {
    return issue.message;
  }

  if (issue.code === "invalid_type" && issue.received === "undefined") {
    return `${label} is missing. Please fill in ${label}.`;
  }

  if (issue.code === "too_small") {
    if (issue.minimum <= 1) {
      return `${label} is required. Please enter ${label}.`;
    }
    return `${label} is too short (please enter at least ${issue.minimum} characters).`;
  }

  if (issue.code === "too_big") {
    return `${label} is too long (maximum ${issue.maximum} characters allowed).`;
  }

  if (issue.code === "invalid_string") {
    if (issue.validation === "email") {
      return `${label} is not a valid email address (e.g., name@example.com).`;
    }
    if (issue.validation === "uuid") {
      return `Please select a valid ${label}.`;
    }
    return `${label} is not in the expected format.`;
  }

  if (issue.code === "invalid_enum_value") {
    return `Please select a valid option for ${label}.`;
  }

  return `${label}: ${issue.message || "Please check this field and try again."}`;
}

export function formatZodError(error: ZodError): string {
  const messages = Array.from(new Set(error.errors.map(formatZodIssue)));
  if (messages.length === 0) {
    return "Some required fields are missing or invalid. Please check your input and try again.";
  }
  if (messages.length === 1) {
    return messages[0]!;
  }
  return messages.slice(0, 3).join(" ");
}

export function formatApiError(
  err: unknown,
  fallback = "Something went wrong while processing your request. Please try again."
): { message: string; status: number } {
  const e = err as { status?: number; code?: string; message?: string; detail?: string; column?: string };
  const status = typeof e?.status === "number" ? e.status : 500;

  // PostgreSQL error codes
  if (e?.code === "23505") {
    return {
      status: 409,
      message: "A record with these unique details already exists. Please check for duplicates and try again.",
    };
  }
  if (e?.code === "23503") {
    return {
      status: 400,
      message: "The selected item could not be linked because a related record was not found or is still in use.",
    };
  }
  if (e?.code === "23502") {
    const col = e.column ? humanizeField([e.column]) : "A required field";
    return {
      status: 400,
      message: `${col} is required and cannot be left blank.`,
    };
  }
  if (e?.code === "22P02") {
    return {
      status: 400,
      message: "One of the submitted values (such as an ID or date) has an invalid format.",
    };
  }

  const rawMsg = e?.message?.trim();
  if (!rawMsg) {
    return { status, message: fallback };
  }

  // Avoid leaking raw SQL/constraint messages if they slip through without pg code
  if (rawMsg.includes("violates unique constraint")) {
    return {
      status: 409,
      message: "A record with these unique details already exists. Please check your entry and try again.",
    };
  }
  if (rawMsg.includes("violates not-null constraint")) {
    return {
      status: 400,
      message: "A required field was left blank. Please fill in all required fields and try again.",
    };
  }

  return { status, message: rawMsg };
}
