"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardList,
  Award,
  Users,
  FileSpreadsheet,
  RotateCw,
  SlidersHorizontal,
  BarChart3,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  User as UserNavIcon,
  UserCog,
  Settings,
  LogOut
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getUserDisplayName, getUserRoleLabel } from "@/lib/auth";
import { UserAvatar } from "@/components/ui/avatar";
import { useAuth, useLanguage } from "@/app/providers";

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen: boolean;
}

interface NavItem {
  title: string;
  titleKm: string;
  href: string;
  icon: React.ElementType;
  roles?: string[];
}

export function Sidebar({ collapsed, onToggle, mobileOpen }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, setUser } = useAuth();
  const { locale } = useLanguage();
  const displayName = getUserDisplayName(user);
  const roleLabel = getUserRoleLabel(user, locale);
  const [avatarTimestamp, setAvatarTimestamp] = useState<number>(0);
  const userRoles = user?.roles || [];
  const isSuperAdmin = user?.is_superuser || user?.is_staff || userRoles.includes("SUPER_ADMIN") || userRoles.includes("ADMIN");
  const isHRAdmin = isSuperAdmin || userRoles.includes("HR_ADMIN");
  const isTeacher = user?.user_type === "TEACHER" || userRoles.includes("TEACHER");

  useEffect(() => {
    const onAvatarUpdated = () => setAvatarTimestamp(Date.now());
    window.addEventListener("avatar-updated", onAvatarUpdated);
    return () => window.removeEventListener("avatar-updated", onAvatarUpdated);
  }, []);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
      router.push("/login");
      router.refresh();
    }
  };

  const navItems: NavItem[] = [
    {
      title: "Dashboard",
      titleKm: "ផ្ទាំងគ្រប់គ្រង",
      href: "/dashboard",
      icon: LayoutDashboard,
    },
    {
      title: "My Evaluations",
      titleKm: "ការវាយតម្លៃរបស់ខ្ញុំ",
      href: "/my-evaluations",
      icon: ClipboardList,
    },
    {
      title: "My Results",
      titleKm: "លទ្ធផលរបស់ខ្ញុំ",
      href: "/my-results",
      icon: Award,
    },
    {
      title: isHRAdmin ? "Teacher Reports" : "Student Reports",
      titleKm: isHRAdmin ? "របាយការណ៍គ្រូបង្រៀន" : "របាយការណ៍សិស្សនិស្សិត",
      href: "/team-reviews",
      icon: Users,
      roles: ["ADMIN", "SUPER_ADMIN", "HR_ADMIN", "TEACHER"],
    },
    {
      title: "Calibration Board",
      titleKm: "កែតម្រូវពិន្ទុ",
      href: "/admin/calibration",
      icon: SlidersHorizontal,
      roles: ["ADMIN", "SUPER_ADMIN", "HR_ADMIN"],
    },
    {
      title: "Forms Builder",
      titleKm: "ទម្រង់វាយតម្លៃ",
      href: "/admin/forms",
      icon: FileSpreadsheet,
      roles: ["ADMIN", "SUPER_ADMIN", "HR_ADMIN", "TEACHER"],
    },
    {
      title: "Cycles & Scope",
      titleKm: "វដ្តវាយតម្លៃ",
      href: "/admin/cycles",
      icon: RotateCw,
      roles: ["ADMIN", "SUPER_ADMIN", "HR_ADMIN"],
    },
    {
      title: "Results & Reports",
      titleKm: "លទ្ធផល និងរបាយការណ៍",
      href: "/reports",
      icon: BarChart3,
      roles: ["ADMIN", "SUPER_ADMIN", "HR_ADMIN", "TEACHER"],
    },
    {
      title: "My Profile",
      titleKm: "គណនី និងរបាយការណ៍ផ្ទាល់ខ្លួន",
      href: "/profile",
      icon: UserNavIcon,
    },
    {
      title: "Settings",
      titleKm: "ការកំណត់គណនី",
      href: "/profile?tab=SETTINGS",
      icon: Settings,
    },
    {
      title: "User Management",
      titleKm: "គ្រប់គ្រងអ្នកប្រើប្រាស់",
      href: "/admin/users",
      icon: UserCog,
      roles: ["ADMIN", "SUPER_ADMIN", "HR_ADMIN"],
    },
    {
      title: "System Admin",
      titleKm: "ការគ្រប់គ្រងប្រព័ន្ធ",
      href: "/admin/settings",
      icon: ShieldCheck,
      roles: ["ADMIN", "SUPER_ADMIN"],
    },
  ];

  const filteredNavItems = navItems.filter((item) => {
    if (!item.roles) return true;
    if (isSuperAdmin) return true;
    if (isTeacher && item.roles.includes("TEACHER")) return true;
    return item.roles.some((r) => userRoles.includes(r));
  });

  const navGroups = [
    { title: "Overview", items: filteredNavItems.filter((item) => ["Dashboard"].includes(item.title)) },
    { title: "Evaluations", items: filteredNavItems.filter((item) => ["My Evaluations", "My Results", "Teacher Reports", "Student Reports", "Calibration Board"].includes(item.title)) },
    { title: "Administration", items: filteredNavItems.filter((item) => ["Forms Builder", "Cycles & Scope", "Results & Reports", "User Management", "System Admin"].includes(item.title)) },
    { title: "Account", items: filteredNavItems.filter((item) => ["My Profile", "Settings"].includes(item.title)) },
  ].filter((group) => group.items.length > 0);

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-50 h-screen md:sticky flex flex-col bg-[#0F2E24] text-white border-r border-white/5 transition-transform md:transition-all duration-300 shadow-sm",
        mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0",
        collapsed ? "w-20" : "w-64"
      )}
    >
      {/* Brand Header */}
      <div className="h-16 shrink-0 flex items-center justify-between px-4 border-b border-white/10">
        <Link href="/dashboard" className="flex items-center gap-3 overflow-hidden">
          <div className="w-10 h-10 rounded-xl bg-[#A3E635] text-[#0F2E24] flex items-center justify-center shadow-md shrink-0">
            <GraduationCap className="w-6 h-6" />
          </div>
          {!collapsed && (
            <div className="flex flex-col truncate">
              <span className="font-bold text-sm tracking-tight text-white">
                Evaluation System
              </span>
              <span className="text-[10px] text-emerald-100/70 uppercase tracking-wider font-medium">
                Oracle 23ai Engine
              </span>
            </div>
          )}
        </Link>
        <button
          onClick={onToggle}
          className="p-1.5 rounded-lg text-emerald-100/70 hover:text-white hover:bg-white/10 transition-colors shrink-0"
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation Items */}
      <nav className="min-h-0 flex-1 overflow-y-auto px-3 py-4 flex flex-col gap-4">
        {navGroups.map((group) => (
          <div key={group.title} className="space-y-1.5">
            {!collapsed && (
              <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-100/70">
                {group.title}
              </p>
            )}
            {group.items.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3.5 px-3 py-2.5 rounded-xl font-medium text-sm transition-all group relative",
                    isActive
                      ? "bg-[#1E4D3D] text-white shadow-sm"
                      : "text-emerald-50/75 hover:text-white hover:bg-white/10"
                  )}
                  title={collapsed ? (locale === "km" ? item.titleKm : item.title) : undefined}
                >
                  <Icon className={cn("w-5 h-5 shrink-0", isActive ? "text-[#A3E635]" : "text-emerald-100/60 group-hover:text-white")} />
                  {!collapsed && (
                    <span className="truncate">{locale === "km" ? item.titleKm : item.title}</span>
                  )}
                  {collapsed && isActive && (
                    <div className="absolute right-1 w-1.5 h-1.5 rounded-full bg-[#A3E635]" />
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Footer account and system status */}
      {!collapsed && (
        <div className="relative z-20 shrink-0 border-t border-white/10 px-4 py-3 pb-4 space-y-2 bg-[#0F2E24]">
          <div className="w-full px-2.5 py-2 rounded-xl bg-white/[0.06] border border-white/10 flex items-center gap-2.5 overflow-hidden">
            <div className="w-2 h-2 rounded-full bg-[#A3E635]" />
            <p className="truncate text-[10px] text-emerald-50/80">Oracle DB Free · PKG_EVALUATION Valid</p>
          </div>
          <div className="flex items-center gap-2.5 rounded-xl px-1.5 py-1.5">
            <Link href="/profile" aria-label="Open profile" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg hover:bg-white/10 transition-colors">
              <UserAvatar
                userId={user?.id}
                name={displayName}
                size={32}
                timestamp={avatarTimestamp}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">{displayName}</p>
                <p className="truncate text-[10px] text-emerald-100/80">{roleLabel}</p>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="p-1.5 shrink-0 rounded-lg text-emerald-100/70 hover:text-white hover:bg-white/10"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
