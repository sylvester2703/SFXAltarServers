import { eq, like, or } from "drizzle-orm";
import { getDb } from "./index";
import {
  altarServerProfiles,
  animatorProfiles,
  announcements,
  contentPages,
  dutyRoles,
  eventCategories,
  feasts,
  galleryAlbums,
  groups,
  novenaDays,
  novenas,
  parentProfiles,
  priestProfiles,
  roles,
  trainingModules,
  userRoles,
  users,
  websiteSettings,
} from "./schema";
import { encryptAccountPassword, hashPassword, verifyPassword } from "@/lib/security";

export async function seedDatabase(): Promise<void> {
  const db = await getDb();

  // 1. Roles
  const roleDefs = [
    { name: "super_admin", label: "Super Administrator", description: "Full platform administration and security" },
    { name: "animator", label: "Animator", description: "SFX ALTAR SERVERS coordinator and scheduler" },
    { name: "parish_priest", label: "Parish Priest", description: "Spiritual guidance and schedule/content oversight" },
    { name: "team_leader", label: "Senior Altar Server / Team Leader", description: "Assists animators and leads Mass teams" },
    { name: "altar_server", label: "Altar Server", description: "Registered altar server" },
    { name: "parent", label: "Parent / Guardian", description: "Parent or legal guardian of linked altar server(s)" },
    { name: "public", label: "Public Visitor", description: "Unauthenticated visitor" },
  ];

  const roleMap = new Map<string, string>();
  for (const r of roleDefs) {
    const existing = await db.select().from(roles).where(eq(roles.name, r.name)).limit(1);
    if (existing[0]) {
      roleMap.set(r.name, existing[0].id);
    } else {
      const [inserted] = await db.insert(roles).values(r).returning();
      if (inserted) roleMap.set(r.name, inserted.id);
    }
  }

  // 2. Website Settings (Authentic Parish Information)
  const existingSettings = await db.select().from(websiteSettings).where(eq(websiteSettings.id, 1)).limit(1);
  if (!existingSettings[0]) {
    await db.insert(websiteSettings).values({
      id: 1,
      parishName: "St. Francis Xavier's Church, Chinchwad",
      ministryName: "SFX ALTAR SERVERS",
      parishAddress: "Service Rd, Kalbhor Nagar, MIDC, Chinchwad, Pimpri-Chinchwad, Maharashtra 411019",
      parishPhone: "9028094525 (Parish Priest's temporary number while serving at the parish)",
      parishEmail: "sfxchinchwad1972@gmail.com",
      massTimingsSummary:
        "Sunday: 7:00 AM, 8:15 AM, 9:30 AM, 6:30 PM | Weekdays (Mon–Fri): 7:00 AM, 6:30 PM | Saturday: 7:00 AM, 6:30 PM (Anticipated Mass — Marathi)",
      logoUrl: "/images/logo.png",
      attendanceLateCountsPresent: true,
      attendanceExcludeLeave: true,
      enabledOptionalModules: {
        inventory: false,
        certificates: true,
        prayerRequests: false,
        faqs: true,
      },
    });
  } else {
    await db
      .update(websiteSettings)
      .set({
        parishName: "St. Francis Xavier's Church, Chinchwad",
        ministryName: "SFX ALTAR SERVERS",
        parishAddress:
          "Service Rd, Kalbhor Nagar, MIDC, Chinchwad, Pimpri-Chinchwad, Maharashtra 411019",
        parishPhone: "9028094525 (Parish Priest's temporary number while serving at the parish)",
        massTimingsSummary:
          "Sunday: 7:00 AM, 8:15 AM, 9:30 AM, 6:30 PM | Weekdays (Mon–Fri): 7:00 AM, 6:30 PM | Saturday: 7:00 AM, 6:30 PM (Anticipated Mass — Marathi)",
        logoUrl: "/images/logo.png",
        updatedAt: new Date(),
      })
      .where(eq(websiteSettings.id, 1));
  }

  // Remove any previously seeded synthetic "(Sample)" records or default batches
  await db.delete(altarServerProfiles).where(like(altarServerProfiles.fullName, "%(Sample)%"));
  await db.delete(parentProfiles).where(like(parentProfiles.fullName, "%(Sample Parent)%"));
  await db
    .delete(groups)
    .where(or(eq(groups.name, "St. Tarcisius Group"), eq(groups.name, "St. John Berchmans Group")));
  await db
    .delete(users)
    .where(
      or(
        eq(users.email, "server.aarav@sfxchinchwad.org"),
        eq(users.email, "server.diya@sfxchinchwad.org"),
        eq(users.email, "parent.dsouza@sfxchinchwad.org")
      )
    );
  await db
    .update(priestProfiles)
    .set({ fullName: "Rev. Fr. Julian Misquitta", updatedAt: new Date() })
    .where(eq(priestProfiles.fullName, "Rev. Parish Priest (Update via Admin CMS)"));
  await db
    .update(users)
    .set({ fullName: "Rev. Fr. Julian Misquitta", updatedAt: new Date() })
    .where(eq(users.email, "priest@sfxchinchwad.org"));

  async function ensureUser(params: {
    email: string;
    fullName: string;
    password: string;
    phone?: string;
    roleNames: string[];
  }): Promise<string> {
    const existing = await db.select().from(users).where(eq(users.email, params.email)).limit(1);
    let userId: string;
    if (existing[0]) {
      userId = existing[0].id;
      if (!existing[0].isActive || existing[0].isSuspended) {
        await db
          .update(users)
          .set({ isActive: true, isSuspended: false, updatedAt: new Date() })
          .where(eq(users.id, userId));
      }
    } else {
      const [created] = await db
        .insert(users)
        .values({
          email: params.email,
          fullName: params.fullName,
          passwordHash: hashPassword(params.password),
          encryptedPassword: encryptAccountPassword(params.password),
          phone: params.phone ?? null,
          isActive: true,
          emailVerifiedAt: new Date(),
        })
        .returning();
      userId = created!.id;
    }
    for (const rName of params.roleNames) {
      const rId = roleMap.get(rName);
      if (rId) {
        await db.insert(userRoles).values({ userId, roleId: rId }).onConflictDoNothing();
      }
    }
    return userId;
  }

  // 3. Official Ministry & Clergy Accounts (No dummy altar server accounts)
  const oldDevPass = "ParishDev@2026!";
  const oldAdminPass = "SFXAltarServers@2027";

  const adminPass = process.env.SEED_ADMIN_PASSWORD?.trim() || "ParishDev@2026!";
  const sylvesterPass = process.env.SEED_SYLVESTER_PASSWORD?.trim() || "ParishDev@2026!";
  const eshitaPass = process.env.SEED_ESHITA_PASSWORD?.trim() || "ParishDev@2026!";
  const ashtonPass = process.env.SEED_ASHTON_PASSWORD?.trim() || "ParishDev@2026!";
  const priestPass = process.env.SEED_PRIEST_PASSWORD?.trim() || "ParishDev@2026!";

  const adminUserId = await ensureUser({
    email: "admin@sfxchinchwad.org",
    fullName: "System Administrator",
    password: adminPass,
    roleNames: ["super_admin", "animator"],
  });

  const sylvesterId = await ensureUser({
    email: "sylvester.gard@sfxchinchwad.org",
    fullName: "Sylvester Gard",
    password: sylvesterPass,
    roleNames: ["animator"],
  });
  const eshitaId = await ensureUser({
    email: "eshita.mascarenhas@sfxchinchwad.org",
    fullName: "Eshita Mascarenhas",
    password: eshitaPass,
    roleNames: ["animator"],
  });
  const ashtonId = await ensureUser({
    email: "ashton.john@sfxchinchwad.org",
    fullName: "Ashton John",
    password: ashtonPass,
    roleNames: ["animator"],
  });

  const priestUserId = await ensureUser({
    email: "priest@sfxchinchwad.org",
    fullName: "Rev. Fr. Julian Misquitta",
    password: priestPass,
    roleNames: ["parish_priest"],
  });

  // Ensure primary animator profiles remain linked to their user accounts if re-created
  await db
    .update(animatorProfiles)
    .set({ userId: sylvesterId })
    .where(eq(animatorProfiles.fullName, "Sylvester Gard"));
  await db
    .update(animatorProfiles)
    .set({ userId: eshitaId })
    .where(eq(animatorProfiles.fullName, "Eshita Mascarenhas"));
  await db
    .update(animatorProfiles)
    .set({ userId: ashtonId })
    .where(eq(animatorProfiles.fullName, "Ashton John"));

  // Rotate any staff/admin/priest accounts still on legacy default passwords
  const staffPasswordUpdates: Array<{ email: string; newPass: string }> = [
    { email: "admin@sfxchinchwad.org", newPass: adminPass },
    { email: "sylvester.gard@sfxchinchwad.org", newPass: sylvesterPass },
    { email: "eshita.mascarenhas@sfxchinchwad.org", newPass: eshitaPass },
    { email: "ashton.john@sfxchinchwad.org", newPass: ashtonPass },
    { email: "priest@sfxchinchwad.org", newPass: priestPass },
  ];
  for (const item of staffPasswordUpdates) {
    const [row] = await db.select().from(users).where(eq(users.email, item.email)).limit(1);
    if (
      row &&
      (verifyPassword(oldDevPass, row.passwordHash) ||
        verifyPassword(oldAdminPass, row.passwordHash) ||
        !row.encryptedPassword)
    ) {
      await db
        .update(users)
        .set({
          passwordHash: hashPassword(item.newPass),
          encryptedPassword: encryptAccountPassword(item.newPass),
          updatedAt: new Date(),
        })
        .where(eq(users.id, row.id));
    }
  }

  // 4. Animators (3 Primary Animators)
  const existingAnimators = await db.select().from(animatorProfiles);
  if (existingAnimators.length === 0) {
    await db.insert(animatorProfiles).values([
      {
        userId: sylvesterId,
        fullName: "Sylvester Gard",
        photoUrl: "/images/animators/sylvester-gard.jpg",
        designation: "Animator",
        responsibilities: "Coordination, Liturgical Formation & Feast Schedules",
        bio: "Guiding SFX ALTAR SERVERS of St. Francis Xavier's Church, Chinchwad in liturgical discipline and reverence.",
        displayOrder: 1,
        isActive: true,
        showPublicContact: false,
      },
      {
        userId: eshitaId,
        fullName: "Eshita Mascarenhas",
        designation: "Animator",
        responsibilities: "Attendance Records, Parent Communication & Training Coordination",
        bio: "Nurturing punctuality, teamwork, and spiritual growth among the altar servers and coordinating with families.",
        displayOrder: 2,
        isActive: true,
        showPublicContact: false,
      },
      {
        userId: ashtonId,
        fullName: "Ashton John",
        designation: "Animator",
        responsibilities: "Mass Duty Rosters, Practice Sessions & Sacristy Preparation",
        bio: "Mentoring altar servers in altar procedures, procession order, and solemn feast preparations.",
        displayOrder: 3,
        isActive: true,
        showPublicContact: false,
      },
    ]);
  } else {
    await db
      .update(animatorProfiles)
      .set({ photoUrl: "/images/animators/sylvester-gard.jpg", updatedAt: new Date() })
      .where(eq(animatorProfiles.fullName, "Sylvester Gard"));
  }

  // 5. Parish Priest Profile
  const existingPriests = await db.select().from(priestProfiles);
  if (existingPriests.length === 0) {
    await db.insert(priestProfiles).values({
      userId: priestUserId,
      fullName: "Rev. Fr. Julian Misquitta",
      roleTitle: "Parish Priest",
      spiritualMessage:
        "Serving at the altar of the Lord is a sacred privilege. May every altar server grow in prayer, humility, and joyful service to our parish community.",
      guidanceNotes:
        "Prepare your heart in silence before vesting, arrive on time for Mass, and carry out every liturgical gesture with reverence.",
      isCurrent: true,
      displayOrder: 1,
    });
  }

  // 6. Liturgical Duty Roles (Exact Parish Duties)
  const roleNames = [
    { name: "Cross Bearer", slug: "cross-bearer", description: "Carries the processional cross", minSeniority: "probation", displayOrder: 1 },
    { name: "Candle Bearer 1 (Procession)", slug: "candle-bearer-1", description: "Two candle bearers during the procession", minSeniority: "probation", displayOrder: 2 },
    { name: "Candle Bearer 2 (Gospel)", slug: "candle-bearer-2", description: "Two candle bearers during the Gospel", minSeniority: "probation", displayOrder: 3 },
    { name: "Boat Bearer", slug: "boat-bearer", description: "Carries the incense boat", minSeniority: "probation", displayOrder: 4 },
    { name: "Thurifer Bearer", slug: "thurifer-bearer", description: "Carries and swings the thurible", minSeniority: "probation", displayOrder: 5 },
    { name: "Main 1", slug: "main-1", description: "Two altar servers", minSeniority: "probation", displayOrder: 6 },
    { name: "Main 2", slug: "main-2", description: "Two altar servers", minSeniority: "probation", displayOrder: 7 },
    { name: "Staff Bearer (Bishop Mass)", slug: "staff-bearer", description: "One server only during Bishop Mass", minSeniority: "probation", displayOrder: 8 },
    { name: "Miter Bearer (Bishop Mass)", slug: "miter-bearer", description: "One server only during Bishop Mass", minSeniority: "probation", displayOrder: 9 },
    { name: "Sprinkler Bearer", slug: "sprinkler-bearer", description: "One or two servers", minSeniority: "probation", displayOrder: 10 },
  ];
  const validSlugs = new Set(roleNames.map((r) => r.slug));
  const existingDutyRoles = await db.select().from(dutyRoles);
  for (const existing of existingDutyRoles) {
    if (!validSlugs.has(existing.slug)) {
      await db.update(dutyRoles).set({ isActive: false }).where(eq(dutyRoles.id, existing.id));
    }
  }
  for (const dr of roleNames) {
    const existing = await db.select().from(dutyRoles).where(eq(dutyRoles.slug, dr.slug)).limit(1);
    if (!existing[0]) {
      await db.insert(dutyRoles).values(dr);
    } else {
      await db
        .update(dutyRoles)
        .set({
          name: dr.name,
          description: dr.description,
          displayOrder: dr.displayOrder,
          isActive: true,
        })
        .where(eq(dutyRoles.id, existing[0].id));
    }
  }

  // 7. Event Categories
  const existingCats = await db.select().from(eventCategories);
  if (existingCats.length === 0) {
    await db.insert(eventCategories).values([
      { name: "Sunday & Feast Masses", slug: "mass", colorHex: "#641E29", isLiturgical: true },
      { name: "Novena", slug: "novena", colorHex: "#B49A60", isLiturgical: true },
      { name: "Practice & Training", slug: "practice", colorHex: "#252525", isLiturgical: false },
      { name: "Altar Servers Meeting", slug: "meeting", colorHex: "#76736E", isLiturgical: false },
    ]);
  }

  // 8. Novenas (Velankanni & St. Francis Xavier)
  const existingNovenas = await db.select().from(novenas);
  if (existingNovenas.length === 0) {
    const [velankanni] = await db
      .insert(novenas)
      .values({
        slug: "velankanni",
        title: "Novena to Our Lady of Good Health (Velankanni)",
        patronName: "Our Lady of Good Health, Velankanni",
        traditionalDateLabel: "Traditional Feast: September 8",
        introduction:
          "The annual nine-day Novena in honour of Our Lady of Good Health, Velankanni, is a cherished time of prayer, Marian devotion, and dedicated service at the altar.",
        spiritualSignificance:
          "Altar servers prepare solemnly for the nine days of novena Masses, candlelit processions, and the Feast Day Eucharist.",
        prayersText:
          "Parish-approved novena prayers may be uploaded and updated here by the Parish Priest and Animators.",
        activeYear: 2026,
        isPublished: true,
        updatedBy: adminUserId,
      })
      .returning();

    const [sfx] = await db
      .insert(novenas)
      .values({
        slug: "st-francis-xavier",
        title: "Novena to St. Francis Xavier",
        patronName: "St. Francis Xavier — Patron of Our Parish",
        traditionalDateLabel: "Traditional Feast: December 3",
        introduction:
          "Our parish celebrates the Novena and Feast of our patron, St. Francis Xavier, with nine days of liturgical preparation and community worship.",
        spiritualSignificance:
          "Inspired by St. Francis Xavier's missionary zeal, our altar servers commit themselves to faithful, joyful service at the Eucharist.",
        prayersText:
          "Parish-approved St. Francis Xavier novena prayers may be configured here by authorized parish administrators.",
        activeYear: 2026,
        isPublished: true,
        updatedBy: adminUserId,
      })
      .returning();

    for (const nov of [velankanni!, sfx!]) {
      const days = Array.from({ length: 10 }, (_, idx) => ({
        novenaId: nov.id,
        year: 2026,
        dayNumber: idx + 1,
        theme: idx === 9 ? "Solemn Feast Day Celebration" : `Novena Day ${idx + 1}`,
        massTime: "18:30",
        reportingTime: "18:00",
        venue: "St. Francis Xavier's Church, Chinchwad",
        dressCode: "Cassock & Surplice",
        isPublished: true,
      }));
      await db.insert(novenaDays).values(days);
    }
  }

  // 9. Feasts
  const existingFeasts = await db.select().from(feasts);
  if (existingFeasts.length === 0) {
    await db.insert(feasts).values([
      {
        slug: "christmas-2026",
        title: "Christmas Eve & Christmas Day",
        feastType: "fixed",
        referenceDateLabel: "December 24–25",
        celebrationDate: "2026-12-25",
        year: 2026,
        description: "Solemnity of the Nativity of the Lord. Schedule and practices managed by Animators.",
        dressCode: "Full Ceremonial Cassock & Surplice",
        isPublished: true,
      },
      {
        slug: "holy-week-easter-2027",
        title: "Holy Week & Easter Triduum",
        feastType: "movable",
        referenceDateLabel: "Palm Sunday through Easter Sunday",
        celebrationDate: "2027-03-28",
        year: 2027,
        description: "Palm Sunday, Maundy Thursday, Good Friday, Easter Vigil, and Easter Sunday.",
        dressCode: "Full Ceremonial Cassock & Surplice",
        isPublished: true,
      },
    ]);
  }

  // 10. Announcements
  const existingAnns = await db.select().from(announcements);
  if (existingAnns.length === 0) {
    await db.insert(announcements).values([
      {
        title: "Welcome to the SFX ALTAR SERVERS Portal",
        content:
          "This platform centralizes Mass duty schedules, attendance records, novena preparations, and parent communications for St. Francis Xavier's Church, Chinchwad.",
        category: "Important Notice",
        priority: "important",
        targetAudience: "public",
        status: "published",
        isPinned: true,
        publishAt: new Date(),
        createdBy: adminUserId,
      },
      {
        title: "New Altar Server Applications Open",
        content:
          "Parents and guardians wishing to enroll their children in St. Francis Xavier's Church — SFX ALTAR SERVERS may submit an online registration form with guardian consent.",
        category: "Recruitment",
        priority: "normal",
        targetAudience: "public",
        status: "published",
        isPinned: false,
        publishAt: new Date(),
        createdBy: adminUserId,
      },
    ]);
  }

  // 11. Gallery Albums
  const existingAlbums = await db.select().from(galleryAlbums);
  if (existingAlbums.length === 0) {
    await db.insert(galleryAlbums).values([
      {
        title: "St. Francis Xavier Feast Celebrations",
        slug: "st-francis-xavier-feast-2026",
        category: "St. Francis Xavier",
        description: "Parish-approved photographs from the annual Patron Feast may be uploaded by Animators.",
        eventDate: "2026-12-03",
        eventYear: 2026,
        isPublic: true,
        isApproved: true,
        approvedBy: adminUserId,
        createdBy: adminUserId,
      },
      {
        title: "Our Lady of Good Health — Velankanni Novena",
        slug: "velankanni-novena-2026",
        category: "Our Lady of Good Health — Velankanni",
        description: "Annual Velankanni Novena and Feast photographs.",
        eventDate: "2026-09-08",
        eventYear: 2026,
        isPublic: true,
        isApproved: true,
        approvedBy: adminUserId,
        createdBy: adminUserId,
      },
    ]);
  }

  // 12. Training Modules
  const existingModules = await db.select().from(trainingModules);
  if (existingModules.length === 0) {
    await db.insert(trainingModules).values([
      {
        title: "Introduction to Altar Serving & Reverence",
        slug: "introduction-to-altar-serving",
        category: "Foundations",
        contentMarkdown:
          "Altar servers assist the priest and deacon during the Sacred Liturgy. Servers are called to attentiveness, silence in the sacristy, dignified posture, and prayerful participation.",
        checklistItems: [
          "Arrive at least 20 minutes before Mass",
          "Vest neatly in cassock and surplice",
          "Observe silence in the sacristy before the procession",
          "Maintain folded hands and reverent posture",
        ],
        displayOrder: 1,
        isPublished: true,
        approvedBy: "Parish Liturgy Team",
      },
      {
        title: "Sacred Vessels, Vestments & Liturgical Colours",
        slug: "sacred-vessels-and-vestments",
        category: "Liturgical Knowledge",
        contentMarkdown:
          "Learn the names and proper handling of the Chalice, Paten, Ciborium, Purificator, Corporal, and the liturgical colours (White, Red, Green, Violet, Rose).",
        checklistItems: [
          "Identify Chalice, Paten, and Ciborium",
          "Know when White, Red, Green, and Violet are worn",
          "Prepare the credence table neatly",
        ],
        displayOrder: 2,
        isPublished: true,
        approvedBy: "Parish Liturgy Team",
      },
      {
        title: "Thurible, Incense & Bell Ringing",
        slug: "thurible-and-bells",
        category: "Role-Specific Training",
        contentMarkdown:
          "Guidance on safe charcoal preparation, carrying the thurible and boat, and ringing the altar bells at the Epiclesis and Elevation according to parish practice.",
        checklistItems: [
          "Safe handling of charcoal and thurible",
          "Correct timing for the Epiclesis and Elevation bells",
        ],
        displayOrder: 3,
        isPublished: true,
        approvedBy: "Parish Liturgy Team",
      },
    ]);
  }

  // 13. Editable CMS Pages
  const existingAbout = await db.select().from(contentPages).where(eq(contentPages.slug, "about-us")).limit(1);
  if (!existingAbout[0]) {
    await db.insert(contentPages).values({
      slug: "about-us",
      title: "About SFX ALTAR SERVERS",
      status: "published",
      publishedAt: new Date(),
      updatedBy: adminUserId,
      sectionsJson: {
        history:
          "St. Francis Xavier's Church, Chinchwad is a Roman Catholic parish under the Diocese of Poona, located on Service Road in Kalbhor Nagar, MIDC, Chinchwad. SFX ALTAR SERVERS forms young parishioners in reverent service at the Eucharist.",
        mission:
          "To assist the clergy with dignity and devotion during liturgical celebrations while fostering faith, discipline, and fellowship among youth.",
        vision:
          "A prayerful, well-formed community of altar servers who carry the spirit of humble service from the sanctuary into daily life.",
        objectives:
          "Deepen understanding of the Sacred Liturgy; cultivate punctuality, teamwork, and responsibility; support parish novenas and feast celebrations.",
        responsibilities:
          "Arriving on time for assigned Masses, attending practices and monthly meetings, caring for vestments and sacred vessels, and maintaining exemplary conduct.",
        patronSaint:
          "St. John Berchmans & St. Tarcisius are honoured as traditional patrons of altar servers, alongside our parish patron, St. Francis Xavier.",
        animatorsMessage:
          "We welcome every young parishioner willing to serve the Lord at the altar with a generous and attentive heart. — Sylvester Gard, Eshita Mascarenhas & Ashton John",
      },
    });
  }
}

if (require.main === module) {
  seedDatabase()
    .then(() => {
      console.log("Database seed completed.");
      process.exit(0);
    })
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    });
}
