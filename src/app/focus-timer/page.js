"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { useTheme } from "@/context/ThemeContext";
import {
  Timer as TimerIcon,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  Clock,
  Flame,
  ListTodo,
} from "lucide-react";

const PRESETS = [
  { id: "focus", label: "25m Focus", minutes: 25, type: "Focus" },
  { id: "short", label: "5m Break", minutes: 5, type: "Short Break" },
  { id: "long", label: "15m Break", minutes: 15, type: "Long Break" },
];

function formatSeconds(totalSecs) {
  const safe = Math.max(0, Number(totalSecs) || 0);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function TimerPage() {
  const router = useRouter();
  const { isNight } = useTheme();

  const [loading, setLoading] = useState(true);
  const [savingSession, setSavingSession] = useState(false);
  const [workspaceId, setWorkspaceId] = useState(null);
  const [userId, setUserId] = useState(null);

  const [tasks, setTasks] = useState([]);
  const [sessions, setSessions] = useState([]);

  // Timer State
  const [sessionType, setSessionType] = useState("Focus");
  const [durationMinutes, setDurationMinutes] = useState(25);
  const [customMinutes, setCustomMinutes] = useState(45);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);

  const [sessionTitle, setSessionTitle] = useState("Deep Focus Session");
  const [selectedTaskId, setSelectedTaskId] = useState("");

  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const hasLoadedRef = useRef(false);
  const completionHandledRef = useRef(false);

  const loadTimerData = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const { user, workspaceId: activeWsId } = await getActiveWorkspaceId();
      setUserId(user?.id || null);
      setWorkspaceId(activeWsId);

      const [
        { data: taskRows, error: tErr },
        { data: sessionRows, error: sErr },
      ] = await Promise.all([
        supabase
          .from("tasks")
          .select("id, title, status, priority")
          .eq("workspace_id", activeWsId)
          .is("archived_at", null)
          .order("created_at", { ascending: false }),
        supabase
          .from("focus_sessions")
          .select(
            "id, title, session_type, duration_minutes, task_id, completed_at"
          )
          .eq("workspace_id", activeWsId)
          .order("completed_at", { ascending: false })
          .limit(20),
      ]);

      if (tErr) throw tErr;
      if (sErr) throw sErr;

      setTasks(taskRows || []);
      setSessions(sessionRows || []);
    } catch (err) {
      if (err.message?.includes("sign in")) {
        router.replace("/login");
        return;
      }
      setErrorMsg(err.message || "Failed to load timer data.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;
    loadTimerData();
  }, [loadTimerData]);

  const recordCompletedSession = useCallback(
    async (minsValue, typeValue, customLabel) => {
      if (!workspaceId || savingSession) return;
      setSavingSession(true);
      setErrorMsg("");

      const matchedTask = tasks.find((t) => t.id === selectedTaskId);
      const finalTitle =
        (customLabel || "").trim() ||
        matchedTask?.title ||
        `${typeValue} Session`;

      try {
        const { data, error } = await supabase
          .from("focus_sessions")
          .insert({
            workspace_id: workspaceId,
            created_by: userId,
            title: finalTitle,
            session_type: typeValue,
            duration_minutes: Math.max(1, Number(minsValue) || 25),
            task_id: selectedTaskId || null,
          })
          .select(
            "id, title, session_type, duration_minutes, task_id, completed_at"
          )
          .single();

        if (error) throw error;

        setSessions((prev) => [data, ...prev]);
        setSuccessMsg(
          `Session-ka "${finalTitle}" (${data.duration_minutes}m) waa la kaydiyay.`
        );
      } catch (err) {
        setErrorMsg(err.message || "Lama kaydin karin focus session-ka.");
      } finally {
        setSavingSession(false);
      }
    },
    [workspaceId, userId, tasks, selectedTaskId, savingSession]
  );

  // Countdown Interval
  useEffect(() => {
    if (!isRunning) return;

    const intervalId = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(intervalId);
  }, [isRunning]);

  // Auto-save when reaching 0
  useEffect(() => {
    if (secondsLeft === 0 && !completionHandledRef.current && !isRunning) {
      completionHandledRef.current = true;
      recordCompletedSession(durationMinutes, sessionType, sessionTitle);
    }
  }, [
    secondsLeft,
    isRunning,
    durationMinutes,
    sessionType,
    sessionTitle,
    recordCompletedSession,
  ]);

  const applyPreset = (mins, type) => {
    setIsRunning(false);
    completionHandledRef.current = false;
    setErrorMsg("");
    setSuccessMsg("");
    setSessionType(type);
    setDurationMinutes(mins);
    setSecondsLeft(mins * 60);
    if (type === "Focus") {
      setSessionTitle("Deep Focus Session");
    } else if (type === "Short Break") {
      setSessionTitle("Short Break");
    } else {
      setSessionTitle("Long Break");
    }
  };

  const handleApplyCustomMinutes = (e) => {
    e.preventDefault();
    const parsed = Math.max(1, Math.min(240, Number(customMinutes) || 25));
    setCustomMinutes(parsed);
    applyPreset(parsed, "Focus");
  };

  const handleToggleStartPause = () => {
    setErrorMsg("");
    if (secondsLeft === 0) {
      completionHandledRef.current = false;
      setSecondsLeft(durationMinutes * 60);
    }
    setIsRunning((prev) => !prev);
  };

  const handleReset = () => {
    setIsRunning(false);
    completionHandledRef.current = false;
    setSecondsLeft(durationMinutes * 60);
  };

  const handleTaskSelect = (taskId) => {
    setSelectedTaskId(taskId);
    if (taskId) {
      const found = tasks.find((t) => t.id === taskId);
      if (found?.title) {
        setSessionTitle(found.title);
      }
    }
  };

  const handleCompleteNow = async () => {
    setIsRunning(false);
    completionHandledRef.current = true;
    const elapsedMinutes = Math.max(
      1,
      Math.round((durationMinutes * 60 - secondsLeft) / 60) || durationMinutes
    );
    await recordCompletedSession(elapsedMinutes, sessionType, sessionTitle);
    setSecondsLeft(durationMinutes * 60);
    completionHandledRef.current = false;
  };

  const totalSeconds = Math.max(1, durationMinutes * 60);
  const progressPct = Math.min(
    100,
    Math.max(0, Math.round(((totalSeconds - secondsLeft) / totalSeconds) * 100))
  );

  const focusSessions = sessions.filter((s) => s.session_type === "Focus");
  const totalFocusMinutes = focusSessions.reduce(
    (sum, s) => sum + Number(s.duration_minutes || 0),
    0
  );

  if (loading) {
    return (
      <div
        className={`mx-auto max-w-4xl rounded-2xl border p-10 text-center text-sm ${
          isNight
            ? "border-slate-800 bg-[#101B30] text-slate-300"
            : "border-[#E4E9ED] bg-white text-[#687785]"
        }`}
      >
        Loading LIVORA timer...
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
              TIMER MODULE
            </span>
          </span>
          <h1
            className={`mt-2 text-2xl font-bold tracking-tight ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            Focus Timer
          </h1>
          <p
            className={`mt-1 text-sm ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            U isticmaal Pomodoro iyo focus sessions si aad u dhammaystirto hawshaada adigoo diiradda saaraya.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`rounded-xl border px-3.5 py-2 text-xs ${
              isNight
                ? "border-slate-800 bg-[#101B30] text-slate-300"
                : "border-[#E4E9ED] bg-white text-[#17212B]"
            }`}
          >
            <span className="font-semibold text-[#2583D8]">
              {focusSessions.length}
            </span>{" "}
            Focus Sessions •{" "}
            <span className="font-semibold text-[#20A66A]">
              {totalFocusMinutes}m
            </span>
          </div>
        </div>
      </header>

      {/* Alerts */}
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {successMsg}
        </div>
      )}

      {/* Main Layout: Timer Console + Recent Sessions */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Timer Console (7 cols) */}
        <div
          className={`rounded-2xl border p-6 lg:col-span-7 space-y-6 transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          {/* Presets */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {PRESETS.map((preset) => {
                const active =
                  durationMinutes === preset.minutes &&
                  sessionType === preset.type;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.minutes, preset.type)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                      active
                        ? "bg-[#8BEA38] text-[#101B30]"
                        : isNight
                        ? "border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
                        : "border border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] hover:bg-white"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <span className="rounded-full bg-[#2583D8]/15 px-3 py-1 text-xs font-bold text-[#2583D8]">
              {sessionType}
            </span>
          </div>

          {/* Digital Clock Display */}
          <div
            className={`rounded-2xl border p-8 text-center transition-colors ${
              isNight
                ? "border-slate-800 bg-slate-900/75"
                : "border-[#E4E9ED] bg-[#F5F7F8]/70"
            }`}
          >
            <p
              className={`text-xs font-semibold uppercase tracking-wider ${
                isNight ? "text-slate-400" : "text-[#687785]"
              }`}
            >
              {sessionTitle || "Focus Session"}
            </p>

            <div
              className={`mt-3 font-mono text-5xl font-extrabold tracking-tight sm:text-6xl ${
                isNight ? "text-white" : "text-[#17212B]"
              }`}
            >
              {formatSeconds(secondsLeft)}
            </div>

            <div
              className={`mx-auto mt-5 h-2.5 max-w-md overflow-hidden rounded-full ${
                isNight ? "bg-slate-800" : "bg-white"
              }`}
            >
              <div
                className="h-full rounded-full bg-[#8BEA38] transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Control Buttons */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleToggleStartPause}
                className="inline-flex items-center gap-2 rounded-xl bg-[#8BEA38] px-6 py-2.5 text-sm font-bold text-[#101B30] transition hover:brightness-95"
              >
                {isRunning ? (
                  <>
                    <Pause className="h-4 w-4 stroke-[2.5]" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 stroke-[2.5]" />
                    <span>Start</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleReset}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${
                  isNight
                    ? "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                    : "border-[#E4E9ED] bg-white text-[#17212B] hover:bg-[#F5F7F8]"
                }`}
              >
                <RotateCcw className="h-4 w-4" />
                <span>Reset</span>
              </button>

              <button
                type="button"
                disabled={savingSession}
                onClick={handleCompleteNow}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-semibold transition disabled:opacity-50 ${
                  isNight
                    ? "border-slate-700 bg-slate-900 text-[#8BEA38] hover:bg-slate-800"
                    : "border-[#E4E9ED] bg-white text-[#20A66A] hover:bg-[#F5F7F8]"
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Log Session</span>
              </button>
            </div>
          </div>

          {/* Link Task + Session Label + Custom Duration */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label
                className={`block text-xs font-semibold ${
                  isNight ? "text-slate-200" : "text-[#17212B]"
                }`}
              >
                Link to Task (Optional)
              </label>
              <div className="relative mt-1.5">
                <select
                  value={selectedTaskId}
                  onChange={(e) => handleTaskSelect(e.target.value)}
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none ${
                    isNight
                      ? "border-slate-700 bg-slate-900 text-white focus:border-[#8BEA38]"
                      : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] focus:border-[#101B30] focus:bg-white"
                  }`}
                >
                  <option value="">-- Dooro Task (Optional) --</option>
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} ({t.status})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                className={`block text-xs font-semibold ${
                  isNight ? "text-slate-200" : "text-[#17212B]"
                }`}
              >
                Session Label
              </label>
              <input
                type="text"
                value={sessionTitle}
                onChange={(e) => setSessionTitle(e.target.value)}
                placeholder="Magaca hawsha aad waddo..."
                className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none ${
                  isNight
                    ? "border-slate-700 bg-slate-900 text-white placeholder-slate-500 focus:border-[#8BEA38]"
                    : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] focus:border-[#101B30] focus:bg-white"
                }`}
              />
            </div>
          </div>

          <form
            onSubmit={handleApplyCustomMinutes}
            className="flex flex-wrap items-end gap-3 pt-1"
          >
            <div className="w-36">
              <label
                className={`block text-xs font-semibold ${
                  isNight ? "text-slate-200" : "text-[#17212B]"
                }`}
              >
                Custom (Mins)
              </label>
              <input
                type="number"
                min="1"
                max="240"
                value={customMinutes}
                onChange={(e) => setCustomMinutes(e.target.value)}
                className={`mt-1.5 w-full rounded-xl border px-3.5 py-2 text-sm focus:outline-none ${
                  isNight
                    ? "border-slate-700 bg-slate-900 text-white focus:border-[#8BEA38]"
                    : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] focus:border-[#101B30] focus:bg-white"
                }`}
              />
            </div>

            <button
              type="submit"
              className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                isNight
                  ? "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                  : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] hover:bg-white"
              }`}
            >
              Set Custom Timer
            </button>
          </form>
        </div>

        {/* Completed Sessions History (5 cols) */}
        <aside
          className={`rounded-2xl border p-5 lg:col-span-5 space-y-4 transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <div className="flex items-center justify-between border-b pb-3.5 border-[#E4E9ED] dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-[#20A66A]" />
              <h2
                className={`text-base font-bold ${
                  isNight ? "text-white" : "text-[#17212B]"
                }`}
              >
                Recent Sessions
              </h2>
            </div>
            <span
              className={`text-xs font-semibold ${
                isNight ? "text-slate-400" : "text-[#687785]"
              }`}
            >
              {sessions.length} logged
            </span>
          </div>

          {sessions.length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center">
              <TimerIcon
                className={`mx-auto h-8 w-8 ${
                  isNight ? "text-slate-600" : "text-[#94A3B8]"
                }`}
              />
              <p
                className={`mt-2 text-xs ${
                  isNight ? "text-slate-400" : "text-[#687785]"
                }`}
              >
                Weli ma jirto focus session la keydiyay. Billow timer-ka ama guji "Log Session".
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-120 overflow-y-auto pr-1">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className={`rounded-xl border p-3.5 transition-colors ${
                    isNight
                      ? "border-slate-800 bg-slate-900/75"
                      : "border-[#E4E9ED] bg-[#F5F7F8]/60"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-block rounded-full bg-[#8BEA38]/20 px-2 py-0.5 text-[10px] font-bold text-[#20A66A]">
                        {s.session_type || "Focus"}
                      </span>
                      <h3
                        className={`mt-1 truncate text-sm font-bold ${
                          isNight ? "text-white" : "text-[#17212B]"
                        }`}
                      >
                        {s.title}
                      </h3>
                    </div>

                    <span
                      className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold ${
                        isNight
                          ? "bg-slate-800 text-[#8BEA38]"
                          : "bg-white text-[#101B30] border border-[#E4E9ED]"
                      }`}
                    >
                      {s.duration_minutes}m
                    </span>
                  </div>

                  <p
                    className={`mt-2 inline-flex items-center gap-1 text-[11px] ${
                      isNight ? "text-slate-400" : "text-[#687785]"
                    }`}
                  >
                    <Clock className="h-3 w-3" />
                    <span>
                      {s.completed_at
                        ? new Date(s.completed_at).toLocaleString()
                        : "Logged"}
                    </span>
                  </p>
                </div>
              ))}
            </div>
          )}
        </aside>
      </section>
    </div>
  );
}
