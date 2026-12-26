import { eq } from "drizzle-orm";
import { getDb } from "./index";
import {
  altarServerProfiles,
  animatorProfiles,
  announcements,
  attendanceRecords,
  attendanceSessions,
  contentPages,
  dutyAssignments,
  dutyRoles,
  eventCategories,
  events,
  feasts,
  galleryAlbums,
  groups,
  guardianLinks,
  massServices,
  mediaConsents,
  meetings,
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
import { hashPassword } from "@/lib/security";

export async function seedDatabase(): Promise<void> {
  const db = await getDb();

  // 1. Roles
  const roleDefs = [
    { name: "super_admin", label: "Super Administrator", description: "Full platform administration and security" },
    { name: "animator", label: "Animator", description: "Altar servers ministry coordinator and scheduler" },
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

  // 2. Website Settings
  const existingSettings = await db.select().from(websiteSettings).where(eq(websiteSettings.id, 1)).limit(1);
  if (!existingSettings[0]) {
    await db.insert(websiteSettings).values({
      id: 1,
      parishName: "St. Francis Xavier Church, Chinchwad",
      ministryName: "Altar Servers Ministry",
      parishAddress: "St. Francis Xavier Church, Chinchwad, Pune, Maharashtra",
      parishPhone: "Parish Office (Update in Settings)",
      parishEmail: "parish@sfxchinchwad.org",
      massTimingsSummary: "Configure Sunday & Weekday Mass timings in Administration Settings.",
      attendanceLateCountsPresent: true,
      attendanceExcludeLeave: true,
      enabledOptionalModules: {
        inventory: true,
        certificates: true,
        prayerRequests: false,
        faqs: true,
      },
    });
  }

  // Helper to upsert user + role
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
    } else {
      const [created] = await db
        .insert(users)
        .values({
          email: params.email,
          fullName: params.fullName,
          passwordHash: hashPassword(params.password),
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
        await db
          .insert(userRoles)
          .values({ userId, roleId: rId })
          .onConflictDoNothing();
      }
    }
    return userId;
  }

  // 3. Synthetic Development Users (with clear dev credentials documented in README)
  const devPass = "ParishDev@2026!";
  const adminUserId = await ensureUser({
    email: "admin@sfxchinchwad.org",
    fullName: "Ministry System Administrator",
    password: devPass,
    roleNames: ["super_admin", "animator"],
  });

  const sylvesterId = await ensureUser({
    email: "sylvester.gard@sfxchinchwad.org",
    fullName: "Sylvester Gard",
    password: devPass,
    roleNames: ["animator"],
  });
  const eshitaId = await ensureUser({
    email: "eshita.mascarenhas@sfxchinchwad.org",
    fullName: "Eshita Mascarenhas",
    password: devPass,
    roleNames: ["animator"],
  });
  const ashtonId = await ensureUser({
    email: "ashton.john@sfxchinchwad.org",
    fullName: "Ashton John",
    password: devPass,
    roleNames: ["animator"],
  });

  const priestUserId = await ensureUser({
    email: "priest@sfxchinchwad.org",
    fullName: "Parish Priest (Update in Profile)",
    password: devPass,
    roleNames: ["parish_priest"],
  });

  const serverUser1 = await ensureUser({
    email: "server.aarav@sfxchinchwad.org",
    fullName: "Aarav D'Souza (Sample)",
    password: devPass,
    roleNames: ["team_leader", "altar_server"],
  });
  const serverUser2 = await ensureUser({
    email: "server.diya@sfxchinchwad.org",
    fullName: "Diya Fernandes (Sample)",
    password: devPass,
    roleNames: ["altar_server"],
  });
  const parentUserId = await ensureUser({
    email: "parent.dsouza@sfxchinchwad.org",
    fullName: "Meera D'Souza (Sample Parent)",
    password: devPass,
    phone: "+91-9000000001",
    roleNames: ["parent"],
  });

  // 4. Animators (The 3 named animators)
  const existingAnimators = await db.select().from(animatorProfiles);
  if (existingAnimators.length === 0) {
    await db.insert(animatorProfiles).values([
      {
        userId: sylvesterId,
        fullName: "Sylvester Gard",
        designation: "Senior Animator",
        responsibilities: "Overall Ministry Coordination, Liturgical Formation & Feast Schedules",
        bio: "Serving the Altar Servers Ministry of St. Francis Xavier Church, Chinchwad, guiding young servers in liturgical discipline and reverence.",
        yearJoined: 2019,
        displayOrder: 1,
        isActive: true,
        showPublicContact: false,
      },
      {
        userId: eshitaId,
        fullName: "Eshita Mascarenhas",
        designation: "Animator",
        responsibilities: "Attendance Records, Parent Communication & Training Coordination",
        bio: "Dedicated to nurturing punctuality, teamwork, and spiritual growth among the altar servers and coordinating with families.",
        yearJoined: 2021,
        displayOrder: 2,
        isActive: true,
        showPublicContact: false,
      },
      {
        userId: ashtonId,
        fullName: "Ashton John",
        designation: "Animator",
        responsibilities: "Mass Duty Rosters, Practice Sessions & Sacristy Preparation",
        bio: "Mentoring new batches in altar procedures, procession order, and solemn feast preparations.",
        yearJoined: 2022,
        displayOrder: 3,
        isActive: true,
        showPublicContact: false,
      },
    ]);
  }

  // 5. Parish Priest Profile (non-fabricated configurable placeholder)
  const existingPriests = await db.select().from(priestProfiles);
  if (existingPriests.length === 0) {
    await db.insert(priestProfiles).values({
      userId: priestUserId,
      fullName: "Rev. Parish Priest (Update via Admin CMS)",
      roleTitle: "Parish Priest",
      spiritualMessage:
        "Serving at the altar of the Lord is a sacred privilege. May every altar server grow in prayer, humility, and joyful service to our parish community.",
      guidanceNotes:
        "Prepare your heart in silence before vesting, arrive on time for Mass, and carry out every liturgical gesture with reverence.",
      isCurrent: true,
      displayOrder: 1,
    });
  }

  // 6. Groups & Synthetic Altar Servers
  const existingGroups = await db.select().from(groups);
  let groupAId = existingGroups[0]?.id;
  let groupBId = existingGroups[1]?.id;
  if (existingGroups.length === 0) {
    const [gA, gB] = await db
      .insert(groups)
      .values([
        { name: "St. Tarcisius Group", description: "Senior & Intermediate Altar Servers", batchYear: 2024 },
        { name: "St. John Berchmans Group", description: "Junior & Newly Invested Servers", batchYear: 2026 },
      ])
      .returning();
    groupAId = gA!.id;
    groupBId = gB!.id;
  }

  const existingServers = await db.select().from(altarServerProfiles);
  let server1Id = existingServers[0]?.id;
  let server2Id = existingServers[1]?.id;
  if (existingServers.length === 0) {
    const insertedServers = await db
      .insert(altarServerProfiles)
      .values([
        {
          userId: serverUser1,
          serverCode: "SFX-AS-001",
          fullName: "Aarav D'Souza (Sample)",
          dateOfBirth: "2011-05-14",
          joiningDate: "2022-06-12",
          groupId: groupAId,
          seniorityLevel: "master_of_ceremonies",
          status: "active",
          emergencyContactName: "Meera D'Souza",
          emergencyContactPhone: "+91-9000000001",
        },
        {
          userId: serverUser2,
          serverCode: "SFX-AS-002",
          fullName: "Diya Fernandes (Sample)",
          dateOfBirth: "2013-08-22",
          joiningDate: "2024-07-07",
          groupId: groupAId,
          seniorityLevel: "senior",
          status: "active",
          emergencyContactName: "Meera D'Souza",
          emergencyContactPhone: "+91-9000000001",
        },
        {
          serverCode: "SFX-AS-003",
          fullName: "Rohan Pinto (Sample)",
          dateOfBirth: "2014-02-10",
          joiningDate: "2025-06-15",
          groupId: groupBId,
          seniorityLevel: "junior",
          status: "active",
          emergencyContactName: "Parent Contact (Sample)",
          emergencyContactPhone: "+91-9000000002",
        },
        {
          serverCode: "SFX-AS-004",
          fullName: "Clara Rodrigues (Sample)",
          dateOfBirth: "2015-11-03",
          joiningDate: "2026-08-02",
          groupId: groupBId,
          seniorityLevel: "probation",
          status: "under_training",
          emergencyContactName: "Parent Contact (Sample)",
          emergencyContactPhone: "+91-9000000003",
        },
      ])
      .returning();
    server1Id = insertedServers[0]!.id;
    server2Id = insertedServers[1]!.id;
  }

  // Parent Profile & Multi-child Guardian Links
  const existingParent = await db.select().from(parentProfiles).where(eq(parentProfiles.userId, parentUserId)).limit(1);
  if (!existingParent[0] && server1Id && server2Id) {
    const [parent] = await db
      .insert(parentProfiles)
      .values({
        userId: parentUserId,
        fullName: "Meera D'Souza (Sample Parent)",
        phone: "+91-9000000001",
        address: "Chinchwad, Pune",
      })
      .returning();
    await db.insert(guardianLinks).values([
      { parentProfileId: parent!.id, altarServerId: server1Id, relationship: "Mother", isPrimary: true, canGiveConsent: true },
      { parentProfileId: parent!.id, altarServerId: server2Id, relationship: "Guardian", isPrimary: true, canGiveConsent: true },
    ]);
    await db.insert(mediaConsents).values([
      { altarServerId: server1Id, parentProfileId: parent!.id, consentType: "gallery_photo", granted: true },
      { altarServerId: server2Id, parentProfileId: parent!.id, consentType: "gallery_photo", granted: true },
    ]);
  }

  // 7. Duty Roles
  const roleNames = [
    { name: "Master of Ceremonies", slug: "master-of-ceremonies", minSeniority: "master_of_ceremonies", displayOrder: 1 },
    { name: "Cross Bearer", slug: "cross-bearer", minSeniority: "junior", displayOrder: 2 },
    { name: "Candle Bearer", slug: "candle-bearer", minSeniority: "probation", displayOrder: 3 },
    { name: "Thurifer", slug: "thurifer", minSeniority: "senior", displayOrder: 4 },
    { name: "Boat Bearer", slug: "boat-bearer", minSeniority: "probation", displayOrder: 5 },
    { name: "Bell Server", slug: "bell-server", minSeniority: "junior", displayOrder: 6 },
    { name: "Book Bearer", slug: "book-bearer", minSeniority: "junior", displayOrder: 7 },
    { name: "Credence Table Assistant", slug: "credence-assistant", minSeniority: "probation", displayOrder: 8 },
    { name: "Procession Server", slug: "procession-server", minSeniority: "probation", displayOrder: 9 },
  ];
  const dutyRoleIds: string[] = [];
  for (const dr of roleNames) {
    const existing = await db.select().from(dutyRoles).where(eq(dutyRoles.slug, dr.slug)).limit(1);
    if (existing[0]) {
      dutyRoleIds.push(existing[0].id);
    } else {
      const [ins] = await db.insert(dutyRoles).values(dr).returning();
      dutyRoleIds.push(ins!.id);
    }
  }

  // 8. Event Categories & Sample Upcoming Events + Mass Services
  const existingCats = await db.select().from(eventCategories);
  let massCatId = existingCats[0]?.id;
  if (existingCats.length === 0) {
    const [mCat] = await db
      .insert(eventCategories)
      .values([
        { name: "Sunday & Feast Masses", slug: "mass", colorHex: "#641E29", isLiturgical: true },
        { name: "Novena", slug: "novena", colorHex: "#B49A60", isLiturgical: true },
        { name: "Practice & Training", slug: "practice", colorHex: "#252525", isLiturgical: false },
        { name: "Ministry Meeting", slug: "meeting", colorHex: "#76736E", isLiturgical: false },
      ])
      .returning();
    massCatId = mCat!.id;
  }

  const existingServices = await db.select().from(massServices);
  if (existingServices.length === 0 && server1Id && server2Id && dutyRoleIds[0] && dutyRoleIds[1]) {
    const nextSunday = "2026-12-27";
    const [evt] = await db
      .insert(events)
      .values({
        title: "Sunday Holy Mass — Morning Service",
        categoryId: massCatId,
        eventType: "mass",
        startAt: new Date("2026-12-27T08:00:00+05:30"),
        endAt: new Date("2026-12-27T09:15:00+05:30"),
        venue: "St. Francis Xavier Church, Chinchwad",
        description: "Regular Sunday Eucharistic Celebration (sample schedule — edit via portal).",
        isPublic: true,
        createdBy: adminUserId,
      })
      .returning();

    const [svc] = await db
      .insert(massServices)
      .values({
        eventId: evt!.id,
        title: "Sunday Morning Holy Mass",
        serviceDate: nextSunday,
        massTime: "08:00",
        reportingTime: "07:40",
        venue: "Main Church",
        dressCode: "Cassock & Surplice",
        status: "published",
        approvedBy: adminUserId,
        publishedAt: new Date(),
        archiveYear: 2026,
        createdBy: adminUserId,
      })
      .returning();

    await db.insert(dutyAssignments).values([
      {
        massServiceId: svc!.id,
        dutyRoleId: dutyRoleIds[0],
        altarServerId: server1Id,
        assignedBy: adminUserId,
        assignmentReason: "Senior MC rotation",
        status: "acknowledged",
        acknowledgedAt: new Date(),
      },
      {
        massServiceId: svc!.id,
        dutyRoleId: dutyRoleIds[1],
        altarServerId: server2Id,
        assignedBy: adminUserId,
        assignmentReason: "Balanced weekly duty distribution",
        status: "assigned",
      },
    ]);

    const [attSession] = await db
      .insert(attendanceSessions)
      .values({
        massServiceId: svc!.id,
        title: "Sunday Morning Mass Attendance",
        sessionType: "mass",
        sessionDate: "2026-12-20",
        status: "submitted",
        submittedBy: sylvesterId,
        submittedAt: new Date(),
      })
      .returning();

    await db.insert(attendanceRecords).values([
      { sessionId: attSession!.id, altarServerId: server1Id, status: "present", markedBy: sylvesterId, markedVia: "manual" },
      { sessionId: attSession!.id, altarServerId: server2Id, status: "present", markedBy: sylvesterId, markedVia: "manual" },
    ]);
  }

  // 9. Novenas (Velankanni & St. Francis Xavier)
  const existingNovenas = await db.select().from(novenas);
  if (existingNovenas.length === 0) {
    const [velankanni] = await db
      .insert(novenas)
      .values({
        slug: "velankanni",
        title: "Novena to Our Lady of Good Health (Velankanni)",
        patronName: "Our Lady of Good Health, Velankanni",
        traditionalDateLabel: "Traditional Feast: September 8 (Parish schedule editable annually)",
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
        traditionalDateLabel: "Traditional Feast: December 3 (Parish schedule editable annually)",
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
        theme: idx === 9 ? "Solemn Feast Day Celebration" : `Novena Day ${idx + 1} (Configure Theme)`,
        massTime: "18:30",
        reportingTime: "18:00",
        venue: "St. Francis Xavier Church, Chinchwad",
        dressCode: "Cassock & Surplice",
        isPublished: true,
      }));
      await db.insert(novenaDays).values(days);
    }
  }

  // 10. Feasts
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

  // 11. Announcements
  const existingAnns = await db.select().from(announcements);
  if (existingAnns.length === 0) {
    await db.insert(announcements).values([
      {
        title: "Welcome to the Altar Servers Ministry Portal",
        content:
          "This platform centralizes Mass duty schedules, attendance records, novena preparations, and parent communications for St. Francis Xavier Church, Chinchwad. Animators may update all notices from the administration portal.",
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
          "Parents and guardians wishing to enroll their children in the St. Francis Xavier Altar Servers Ministry may submit an online registration form with guardian consent.",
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

  // 12. Gallery Albums (empty structure ready for parish-approved photos; no fabricated photos)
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

  // 13. Training Modules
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

  // 14. Sample Meeting
  const existingMeetings = await db.select().from(meetings);
  if (existingMeetings.length === 0) {
    await db.insert(meetings).values({
      title: "Monthly Altar Servers Formation & Duty Review",
      meetingDate: "2026-12-28",
      startTime: "10:00",
      venue: "Parish Hall, St. Francis Xavier Church, Chinchwad",
      agenda: "1. Opening Prayer\n2. Review of Christmas & New Year schedules\n3. New server onboarding",
      createdBy: sylvesterId,
    });
  }

  // 15. Editable CMS Pages
  const existingAbout = await db.select().from(contentPages).where(eq(contentPages.slug, "about-us")).limit(1);
  if (!existingAbout[0]) {
    await db.insert(contentPages).values({
      slug: "about-us",
      title: "About the Altar Servers Ministry",
      status: "published",
      publishedAt: new Date(),
      updatedBy: adminUserId,
      sectionsJson: {
        history:
          "The Altar Servers Ministry at St. Francis Xavier Church, Chinchwad forms young parishioners in reverent service at the Eucharist. (Parish-specific historical milestones can be added by Animators in the CMS.)",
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
