"use client";

import React, { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { useTheme } from "@/context/ThemeContext";
import {
  Award,
  CheckCircle2,
  Lock,
  Flame,
  Target,
  Timer,
  StickyNote,
  GraduationCap,
  RefreshCw,
} from "lucide-react";

function isCompletedStatus(status) {
  const s = String(status || "").trim().toLowerCase();
  return s === "completed" || s === "done" || s === "finished";
}

export default function AchievementsPage() {
  const router = useRouter();
  const { isNight } = useTheme();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [filter, setFilter] = useState("all"); // "all" | "unlocked" | "locked"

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

  const loadAchievementsData = useCallback(
    async (isManual = false) => {
      if (isManual) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorMsg("");

      try {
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
        setErrorMsg(err.message || "Failed to load achievements.");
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
    loadAchievementsData(false);
  }, [loadAchievementsData]);

  const achievements = useMemo(() => {
    const completedTasksCount = tasks.filter((t) =>
      isCompletedStatus(t.status)
    ).length;

    const completedGoalsCount = goals.filter((g) =>
      isCompletedStatus(g.status)
    ).length;

    const focusMinutesTotal = sessions
      .filter(
        (s) =>
          !s.session_type || String(s.session_type).toLowerCase() === "focus"
      )
      .reduce((sum, s) => sum + Number(s.duration_minutes || 0), 0);

    const notesCount = notes.length;

    const lessonsCompletedCount = learningItems.reduce(
      (sum, item) => sum + Number(item.completed_lessons || 0),
      0
    );

    const rawMilestones = [
      {
        id: "first-task",
        title: "First Step",
        description: "Dhammaystir ugu yaraan 1 task oo ku jira workspace-kaaga.",
        category: "Tasks",
        current: completedTasksCount,
        target: 1,
        unit: "tasks",
        icon: CheckCircle2,
      },
      {
        id: "task-sprinter",
        title: "Task Sprinter",
        description: "Dhammaystir 10 tasks si aad u dhisto xawaare joogto ah.",
        category: "Tasks",
        current: completedTasksCount,
        target: 10,
        unit: "tasks",
        icon: Flame,
      },
      {
        id: "task-master",
        title: "Execution Master",
        description: "Dhammaystir 25 tasks oo buuxa.",
        category: "Tasks",
        current: completedTasksCount,
        target: 25,
        unit: "tasks",
        icon: Award,
      },
      {
        id: "first-goal",
        title: "Goal Setter",
        description: "Ku dar ama dhammaystir ugu yaraan 1 hadaf (goal).",
        category: "Goals",
        current: Math.max(goals.length, completedGoalsCount),
        target: 1,
        unit: "goals",
        icon: Target,
      },
      {
        id: "goal-closer",
        title: "Goal Closer",
        description: "Si buuxda u dhammaystir 3 hadaf (goals).",
        category: "Goals",
        current: completedGoalsCount,
        target: 3,
        unit: "goals",
        icon: Target,
      },
      {
        id: "focus-hour",
        title: "Deep Focus Hour",
        description: "U ururi ugu yaraan 60 daqiiqo oo focus sessions ah.",
        category: "Focus Timer",
        current: focusMinutesTotal,
        target: 60,
        unit: "mins",
        icon: Timer,
      },
      {
        id: "focus-marathon",
        title: "Focus Marathon",
        description: "U ururi 300 daqiiqo (5 saacadood) oo focus time ah.",
        category: "Focus Timer",
        current: focusMinutesTotal,
        target: 300,
        unit: "mins",
        icon: Timer,
      },
      {
        id: "knowledge-keeper",
        title: "Knowledge Keeper",
        description: "Kaydi ugu yaraan 5 qoraal (notes) oo faa'iido leh.",
        category: "Notes",
        current: notesCount,
        target: 5,
        unit: "notes",
        icon: StickyNote,
      },
      {
        id: "lifelong-learner",
        title: "Lifelong Learner",
        description: "Dhammaystir ugu yaraan 10 cashar (lessons) bogga Learning.",
        category: "Learning",
        current: lessonsCompletedCount,
        target: 10,
        unit: "lessons",
        icon: GraduationCap,
      },
    ];

    return rawMilestones.map((m) => {
      const safeTarget = Math.max(1, Number(m.target || 1));
      const safeCurrent = Math.max(
        0,
        Math.min(safeTarget, Number(m.current || 0))
      );
      const progressPct = Math.min(
        100,
        Math.round((safeCurrent / safeTarget) * 100)
      );
      const unlocked = safeCurrent >= safeTarget;
      return {
        ...m,
        current: safeCurrent,
        target: safeTarget,
        progressPct,
        unlocked,
      };
    });
  }, [tasks, goals, sessions, notes, learningItems]);

  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const totalCount = achievements.length;
  const overallPct =
    totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0;

  const filteredAchievements = achievements.filter((item) => {
    if (filter === "unlocked") return item.unlocked;
    if (filter === "locked") return !item.unlocked;
    return true;
  });

  if (loading) {
    return (
      <div
        className={`mx-auto max-w-4xl rounded-2xl border p-10 text-center text-sm ${
          isNight
            ? "border-slate-800 bg-[#101B30] text-slate-300"
            : "border-[#E4E9ED] bg-white text-[#687785]"
        }`}
      >
        Loading LIVORA achievements...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Page Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#8BEA38]/25 px-3 py-1 text-xs font-bold">
            <span className={isNight ? "text-[#8BEA38]" : "text-[#101B30]"}>
              ACHIEVEMENTS MODULE
            </span>
          </span>
          <h1
            className={`mt-2 text-2xl font-bold tracking-tight ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            Achievements
          </h1>
          <p
            className={`mt-1 text-sm ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            Guulaha iyo calaamadaha (milestones) aad ku kasbatay waxqabadkaaga dhabta ah ee database-ka.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadAchievementsData(true)}
          disabled={refreshing}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-semibold transition self-start sm:self-auto ${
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
      </header>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* Overall Progress Banner */}
      <section
        className={`rounded-2xl border p-6 transition-colors ${
          isNight
            ? "border-slate-800 bg-[#101B30]"
            : "border-[#E4E9ED] bg-white"
        }`}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p
              className={`text-xs font-semibold uppercase tracking-wider ${
                isNight ? "text-slate-400" : "text-[#687785]"
              }`}
            >
              Overall Trophy Progress
            </p>
            <h2
              className={`mt-1 text-2xl font-extrabold ${
                isNight ? "text-white" : "text-[#17212B]"
              }`}
            >
              {unlockedCount} of {totalCount} Achievements Unlocked ({overallPct}
              %)
            </h2>
          </div>

          <div className="inline-flex rounded-xl border p-1 border-[#E4E9ED] dark:border-slate-800">
            {[
              { id: "all", label: `All (${totalCount})` },
              { id: "unlocked", label: `Unlocked (${unlockedCount})` },
              { id: "locked", label: `In Progress (${totalCount - unlockedCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  filter === tab.id
                    ? "bg-[#8BEA38] text-[#101B30]"
                    : isNight
                    ? "text-slate-300 hover:bg-slate-800"
                    : "text-[#687785] hover:bg-[#F5F7F8]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div
          className={`mt-4 h-3 w-full overflow-hidden rounded-full ${
            isNight ? "bg-slate-800" : "bg-[#F5F7F8]"
          }`}
        >
          <div
            className="h-full rounded-full bg-[#8BEA38] transition-all"
            style={{ width: `${overallPct}%` }}
          />
        </div>
      </section>

      {/* Achievements Grid */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filteredAchievements.map((item) => {
          const IconComponent = item.icon || Award;

          return (
            <article
              key={item.id}
              className={`flex flex-col justify-between rounded-2xl border p-5 transition-colors ${
                item.unlocked
                  ? "border-[#8BEA38]/70"
                  : isNight
                  ? "border-slate-800"
                  : "border-[#E4E9ED]"
              } ${isNight ? "bg-[#101B30]" : "bg-white"}`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                      item.unlocked
                        ? "bg-[#8BEA38] text-[#101B30]"
                        : isNight
                        ? "bg-slate-800 text-slate-400"
                        : "bg-[#F5F7F8] text-[#687785]"
                    }`}
                  >
                    <IconComponent className="h-5 w-5" />
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      item.unlocked
                        ? "bg-[#20A66A]/15 text-[#20A66A]"
                        : isNight
                        ? "bg-slate-800 text-slate-400"
                        : "bg-[#F5F7F8] text-[#687785]"
                    }`}
                  >
                    {item.unlocked ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Unlocked</span>
                      </>
                    ) : (
                      <>
                        <Lock className="h-3 w-3" />
                        <span>Locked</span>
                      </>
                    )}
                  </span>
                </div>

                <span className="mt-3 inline-block rounded-full bg-[#2583D8]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#2583D8]">
                  {item.category}
                </span>

                <h3
                  className={`mt-2 text-base font-bold ${
                    isNight ? "text-white" : "text-[#17212B]"
                  }`}
                >
                  {item.title}
                </h3>

                <p
                  className={`mt-1 text-xs leading-relaxed ${
                    isNight ? "text-slate-400" : "text-[#687785]"
                  }`}
                >
                  {item.description}
                </p>
              </div>

              <div
                className={`mt-5 border-t pt-4 ${
                  isNight ? "border-slate-800" : "border-[#E4E9ED]"
                }`}
              >
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span
                    className={isNight ? "text-slate-300" : "text-[#17212B]"}
                  >
                    {item.current} / {item.target} {item.unit}
                  </span>
                  <span
                    className={
                      item.unlocked
                        ? "text-[#20A66A]"
                        : isNight
                        ? "text-slate-400"
                        : "text-[#687785]"
                    }
                  >
                    {item.progressPct}%
                  </span>
                </div>

                <div
                  className={`mt-2 h-2 w-full overflow-hidden rounded-full ${
                    isNight ? "bg-slate-800" : "bg-[#F5F7F8]"
                  }`}
                >
                  <div
                    className={`h-full rounded-full transition-all ${
                      item.unlocked ? "bg-[#8BEA38]" : "bg-[#2583D8]"
                    }`}
                    style={{ width: `${item.progressPct}%` }}
                  />
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
