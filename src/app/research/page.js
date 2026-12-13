"use client";

import React, { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { CheckCircle2, TrendingUp, Clock, Folder } from "lucide-react";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function getStartOfPeriod(period) {
  const now = new Date();
  if (period === "month") {
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }
  // This Week (Monday start)
  const day = now.getDay(); // 0 = Sun, 1 = Mon...
  const diff = day === 0 ? 6 : day - 1;
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(now.getDate() - diff);
  return monday;
}

function getDayLabel(dateInput) {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  const idx = d.getDay(); // 0 = Sun
  return idx === 0 ? "Sun" : DAYS[idx - 1];
}

function isCompleted(status) {
  const s = String(status || "").trim().toLowerCase();
  return s === "completed" || s === "done" || s === "finished";
}

export default function AnalyticsPage() {
  const router = useRouter();
  const [period, setPeriod] = useState("week"); // "week" | "month"
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  const [tasks, setTasks] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [projectsCount, setProjectsCount] = useState(0);

  const hasLoadedRef = useRef(false);

  const loadFromDatabase = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const wsRes = await getActiveWorkspaceId();
      const workspaceId =
        typeof wsRes === "string" ? wsRes : wsRes?.workspaceId || wsRes?.id;

      const fetchRows = async (table) => {
        let res = await supabase
          .from(table)
          .select("*")
          .eq("workspace_id", workspaceId);

        if (res.error && res.error.code === "42703") {
          res = await supabase.from(table).select("*");
        }

        if (res.error) {
          if (
            res.error.code === "42P01" ||
            res.error.message?.toLowerCase().includes("does not exist")
          ) {
            return [];
          }
          throw new Error(`${table}: ${res.error.message}`);
        }
        return (res.data || []).filter((r) => !r.archived_at);
      };

      const [taskRows, sessionRows, projectRows] = await Promise.all([
        fetchRows("tasks"),
        fetchRows("focus_sessions"),
        fetchRows("projects"),
      ]);

      setTasks(taskRows);
      setSessions(sessionRows);

      const activeProjects = projectRows.filter(
        (p) => String(p.status || "active").toLowerCase() !== "archived"
      );
      setProjectsCount(activeProjects.length);
    } catch (err) {
      if (err.message?.toLowerCase().includes("sign in")) {
        router.replace("/login");
        return;
      }
      setErrorMsg(err.message || "Failed to load analytics from database.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;
    loadFromDatabase();
  }, [loadFromDatabase]);

  const stats = useMemo(() => {
    const startDate = getStartOfPeriod(period).getTime();

    const periodTasks = tasks.filter((t) => {
      const refDate = t.completed_at || t.updated_at || t.created_at;
      if (!refDate) return true;
      return new Date(refDate).getTime() >= startDate;
    });

    const completedTasksList = periodTasks.filter((t) => isCompleted(t.status));
    const completedCount = completedTasksList.length;
    const plannedCount = periodTasks.length;
    const completionRate =
      plannedCount > 0 ? Math.round((completedCount / plannedCount) * 100) : 0;

    const periodSessions = sessions.filter((s) => {
      const refDate = s.completed_at || s.created_at;
      if (!refDate) return true;
      return new Date(refDate).getTime() >= startDate;
    });

    const totalFocusMinutes = periodSessions.reduce(
      (sum, s) => sum + Number(s.duration_minutes || 0),
      0
    );
    const focusHours = Number((totalFocusMinutes / 60).toFixed(1));

    // Chart data by day (Mon - Sun)
    const dayMap = DAYS.reduce((acc, d) => {
      acc[d] = { day: d, tasks: 0, focusHours: 0 };
      return acc;
    }, {});

    for (const t of completedTasksList) {
      const dLabel = getDayLabel(t.completed_at || t.updated_at || t.created_at);
      if (dLabel && dayMap[dLabel]) {
        dayMap[dLabel].tasks += 1;
      }
    }

    for (const s of periodSessions) {
      const dLabel = getDayLabel(s.completed_at || s.created_at);
      if (dLabel && dayMap[dLabel]) {
        dayMap[dLabel].focusHours += Number(s.duration_minutes || 0) / 60;
      }
    }

    const chartRows = DAYS.map((d) => ({
      ...dayMap[d],
      focusHours: Number(dayMap[d].focusHours.toFixed(1)),
    }));

    const maxTaskVal = Math.max(1, ...chartRows.map((r) => r.tasks));
    const maxFocusVal = Math.max(1, ...chartRows.map((r) => r.focusHours));

    return {
      completedCount,
      plannedCount,
      completionRate,
      focusHours,
      chartRows,
      maxTaskVal,
      maxFocusVal,
    };
  }, [tasks, sessions, period]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      {/* Header + Period Toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Analytics</h1>
          <p className="text-sm text-slate-500">
            Track completed tasks, completion rate, focus hours, and project activity.
          </p>
        </div>

        <div className="inline-flex self-start rounded-lg border border-slate-200 bg-white p-1 shadow-2xs">
          <button
            type="button"
            onClick={() => setPeriod("week")}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              period === "week"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            This Week
          </button>
          <button
            type="button"
            onClick={() => setPeriod("month")}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              period === "month"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            This Month
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Tasks Completed</span>
            <CheckCircle2 className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : stats.completedCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Out of {stats.plannedCount} planned tasks
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Task Completion Rate</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : `${stats.completionRate}%`}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Completed ÷ planned in period
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Focus Hours</span>
            <Clock className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : `${stats.focusHours}h`}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Completed focus sessions
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Active Projects</span>
            <Folder className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : projectsCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Non-archived active projects
          </div>
        </div>
      </div>

      {/* Bar Chart Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Tasks Completed vs. Focus Hours (
              {period === "week" ? "This Week" : "This Month"})
            </h2>
            <p className="text-xs text-slate-500">
              Separate series for task execution and focus time
            </p>
          </div>

          <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
              Tasks Completed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              Focus Hours
            </span>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-7 items-end gap-3 border-b border-slate-100 pb-4 h-64">
          {stats.chartRows.map((row) => {
            const taskHeightPct = Math.max(
              4,
              Math.round((row.tasks / stats.maxTaskVal) * 100)
            );
            const focusHeightPct = Math.max(
              4,
              Math.round((row.focusHours / stats.maxFocusVal) * 100)
            );

            return (
              <div
                key={row.day}
                className="flex h-full flex-col items-center justify-end"
              >
                <div className="flex h-48 items-end justify-center gap-1.5 w-full">
                  <div
                    title={`${row.day} Tasks Completed: ${row.tasks}`}
                    className="w-3 rounded-t-full bg-blue-600 transition-all"
                    style={{
                      height: `${row.tasks > 0 ? taskHeightPct : 4}%`,
                      opacity: row.tasks > 0 ? 1 : 0.2,
                    }}
                  />
                  <div
                    title={`${row.day} Focus Hours: ${row.focusHours}h`}
                    className="w-3 rounded-t-full bg-emerald-500 transition-all"
                    style={{
                      height: `${row.focusHours > 0 ? focusHeightPct : 4}%`,
                      opacity: row.focusHours > 0 ? 1 : 0.2,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-3 grid grid-cols-7 text-center text-xs text-slate-500">
          {stats.chartRows.map((row) => (
            <span key={row.day}>{row.day}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
