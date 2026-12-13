"use client";

import React, { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { useTheme } from "@/context/ThemeContext";
import {
  FileSpreadsheet,
  Download,
  Printer,
  RefreshCw,
  CheckCircle2,
  Target,
  Timer,
  StickyNote,
  GraduationCap,
} from "lucide-react";

const PERIODS = [
  { id: "week", label: "This Week" },
  { id: "month", label: "This Month" },
  { id: "all", label: "All Time" },
];

function getStartDate(period, baseTimeMs) {
  if (period === "all" || baseTimeMs === null || baseTimeMs === undefined) {
    return null;
  }
  const now = new Date(baseTimeMs);
  if (period === "month") {
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }
  const day = now.getDay();
  const diff = day === 0 ? 6 : day - 1;
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(now.getDate() - diff);
  return monday;
}

function inPeriod(dateValue, startDate) {
  if (!startDate) return true;
  if (!dateValue) return true;
  const ts = new Date(dateValue).getTime();
  if (Number.isNaN(ts)) return true;
  return ts >= startDate.getTime();
}

function formatDateDisplay(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString();
}

function escapeCsvCell(val) {
  const str = String(val ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function ReportsPage() {
  const router = useRouter();
  const { isNight } = useTheme();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [referenceTimeMs, setReferenceTimeMs] = useState(null);

  const [period, setPeriod] = useState("week");
  const [moduleFilter, setModuleFilter] = useState("All");

  const [tasks, setTasks] = useState([]);
  const [goals, setGoals] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [notes, setNotes] = useState([]);
  const [learningItems, setLearningItems] = useState([]);

  const hasLoadedRef = useRef(false);

  const fetchRows = useCallback(async (table, workspaceId) => {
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
  }, []);

  const loadReportsData = useCallback(
    async (isManual = false) => {
      if (isManual) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorMsg("");

      try {
        setReferenceTimeMs(Date.now());

        const wsRes = await getActiveWorkspaceId();
        const workspaceId =
          typeof wsRes === "string"
            ? wsRes
            : wsRes?.workspaceId || wsRes?.id || null;

        const [taskRows, goalRows, sessionRows, noteRows, learnRows] =
          await Promise.all([
            fetchRows("tasks", workspaceId),
            fetchRows("goals", workspaceId),
            fetchRows("focus_sessions", workspaceId),
            fetchRows("notes", workspaceId),
            fetchRows("learning_items", workspaceId),
          ]);

        setTasks(taskRows);
        setGoals(goalRows);
        setSessions(sessionRows);
        setNotes(noteRows);
        setLearningItems(learnRows);
      } catch (err) {
        if (err.message?.toLowerCase().includes("sign in")) {
          router.replace("/login");
          return;
        }
        setErrorMsg(err.message || "Failed to load reports data.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [router, fetchRows]
  );

  useEffect(() => {
    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;
    setReferenceTimeMs(Date.now());
    loadReportsData(false);
  }, [loadReportsData]);

  const reportData = useMemo(() => {
    const startDate = getStartDate(period, referenceTimeMs);

    const fTasks = tasks.filter((t) =>
      inPeriod(t.completed_at || t.updated_at || t.created_at, startDate)
    );
    const fGoals = goals.filter((g) => inPeriod(g.created_at, startDate));
    const fSessions = sessions.filter((s) =>
      inPeriod(s.completed_at || s.created_at, startDate)
    );
    const fNotes = notes.filter((n) =>
      inPeriod(n.updated_at || n.created_at, startDate)
    );
    const fLearning = learningItems.filter((l) =>
      inPeriod(l.created_at, startDate)
    );

    const ledgerRows = [
      ...fTasks.map((t) => ({
        id: `task-${t.id}`,
        module: "Tasks",
        title: t.title || "Untitled Task",
        status: t.status || "Pending",
        metric: t.priority ? `${t.priority} Priority` : "Task",
        date: t.completed_at || t.updated_at || t.created_at,
      })),
      ...fGoals.map((g) => {
        const target = Math.max(1, Number(g.target_value || 100));
        const current = Number(g.current_value || 0);
        const pct = Math.min(100, Math.round((current / target) * 100));
        return {
          id: `goal-${g.id}`,
          module: "Goals",
          title: g.title || "Untitled Goal",
          status: g.status || "Active",
          metric: `${current}/${target} ${g.unit || "%"} (${pct}%)`,
          date: g.created_at,
        };
      }),
      ...fSessions.map((s) => ({
        id: `session-${s.id}`,
        module: "Focus Sessions",
        title: s.title || `${s.session_type || "Focus"} Session`,
        status: "Logged",
        metric: `${Number(s.duration_minutes || 0)} mins (${
          s.session_type || "Focus"
        })`,
        date: s.completed_at || s.created_at,
      })),
      ...fNotes.map((n) => ({
        id: `note-${n.id}`,
        module: "Notes",
        title: n.title || "Untitled Note",
        status: n.is_pinned ? "Pinned" : "Saved",
        metric: n.category || "General",
        date: n.updated_at || n.created_at,
      })),
      ...fLearning.map((l) => {
        const total = Math.max(1, Number(l.total_lessons || 1));
        const done = Number(l.completed_lessons || 0);
        const pct = Math.min(100, Math.round((done / total) * 100));
        return {
          id: `learn-${l.id}`,
          module: "Learning",
          title: l.title || "Untitled Course",
          status: l.status || "In Progress",
          metric: `${done}/${total} lessons (${pct}%)`,
          date: l.created_at,
        };
      }),
    ].sort((a, b) => {
      const timeA = a.date ? new Date(a.date).getTime() : 0;
      const timeB = b.date ? new Date(b.date).getTime() : 0;
      return timeB - timeA;
    });

    const filteredRows =
      moduleFilter === "All"
        ? ledgerRows
        : ledgerRows.filter((r) => r.module === moduleFilter);

    const totalFocusMinutes = fSessions.reduce(
      (sum, s) => sum + Number(s.duration_minutes || 0),
      0
    );

    return {
      tasksCount: fTasks.length,
      goalsCount: fGoals.length,
      sessionsCount: fSessions.length,
      totalFocusMinutes,
      notesCount: fNotes.length,
      learningCount: fLearning.length,
      filteredRows,
    };
  }, [
    tasks,
    goals,
    sessions,
    notes,
    learningItems,
    period,
    moduleFilter,
    referenceTimeMs,
  ]);

  const handleExportCsv = () => {
    const headers = ["Module", "Title", "Status", "Details / Metric", "Date"];
    const lines = [
      headers.map(escapeCsvCell).join(","),
      ...reportData.filteredRows.map((row) =>
        [
          row.module,
          row.title,
          row.status,
          row.metric,
          formatDateDisplay(row.date),
        ]
          .map(escapeCsvCell)
          .join(",")
      ),
    ];

    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `livora-report-${period}-${moduleFilter.toLowerCase()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div
        className={`mx-auto max-w-4xl rounded-2xl border p-10 text-center text-sm ${
          isNight
            ? "border-slate-800 bg-[#101B30] text-slate-300"
            : "border-[#E4E9ED] bg-white text-[#687785]"
        }`}
      >
        Loading LIVORA reports...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#8BEA38]/25 px-3 py-1 text-xs font-bold">
            <span className={isNight ? "text-[#8BEA38]" : "text-[#101B30]"}>
              REPORTS MODULE
            </span>
          </span>
          <h1
            className={`mt-2 text-2xl font-bold tracking-tight ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            Reports
          </h1>
          <p
            className={`mt-1 text-sm ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            Warbixinnada dhammaystiran ee waxqabadkaaga oo ku salaysan xogta Supabase, leh CSV export iyo print.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => loadReportsData(true)}
            disabled={refreshing}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              isNight
                ? "border-slate-700 bg-[#101B30] text-slate-200 hover:bg-slate-800"
                : "border-[#E4E9ED] bg-white text-[#17212B] hover:bg-[#F5F7F8]"
            }`}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              isNight
                ? "border-slate-700 bg-[#101B30] text-slate-200 hover:bg-slate-800"
                : "border-[#E4E9ED] bg-white text-[#17212B] hover:bg-[#F5F7F8]"
            }`}
          >
            <Download className="h-3.5 w-3.5 text-[#20A66A]" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#8BEA38] px-4 py-2 text-xs font-bold text-[#101B30] transition hover:brightness-95"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print Report</span>
          </button>
        </div>
      </header>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {errorMsg}
        </div>
      )}

      <section
        className={`flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between print:hidden transition-colors ${
          isNight
            ? "border-slate-800 bg-[#101B30]"
            : "border-[#E4E9ED] bg-white"
        }`}
      >
        <div className="inline-flex rounded-xl border p-1 border-[#E4E9ED] dark:border-slate-800">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                period === p.id
                  ? "bg-[#8BEA38] text-[#101B30]"
                  : isNight
                  ? "text-slate-300 hover:bg-slate-800"
                  : "text-[#687785] hover:bg-[#F5F7F8]"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`text-xs font-semibold ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            Module:
          </span>
          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold focus:outline-none ${
              isNight
                ? "border-slate-700 bg-slate-900 text-slate-200"
                : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B]"
            }`}
          >
            <option value="All">All Modules</option>
            <option value="Tasks">Tasks</option>
            <option value="Goals">Goals</option>
            <option value="Focus Sessions">Focus Sessions</option>
            <option value="Notes">Notes</option>
            <option value="Learning">Learning</option>
          </select>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <div
          className={`rounded-2xl border p-4 transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <div className="flex items-center justify-between text-xs text-[#687785] dark:text-slate-400">
            <span>Tasks</span>
            <CheckCircle2 className="h-4 w-4 text-[#20A66A]" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {reportData.tasksCount}
          </p>
        </div>

        <div
          className={`rounded-2xl border p-4 transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <div className="flex items-center justify-between text-xs text-[#687785] dark:text-slate-400">
            <span>Goals</span>
            <Target className="h-4 w-4 text-[#2583D8]" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {reportData.goalsCount}
          </p>
        </div>

        <div
          className={`rounded-2xl border p-4 transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <div className="flex items-center justify-between text-xs text-[#687785] dark:text-slate-400">
            <span>Focus Time</span>
            <Timer className="h-4 w-4 text-[#2583D8]" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {reportData.totalFocusMinutes}m
          </p>
        </div>

        <div
          className={`rounded-2xl border p-4 transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <div className="flex items-center justify-between text-xs text-[#687785] dark:text-slate-400">
            <span>Notes</span>
            <StickyNote className="h-4 w-4 text-[#20A66A]" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {reportData.notesCount}
          </p>
        </div>

        <div
          className={`col-span-2 sm:col-span-1 rounded-2xl border p-4 transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <div className="flex items-center justify-between text-xs text-[#687785] dark:text-slate-400">
            <span>Courses</span>
            <GraduationCap className="h-4 w-4 text-[#2583D8]" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {reportData.learningCount}
          </p>
        </div>
      </section>

      <section
        className={`rounded-2xl border overflow-hidden transition-colors ${
          isNight
            ? "border-slate-800 bg-[#101B30]"
            : "border-[#E4E9ED] bg-white"
        }`}
      >
        <div className="flex items-center justify-between border-b px-6 py-4 border-[#E4E9ED] dark:border-slate-800">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-[#2583D8]" />
            <h2
              className={`text-base font-bold ${
                isNight ? "text-white" : "text-[#17212B]"
              }`}
            >
              Activity Statement ({reportData.filteredRows.length} records)
            </h2>
          </div>
        </div>

        {reportData.filteredRows.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#687785] dark:text-slate-400">
            Ma jirto xog ku habboon period-ka ama module-ka aad dooratay.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr
                  className={`border-b ${
                    isNight
                      ? "border-slate-800 bg-slate-900/70 text-slate-400"
                      : "border-[#E4E9ED] bg-[#F5F7F8] text-[#687785]"
                  }`}
                >
                  <th className="px-6 py-3 font-semibold">Module</th>
                  <th className="px-6 py-3 font-semibold">Item / Title</th>
                  <th className="px-6 py-3 font-semibold">Status</th>
                  <th className="px-6 py-3 font-semibold">Metric</th>
                  <th className="px-6 py-3 font-semibold">Date</th>
                </tr>
              </thead>
              <tbody
                className={`divide-y ${
                  isNight ? "divide-slate-800" : "divide-[#E4E9ED]"
                }`}
              >
                {reportData.filteredRows.map((row) => (
                  <tr
                    key={row.id}
                    className={
                      isNight ? "hover:bg-slate-900/40" : "hover:bg-[#F5F7F8]/60"
                    }
                  >
                    <td className="px-6 py-3.5 font-semibold text-[#2583D8]">
                      {row.module}
                    </td>
                    <td
                      className={`px-6 py-3.5 font-bold ${
                        isNight ? "text-white" : "text-[#17212B]"
                      }`}
                    >
                      {row.title}
                    </td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          isNight
                            ? "bg-slate-800 text-slate-200"
                            : "bg-[#F5F7F8] text-[#17212B]"
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td
                      className={`px-6 py-3.5 ${
                        isNight ? "text-slate-300" : "text-[#687785]"
                      }`}
                    >
                      {row.metric}
                    </td>
                    <td
                      className={`px-6 py-3.5 ${
                        isNight ? "text-slate-400" : "text-[#687785]"
                      }`}
                    >
                      {formatDateDisplay(row.date)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
