"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bell,
  BookOpen,
  Calendar,
  CheckSquare,
  ClipboardList,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  LogOut,
  Menu,
  Settings,
  Shield,
  Users,
  X,
} from "lucide-react";
import type { RoleName } from "@/lib/rbac";

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  roles: RoleName[];
}

const PORTAL_NAV: NavItem[] = [
  {
    href: "/portal",
    label: "Dashboard",
    icon: <ClipboardList className="w-4 h-4" />,
    roles: ["super_admin", "animator", "parish_priest", "team_leader", "altar_server", "parent"],
  },
  {
    href: "/portal/attendance",
    label: "Attendance",
    icon: <CheckSquare className="w-4 h-4" />,
    roles: ["super_admin", "animator", "parish_priest", "team_leader", "altar_server", "parent"],
  },
  {
    href: "/portal/schedules",
    label: "Mass Schedules",
    icon: <Calendar className="w-4 h-4" />,
    roles: ["super_admin", "animator", "parish_priest", "team_leader", "altar_server", "parent"],
  },
  {
    href: "/portal/servers",
    label: "Altar Servers",
    icon: <Users className="w-4 h-4" />,
    roles: ["super_admin", "animator", "parish_priest"],
  },
  {
    href: "/portal/leave",
    label: "Leave & Availability",
    icon: <FileText className="w-4 h-4" />,
    roles: ["super_admin", "animator", "parish_priest", "team_leader", "altar_server", "parent"],
  },
  {
    href: "/portal/rally",
    label: "Annual Rally",
    icon: <Users className="w-4 h-4" />,
    roles: ["super_admin", "animator", "parish_priest", "team_leader", "altar_server", "parent"],
  },
  {
    href: "/portal/formation",
    label: "Training & Meetings",
    icon: <BookOpen className="w-4 h-4" />,
    roles: ["super_admin", "animator", "team_leader", "altar_server"],
  },
  {
    href: "/portal/registrations",
    label: "Registrations",
    icon: <Users className="w-4 h-4" />,
    roles: ["super_admin", "animator", "parish_priest"],
  },
  {
    href: "/portal/reports",
    label: "Reports & Analytics",
    icon: <FileText className="w-4 h-4" />,
    roles: ["super_admin", "animator", "parish_priest"],
  },
  {
    href: "/portal/documents",
    label: "Documents",
    icon: <FolderOpen className="w-4 h-4" />,
    roles: ["super_admin", "animator", "parish_priest", "team_leader", "altar_server", "parent"],
  },
  {
    href: "/portal/notifications",
    label: "Notifications",
    icon: <Bell className="w-4 h-4" />,
    roles: ["super_admin", "animator", "parish_priest", "team_leader", "altar_server", "parent"],
  },
  {
    href: "/portal/account",
    label: "Change Password",
    icon: <Shield className="w-4 h-4" />,
    roles: ["super_admin", "animator", "parish_priest", "team_leader", "altar_server", "parent"],
  },
  {
    href: "/portal/admin/gallery",
    label: "Gallery Admin",
    icon: <ImageIcon className="w-4 h-4" />,
    roles: ["super_admin", "animator"],
  },
  {
    href: "/portal/admin/cms",
    label: "Content & Novenas",
    icon: <FileText className="w-4 h-4" />,
    roles: ["super_admin", "animator", "parish_priest"],
  },
  {
    href: "/portal/admin/audit",
    label: "Audit Logs",
    icon: <Shield className="w-4 h-4" />,
    roles: ["super_admin"],
  },
  {
    href: "/portal/admin/settings",
    label: "Settings & Users",
    icon: <Settings className="w-4 h-4" />,
    roles: ["super_admin", "animator", "parish_priest"],
  },
];

export function PortalShell({
  user,
  unreadCount,
  children,
}: {
  user: { fullName: string; email: string; roles: RoleName[] };
  unreadCount: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem("sfx_tab_active") !== "1") {
        void fetch("/api/auth/logout", { method: "POST" }).finally(() => {
          window.location.assign("/login");
        });
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const visibleNav = PORTAL_NAV.filter((item) =>
    item.roles.some((r) => user.roles.includes(r))
  );

  async function handleLogout() {
    try {
      sessionStorage.removeItem("sfx_tab_active");
    } catch {
      // Ignore storage errors
    }
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.assign("/login");
  }

  return (
    <div className="min-h-screen flex flex-col bg-ivory">
      <header className="bg-burgundy text-white border-b border-burgundy-dark no-print">
        <div className="px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle portal navigation"
              className="lg:hidden p-1.5 border border-white/25"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <Link href="/portal" className="font-serif text-lg sm:text-xl font-semibold">
              SFX ALTAR SERVERS
            </Link>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <Link href="/" className="text-ivory/85 hover:text-white hidden sm:inline">
              Public Website
            </Link>
            <Link
              href="/portal/notifications"
              className="inline-flex items-center gap-1 text-gold-light hover:underline"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{unreadCount}</span>
            </Link>
            <span className="hidden md:inline text-ivory/90">{user.fullName}</span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 border border-white/30 px-2.5 py-1 hover:bg-white/10"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 flex">
        <aside
          className={`${
            mobileOpen ? "block" : "hidden"
          } lg:block w-64 bg-white border-r border-warmgrey-border shrink-0 no-print`}
        >
          <div className="p-4 border-b border-warmgrey-border">
            <div className="text-sm font-semibold text-charcoal">{user.fullName}</div>
            <div className="text-xs text-warmgrey capitalize">
              {user.roles.map((r) => r.replace("_", " ")).join(", ")}
            </div>
          </div>
          <nav aria-label="Portal navigation" className="p-2 space-y-0.5">
            {visibleNav.map((item) => {
              const active =
                item.href === "/portal"
                  ? pathname === "/portal"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2.5 px-3 py-2 text-sm transition-colors ${
                    active
                      ? "bg-burgundy-muted text-burgundy font-semibold border-l-2 border-burgundy"
                      : "text-charcoal/85 hover:bg-ivory hover:text-burgundy"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
          <div className="p-4 border-t border-warmgrey-border text-[11px] text-warmgrey space-y-1">
            <div className="font-semibold text-charcoal uppercase tracking-wider">
              Enquiries &amp; Discrepancies
            </div>
            <div>Sylvester: 9527561595</div>
            <div>Eshita: 9518386013</div>
            <div>Ashton: 9119461367</div>
          </div>
        </aside>

        <main id="main-content" className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl">
          {children}
        </main>
      </div>
    </div>
  );
}
