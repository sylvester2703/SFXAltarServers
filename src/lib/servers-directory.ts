import { asc } from "drizzle-orm";
import { ensureDatabaseReady } from "@/db/bootstrap";
import { getDb } from "@/db";
import {
  altarServerProfiles,
  guardianLinks,
  parentProfiles,
  users,
} from "@/db/schema";
import { decryptAccountPassword } from "./security";

export interface EnrichedServerRow {
  id: string;
  userId: string | null;
  serverCode: string;
  fullName: string;
  dateOfBirth: string | null;
  joiningDate: string | null;
  groupId: string | null;
  seniorityLevel: string;
  status: string;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  fatherEmail: string | null;
  motherEmail: string | null;
  secondaryPhone: string | null;
  secondaryEmail: string | null;
  animatorNotes: string | null;
  serverLoginEmail: string | null;
  serverPassword: string | null;
  parentName: string | null;
  parentPhone: string | null;
  parentLoginEmail: string | null;
  parentPassword: string | null;
}

export async function fetchEnrichedServers(isAdmin: boolean): Promise<EnrichedServerRow[]> {
  await ensureDatabaseReady();
  const db = await getDb();
  const [servers, allUsers, allLinks, allParents] = await Promise.all([
    db.select().from(altarServerProfiles).orderBy(asc(altarServerProfiles.serverCode)),
    db
      .select({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        encryptedPassword: users.encryptedPassword,
      })
      .from(users),
    db.select().from(guardianLinks),
    db.select().from(parentProfiles),
  ]);

  const userById = new Map(allUsers.map((u) => [u.id, u]));
  const parentById = new Map(allParents.map((p) => [p.id, p]));
  const linkByServerId = new Map<string, typeof allLinks[number]>();
  for (const link of allLinks) {
    if (!linkByServerId.has(link.altarServerId)) {
      linkByServerId.set(link.altarServerId, link);
    }
  }

  return servers.map((s) => {
    const srvUser = s.userId ? userById.get(s.userId) : undefined;
    const link = linkByServerId.get(s.id);
    const parentProf = link ? parentById.get(link.parentProfileId) : undefined;
    const parentUser = parentProf ? userById.get(parentProf.userId) : undefined;

    return {
      id: s.id,
      userId: s.userId,
      serverCode: s.serverCode,
      fullName: s.fullName,
      dateOfBirth: s.dateOfBirth,
      joiningDate: s.joiningDate,
      groupId: s.groupId,
      seniorityLevel: s.seniorityLevel,
      status: s.status,
      emergencyContactName: s.emergencyContactName,
      emergencyContactPhone: s.emergencyContactPhone,
      fatherEmail: s.fatherEmail,
      motherEmail: s.motherEmail,
      secondaryPhone: s.secondaryPhone,
      secondaryEmail: s.secondaryEmail,
      animatorNotes: s.animatorNotes,
      serverLoginEmail: srvUser?.email ?? null,
      serverPassword: isAdmin ? decryptAccountPassword(srvUser?.encryptedPassword) : null,
      parentName: parentProf?.fullName ?? s.emergencyContactName ?? null,
      parentPhone: parentProf?.phone ?? s.emergencyContactPhone ?? null,
      parentLoginEmail: parentUser?.email ?? null,
      parentPassword: isAdmin ? decryptAccountPassword(parentUser?.encryptedPassword) : null,
    };
  });
}
