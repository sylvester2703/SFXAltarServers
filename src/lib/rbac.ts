export type RoleName =
  | "super_admin"
  | "animator"
  | "parish_priest"
  | "team_leader"
  | "altar_server"
  | "parent"
  | "public";

export type Permission =
  | "users:manage"
  | "roles:assign"
  | "settings:manage"
  | "audit:view"
  | "servers:view_all"
  | "servers:manage"
  | "attendance:mark"
  | "attendance:preliminary"
  | "attendance:correct"
  | "attendance:view_all"
  | "schedules:manage"
  | "schedules:approve"
  | "schedules:view_internal"
  | "events:manage"
  | "novenas:manage"
  | "announcements:manage"
  | "gallery:manage"
  | "gallery:approve"
  | "registrations:review"
  | "leave:review"
  | "leave:submit"
  | "training:manage"
  | "reports:generate"
  | "documents:manage"
  | "documents:view_internal"
  | "cms:manage"
  | "priest:message"
  | "parent:view_linked"
  | "parent:consent"
  | "server:self";

export const ROLE_LABELS: Record<RoleName, string> = {
  super_admin: "Super Administrator",
  animator: "Animator",
  parish_priest: "Parish Priest",
  team_leader: "Senior Altar Server / Team Leader",
  altar_server: "Altar Server",
  parent: "Parent / Guardian",
  public: "Public Visitor",
};

const ROLE_PERMISSIONS: Record<RoleName, Permission[]> = {
  super_admin: [
    "users:manage",
    "roles:assign",
    "settings:manage",
    "audit:view",
    "servers:view_all",
    "servers:manage",
    "attendance:mark",
    "attendance:preliminary",
    "attendance:correct",
    "attendance:view_all",
    "schedules:manage",
    "schedules:approve",
    "schedules:view_internal",
    "events:manage",
    "novenas:manage",
    "announcements:manage",
    "gallery:manage",
    "gallery:approve",
    "registrations:review",
    "leave:review",
    "leave:submit",
    "training:manage",
    "reports:generate",
    "documents:manage",
    "documents:view_internal",
    "cms:manage",
    "priest:message",
  ],
  animator: [
    "servers:view_all",
    "servers:manage",
    "attendance:mark",
    "attendance:preliminary",
    "attendance:correct",
    "attendance:view_all",
    "schedules:manage",
    "schedules:approve",
    "schedules:view_internal",
    "events:manage",
    "novenas:manage",
    "announcements:manage",
    "gallery:manage",
    "gallery:approve",
    "registrations:review",
    "leave:review",
    "training:manage",
    "reports:generate",
    "documents:manage",
    "documents:view_internal",
    "cms:manage",
  ],
  parish_priest: [
    "servers:view_all",
    "attendance:mark",
    "attendance:preliminary",
    "attendance:view_all",
    "schedules:approve",
    "schedules:view_internal",
    "registrations:review",
    "gallery:approve",
    "reports:generate",
    "documents:view_internal",
    "priest:message",
  ],
  team_leader: [
    "attendance:preliminary",
    "schedules:view_internal",
    "documents:view_internal",
    "leave:submit",
    "server:self",
  ],
  altar_server: [
    "schedules:view_internal",
    "documents:view_internal",
    "leave:submit",
    "server:self",
  ],
  parent: [
    "parent:view_linked",
    "parent:consent",
    "leave:submit",
    "documents:view_internal",
  ],
  public: [],
};

export const PRIVILEGED_ROLES: RoleName[] = ["super_admin", "animator", "parish_priest"];

export function getPermissionsForRoles(userRoles: RoleName[]): Set<Permission> {
  const perms = new Set<Permission>();
  for (const role of userRoles) {
    const list = ROLE_PERMISSIONS[role] ?? [];
    for (const p of list) {
      perms.add(p);
    }
  }
  return perms;
}

export function hasPermission(userRoles: RoleName[], permission: Permission): boolean {
  return getPermissionsForRoles(userRoles).has(permission);
}

export function hasAnyRole(userRoles: RoleName[], allowed: RoleName[]): boolean {
  return userRoles.some((r) => allowed.includes(r));
}

export function canAccessServerRecord(params: {
  viewerRoles: RoleName[];
  viewerServerId?: string | null;
  linkedChildServerIds?: string[];
  targetServerId: string;
}): boolean {
  if (hasPermission(params.viewerRoles, "servers:view_all")) {
    return true;
  }
  if (params.viewerServerId && params.viewerServerId === params.targetServerId) {
    return true;
  }
  if (
    params.viewerRoles.includes("parent") &&
    params.linkedChildServerIds?.includes(params.targetServerId)
  ) {
    return true;
  }
  return false;
}
