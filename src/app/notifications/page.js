"use client";

import React, { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { useTheme } from "@/context/ThemeContext";
import {
  Bell,
  CheckCheck,
  Check,
  Trash2,
  RefreshCw,
  Clock,
  Sparkles,
  Radio,
  Plus,
  X,
} from "lucide-react";

function isCompleted(status) {
  const s = String(status || "").trim().toLowerCase();
  return s === "completed" || s === "done" || s === "finished";
}

function formatTimestamp(value, nowMs) {
  if (!value) return "Just now";
  const ts = new Date(value).getTime();
  if (Number.isNaN(ts)) return String(value);
  if (typeof nowMs === "number") {
    const diffMins = Math.floor((nowMs - ts) / 60000);
    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
  }
  return new Date(ts).toLocaleDateString();
}

export default function NotificationsPage() {
  const router = useRouter();
  const { isNight } = useTheme();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [liveSync, setLiveSync] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [filter, setFilter] = useState("all"); // "all" | "unread" | "read"
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [nowMs, setNowMs] = useState(null);

  // Create custom notification form state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newMessage, setNewMessage] = useState("");
  const [newCategory, setNewCategory] = useState("Reminder");
  const [creating, setCreating] = useState(false);

  const [workspaceId, setWorkspaceId] = useState(null);
  const [dbNotifications, setDbNotifications] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [goals, setGoals] = useState([]);
  const [learningItems, setLearningItems] = useState([]);
  const [focusSessions, setFocusSessions] = useState([]);

  const [dismissedDerivedIds, setDismissedDerivedIds] = useState([]);
  const [readDerivedIds, setReadDerivedIds] = useState([]);

  const hasLoadedRef = useRef(false);

  const fetchOptionalRows = useCallback(async (table, activeWsId) => {
    let res = supabase.from(table).select("*");
    if (activeWsId) {
      res = res.eq("workspace_id", activeWsId);
    }
    let out = await res;

    if (out.error && out.error.code === "42703") {
      out = await supabase.from(table).select("*");
    }

    if (out.error) {
      if (
        out.error.code === "42P01" ||
        out.error.message?.toLowerCase().includes("does not exist")
      ) {
        return { rows: [], missingTable: true };
      }
      throw new Error(`${table}: ${out.error.message}`);
    }

    const rows = (out.data || []).filter((r) => !r.archived_at);
    return { rows, missingTable: false };
  }, []);

  const loadNotifications = useCallback(
    async (isManual = false, targetWsId = null) => {
      if (isManual) {
        setRefreshing(true);
      } else if (!hasLoadedRef.current) {
        setLoading(true);
      }
      setErrorMsg("");

      try {
        const currentStamp = Date.now();
        setNowMs(currentStamp);

        let activeWsId = targetWsId || workspaceId;
        if (!activeWsId) {
          const wsRes = await getActiveWorkspaceId();
          activeWsId =
            typeof wsRes === "string"
              ? wsRes
              : wsRes?.workspaceId || wsRes?.id || null;
          setWorkspaceId(activeWsId);
        }

        const [notifRes, tasksRes, goalsRes, learnRes, sessionsRes] =
          await Promise.all([
            fetchOptionalRows("notifications", activeWsId),
            fetchOptionalRows("tasks", activeWsId),
            fetchOptionalRows("goals", activeWsId),
            fetchOptionalRows("learning_items", activeWsId),
            fetchOptionalRows("focus_sessions", activeWsId),
          ]);

        setDbNotifications(notifRes.rows);
        setTasks(tasksRes.rows);
        setGoals(goalsRes.rows);
        setLearningItems(learnRes.rows);
        setFocusSessions(sessionsRes.rows);
      } catch (err) {
        if (err.message?.toLowerCase().includes("sign in")) {
          router.replace("/login");
          return;
        }
        setErrorMsg(err.message || "Failed to load notifications.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [router, workspaceId, fetchOptionalRows]
  );

  useEffect(() => {
    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;
    loadNotifications(false);
  }, [loadNotifications]);

  // Supabase Realtime subscription si isbeddel kasta oo DB-ga ka dhaca uu si otomaatig ah u cusboonaysiiyo alerts-ka
  useEffect(() => {
    if (!workspaceId) return;

    const channel = supabase
      .channel(`livora-notifications-${workspaceId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          filter: `workspace_id=eq.${workspaceId}`,
        },
        () => {
          setLiveSync(true);
          loadNotifications(false, workspaceId).finally(() => {
            setTimeout(() => setLiveSync(false), 1200);
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [workspaceId, loadNotifications]);

  // Live alerts laga dhisay xogta dhabta ah ee Supabase
  const derivedAlerts = useMemo(() => {
    const alerts = [];

    const pendingHighPriority = tasks.filter(
      (t) =>
        !isCompleted(t.status) &&
        String(t.priority || "").toLowerCase() === "high"
    );
    if (pendingHighPriority.length > 0) {
      alerts.push({
        id: "derived-high-tasks",
        title: `${pendingHighPriority.length} High Priority Task${
          pendingHighPriority.length > 1 ? "s" : ""
        } Pending`,
        message: `Hawlo muhiimad sare leh oo aan weli la dhammaystirin: ${pendingHighPriority
          .slice(0, 3)
          .map((t) => t.title)
          .filter(Boolean)
          .join(", ")}.`,
        category: "Tasks",
        is_read: false,
        isDerived: true,
        created_at:
          pendingHighPriority[0]?.updated_at ||
          pendingHighPriority[0]?.created_at ||
          null,
      });
    }

    if (nowMs !== null) {
      const overdueTasks = tasks.filter((t) => {
        if (isCompleted(t.status) || !t.due_date) return false;
        const dueTs = new Date(t.due_date).getTime();
        return !Number.isNaN(dueTs) && dueTs < nowMs;
      });
      if (overdueTasks.length > 0) {
        alerts.push({
          id: "derived-overdue-tasks",
          title: `${overdueTasks.length} Overdue Task${
            overdueTasks.length > 1 ? "s" : ""
          }`,
          message: `Hawlo waqtigoodii dhaafay oo u baahan in la hubiyo: ${overdueTasks
            .slice(0, 3)
            .map((t) => t.title)
            .filter(Boolean)
            .join(", ")}.`,
          category: "Tasks",
          is_read: false,
          isDerived: true,
          created_at: overdueTasks[0]?.due_date || null,
        });
      }
    }

    const completedGoalsList = goals.filter((g) => isCompleted(g.status));
    if (completedGoalsList.length > 0) {
      alerts.push({
        id: "derived-completed-goals",
        title: `${completedGoalsList.length} Goal${
          completedGoalsList.length > 1 ? "s" : ""
        } Completed`,
        message: `Hadafyo aad si guul leh u dhammaystirtay: ${completedGoalsList
          .slice(0, 3)
          .map((g) => g.title)
          .filter(Boolean)
          .join(", ")}.`,
        category: "Goals",
        is_read: false,
        isDerived: true,
        created_at:
          completedGoalsList[0]?.updated_at ||
          completedGoalsList[0]?.created_at ||
          null,
      });
    }

    const completedCourses = learningItems.filter(
      (l) =>
        isCompleted(l.status) ||
        (Number(l.total_lessons || 0) > 0 &&
          Number(l.completed_lessons || 0) >= Number(l.total_lessons || 0))
    );
    if (completedCourses.length > 0) {
      alerts.push({
        id: "derived-completed-courses",
        title: `${completedCourses.length} Course${
          completedCourses.length > 1 ? "s" : ""
        } Completed`,
        message: `Koorsooyin aad dhammaystirtay: ${completedCourses
          .slice(0, 3)
          .map((c) => c.title)
          .filter(Boolean)
          .join(", ")}.`,
        category: "Learning",
        is_read: false,
        isDerived: true,
        created_at:
          completedCourses[0]?.updated_at ||
          completedCourses[0]?.created_at ||
          null,
      });
    }

    const totalFocusMins = focusSessions
      .filter(
        (s) =>
          !s.session_type || String(s.session_type).toLowerCase() === "focus"
      )
      .reduce((sum, s) => sum + Number(s.duration_minutes || 0), 0);

    if (totalFocusMins >= 60) {
      alerts.push({
        id: "derived-focus-milestone",
        title: `Focus Milestone: ${totalFocusMins}m Logged`,
        message: `Waxaad ururisay ${totalFocusMins} daqiiqo oo focus time ah (${(
          totalFocusMins / 60
        ).toFixed(1)} saacadood).`,
        category: "Focus",
        is_read: false,
        isDerived: true,
        created_at:
          focusSessions[focusSessions.length - 1]?.completed_at ||
          focusSessions[focusSessions.length - 1]?.created_at ||
          null,
      });
    }

    return alerts;
  }, [tasks, goals, learningItems, focusSessions, nowMs]);

  const allNotifications = useMemo(() => {
    const formattedDb = dbNotifications.map((n) => ({
      ...n,
      is_read: Boolean(n.is_read),
      isDerived: false,
    }));

    const formattedDerived = derivedAlerts
      .filter((d) => !dismissedDerivedIds.includes(d.id))
      .map((d) => ({
        ...d,
        is_read: readDerivedIds.includes(d.id),
      }));

    return [...formattedDb, ...formattedDerived].sort((a, b) => {
      if (a.is_read !== b.is_read) return a.is_read ? 1 : -1;
      const tA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const tB = b.created_at ? new Date(b.created_at).getTime() : 0;
      return tB - tA;
    });
  }, [dbNotifications, derivedAlerts, dismissedDerivedIds, readDerivedIds]);

  const handleCreateNotification = async (e) => {
    e.preventDefault();
    const cleanTitle = newTitle.trim();
    if (!cleanTitle) {
      setErrorMsg("Fadlan qor cinwaanka notification-ka.");
      return;
    }

    setCreating(true);
    setErrorMsg("");

    try {
      const payload = {
        title: cleanTitle,
        message: newMessage.trim() || null,
        category: newCategory || "Reminder",
        is_read: false,
      };
      if (workspaceId) {
        payload.workspace_id = workspaceId;
      }

      const { data, error } = await supabase
        .from("notifications")
        .insert([payload])
        .select("*")
        .single();

      if (error) throw error;

      if (data) {
        setDbNotifications((prev) => [data, ...prev]);
      } else {
        await loadNotifications(false, workspaceId);
      }

      setNewTitle("");
      setNewMessage("");
      setNewCategory("Reminder");
      setShowCreateForm(false);
    } catch (err) {
      setErrorMsg(
        err.message ||
          "Lama kaydin karin notification-ka (hubi in jadwalka `notifications` uu ka jiro Supabase)."
      );
    } finally {
      setCreating(false);
    }
  };

  const handleToggleRead = async (item) => {
    setErrorMsg("");
    const nextRead = !item.is_read;

    if (item.isDerived) {
      setReadDerivedIds((prev) =>
        nextRead ? [...prev, item.id] : prev.filter((id) => id !== item.id)
      );
      return;
    }

    try {
      let query = supabase
        .from("notifications")
        .update({ is_read: nextRead })
        .eq("id", item.id);
      if (workspaceId) {
        query = query.eq("workspace_id", workspaceId);
      }
      const { error } = await query;
      if (error) throw error;

      setDbNotifications((prev) =>
        prev.map((row) =>
          row.id === item.id ? { ...row, is_read: nextRead } : row
        )
      );
    } catch (err) {
      setErrorMsg(err.message || "Lama cusboonaysiin karin notification-ka.");
    }
  };

  const handleMarkAllRead = async () => {
    setErrorMsg("");

    const derivedIds = derivedAlerts
      .filter((d) => !dismissedDerivedIds.includes(d.id))
      .map((d) => d.id);
    setReadDerivedIds((prev) => Array.from(new Set([...prev, ...derivedIds])));

    const unreadDbIds = dbNotifications
      .filter((n) => !n.is_read)
      .map((n) => n.id);

    if (unreadDbIds.length > 0) {
      try {
        let query = supabase
          .from("notifications")
          .update({ is_read: true })
          .in("id", unreadDbIds);
        if (workspaceId) {
          query = query.eq("workspace_id", workspaceId);
        }
        const { error } = await query;
        if (error) throw error;

        setDbNotifications((prev) =>
          prev.map((row) => ({ ...row, is_read: true }))
        );
      } catch (err) {
        setErrorMsg(err.message || "Lama wada calaamadin karin in la akhriyay.");
      }
    }
  };

  const handleDeleteNotification = async (item) => {
    setErrorMsg("");

    if (item.isDerived) {
      setDismissedDerivedIds((prev) => [...prev, item.id]);
      return;
    }

    try {
      let query = supabase
        .from("notifications")
        .update({ archived_at: new Date().toISOString() })
        .eq("id", item.id);
      if (workspaceId) {
        query = query.eq("workspace_id", workspaceId);
      }
      const { error } = await query;
      if (error) throw error;

      setDbNotifications((prev) => prev.filter((row) => row.id !== item.id));
    } catch (err) {
      setErrorMsg(err.message || "Lama tirtiri karin notification-ka.");
    }
  };

  const categories = useMemo(() => {
    const set = new Set(
      allNotifications.map((n) => n.category || "System").filter(Boolean)
    );
    return ["All", ...Array.from(set)];
  }, [allNotifications]);

  const filteredItems = allNotifications.filter((item) => {
    if (filter === "unread" && item.is_read) return false;
    if (filter === "read" && !item.is_read) return false;
    if (
      categoryFilter !== "All" &&
      (item.category || "System") !== categoryFilter
    ) {
      return false;
    }
    return true;
  });

  const unreadCount = allNotifications.filter((n) => !n.is_read).length;

  if (loading) {
    return (
      <div
        className={`mx-auto max-w-4xl rounded-2xl border p-10 text-center text-sm ${
          isNight
            ? "border-slate-800 bg-[#101B30] text-slate-300"
            : "border-[#E4E9ED] bg-white text-[#687785]"
        }`}
      >
        Loading dynamic LIVORA notifications...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Page Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#8BEA38]/25 px-3 py-1 text-xs font-bold">
              <span className={isNight ? "text-[#8BEA38]" : "text-[#101B30]"}>
                DYNAMIC NOTIFICATIONS
              </span>
            </span>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                liveSync
                  ? "border-[#8BEA38] bg-[#8BEA38]/20 text-[#20A66A]"
                  : isNight
                  ? "border-slate-800 bg-slate-900 text-slate-300"
                  : "border-[#E4E9ED] bg-white text-[#687785]"
              }`}
            >
              <Radio
                className={`h-3 w-3 ${
                  liveSync ? "animate-ping text-[#20A66A]" : "text-[#20A66A]"
                }`}
              />
              <span>{liveSync ? "Syncing..." : "Realtime Connected"}</span>
            </span>
          </div>

          <h1
            className={`mt-2 text-2xl font-bold tracking-tight ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            Notifications
          </h1>
          <p
            className={`mt-1 text-sm ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            Digniinaha tooska ah (live alerts) ee xogtaada Supabase iyo xusuusinta aad kaydiso.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCreateForm((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              isNight
                ? "border-slate-700 bg-[#101B30] text-slate-200 hover:bg-slate-800"
                : "border-[#E4E9ED] bg-white text-[#17212B] hover:bg-[#F5F7F8]"
            }`}
          >
            {showCreateForm ? (
              <>
                <X className="h-3.5 w-3.5" />
                <span>Close</span>
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5 text-[#20A66A]" />
                <span>New Alert</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => loadNotifications(true)}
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
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#8BEA38] px-4 py-2 text-xs font-bold text-[#101B30] transition hover:brightness-95 disabled:opacity-50"
          >
            <CheckCheck className="h-4 w-4" />
            <span>Mark All Read</span>
          </button>
        </div>
      </header>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* Optional Create Notification Form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateNotification}
          className={`rounded-2xl border p-5 space-y-4 transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <div className="flex items-center justify-between">
            <h2
              className={`text-sm font-bold ${
                isNight ? "text-white" : "text-[#17212B]"
              }`}
            >
              Create Custom Notification
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                className={`block text-xs font-semibold ${
                  isNight ? "text-slate-300" : "text-[#17212B]"
                }`}
              >
                Title
              </label>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Tusaale: Review weekly goals"
                className={`mt-1 w-full rounded-xl border px-3.5 py-2 text-sm focus:outline-none ${
                  isNight
                    ? "border-slate-700 bg-slate-900 text-white focus:border-[#8BEA38]"
                    : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] focus:border-[#101B30] focus:bg-white"
                }`}
              />
            </div>

            <div>
              <label
                className={`block text-xs font-semibold ${
                  isNight ? "text-slate-300" : "text-[#17212B]"
                }`}
              >
                Category
              </label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className={`mt-1 w-full rounded-xl border px-3.5 py-2 text-sm focus:outline-none ${
                  isNight
                    ? "border-slate-700 bg-slate-900 text-white"
                    : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B]"
                }`}
              >
                <option value="Reminder">Reminder</option>
                <option value="Tasks">Tasks</option>
                <option value="Goals">Goals</option>
                <option value="Learning">Learning</option>
                <option value="System">System</option>
              </select>
            </div>
          </div>

          <div>
            <label
              className={`block text-xs font-semibold ${
                isNight ? "text-slate-300" : "text-[#17212B]"
              }`}
            >
              Message (Optional)
            </label>
            <input
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Faahfaahin kooban..."
              className={`mt-1 w-full rounded-xl border px-3.5 py-2 text-sm focus:outline-none ${
                isNight
                  ? "border-slate-700 bg-slate-900 text-white focus:border-[#8BEA38]"
                  : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] focus:border-[#101B30] focus:bg-white"
              }`}
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="rounded-xl bg-[#8BEA38] px-4 py-2 text-xs font-bold text-[#101B30] transition hover:brightness-95 disabled:opacity-60"
            >
              {creating ? "Saving..." : "Save Notification"}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <section
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 transition-colors ${
          isNight
            ? "border-slate-800 bg-[#101B30]"
            : "border-[#E4E9ED] bg-white"
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border p-1 border-[#E4E9ED] dark:border-slate-800">
            {[
              { id: "all", label: `All (${allNotifications.length})` },
              { id: "unread", label: `Unread (${unreadCount})` },
              {
                id: "read",
                label: `Read (${allNotifications.length - unreadCount})`,
              },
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

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold focus:outline-none ${
              isNight
                ? "border-slate-700 bg-slate-900 text-slate-200"
                : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B]"
            }`}
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === "All" ? "All Categories" : cat}
              </option>
            ))}
          </select>
        </div>

        <span
          className={`text-xs font-semibold ${
            isNight ? "text-slate-400" : "text-[#687785]"
          }`}
        >
          {unreadCount} unread notifications
        </span>
      </section>

      {/* Notifications List */}
      {filteredItems.length === 0 ? (
        <div
          className={`rounded-2xl border p-12 text-center transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <Bell
            className={`mx-auto h-10 w-10 ${
              isNight ? "text-slate-600" : "text-[#94A3B8]"
            }`}
          />
          <h3
            className={`mt-3 text-base font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            Ma jiraan notifications la helay
          </h3>
          <p
            className={`mt-1 text-sm ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            Waa nadiif—dhammaan digniinaha waa la akhriyay ama ma jiraan wax cusub.
          </p>
        </div>
      ) : (
        <section className="space-y-3">
          {filteredItems.map((item) => (
            <article
              key={item.id}
              className={`flex flex-col gap-3 rounded-2xl border p-5 sm:flex-row sm:items-start sm:justify-between transition-colors ${
                !item.is_read
                  ? "border-[#8BEA38]/70"
                  : isNight
                  ? "border-slate-800"
                  : "border-[#E4E9ED]"
              } ${isNight ? "bg-[#101B30]" : "bg-white"}`}
            >
              <div className="flex items-start gap-3.5">
                <div
                  className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    !item.is_read
                      ? "bg-[#8BEA38] text-[#101B30]"
                      : isNight
                      ? "bg-slate-800 text-slate-400"
                      : "bg-[#F5F7F8] text-[#687785]"
                  }`}
                >
                  {item.isDerived ? (
                    <Sparkles className="h-4 w-4" />
                  ) : (
                    <Bell className="h-4 w-4" />
                  )}
                </div>

                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#2583D8]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#2583D8]">
                      {item.category || "System"}
                    </span>
                    {!item.is_read && (
                      <span className="rounded-full bg-[#8BEA38]/25 px-2 py-0.5 text-[10px] font-bold text-[#20A66A]">
                        NEW
                      </span>
                    )}
                    {item.isDerived && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          isNight
                            ? "bg-slate-800 text-slate-300"
                            : "bg-[#F5F7F8] text-[#687785]"
                        }`}
                      >
                        Live Alert
                      </span>
                    )}
                  </div>

                  <h3
                    className={`mt-1.5 text-sm font-bold ${
                      isNight ? "text-white" : "text-[#17212B]"
                    }`}
                  >
                    {item.title}
                  </h3>

                  {item.message && (
                    <p
                      className={`mt-1 text-xs leading-relaxed ${
                        isNight ? "text-slate-300" : "text-[#687785]"
                      }`}
                    >
                      {item.message}
                    </p>
                  )}

                  <p
                    className={`mt-2 inline-flex items-center gap-1 text-[11px] ${
                      isNight ? "text-slate-400" : "text-[#687785]"
                    }`}
                  >
                    <Clock className="h-3 w-3" />
                    <span>{formatTimestamp(item.created_at, nowMs)}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() => handleToggleRead(item)}
                  className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    isNight
                      ? "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                      : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] hover:bg-white"
                  }`}
                >
                  <Check className="h-3.5 w-3.5 text-[#20A66A]" />
                  <span>{item.is_read ? "Mark Unread" : "Mark Read"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDeleteNotification(item)}
                  className={`rounded-xl p-2 transition ${
                    isNight
                      ? "text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                      : "text-[#687785] hover:bg-rose-50 hover:text-rose-600"
                  }`}
                  title="Dismiss notification"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
