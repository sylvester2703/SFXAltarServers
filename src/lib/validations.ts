import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
  totpCode: z.string().optional(),
});

const childApplicantSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required.").max(60),
  surname: z.string().trim().min(1, "Surname is required.").max(60),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid date of birth (YYYY-MM-DD) is required."),
  sacramentStatus: z.string().trim().max(120).optional(),
});

const parentRegistrationBase = {
  parentFullName: z.string().trim().min(2, "Parent/Guardian full name is required.").max(120),
  parentPhone: z.string().trim().min(8, "Valid phone number is required.").max(20),
  fatherEmail: z
    .string()
    .trim()
    .email("Please enter a valid Father's email address.")
    .optional()
    .or(z.literal("")),
  motherEmail: z
    .string()
    .trim()
    .email("Please enter a valid Mother's email address.")
    .optional()
    .or(z.literal("")),
  address: z.string().trim().max(300).optional(),
  guardianConsentGiven: z.literal(true, {
    errorMap: () => ({ message: "Parent/Guardian consent is mandatory." }),
  }),
  photoConsentGiven: z.boolean().default(false),
  consentSignedBy: z.string().trim().min(2, "Guardian signature name is required.").max(120),
  honeypot: z.string().max(0, "Spam check failed.").optional(),
};

export const registrationSchema = z
  .object({
    ...parentRegistrationBase,
    firstName: z.string().trim().min(1, "First name is required.").max(60).optional(),
    surname: z.string().trim().min(1, "Surname is required.").max(60).optional(),
    dateOfBirth: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Valid date of birth (YYYY-MM-DD) is required.")
      .optional(),
    sacramentStatus: z.string().trim().max(120).optional(),
    children: z.array(childApplicantSchema).min(1, "Please add at least one Altar Server.").max(10).optional(),
  })
  .refine((data) => Boolean(data.fatherEmail?.trim() || data.motherEmail?.trim()), {
    message: "Please enter at least one email address (Father's or Mother's).",
  })
  .refine(
    (data) =>
      (data.children && data.children.length > 0) ||
      Boolean(data.firstName?.trim() && data.surname?.trim() && data.dateOfBirth?.trim()),
    {
      message: "Please enter First Name, Surname, and Date of Birth for the Altar Server.",
    }
  );

export const leaveRequestSchema = z.object({
  altarServerId: z.string().uuid(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  massServiceId: z.string().uuid().optional().nullable(),
  reason: z.string().trim().min(3, "Please provide a brief reason.").max(500),
  supportingNote: z.string().trim().max(500).optional(),
});

export const announcementSchema = z.object({
  title: z.string().trim().min(3).max(200),
  content: z.string().trim().min(5).max(5000),
  category: z.string().trim().min(2).max(80),
  priority: z.enum(["normal", "important", "urgent"]),
  targetAudience: z.enum(["public", "servers", "parents", "animators", "all_internal"]),
  status: z.enum(["draft", "scheduled", "published", "archived"]),
  isPinned: z.boolean().default(false),
  publishAt: z.string().optional().nullable(),
  expiresAt: z.string().optional().nullable(),
});

export const massServiceSchema = z.object({
  title: z.string().trim().min(2).max(200),
  serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  massTime: z.string().regex(/^\d{2}:\d{2}$/),
  reportingTime: z.string().regex(/^\d{2}:\d{2}$/),
  venue: z.string().trim().min(2).max(150),
  celebrant: z.string().trim().max(150).optional().nullable(),
  dressCode: z.string().trim().max(150).default("Cassock & Surplice"),
  specialInstructions: z.string().trim().max(1000).optional().nullable(),
});

export const attendanceBatchSchema = z.object({
  sessionId: z.string().uuid(),
  submit: z.boolean().default(false),
  records: z.array(
    z.object({
      altarServerId: z.string().uuid(),
      status: z.enum([
        "present",
        "absent",
        "late",
        "excused",
        "approved_leave",
        "not_assigned",
        "pending_verification",
      ]),
      arrivalTime: z.string().max(20).optional().nullable(),
      notes: z.string().max(500).optional().nullable(),
      correctionReason: z.string().max(500).optional().nullable(),
    })
  ),
});
