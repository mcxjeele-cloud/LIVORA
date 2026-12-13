"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { getTimeGreeting } from "@/lib/greeting";
import { useTheme } from "@/context/ThemeContext";
import {
  FolderKanban,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  Plus,
  BarChart3,
  FileSpreadsheet,
  Settings,
  Sun,
  Moon,
} from "lucide-react";

export default function DashboardPage() {
  const router = useRouter();
  const { isNight, toggleTheme } = useTheme();

  const [loading, setLoading] = useState(true);
  const [userName, setUserName] = useState("");
  const [workspaceName, setWorkspaceName] = useState("Personal Workspace");
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [errorMsg, setErrorMsg] = useState("");
  const [greeting, setGreeting] = useState("Subax wanaagsan");

  const hasLoadedRef = useRef(false);

  useEffect(() => {
    setGreeting(getTimeGreeting(new Date()));
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const { user, workspaceId } = await getActiveWorkspaceId();

      const metaName =
        user.user_metadata?.display_name ||
        (user.email ? user.email.split("@")[0] : "User");
      setUserName(metaName);

      const [
        { data: wsData },
        { data: projectRows, error: pErr },
        { data: taskRows, error: tErr },
      ] = await Promise.all([
        supabase
          .from("workspaces")
          .select("name")
          .eq("id", workspaceId)
          .maybeSingle(),
        supabase
          .from("projects")
          .select("id, title, status, priority, created_at")
          .eq("workspace_id", workspaceId)
          .is("archived_at", null)
          .order("created_at", { ascending: false }),
        supabase
          .from("tasks")
          .select("id, title, status, priority, due_at, project_id, created_at")
          .eq("workspace_id", workspaceId)
          .is("archived_at", null)
          .order("created_at", { ascending: false }),
      ]);

      if (pErr) throw pErr;
      if (tErr) throw tErr;

      if (wsData?.name) {
        setWorkspaceName(wsData.name);
      }

      setProjects(projectRows || []);
      setTasks(taskRows || []);
    } catch (err) {
      if (err.message?.includes("sign in")) {
        router.replace("/login");
        return;
      }
      setErrorMsg(err.message || "Failed to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;
    loadDashboard();
  }, [loadDashboard]);

  const activeProjectsCount = projects.filter(
    (p) => (p.status || "").toLowerCase() !== "archived"
  ).length;
  const completedTasksCount = tasks.filter(
    (t) => t.status === "Completed"
  ).length;
  const pendingTasksCount = tasks.length - completedTasksCount;
  const completionRate =
    tasks.length > 0 ? Math.round((completedTasksCount / tasks.length) * 100) : 0;

  const projectMap = Object.fromEntries(projects.map((p) => [p.id, p.title]));

  if (loading) {
    return (
      <div
        className={`mx-auto max-w-4xl rounded-2xl border p-10 text-center text-sm ${
          isNight
            ? "border-slate-800 bg-[#101B30] text-slate-300"
            : "border-[#E4E9ED] bg-white text-[#687785]"
        }`}
      >
        Loading LIVORA dashboard...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-[#8BEA38]/25 px-3 py-1 text-xs font-bold">
            <span className={isNight ? "text-[#8BEA38]" : "text-[#101B30]"}>
              {workspaceName}
            </span>
          </div>
          <h1
            className={`mt-2 text-2xl font-bold tracking-tight ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {greeting}, {userName}
          </h1>
          <p
            className={`mt-1 text-sm ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            Dashboard
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              isNight
                ? "border-slate-700 bg-[#101B30] text-[#8BEA38] hover:bg-slate-800"
                : "border-[#E4E9ED] bg-white text-[#101B30] hover:bg-[#F5F7F8]"
            }`}
          >
            {isNight ? (
              <>
                <Sun className="h-3.5 w-3.5 text-[#8BEA38]" />
                <span>Day Mode</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-[#101B30]" />
                <span>Night Mode</span>
              </>
            )}
          </button>

          <Link
            href="/projects"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
              isNight
                ? "border-slate-700 bg-[#101B30] text-slate-100 hover:bg-slate-800"
                : "border-[#E4E9ED] bg-white text-[#17212B] hover:bg-[#F5F7F8]"
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Project</span>
          </Link>

          <Link
            href="/tasks"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#8BEA38] px-4 py-2 text-xs font-semibold text-[#101B30] transition hover:brightness-95"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            <span>Go to Tasks</span>
          </Link>
        </div>
      </header>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {errorMsg}
        </div>
      )}

      {/* KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div
          className={`rounded-2xl border p-5 transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-sm font-medium ${
                isNight ? "text-slate-400" : "text-[#687785]"
              }`}
            >
              Active Projects
            </span>
            <FolderKanban className="h-4 w-4 text-[#2583D8]" />
          </div>
          <p
            className={`mt-3 text-3xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {activeProjectsCount}
          </p>
          <p
            className={`mt-1 text-xs ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            Total projects in workspace
          </p>
        </div>

        <div
          className={`rounded-2xl border p-5 transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-sm font-medium ${
                isNight ? "text-slate-400" : "text-[#687785]"
              }`}
            >
              Pending Tasks
            </span>
            <Clock className="h-4 w-4 text-[#2583D8]" />
          </div>
          <p
            className={`mt-3 text-3xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {pendingTasksCount}
          </p>
          <p
            className={`mt-1 text-xs ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            Awaiting completion
          </p>
        </div>

        <div
          className={`rounded-2xl border p-5 transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-sm font-medium ${
                isNight ? "text-slate-400" : "text-[#687785]"
              }`}
            >
              Completed Tasks
            </span>
            <CheckCircle2 className="h-4 w-4 text-[#20A66A]" />
          </div>
          <p
            className={`mt-3 text-3xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {completedTasksCount}
          </p>
          <p
            className={`mt-1 text-xs ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            Marked done in Supabase
          </p>
        </div>

        <div
          className={`rounded-2xl border p-5 transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-sm font-medium ${
                isNight ? "text-slate-400" : "text-[#687785]"
              }`}
            >
              Completion Rate
            </span>
            <BarChart3 className="h-4 w-4 text-[#20A66A]" />
          </div>
          <p
            className={`mt-3 text-3xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {completionRate}%
          </p>
          <p
            className={`mt-1 text-xs ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            {completedTasksCount} of {tasks.length} tasks done
          </p>
        </div>
      </section>

      {/* Recent Tasks & Workspace Projects */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div
          className={`rounded-2xl border p-6 lg:col-span-7 space-y-4 transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <div
            className={`flex items-center justify-between border-b pb-3 ${
              isNight ? "border-slate-800" : "border-[#E4E9ED]"
            }`}
          >
            <h2
              className={`text-base font-bold ${
                isNight ? "text-white" : "text-[#17212B]"
              }`}
            >
              Recent Tasks
            </h2>
            <Link
              href="/tasks"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2583D8] hover:underline"
            >
              <span>View all</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {tasks.length === 0 ? (
            <p
              className={`py-6 text-center text-sm ${
                isNight ? "text-slate-400" : "text-[#687785]"
              }`}
            >
              No tasks yet. Head to Tasks to add your first task.
            </p>
          ) : (
            <div
              className={`divide-y ${
                isNight ? "divide-slate-800" : "divide-[#E4E9ED]"
              }`}
            >
              {tasks.slice(0, 6).map((task) => {
                const isDone = task.status === "Completed";
                return (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-semibold truncate ${
                          isDone
                            ? "line-through text-slate-500"
                            : isNight
                            ? "text-slate-100"
                            : "text-[#17212B]"
                        }`}
                      >
                        {task.title}
                      </p>
                      <p
                        className={`text-xs ${
                          isNight ? "text-slate-400" : "text-[#687785]"
                        }`}
                      >
                        {task.project_id
                          ? projectMap[task.project_id] || "Linked Project"
                          : "General / No Project"}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold ${
                        isDone
                          ? "bg-[#20A66A]/15 text-[#20A66A]"
                          : isNight
                          ? "border border-slate-700 bg-slate-900 text-slate-200"
                          : "border border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B]"
                      }`}
                    >
                      {task.status}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div
          className={`rounded-2xl border p-6 lg:col-span-5 space-y-4 transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <div
            className={`flex items-center justify-between border-b pb-3 ${
              isNight ? "border-slate-800" : "border-[#E4E9ED]"
            }`}
          >
            <h2
              className={`text-base font-bold ${
                isNight ? "text-white" : "text-[#17212B]"
              }`}
            >
              Workspace Projects
            </h2>
            <Link
              href="/projects"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2583D8] hover:underline"
            >
              <span>Manage</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {projects.length === 0 ? (
            <p
              className={`py-6 text-center text-sm ${
                isNight ? "text-slate-400" : "text-[#687785]"
              }`}
            >
              No projects yet. Create a project to group your tasks.
            </p>
          ) : (
            <div className="space-y-2.5">
              {projects.slice(0, 5).map((proj) => (
                <div
                  key={proj.id}
                  className={`flex items-center justify-between rounded-xl border px-4 py-3 ${
                    isNight
                      ? "border-slate-800 bg-slate-900/70"
                      : "border-[#E4E9ED] bg-[#F5F7F8]/60"
                  }`}
                >
                  <div>
                    <p
                      className={`text-sm font-semibold ${
                        isNight ? "text-white" : "text-[#17212B]"
                      }`}
                    >
                      {proj.title}
                    </p>
                    <p
                      className={`text-xs ${
                        isNight ? "text-slate-400" : "text-[#687785]"
                      }`}
                    >
                      {proj.status || "Active"} • {proj.priority || "Medium"}
                    </p>
                  </div>
                  <span
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold border ${
                      isNight
                        ? "border-slate-700 bg-[#101B30] text-slate-200"
                        : "border-[#E4E9ED] bg-white text-[#17212B]"
                    }`}
                  >
                    Project
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 pt-2">
            <Link
              href="/analytics"
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                isNight
                  ? "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                  : "border-[#E4E9ED] text-[#17212B] hover:bg-[#F5F7F8]"
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5 text-[#2583D8]" />
              <span>Analytics</span>
            </Link>
            <Link
              href="/reports"
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                isNight
                  ? "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                  : "border-[#E4E9ED] text-[#17212B] hover:bg-[#F5F7F8]"
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#20A66A]" />
              <span>Reports</span>
            </Link>
            <Link
              href="/settings"
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                isNight
                  ? "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                  : "border-[#E4E9ED] text-[#17212B] hover:bg-[#F5F7F8]"
              }`}
            >
              <Settings className="h-3.5 w-3.5 text-[#687785]" />
              <span>Settings</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
