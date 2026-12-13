"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useTheme } from "@/context/ThemeContext";
import {
  LayoutGrid,
  FolderKanban,
  CheckSquare,
  Calendar,
  Target,
  GraduationCap,
  Search,
  Briefcase,
  FileText,
  Timer,
  BarChart3,
  Award,
  FileSpreadsheet,
  Bell,
  Settings,
  LogOut,
} from "lucide-react";

const NAV_ITEMS = [
  { label: "Dashboard", href: "/", icon: LayoutGrid },
  { label: "Projects", href: "/projects", icon: FolderKanban },
  { label: "Tasks", href: "/tasks", icon: CheckSquare },
  { label: "Calendar", href: "/calendar", icon: Calendar },
  { label: "Goals", href: "/goals", icon: Target },
  { label: "Learning", href: "/learning", icon: GraduationCap },
  { label: "Research", href: "/research", icon: Search },
  { label: "Job", href: "/job", icon: Briefcase },
  { label: "Notes", href: "/notes", icon: FileText },
  { label: "Focus Timer", href: "/focus-timer", icon: Timer },
  { label: "Analytics", href: "/analytics", icon: BarChart3 },
  { label: "Achievements", href: "/achievements", icon: Award },
  { label: "Reports", href: "/reports", icon: FileSpreadsheet },
  { label: "Notifications", href: "/notifications", icon: Bell, badge: "3" },
  { label: "Settings", href: "/settings", icon: Settings },
];

export default function Sidebar({ workspaceName = "Personal Workspace" }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isNight } = useTheme();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await supabase.auth.signOut();
      router.replace("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <aside
      className={`flex w-64 shrink-0 flex-col justify-between border-r transition-colors ${
        isNight
          ? "border-slate-800/80 bg-[#0B1324] text-white"
          : "border-[#162440] bg-[#101B30] text-white"
      }`}
    >
      <div className="p-4">
        {/* Brand Header */}
        <div className="mb-6 flex items-center gap-3 px-2 pt-1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#8BEA38] text-base font-extrabold text-[#101B30]">
            L
          </div>
          <div className="min-w-0">
            <p className="text-sm font-extrabold tracking-wide text-white">
              LIVORA
            </p>
            <p className="truncate text-[11px] text-[#94A3B8]">
              Plan. Track. Grow.
            </p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                  isActive
                    ? "bg-[#8BEA38] text-[#101B30] shadow-xs"
                    : "text-[#CBD5E1] hover:bg-white/5 hover:text-white"
                }`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? "text-[#101B30]" : "text-[#94A3B8]"
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>

                {item.badge && (
                  <span
                    className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      isActive
                        ? "bg-[#101B30] text-[#8BEA38]"
                        : "bg-[#2583D8] text-white"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Footer Workspace Indicator + Logout */}
      <div className="space-y-2.5 border-t border-white/10 p-4">
        <div className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1E293B] text-xs font-bold text-white">
            {(workspaceName || "P").charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">
              {workspaceName}
            </p>
            <p className="text-[11px] text-[#20A66A]">Online • Sync Ready</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/15 hover:text-rose-200 disabled:opacity-60"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{loggingOut ? "Signing out..." : "Logout"}</span>
        </button>
      </div>
    </aside>
  );
}
