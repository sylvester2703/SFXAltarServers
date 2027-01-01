import {
  pgTable,
  uuid,
  text,
  boolean,
  integer,
  timestamp,
  jsonb,
  primaryKey,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// 1. Identity, Authentication & RBAC
// ---------------------------------------------------------------------------

export const roles = pgTable("roles", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().unique(), // super_admin | animator | parish_priest | team_leader | altar_server | parent | public
  label: text("label").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    encryptedPassword: text("encrypted_password"),
    fullName: text("full_name").notNull(),
    phone: text("phone"),
    isActive: boolean("is_active").default(true).notNull(),
    isSuspended: boolean("is_suspended").default(false).notNull(),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    mfaEnabled: boolean("mfa_enabled").default(false).notNull(),
    mfaSecret: text("mfa_secret"),
    failedLoginAttempts: integer("failed_login_attempts").default(0).notNull(),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("users_email_idx").on(t.email)]
);

export const userRoles = pgTable(
  "user_roles",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    assignedBy: uuid("assigned_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.roleId] })]
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)]
);

export const verificationTokens = pgTable("verification_tokens", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  purpose: text("purpose").notNull(), // email_verify | password_reset | account_activation
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    ipAddress: text("ip_address"),
    success: boolean("success").notNull(),
    reason: text("reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("login_attempts_email_idx").on(t.email, t.createdAt)]
);

// ---------------------------------------------------------------------------
// 2. Profiles, Groups & Safeguarding
// ---------------------------------------------------------------------------

export const groups = pgTable("groups", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().unique(),
  description: text("description"),
  batchYear: integer("batch_year"),
  leaderUserId: uuid("leader_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const altarServerProfiles = pgTable(
  "altar_server_profiles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .unique()
      .references(() => users.id, { onDelete: "set null" }),
    serverCode: text("server_code").notNull().unique(),
    fullName: text("full_name").notNull(),
    photoUrl: text("photo_url"),
    dateOfBirth: text("date_of_birth"), // YYYY-MM-DD, restricted access
    joiningDate: text("joining_date"),
    groupId: uuid("group_id").references(() => groups.id, { onDelete: "set null" }),
    seniorityLevel: text("seniority_level").default("probation").notNull(), // probation | junior | senior | master_of_ceremonies
    status: text("status").default("active").notNull(), // active | newly_registered | under_training | temporarily_inactive | former | archived
    emergencyContactName: text("emergency_contact_name"),
    emergencyContactPhone: text("emergency_contact_phone"),
    fatherEmail: text("father_email"),
    motherEmail: text("mother_email"),
    secondaryPhone: text("secondary_phone"),
    secondaryEmail: text("secondary_email"),
    animatorNotes: text("animator_notes"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("asp_status_idx").on(t.status),
    index("asp_group_idx").on(t.groupId),
  ]
);

export const parentProfiles = pgTable("parent_profiles", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  fullName: text("full_name").notNull(),
  phone: text("phone"),
  address: text("address"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const guardianLinks = pgTable(
  "guardian_links",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    parentProfileId: uuid("parent_profile_id")
      .notNull()
      .references(() => parentProfiles.id, { onDelete: "cascade" }),
    altarServerId: uuid("altar_server_id")
      .notNull()
      .references(() => altarServerProfiles.id, { onDelete: "cascade" }),
    relationship: text("relationship").default("Parent").notNull(),
    isPrimary: boolean("is_primary").default(true).notNull(),
    canGiveConsent: boolean("can_give_consent").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("guardian_link_unique").on(t.parentProfileId, t.altarServerId)]
);

export const animatorProfiles = pgTable("animator_profiles", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .unique()
    .references(() => users.id, { onDelete: "set null" }),
  fullName: text("full_name").notNull(),
  photoUrl: text("photo_url"),
  designation: text("designation").default("Animator").notNull(),
  responsibilities: text("responsibilities"),
  bio: text("bio"),
  yearJoined: integer("year_joined"),
  displayOrder: integer("display_order").default(0).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  showPublicContact: boolean("show_public_contact").default(false).notNull(),
  publicEmail: text("public_email"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const priestProfiles = pgTable("priest_profiles", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .unique()
    .references(() => users.id, { onDelete: "set null" }),
  fullName: text("full_name").notNull(),
  roleTitle: text("role_title").default("Parish Priest").notNull(),
  photoUrl: text("photo_url"),
  spiritualMessage: text("spiritual_message"),
  guidanceNotes: text("guidance_notes"),
  isCurrent: boolean("is_current").default(true).notNull(),
  displayOrder: integer("display_order").default(0).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// 3. Events, Liturgical Calendar, Mass Services & Scheduling
// ---------------------------------------------------------------------------

export const eventCategories = pgTable("event_categories", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  colorHex: text("color_hex").default("#641E29").notNull(),
  isLiturgical: boolean("is_liturgical").default(true).notNull(),
});

export const events = pgTable(
  "events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    categoryId: uuid("category_id").references(() => eventCategories.id, { onDelete: "set null" }),
    eventType: text("event_type").default("mass").notNull(), // mass | meeting | practice | training | novena | feast | retreat | procession | other
    startAt: timestamp("start_at", { withTimezone: true }).notNull(),
    endAt: timestamp("end_at", { withTimezone: true }),
    venue: text("venue").default("St. Francis Xavier Church, Chinchwad").notNull(),
    description: text("description"),
    isPublic: boolean("is_public").default(true).notNull(),
    isCancelled: boolean("is_cancelled").default(false).notNull(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("events_start_idx").on(t.startAt)]
);

export const recurringServiceTemplates = pgTable("recurring_service_templates", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  dayOfWeek: integer("day_of_week").notNull(), // 0 = Sunday .. 6 = Saturday
  defaultTime: text("default_time").notNull(), // HH:mm
  reportingMinutesBefore: integer("reporting_minutes_before").default(20).notNull(),
  venue: text("venue").default("Main Church").notNull(),
  requiredRoleSlugs: jsonb("required_role_slugs").$type<string[]>().default([]).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const novenas = pgTable("novenas", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(), // velankanni | st-francis-xavier
  title: text("title").notNull(),
  patronName: text("patron_name").notNull(),
  traditionalDateLabel: text("traditional_date_label").notNull(),
  introduction: text("introduction"),
  spiritualSignificance: text("spiritual_significance"),
  prayersText: text("prayers_text"),
  activeYear: integer("active_year").notNull(),
  isPublished: boolean("is_published").default(true).notNull(),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const novenaDays = pgTable(
  "novena_days",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    novenaId: uuid("novena_id")
      .notNull()
      .references(() => novenas.id, { onDelete: "cascade" }),
    year: integer("year").notNull(),
    dayNumber: integer("day_number").notNull(), // 1-9, 10 = Feast Day
    celebrationDate: text("celebration_date"), // YYYY-MM-DD
    theme: text("theme"),
    massTime: text("mass_time"),
    reportingTime: text("reporting_time"),
    celebrant: text("celebrant"),
    venue: text("venue"),
    dressCode: text("dress_code"),
    processionDetails: text("procession_details"),
    practiceSchedule: text("practice_schedule"),
    specialInstructions: text("special_instructions"),
    isPublished: boolean("is_published").default(false).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("novena_day_year_unique").on(t.novenaId, t.year, t.dayNumber)]
);

export const feasts = pgTable("feasts", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull(),
  title: text("title").notNull(),
  feastType: text("feast_type").default("fixed").notNull(), // fixed | movable
  referenceDateLabel: text("reference_date_label"),
  celebrationDate: text("celebration_date"), // YYYY-MM-DD
  year: integer("year").notNull(),
  description: text("description"),
  dressCode: text("dress_code"),
  specialInstructions: text("special_instructions"),
  isPublished: boolean("is_published").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const massServices = pgTable(
  "mass_services",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id").references(() => events.id, { onDelete: "set null" }),
    feastId: uuid("feast_id").references(() => feasts.id, { onDelete: "set null" }),
    novenaDayId: uuid("novena_day_id").references(() => novenaDays.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    serviceDate: text("service_date").notNull(), // YYYY-MM-DD
    massTime: text("mass_time").notNull(), // HH:mm
    reportingTime: text("reporting_time").notNull(), // HH:mm
    venue: text("venue").default("Main Church").notNull(),
    celebrant: text("celebrant"),
    dressCode: text("dress_code").default("Cassock & Surplice").notNull(),
    specialInstructions: text("special_instructions"),
    practiceAt: timestamp("practice_at", { withTimezone: true }),
    status: text("status").default("draft").notNull(), // draft | review | published | archived
    approvedBy: uuid("approved_by").references(() => users.id, { onDelete: "set null" }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    archiveYear: integer("archive_year"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("mass_services_date_idx").on(t.serviceDate)]
);

export const dutyRoles = pgTable("duty_roles", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  minSeniority: text("min_seniority").default("probation").notNull(),
  displayOrder: integer("display_order").default(0).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
});

export const dutyAssignments = pgTable(
  "duty_assignments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    massServiceId: uuid("mass_service_id")
      .notNull()
      .references(() => massServices.id, { onDelete: "cascade" }),
    dutyRoleId: uuid("duty_role_id")
      .notNull()
      .references(() => dutyRoles.id, { onDelete: "restrict" }),
    altarServerId: uuid("altar_server_id")
      .notNull()
      .references(() => altarServerProfiles.id, { onDelete: "cascade" }),
    assignedBy: uuid("assigned_by").references(() => users.id, { onDelete: "set null" }),
    assignmentReason: text("assignment_reason"),
    status: text("status").default("assigned").notNull(), // assigned | acknowledged | declined | replacement_requested | reassigned
    acknowledgedAt: timestamp("acknowledged_at", { withTimezone: true }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("duty_assignments_service_idx").on(t.massServiceId),
    index("duty_assignments_server_idx").on(t.altarServerId),
  ]
);

// ---------------------------------------------------------------------------
// 4. Attendance & QR Check-In
// ---------------------------------------------------------------------------

export const attendanceSessions = pgTable(
  "attendance_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id").references(() => events.id, { onDelete: "set null" }),
    massServiceId: uuid("mass_service_id").references(() => massServices.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    sessionType: text("session_type").default("mass").notNull(), // mass | meeting | practice | training | novena | feast | retreat | procession | other
    sessionDate: text("session_date").notNull(), // YYYY-MM-DD
    status: text("status").default("draft").notNull(), // draft | submitted
    qrEnabled: boolean("qr_enabled").default(false).notNull(),
    qrTokenHash: text("qr_token_hash"),
    qrExpiresAt: timestamp("qr_expires_at", { withTimezone: true }),
    lateCountsAsPresent: boolean("late_counts_as_present").default(true).notNull(),
    excludeApprovedLeave: boolean("exclude_approved_leave").default(true).notNull(),
    submittedBy: uuid("submitted_by").references(() => users.id, { onDelete: "set null" }),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("att_sessions_date_idx").on(t.sessionDate)]
);

export const attendanceRecords = pgTable(
  "attendance_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => attendanceSessions.id, { onDelete: "cascade" }),
    altarServerId: uuid("altar_server_id")
      .notNull()
      .references(() => altarServerProfiles.id, { onDelete: "cascade" }),
    status: text("status").default("not_assigned").notNull(), // present | absent | late | excused | approved_leave | not_assigned | pending_verification
    arrivalTime: text("arrival_time"),
    notes: text("notes"),
    markedBy: uuid("marked_by").references(() => users.id, { onDelete: "set null" }),
    markedVia: text("marked_via").default("manual").notNull(), // manual | qr
    verifiedBy: uuid("verified_by").references(() => users.id, { onDelete: "set null" }),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("att_record_unique").on(t.sessionId, t.altarServerId)]
);

export const attendanceCorrections = pgTable("attendance_corrections", {
  id: uuid("id").defaultRandom().primaryKey(),
  recordId: uuid("record_id")
    .notNull()
    .references(() => attendanceRecords.id, { onDelete: "cascade" }),
  previousStatus: text("previous_status").notNull(),
  newStatus: text("new_status").notNull(),
  reason: text("reason").notNull(),
  correctedBy: uuid("corrected_by")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// 5. Leave & Availability
// ---------------------------------------------------------------------------

export const leaveRequests = pgTable("leave_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  altarServerId: uuid("altar_server_id")
    .notNull()
    .references(() => altarServerProfiles.id, { onDelete: "cascade" }),
  requestedByUserId: uuid("requested_by_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  startDate: text("start_date").notNull(), // YYYY-MM-DD
  endDate: text("end_date").notNull(), // YYYY-MM-DD
  massServiceId: uuid("mass_service_id").references(() => massServices.id, { onDelete: "set null" }),
  reason: text("reason").notNull(),
  supportingNote: text("supporting_note"),
  status: text("status").default("pending").notNull(), // pending | approved | rejected | withdrawn
  reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
  reviewComment: text("review_comment"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const availability = pgTable("availability", {
  id: uuid("id").defaultRandom().primaryKey(),
  altarServerId: uuid("altar_server_id")
    .notNull()
    .references(() => altarServerProfiles.id, { onDelete: "cascade" }),
  eventId: uuid("event_id").references(() => events.id, { onDelete: "cascade" }),
  massServiceId: uuid("mass_service_id").references(() => massServices.id, { onDelete: "cascade" }),
  targetDate: text("target_date").notNull(),
  isAvailable: boolean("is_available").default(true).notNull(),
  notes: text("notes"),
  submittedBy: uuid("submitted_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// 6. Training, Formation & Meetings
// ---------------------------------------------------------------------------

export const trainingModules = pgTable("training_modules", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  slug: text("slug").notNull().unique(),
  category: text("category").default("General Formation").notNull(),
  contentMarkdown: text("content_markdown").notNull(),
  mediaUrl: text("media_url"),
  checklistItems: jsonb("checklist_items").$type<string[]>().default([]).notNull(),
  displayOrder: integer("display_order").default(0).notNull(),
  isPublished: boolean("is_published").default(true).notNull(),
  approvedBy: text("approved_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const trainingProgress = pgTable(
  "training_progress",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    altarServerId: uuid("altar_server_id")
      .notNull()
      .references(() => altarServerProfiles.id, { onDelete: "cascade" }),
    moduleId: uuid("module_id")
      .notNull()
      .references(() => trainingModules.id, { onDelete: "cascade" }),
    status: text("status").default("not_started").notNull(), // not_started | in_progress | completed | verified
    assessmentScore: integer("assessment_score"),
    verifiedBy: uuid("verified_by").references(() => users.id, { onDelete: "set null" }),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    notes: text("notes"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("training_progress_unique").on(t.altarServerId, t.moduleId)]
);

export const meetings = pgTable("meetings", {
  id: uuid("id").defaultRandom().primaryKey(),
  eventId: uuid("event_id").references(() => events.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  meetingDate: text("meeting_date").notNull(),
  startTime: text("start_time").notNull(),
  venue: text("venue").notNull(),
  agenda: text("agenda"),
  minutes: text("minutes"),
  decisions: text("decisions"),
  followUpTasks: text("follow_up_tasks"),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// 7. Registrations & Consents
// ---------------------------------------------------------------------------

export const registrationApplications = pgTable("registration_applications", {
  id: uuid("id").defaultRandom().primaryKey(),
  referenceCode: text("reference_code").notNull().unique(),
  childFullName: text("child_full_name").notNull(),
  dateOfBirth: text("date_of_birth").notNull(),
  serverEmail: text("server_email"),
  serverPasswordHash: text("server_password_hash"),
  parentFullName: text("parent_full_name").notNull(),
  parentPhone: text("parent_phone").notNull(),
  parentEmail: text("parent_email").notNull(),
  fatherEmail: text("father_email"),
  motherEmail: text("mother_email"),
  address: text("address"),
  sacramentStatus: text("sacrament_status"),
  guardianConsentGiven: boolean("guardian_consent_given").default(false).notNull(),
  photoConsentGiven: boolean("photo_consent_given").default(false).notNull(),
  consentSignedBy: text("consent_signed_by").notNull(),
  status: text("status").default("pending").notNull(), // pending | under_review | approved | rejected
  assignedGroupId: uuid("assigned_group_id").references(() => groups.id, { onDelete: "set null" }),
  reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
  reviewNotes: text("review_notes"),
  generatedServerId: uuid("generated_server_id").references(() => altarServerProfiles.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const mediaConsents = pgTable(
  "media_consents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    altarServerId: uuid("altar_server_id")
      .notNull()
      .references(() => altarServerProfiles.id, { onDelete: "cascade" }),
    parentProfileId: uuid("parent_profile_id")
      .notNull()
      .references(() => parentProfiles.id, { onDelete: "cascade" }),
    consentType: text("consent_type").notNull(), // gallery_photo | video | event_participation
    granted: boolean("granted").default(false).notNull(),
    withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }),
    notes: text("notes"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("media_consent_unique").on(t.altarServerId, t.parentProfileId, t.consentType)]
);

// ---------------------------------------------------------------------------
// 8. Gallery, Announcements, Notifications, Documents, CMS, Audit & Settings
// ---------------------------------------------------------------------------

export const galleryAlbums = pgTable("gallery_albums", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  slug: text("slug").notNull().unique(),
  category: text("category").notNull(),
  description: text("description"),
  eventDate: text("event_date"),
  eventYear: integer("event_year").notNull(),
  coverImageUrl: text("cover_image_url"),
  isPublic: boolean("is_public").default(true).notNull(),
  isApproved: boolean("is_approved").default(false).notNull(),
  approvedBy: uuid("approved_by").references(() => users.id, { onDelete: "set null" }),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const galleryMedia = pgTable("gallery_media", {
  id: uuid("id").defaultRandom().primaryKey(),
  albumId: uuid("album_id")
    .notNull()
    .references(() => galleryAlbums.id, { onDelete: "cascade" }),
  mediaType: text("media_type").default("image").notNull(), // image | video
  fileUrl: text("file_url").notNull(),
  caption: text("caption"),
  altText: text("alt_text"),
  displayOrder: integer("display_order").default(0).notNull(),
  exifStripped: boolean("exif_stripped").default(true).notNull(),
  minorConsentVerified: boolean("minor_consent_verified").default(false).notNull(),
  isApproved: boolean("is_approved").default(false).notNull(),
  uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const announcements = pgTable("announcements", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  category: text("category").default("Important Notice").notNull(),
  priority: text("priority").default("normal").notNull(), // normal | important | urgent
  targetAudience: text("target_audience").default("public").notNull(), // public | servers | parents | animators | all_internal
  status: text("status").default("draft").notNull(), // draft | scheduled | published | archived
  isPinned: boolean("is_pinned").default(false).notNull(),
  publishAt: timestamp("publish_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  attachmentUrl: text("attachment_url"),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const announcementAcknowledgements = pgTable(
  "announcement_acknowledgements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    announcementId: uuid("announcement_id")
      .notNull()
      .references(() => announcements.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    acknowledgedAt: timestamp("acknowledged_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("ann_ack_unique").on(t.announcementId, t.userId)]
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    channel: text("channel").default("in_app").notNull(), // in_app | email | push | whatsapp
    title: text("title").notNull(),
    message: text("message").notNull(),
    linkUrl: text("link_url"),
    status: text("status").default("sent").notNull(), // pending | sent | failed | read
    errorMessage: text("error_message"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.createdAt)]
);

export const notificationPreferences = pgTable("notification_preferences", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  inAppEnabled: boolean("in_app_enabled").default(true).notNull(),
  emailEnabled: boolean("email_enabled").default(true).notNull(),
  pushEnabled: boolean("push_enabled").default(false).notNull(),
  whatsappOptIn: boolean("whatsapp_opt_in").default(true).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const emailUnsubscribeRequests = pgTable("email_unsubscribe_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull(),
  reason: text("reason"),
  status: text("status").default("pending").notNull(), // pending | approved | rejected
  reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const documents = pgTable("documents", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  category: text("category").notNull(),
  description: text("description"),
  filePath: text("file_path").notNull(),
  fileName: text("file_name").notNull(),
  mimeType: text("mime_type").notNull(),
  fileSizeBytes: integer("file_size_bytes").notNull(),
  version: integer("version").default(1).notNull(),
  visibility: text("visibility").default("internal").notNull(), // public | internal | animators_only | priest_animators
  uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const contentPages = pgTable("content_pages", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  sectionsJson: jsonb("sections_json").$type<Record<string, string>>().default({}).notNull(),
  status: text("status").default("published").notNull(), // draft | published
  publishedAt: timestamp("published_at", { withTimezone: true }),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const contentRevisions = pgTable("content_revisions", {
  id: uuid("id").defaultRandom().primaryKey(),
  pageId: uuid("page_id")
    .notNull()
    .references(() => contentPages.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  sectionsJson: jsonb("sections_json").$type<Record<string, string>>().default({}).notNull(),
  editedBy: uuid("edited_by").references(() => users.id, { onDelete: "set null" }),
  changeSummary: text("change_summary"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    actorEmail: text("actor_email"),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    beforeJson: jsonb("before_json"),
    afterJson: jsonb("after_json"),
    ipAddress: text("ip_address"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("audit_logs_created_idx").on(t.createdAt)]
);

export const websiteSettings = pgTable("website_settings", {
  id: integer("id").primaryKey().default(1),
  parishName: text("parish_name").default("St. Francis Xavier's Church, Chinchwad").notNull(),
  ministryName: text("ministry_name").default("SFX ALTAR SERVERS").notNull(),
  parishAddress: text("parish_address").default("Chinchwad, Pune, Maharashtra").notNull(),
  parishPhone: text("parish_phone").default("To be updated by Parish Office").notNull(),
  parishEmail: text("parish_email").default("parish@example.org").notNull(),
  massTimingsSummary: text("mass_timings_summary").default("Configure parish Mass timings in Settings").notNull(),
  whatsappGroupUrl: text("whatsapp_group_url"),
  logoUrl: text("logo_url"),
  attendanceLateCountsPresent: boolean("attendance_late_counts_present").default(true).notNull(),
  attendanceExcludeLeave: boolean("attendance_exclude_leave").default(true).notNull(),
  enabledOptionalModules: jsonb("enabled_optional_modules")
    .$type<{
      inventory: boolean;
      certificates: boolean;
      prayerRequests: boolean;
      faqs: boolean;
    }>()
    .default({ inventory: false, certificates: false, prayerRequests: false, faqs: true })
    .notNull(),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const inventoryItems = pgTable("inventory_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  itemType: text("item_type").default("cassock").notNull(), // cassock | surplice | equipment
  name: text("name").notNull(),
  size: text("size"),
  totalQuantity: integer("total_quantity").default(0).notNull(),
  availableQuantity: integer("available_quantity").default(0).notNull(),
  condition: text("condition").default("Good").notNull(),
  notes: text("notes"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const inventoryAllocations = pgTable("inventory_allocations", {
  id: uuid("id").defaultRandom().primaryKey(),
  itemId: uuid("item_id")
    .notNull()
    .references(() => inventoryItems.id, { onDelete: "cascade" }),
  altarServerId: uuid("altar_server_id")
    .notNull()
    .references(() => altarServerProfiles.id, { onDelete: "cascade" }),
  quantity: integer("quantity").default(1).notNull(),
  allocatedDate: text("allocated_date").notNull(),
  returnedDate: text("returned_date"),
  notes: text("notes"),
  allocatedBy: uuid("allocated_by").references(() => users.id, { onDelete: "set null" }),
});

export const storedFiles = pgTable("stored_files", {
  relPath: text("rel_path").primaryKey(),
  mimeType: text("mime_type").notNull(),
  dataBase64: text("data_base64").notNull(),
  byteLength: integer("byte_length").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const rallyResponses = pgTable(
  "rally_responses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    altarServerId: uuid("altar_server_id")
      .notNull()
      .references(() => altarServerProfiles.id, { onDelete: "cascade" }),
    rallyYear: integer("rally_year").notNull(),
    attending: boolean("attending").notNull(),
    standard: text("standard").notNull(),
    notes: text("notes"),
    updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("rally_server_year_unique").on(t.altarServerId, t.rallyYear)]
);
