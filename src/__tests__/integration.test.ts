import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { resetDbForTests, getDb } from "@/db";
import { runMigrations } from "@/db/migrate";
import { seedDatabase } from "@/db/seed";
import {
  altarServerProfiles,
  animatorProfiles,
  attendanceRecords,
  attendanceSessions,
  novenas,
  websiteSettings,
} from "@/db/schema";
import { calculateAttendanceSummary } from "@/lib/attendance";

describe("PostgreSQL Migrations, Seeding & Attendance Integration", () => {
  beforeAll(async () => {
    process.env.DATABASE_URL = "pglite://memory";
    await resetDbForTests();
    await runMigrations();
    await seedDatabase();
  }, 60000);

  afterAll(async () => {
    await resetDbForTests();
  });

  it("seeds parish settings, 3 named animators, and 2 primary novenas", async () => {
    const db = await getDb();
    const [settings] = await db
      .select()
      .from(websiteSettings)
      .where(eq(websiteSettings.id, 1))
      .limit(1);
    expect(settings?.parishName).toBe("St. Francis Xavier's Church, Chinchwad");

    const animators = await db.select().from(animatorProfiles);
    const names = animators.map((a) => a.fullName);
    expect(names).toContain("Sylvester Gard");
    expect(names).toContain("Eshita Mascarenhas");
    expect(names).toContain("Ashton John");

    const novs = await db.select().from(novenas);
    const slugs = novs.map((n) => n.slug);
    expect(slugs).toContain("velankanni");
    expect(slugs).toContain("st-francis-xavier");
  });

  it("records attendance in PostgreSQL and computes accurate summary", async () => {
    const db = await getDb();
    const [targetServer] = await db
      .insert(altarServerProfiles)
      .values({
        serverCode: "SFX-TEST-001",
        fullName: "Test Altar Server",
        status: "active",
      })
      .returning();

    const [session] = await db
      .insert(attendanceSessions)
      .values({
        title: "Integration Test Practice",
        sessionType: "practice",
        sessionDate: "2026-12-22",
        status: "submitted",
      })
      .returning();

    await db.insert(attendanceRecords).values({
      sessionId: session!.id,
      altarServerId: targetServer!.id,
      status: "present",
      markedVia: "manual",
    });

    const records = await db
      .select()
      .from(attendanceRecords)
      .where(eq(attendanceRecords.altarServerId, targetServer!.id));

    const summary = calculateAttendanceSummary(records);
    expect(summary.eligibleSessions).toBeGreaterThanOrEqual(1);
    expect(summary.percentage).toBe(100);
  });
});
