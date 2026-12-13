"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { useTheme } from "@/context/ThemeContext";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  Clock,
  CheckCircle2,
  Pencil,
  Trash2,
  X,
  ArrowUpRight,
} from "lucide-react";

const CATEGORIES = ["Meeting", "Deadline", "Reminder", "Personal", "Work"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toDateKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseDateKeyToLocal(dateKey) {
  if (!dateKey) return null;
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export default function CalendarPage() {
  const router = useRouter();
  const { isNight } = useTheme();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [workspaceId, setWorkspaceId] = useState(null);
  const [userId, setUserId] = useState(null);

  const [events, setEvents] = useState([]);
  const [tasks, setTasks] = useState([]);

  // Waxaa lagu buuxinayaa client-side gudaha useEffect si prerender-ku uusan ula kulmin new Date()
  const [todayKey, setTodayKey] = useState("");
  const [viewYear, setViewYear] = useState(null);
  const [viewMonth, setViewMonth] = useState(null);
  const [selectedDateKey, setSelectedDateKey] = useState("");

  // Create / Edit Event Form
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [eventTime, setEventTime] = useState("");
  const [category, setCategory] = useState("Meeting");

  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const hasLoadedRef = useRef(false);

  const loadCalendarData = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const now = new Date();
      const currentTodayKey = toDateKey(now);
      setTodayKey(currentTodayKey);
      setViewYear((prev) => (prev === null ? now.getFullYear() : prev));
      setViewMonth((prev) => (prev === null ? now.getMonth() : prev));
      setSelectedDateKey((prev) => prev || currentTodayKey);
      setEventDate((prev) => prev || currentTodayKey);

      const { user, workspaceId: activeWsId } = await getActiveWorkspaceId();
      setUserId(user?.id || null);
      setWorkspaceId(activeWsId);

      const [
        { data: eventRows, error: eErr },
        { data: taskRows, error: tErr },
      ] = await Promise.all([
        supabase
          .from("calendar_events")
          .select(
            "id, title, description, event_date, event_time, category, created_at"
          )
          .eq("workspace_id", activeWsId)
          .is("archived_at", null)
          .order("event_date", { ascending: true }),
        supabase
          .from("tasks")
          .select("id, title, status, priority, due_at")
          .eq("workspace_id", activeWsId)
          .is("archived_at", null)
          .not("due_at", "is", null),
      ]);

      if (eErr) throw eErr;
      if (tErr) throw tErr;

      setEvents(eventRows || []);
      setTasks(taskRows || []);
    } catch (err) {
      if (err.message?.includes("sign in")) {
        router.replace("/login");
        return;
      }
      setErrorMsg(err.message || "Failed to load calendar data.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;
    loadCalendarData();
  }, [loadCalendarData]);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setEventDate(selectedDateKey || todayKey);
    setEventTime("");
    setCategory("Meeting");
    setIsFormOpen(false);
  };

  const openCreateForm = (dateKey = selectedDateKey || todayKey) => {
    setErrorMsg("");
    setSuccessMsg("");
    setEditingId(null);
    setTitle("");
    setDescription("");
    setEventDate(dateKey);
    setEventTime("");
    setCategory("Meeting");
    setIsFormOpen(true);
  };

  const openEditForm = (ev) => {
    setErrorMsg("");
    setSuccessMsg("");
    setEditingId(ev.id);
    setTitle(ev.title || "");
    setDescription(ev.description || "");
    setEventDate(ev.event_date || selectedDateKey || todayKey);
    setEventTime(ev.event_time || "");
    setCategory(ev.category || "Meeting");
    setIsFormOpen(true);
  };

  const handleSaveEvent = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg("Fadlan qor cinwaanka event-ka.");
      return;
    }
    if (!eventDate) {
      setErrorMsg("Fadlan dooro taariikhda.");
      return;
    }
    if (!workspaceId) {
      setErrorMsg("Workspace lama helin. Fadlan mar kale gal.");
      return;
    }

    setSaving(true);
    setErrorMsg("");
    setSuccessMsg("");

    const payload = {
      title: title.trim(),
      description: description.trim() || null,
      event_date: eventDate,
      event_time: eventTime.trim() || null,
      category,
    };

    try {
      if (editingId) {
        const { data, error } = await supabase
          .from("calendar_events")
          .update(payload)
          .eq("id", editingId)
          .eq("workspace_id", workspaceId)
          .select(
            "id, title, description, event_date, event_time, category, created_at"
          )
          .single();

        if (error) throw error;

        setEvents((prev) =>
          prev.map((item) => (item.id === editingId ? data : item))
        );
        setSelectedDateKey(data.event_date);
        setSuccessMsg("Event-ka si guul leh ayaa loo cusboonaysiiyay.");
      } else {
        const { data, error } = await supabase
          .from("calendar_events")
          .insert({
            workspace_id: workspaceId,
            created_by: userId,
            ...payload,
          })
          .select(
            "id, title, description, event_date, event_time, category, created_at"
          )
          .single();

        if (error) throw error;

        setEvents((prev) => [...prev, data]);
        setSelectedDateKey(data.event_date);
        setSuccessMsg("Event cusub ayaa lagu daray calendar-ka.");
      }

      resetForm();
    } catch (err) {
      setErrorMsg(
        err.message || "Waxaa dhacay khalad markii la kaydinayay event-ka."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEvent = async (eventId) => {
    if (!workspaceId) return;
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const { error } = await supabase
        .from("calendar_events")
        .update({ archived_at: new Date().toISOString() })
        .eq("id", eventId)
        .eq("workspace_id", workspaceId);

      if (error) throw error;

      setEvents((prev) => prev.filter((item) => item.id !== eventId));
      if (editingId === eventId) {
        resetForm();
      }
      setSuccessMsg("Event-ka waa la kaydiyay (archived).");
    } catch (err) {
      setErrorMsg(err.message || "Lama tirtiri karin event-ka.");
    }
  };

  const handleToggleTaskStatus = async (task) => {
    if (!workspaceId) return;
    const nextStatus = task.status === "Completed" ? "Pending" : "Completed";
    setErrorMsg("");

    try {
      const { data, error } = await supabase
        .from("tasks")
        .update({ status: nextStatus })
        .eq("id", task.id)
        .eq("workspace_id", workspaceId)
        .select("id, title, status, priority, due_at")
        .single();

      if (error) throw error;

      setTasks((prev) =>
        prev.map((item) => (item.id === task.id ? data : item))
      );
    } catch (err) {
      setErrorMsg(err.message || "Lama cusboonaysiin karin xaaladda task-ga.");
    }
  };

  // Group events & due tasks by YYYY-MM-DD
  const eventsByDate = events.reduce((acc, ev) => {
    if (!ev.event_date) return acc;
    if (!acc[ev.event_date]) acc[ev.event_date] = [];
    acc[ev.event_date].push(ev);
    return acc;
  }, {});

  const tasksByDate = tasks.reduce((acc, t) => {
    if (!t.due_at) return acc;
    const d = new Date(t.due_at);
    if (Number.isNaN(d.getTime())) return acc;
    const key = toDateKey(d);
    if (!acc[key]) acc[key] = [];
    acc[key].push(t);
    return acc;
  }, {});

  const activeYear = viewYear ?? 2026;
  const activeMonth = viewMonth ?? 0;

  // Build 42-cell month grid
  const firstDayOfMonth = new Date(activeYear, activeMonth, 1);
  const startDayIndex = firstDayOfMonth.getDay();
  const gridStartDate = new Date(activeYear, activeMonth, 1 - startDayIndex);

  const calendarDays = Array.from({ length: 42 }, (_, idx) => {
    const dateObj = new Date(
      gridStartDate.getFullYear(),
      gridStartDate.getMonth(),
      gridStartDate.getDate() + idx
    );
    const key = toDateKey(dateObj);
    return {
      dateObj,
      key,
      dayNumber: dateObj.getDate(),
      isCurrentMonth: dateObj.getMonth() === activeMonth,
      isToday: Boolean(todayKey) && key === todayKey,
      isSelected: key === selectedDateKey,
      dayEvents: eventsByDate[key] || [],
      dayTasks: tasksByDate[key] || [],
    };
  });

  const selectedDateObj = parseDateKeyToLocal(selectedDateKey || todayKey);
  const selectedFormattedLabel = selectedDateObj
    ? selectedDateObj.toLocaleDateString("en-US", {
        weekday: "long",
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "";

  const monthTitle = firstDayOfMonth.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const selectedDayEvents = eventsByDate[selectedDateKey] || [];
  const selectedDayTasks = tasksByDate[selectedDateKey] || [];

  const goPrevMonth = () => {
    const prevDate = new Date(activeYear, activeMonth - 1, 1);
    setViewYear(prevDate.getFullYear());
    setViewMonth(prevDate.getMonth());
  };

  const goNextMonth = () => {
    const nextDate = new Date(activeYear, activeMonth + 1, 1);
    setViewYear(nextDate.getFullYear());
    setViewMonth(nextDate.getMonth());
  };

  const goToday = () => {
    const now = new Date();
    const key = toDateKey(now);
    setTodayKey(key);
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDateKey(key);
  };

  if (loading || viewYear === null || viewMonth === null) {
    return (
      <div
        className={`mx-auto max-w-4xl rounded-2xl border p-10 text-center text-sm ${
          isNight
            ? "border-slate-800 bg-[#101B30] text-slate-300"
            : "border-[#E4E9ED] bg-white text-[#687785]"
        }`}
      >
        Loading LIVORA calendar...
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
              CALENDAR MODULE
            </span>
          </span>
          <h1
            className={`mt-2 text-2xl font-bold tracking-tight ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            Calendar
          </h1>
          <p
            className={`mt-1 text-sm ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            Qorshee kulamadaada, waqtiga qabashada (due dates), iyo dhacdooyinka bisha.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/tasks"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
              isNight
                ? "border-slate-700 bg-[#101B30] text-slate-200 hover:bg-slate-800"
                : "border-[#E4E9ED] bg-white text-[#17212B] hover:bg-[#F5F7F8]"
            }`}
          >
            <span>All Tasks</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>

          <button
            type="button"
            onClick={() => openCreateForm(selectedDateKey)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#8BEA38] px-4 py-2 text-xs font-semibold text-[#101B30] transition hover:brightness-95"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>New Event</span>
          </button>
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

      {/* Create / Edit Event Form */}
      {isFormOpen && (
        <section
          className={`rounded-2xl border p-6 transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2
                className={`text-base font-bold ${
                  isNight ? "text-white" : "text-[#17212B]"
                }`}
              >
                {editingId ? "Edit Event" : "Create New Event"}
              </h2>
              <p
                className={`text-xs ${
                  isNight ? "text-slate-400" : "text-[#687785]"
                }`}
              >
                Ku dar kulan, xusuusin, ama dhacdo jadwalka bisha.
              </p>
            </div>
            <button
              type="button"
              onClick={resetForm}
              className={`rounded-lg p-1.5 transition ${
                isNight
                  ? "text-slate-400 hover:bg-slate-800 hover:text-white"
                  : "text-[#687785] hover:bg-[#F5F7F8] hover:text-[#17212B]"
              }`}
              aria-label="Close form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSaveEvent} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div className="lg:col-span-2">
                <label
                  className={`block text-xs font-semibold ${
                    isNight ? "text-slate-200" : "text-[#17212B]"
                  }`}
                >
                  Event Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Tusaale: Kulan dib-u-eegis ah oo Horseed Print"
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none ${
                    isNight
                      ? "border-slate-700 bg-slate-900 text-white placeholder-slate-500 focus:border-[#8BEA38]"
                      : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] focus:border-[#101B30] focus:bg-white"
                  }`}
                />
              </div>

              <div>
                <label
                  className={`block text-xs font-semibold ${
                    isNight ? "text-slate-200" : "text-[#17212B]"
                  }`}
                >
                  Date *
                </label>
                <input
                  type="date"
                  required
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none ${
                    isNight
                      ? "border-slate-700 bg-slate-900 text-white focus:border-[#8BEA38]"
                      : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] focus:border-[#101B30] focus:bg-white"
                  }`}
                />
              </div>

              <div>
                <label
                  className={`block text-xs font-semibold ${
                    isNight ? "text-slate-200" : "text-[#17212B]"
                  }`}
                >
                  Time (Optional)
                </label>
                <input
                  type="time"
                  value={eventTime}
                  onChange={(e) => setEventTime(e.target.value)}
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none ${
                    isNight
                      ? "border-slate-700 bg-slate-900 text-white focus:border-[#8BEA38]"
                      : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] focus:border-[#101B30] focus:bg-white"
                  }`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label
                  className={`block text-xs font-semibold ${
                    isNight ? "text-slate-200" : "text-[#17212B]"
                  }`}
                >
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none ${
                    isNight
                      ? "border-slate-700 bg-slate-900 text-white focus:border-[#8BEA38]"
                      : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] focus:border-[#101B30] focus:bg-white"
                  }`}
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label
                  className={`block text-xs font-semibold ${
                    isNight ? "text-slate-200" : "text-[#17212B]"
                  }`}
                >
                  Notes / Description (Optional)
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Faahfaahin kooban oo ku saabsan event-kan..."
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none ${
                    isNight
                      ? "border-slate-700 bg-slate-900 text-white placeholder-slate-500 focus:border-[#8BEA38]"
                      : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] focus:border-[#101B30] focus:bg-white"
                  }`}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={resetForm}
                className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                  isNight
                    ? "border-slate-700 text-slate-300 hover:bg-slate-800"
                    : "border-[#E4E9ED] text-[#687785] hover:bg-[#F5F7F8]"
                }`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#8BEA38] px-5 py-2 text-xs font-semibold text-[#101B30] transition hover:brightness-95 disabled:opacity-60"
              >
                {saving
                  ? "Saving..."
                  : editingId
                  ? "Update Event"
                  : "Save Event"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Main Layout: Month Grid + Selected Day Agenda */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Month Grid (8 cols) */}
        <div
          className={`rounded-2xl border p-5 lg:col-span-8 transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          {/* Month Controls */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CalendarIcon className="h-5 w-5 text-[#2583D8]" />
              <h2
                className={`text-lg font-bold ${
                  isNight ? "text-white" : "text-[#17212B]"
                }`}
              >
                {monthTitle}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={goToday}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  isNight
                    ? "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                    : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] hover:bg-white"
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="Previous month"
                className={`rounded-xl border p-1.5 transition ${
                  isNight
                    ? "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                    : "border-[#E4E9ED] bg-white text-[#17212B] hover:bg-[#F5F7F8]"
                }`}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                aria-label="Next month"
                className={`rounded-xl border p-1.5 transition ${
                  isNight
                    ? "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                    : "border-[#E4E9ED] bg-white text-[#17212B] hover:bg-[#F5F7F8]"
                }`}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="mb-2 grid grid-cols-7 gap-1.5 text-center">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className={`py-1.5 text-[11px] font-bold uppercase tracking-wider ${
                  isNight ? "text-slate-400" : "text-[#687785]"
                }`}
              >
                {day}
              </div>
            ))}
          </div>

          {/* 42 Days Grid */}
          <div className="grid grid-cols-7 gap-1.5">
            {calendarDays.map((cell) => {
              const totalItems = cell.dayEvents.length + cell.dayTasks.length;

              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => setSelectedDateKey(cell.key)}
                  className={`flex min-h-20.5 flex-col justify-between rounded-xl border p-2 text-left transition ${
                    cell.isSelected
                      ? "border-[#8BEA38] ring-2 ring-[#8BEA38]/40"
                      : isNight
                      ? "border-slate-800/90 hover:border-slate-700"
                      : "border-[#E4E9ED] hover:border-[#CBD5E1]"
                  } ${
                    isNight
                      ? cell.isCurrentMonth
                        ? "bg-slate-900/75 text-white"
                        : "bg-slate-950/50 text-slate-600"
                      : cell.isCurrentMonth
                      ? "bg-white text-[#17212B]"
                      : "bg-[#F5F7F8]/70 text-[#94A3B8]"
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                        cell.isToday
                          ? "bg-[#8BEA38] text-[#101B30]"
                          : cell.isSelected
                          ? isNight
                            ? "bg-white/10 text-[#8BEA38]"
                            : "bg-[#101B30] text-white"
                          : ""
                      }`}
                    >
                      {cell.dayNumber}
                    </span>

                    {totalItems > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          isNight
                            ? "bg-slate-800 text-slate-300"
                            : "bg-[#F5F7F8] text-[#687785]"
                        }`}
                      >
                        {totalItems}
                      </span>
                    )}
                  </div>

                  {/* Mini item indicators */}
                  <div className="mt-1 space-y-1 w-full overflow-hidden">
                    {cell.dayEvents.slice(0, 1).map((ev) => (
                      <div
                        key={ev.id}
                        className="truncate rounded bg-[#2583D8]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#2583D8]"
                      >
                        {ev.title}
                      </div>
                    ))}
                    {cell.dayTasks.slice(0, 1).map((t) => (
                      <div
                        key={t.id}
                        className={`truncate rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          t.status === "Completed"
                            ? "bg-[#20A66A]/20 text-[#20A66A]"
                            : "bg-[#8BEA38]/25 text-[#20A66A]"
                        }`}
                      >
                        {t.title}
                      </div>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Agenda (4 cols) */}
        <aside
          className={`rounded-2xl border p-5 lg:col-span-4 space-y-5 transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <div
            className={`flex items-start justify-between gap-2 border-b pb-4 ${
              isNight ? "border-slate-800" : "border-[#E4E9ED]"
            }`}
          >
            <div>
              <p
                className={`text-[11px] font-bold uppercase tracking-wider ${
                  isNight ? "text-[#8BEA38]" : "text-[#2583D8]"
                }`}
              >
                SELECTED DAY
              </p>
              <h3
                className={`mt-1 text-base font-bold ${
                  isNight ? "text-white" : "text-[#17212B]"
                }`}
              >
                {selectedFormattedLabel}
              </h3>
            </div>

            <button
              type="button"
              onClick={() => openCreateForm(selectedDateKey)}
              className="inline-flex items-center gap-1 rounded-xl bg-[#8BEA38] px-3 py-1.5 text-xs font-semibold text-[#101B30] transition hover:brightness-95"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>Add</span>
            </button>
          </div>

          {/* Events for Selected Day */}
          <div className="space-y-2.5">
            <h4
              className={`text-xs font-bold uppercase tracking-wider ${
                isNight ? "text-slate-400" : "text-[#687785]"
              }`}
            >
              Events ({selectedDayEvents.length})
            </h4>

            {selectedDayEvents.length === 0 ? (
              <p
                className={`rounded-xl border border-dashed p-4 text-center text-xs ${
                  isNight
                    ? "border-slate-800 text-slate-500"
                    : "border-[#E4E9ED] text-[#687785]"
                }`}
              >
                Ma jiraan events u qorshaysan maalintan.
              </p>
            ) : (
              <div className="space-y-2">
                {selectedDayEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      isNight
                        ? "border-slate-800 bg-slate-900/75"
                        : "border-[#E4E9ED] bg-[#F5F7F8]/60"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block rounded-full bg-[#2583D8]/15 px-2 py-0.5 text-[10px] font-bold text-[#2583D8]">
                          {ev.category || "Event"}
                        </span>
                        <h5
                          className={`mt-1.5 text-sm font-bold ${
                            isNight ? "text-white" : "text-[#17212B]"
                          }`}
                        >
                          {ev.title}
                        </h5>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditForm(ev)}
                          className={`rounded-lg p-1 transition ${
                            isNight
                              ? "text-slate-400 hover:bg-slate-800 hover:text-white"
                              : "text-[#687785] hover:bg-white hover:text-[#17212B]"
                          }`}
                          title="Edit event"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteEvent(ev.id)}
                          className={`rounded-lg p-1 transition ${
                            isNight
                              ? "text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                              : "text-[#687785] hover:bg-rose-50 hover:text-rose-600"
                          }`}
                          title="Archive event"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {ev.event_time && (
                      <p
                        className={`mt-1.5 inline-flex items-center gap-1 text-xs ${
                          isNight ? "text-slate-400" : "text-[#687785]"
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5 text-[#2583D8]" />
                        <span>{ev.event_time}</span>
                      </p>
                    )}

                    {ev.description && (
                      <p
                        className={`mt-1.5 text-xs ${
                          isNight ? "text-slate-400" : "text-[#687785]"
                        }`}
                      >
                        {ev.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Due Tasks for Selected Day */}
          <div className="space-y-2.5">
            <h4
              className={`text-xs font-bold uppercase tracking-wider ${
                isNight ? "text-slate-400" : "text-[#687785]"
              }`}
            >
              Tasks Due ({selectedDayTasks.length})
            </h4>

            {selectedDayTasks.length === 0 ? (
              <p
                className={`rounded-xl border border-dashed p-4 text-center text-xs ${
                  isNight
                    ? "border-slate-800 text-slate-500"
                    : "border-[#E4E9ED] text-[#687785]"
                }`}
              >
                Ma jiraan tasks ku eg maalintan.
              </p>
            ) : (
              <div className="space-y-2">
                {selectedDayTasks.map((t) => {
                  const isDone = t.status === "Completed";
                  return (
                    <div
                      key={t.id}
                      className={`flex items-center justify-between gap-2.5 rounded-xl border p-3 ${
                        isNight
                          ? "border-slate-800 bg-slate-900/75"
                          : "border-[#E4E9ED] bg-[#F5F7F8]/60"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleTaskStatus(t)}
                        className="flex min-w-0 items-center gap-2.5 text-left"
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            isDone
                              ? "border-[#20A66A] bg-[#20A66A] text-white"
                              : isNight
                              ? "border-slate-600"
                              : "border-[#CBD5E1]"
                          }`}
                        >
                          {isDone && (
                            <CheckCircle2 className="h-3 w-3 stroke-[2.5]" />
                          )}
                        </span>
                        <span
                          className={`truncate text-xs font-semibold ${
                            isDone
                              ? "line-through text-slate-500"
                              : isNight
                              ? "text-white"
                              : "text-[#17212B]"
                          }`}
                        >
                          {t.title}
                        </span>
                      </button>

                      <span
                        className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                          isDone
                            ? "bg-[#20A66A]/15 text-[#20A66A]"
                            : isNight
                            ? "bg-slate-800 text-slate-300"
                            : "bg-white text-[#687785] border border-[#E4E9ED]"
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </section>
    </div>
  );
}
