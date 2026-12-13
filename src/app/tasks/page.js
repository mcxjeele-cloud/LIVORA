"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { useTheme } from "@/context/ThemeContext";
import {
  CheckSquare,
  Plus,
  Search,
  Pencil,
  Trash2,
  CheckCircle2,
  Clock,
  Calendar,
  FolderKanban,
  X,
  ArrowUpRight,
} from "lucide-react";

const STATUS_OPTIONS = ["Pending", "In Progress", "Completed"];
const PRIORITY_OPTIONS = ["Low", "Medium", "High", "Urgent"];

export default function TasksPage() {
  const router = useRouter();
  const { isNight } = useTheme();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [workspaceId, setWorkspaceId] = useState(null);
  const [userId, setUserId] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [projectFilter, setProjectFilter] = useState("All");

  // Create / Edit Form
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState("Pending");
  const [priority, setPriority] = useState("Medium");
  const [projectId, setProjectId] = useState("");
  const [dueDate, setDueDate] = useState("");

  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const hasLoadedRef = useRef(false);

  const loadTasksData = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const { user, workspaceId: activeWsId } = await getActiveWorkspaceId();
      setUserId(user?.id || null);
      setWorkspaceId(activeWsId);

      const [
        { data: taskRows, error: tErr },
        { data: projectRows, error: pErr },
      ] = await Promise.all([
        supabase
          .from("tasks")
          .select("id, title, status, priority, due_at, project_id, created_at")
          .eq("workspace_id", activeWsId)
          .is("archived_at", null)
          .order("created_at", { ascending: false }),
        supabase
          .from("projects")
          .select("id, title")
          .eq("workspace_id", activeWsId)
          .is("archived_at", null)
          .order("title", { ascending: true }),
      ]);

      if (tErr) throw tErr;
      if (pErr) throw pErr;

      setTasks(taskRows || []);
      setProjects(projectRows || []);
    } catch (err) {
      if (err.message?.includes("sign in")) {
        router.replace("/login");
        return;
      }
      setErrorMsg(err.message || "Failed to load tasks.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;
    loadTasksData();
  }, [loadTasksData]);

  const formatDateInput = (isoString) => {
    if (!isoString) return "";
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return "";
    return d.toISOString().slice(0, 10);
  };

  const formatDisplayDate = (isoString) => {
    if (!isoString) return null;
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleDateString("en-CA");
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setStatus("Pending");
    setPriority("Medium");
    setProjectId("");
    setDueDate("");
    setIsFormOpen(false);
  };

  const openCreateForm = () => {
    setErrorMsg("");
    setSuccessMsg("");
    setEditingId(null);
    setTitle("");
    setStatus("Pending");
    setPriority("Medium");
    setProjectId("");
    setDueDate("");
    setIsFormOpen(true);
  };

  const openEditForm = (task) => {
    setErrorMsg("");
    setSuccessMsg("");
    setEditingId(task.id);
    setTitle(task.title || "");
    setStatus(task.status || "Pending");
    setPriority(task.priority || "Medium");
    setProjectId(task.project_id || "");
    setDueDate(formatDateInput(task.due_at));
    setIsFormOpen(true);
  };

  const handleSaveTask = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg("Fadlan qor cinwaanka task-ga.");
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
      status,
      priority,
      project_id: projectId || null,
      due_at: dueDate ? new Date(`${dueDate}T12:00:00`).toISOString() : null,
    };

    try {
      if (editingId) {
        const { data, error } = await supabase
          .from("tasks")
          .update(payload)
          .eq("id", editingId)
          .eq("workspace_id", workspaceId)
          .select("id, title, status, priority, due_at, project_id, created_at")
          .single();

        if (error) throw error;

        setTasks((prev) =>
          prev.map((item) => (item.id === editingId ? data : item))
        );
        setSuccessMsg("Task-ga si guul leh ayaa loo cusboonaysiiyay.");
      } else {
        const { data, error } = await supabase
          .from("tasks")
          .insert({
            workspace_id: workspaceId,
            created_by: userId,
            ...payload,
          })
          .select("id, title, status, priority, due_at, project_id, created_at")
          .single();

        if (error) throw error;

        setTasks((prev) => [data, ...prev]);
        setSuccessMsg("Task cusub ayaa lagu daray.");
      }

      resetForm();
    } catch (err) {
      setErrorMsg(
        err.message || "Waxaa dhacay khalad markii la kaydinayay task-ga."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleComplete = async (task) => {
    if (!workspaceId) return;
    const nextStatus = task.status === "Completed" ? "Pending" : "Completed";
    setErrorMsg("");

    try {
      const { data, error } = await supabase
        .from("tasks")
        .update({ status: nextStatus })
        .eq("id", task.id)
        .eq("workspace_id", workspaceId)
        .select("id, title, status, priority, due_at, project_id, created_at")
        .single();

      if (error) throw error;

      setTasks((prev) =>
        prev.map((item) => (item.id === task.id ? data : item))
      );
    } catch (err) {
      setErrorMsg(err.message || "Lama cusboonaysiin karin xaaladda task-ga.");
    }
  };

  const handleDeleteTask = async (taskId) => {
    if (!workspaceId) return;
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const { error } = await supabase
        .from("tasks")
        .update({ archived_at: new Date().toISOString() })
        .eq("id", taskId)
        .eq("workspace_id", workspaceId);

      if (error) throw error;

      setTasks((prev) => prev.filter((item) => item.id !== taskId));
      if (editingId === taskId) {
        resetForm();
      }
      setSuccessMsg("Task-ga waa la kaydiyay (archived).");
    } catch (err) {
      setErrorMsg(err.message || "Lama tirtiri karin task-ga.");
    }
  };

  const projectMap = Object.fromEntries(projects.map((p) => [p.id, p.title]));

  const filteredTasks = tasks.filter((task) => {
    const matchesSearch =
      !searchQuery.trim() ||
      (task.title || "").toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus =
      statusFilter === "All" || (task.status || "Pending") === statusFilter;

    const matchesPriority =
      priorityFilter === "All" ||
      (task.priority || "Medium") === priorityFilter;

    const matchesProject =
      projectFilter === "All" ||
      (projectFilter === "None"
        ? !task.project_id
        : task.project_id === projectFilter);

    return matchesSearch && matchesStatus && matchesPriority && matchesProject;
  });

  const totalCount = tasks.length;
  const completedCount = tasks.filter((t) => t.status === "Completed").length;
  const pendingCount = totalCount - completedCount;
  const completionRate =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const getStatusBadgeStyle = (st) => {
    if (st === "Completed") {
      return "bg-[#20A66A]/15 text-[#20A66A] border border-[#20A66A]/30";
    }
    if (st === "In Progress") {
      return "bg-[#2583D8]/15 text-[#2583D8] border border-[#2583D8]/30";
    }
    return isNight
      ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
      : "bg-amber-50 text-amber-700 border border-amber-200";
  };

  const getPriorityBadgeStyle = (pr) => {
    if (pr === "Urgent" || pr === "High") {
      return "bg-rose-500/15 text-rose-500 border border-rose-500/30";
    }
    if (pr === "Low") {
      return isNight
        ? "bg-slate-800 text-slate-300 border border-slate-700"
        : "bg-[#F5F7F8] text-[#687785] border border-[#E4E9ED]";
    }
    return isNight
      ? "bg-slate-800/80 text-slate-200 border border-slate-700"
      : "bg-white text-[#17212B] border border-[#E4E9ED]";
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
        Loading LIVORA tasks...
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
              TASKS MODULE
            </span>
          </span>
          <h1
            className={`mt-2 text-2xl font-bold tracking-tight ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            Tasks
          </h1>
          <p
            className={`mt-1 text-sm ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            Qabso hawshaada maalinlaha ah, ku xir mashaariicda, oo la soco heerka dhammaystirka.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/projects"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
              isNight
                ? "border-slate-700 bg-[#101B30] text-slate-200 hover:bg-slate-800"
                : "border-[#E4E9ED] bg-white text-[#17212B] hover:bg-[#F5F7F8]"
            }`}
          >
            <span>Manage Projects</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>

          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#8BEA38] px-4 py-2 text-xs font-semibold text-[#101B30] transition hover:brightness-95"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>New Task</span>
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

      {/* Summary KPI Row */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div
          className={`rounded-2xl border p-4 transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-xs font-medium ${
                isNight ? "text-slate-400" : "text-[#687785]"
              }`}
            >
              Total Tasks
            </span>
            <CheckSquare className="h-4 w-4 text-[#2583D8]" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {totalCount}
          </p>
        </div>

        <div
          className={`rounded-2xl border p-4 transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-xs font-medium ${
                isNight ? "text-slate-400" : "text-[#687785]"
              }`}
            >
              Pending / Active
            </span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {pendingCount}
          </p>
        </div>

        <div
          className={`rounded-2xl border p-4 transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-xs font-medium ${
                isNight ? "text-slate-400" : "text-[#687785]"
              }`}
            >
              Completed
            </span>
            <CheckCircle2 className="h-4 w-4 text-[#20A66A]" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {completedCount}
          </p>
        </div>

        <div
          className={`rounded-2xl border p-4 transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-xs font-medium ${
                isNight ? "text-slate-400" : "text-[#687785]"
              }`}
            >
              Completion Rate
            </span>
            <span
              className={`text-xs font-bold ${
                isNight ? "text-[#8BEA38]" : "text-[#101B30]"
              }`}
            >
              {completionRate}%
            </span>
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {completionRate}%
          </p>
        </div>
      </section>

      {/* Create / Edit Task Form Card */}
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
                {editingId ? "Edit Task" : "Create New Task"}
              </h2>
              <p
                className={`text-xs ${
                  isNight ? "text-slate-400" : "text-[#687785]"
                }`}
              >
                {editingId
                  ? "Cusboonaysii faahfaahinta task-gan."
                  : "Ku dar task cusub oo aad la soconayso."}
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

          <form onSubmit={handleSaveTask} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div className="lg:col-span-2">
                <label
                  className={`block text-xs font-semibold ${
                    isNight ? "text-slate-200" : "text-[#17212B]"
                  }`}
                >
                  Task Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Tusaale: Dhammaystir naqshadda Dashboard-ka"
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
                  Project
                </label>
                <select
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none ${
                    isNight
                      ? "border-slate-700 bg-slate-900 text-white focus:border-[#8BEA38]"
                      : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] focus:border-[#101B30] focus:bg-white"
                  }`}
                >
                  <option value="">General / No Project</option>
                  {projects.map((proj) => (
                    <option key={proj.id} value={proj.id}>
                      {proj.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  className={`block text-xs font-semibold ${
                    isNight ? "text-slate-200" : "text-[#17212B]"
                  }`}
                >
                  Due Date
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none ${
                    isNight
                      ? "border-slate-700 bg-slate-900 text-white focus:border-[#8BEA38]"
                      : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] focus:border-[#101B30] focus:bg-white"
                  }`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label
                  className={`block text-xs font-semibold ${
                    isNight ? "text-slate-200" : "text-[#17212B]"
                  }`}
                >
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none ${
                    isNight
                      ? "border-slate-700 bg-slate-900 text-white focus:border-[#8BEA38]"
                      : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] focus:border-[#101B30] focus:bg-white"
                  }`}
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  className={`block text-xs font-semibold ${
                    isNight ? "text-slate-200" : "text-[#17212B]"
                  }`}
                >
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none ${
                    isNight
                      ? "border-slate-700 bg-slate-900 text-white focus:border-[#8BEA38]"
                      : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] focus:border-[#101B30] focus:bg-white"
                  }`}
                >
                  {PRIORITY_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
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
                  ? "Update Task"
                  : "Save Task"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Search & Filter Bar */}
      <section
        className={`flex flex-col gap-3 rounded-2xl border p-4 lg:flex-row lg:items-center lg:justify-between transition-colors ${
          isNight
            ? "border-slate-800 bg-[#101B30]"
            : "border-[#E4E9ED] bg-white"
        }`}
      >
        <div className="relative flex-1">
          <Search
            className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Raadi task cinwaan..."
            className={`w-full rounded-xl border py-2 pl-9 pr-3.5 text-sm focus:outline-none ${
              isNight
                ? "border-slate-700 bg-slate-900 text-white placeholder-slate-500 focus:border-[#8BEA38]"
                : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] focus:border-[#101B30] focus:bg-white"
            }`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold focus:outline-none ${
              isNight
                ? "border-slate-700 bg-slate-900 text-slate-200"
                : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B]"
            }`}
          >
            <option value="All">All Projects</option>
            <option value="None">General / No Project</option>
            {projects.map((proj) => (
              <option key={proj.id} value={proj.id}>
                {proj.title}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold focus:outline-none ${
              isNight
                ? "border-slate-700 bg-slate-900 text-slate-200"
                : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B]"
            }`}
          >
            <option value="All">All Statuses</option>
            {STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold focus:outline-none ${
              isNight
                ? "border-slate-700 bg-slate-900 text-slate-200"
                : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B]"
            }`}
          >
            <option value="All">All Priorities</option>
            {PRIORITY_OPTIONS.map((pr) => (
              <option key={pr} value={pr}>
                {pr}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Tasks List */}
      {filteredTasks.length === 0 ? (
        <div
          className={`rounded-2xl border p-12 text-center transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <CheckSquare
            className={`mx-auto h-10 w-10 ${
              isNight ? "text-slate-600" : "text-[#94A3B8]"
            }`}
          />
          <h3
            className={`mt-3 text-base font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            Ma jiraan tasks la helay
          </h3>
          <p
            className={`mt-1 text-sm ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            {tasks.length === 0
              ? "Ku bilow inaad abuurto task-kaaga ugu horreeya."
              : "Isku day inaad beddesho search-ka ama filter-ka."}
          </p>
          {tasks.length === 0 && (
            <button
              type="button"
              onClick={openCreateForm}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#8BEA38] px-4 py-2 text-xs font-semibold text-[#101B30] transition hover:brightness-95"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Create First Task</span>
            </button>
          )}
        </div>
      ) : (
        <section className="space-y-3">
          {filteredTasks.map((task) => {
            const isDone = task.status === "Completed";
            const formattedDue = formatDisplayDate(task.due_at);

            return (
              <article
                key={task.id}
                className={`flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between transition-colors ${
                  isNight
                    ? "border-slate-800 bg-[#101B30]"
                    : "border-[#E4E9ED] bg-white"
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => handleToggleComplete(task)}
                    aria-label={
                      isDone ? "Mark as pending" : "Mark as completed"
                    }
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                      isDone
                        ? "border-[#20A66A] bg-[#20A66A] text-white"
                        : isNight
                        ? "border-slate-600 hover:border-[#8BEA38]"
                        : "border-[#CBD5E1] hover:border-[#101B30]"
                    }`}
                  >
                    {isDone && (
                      <CheckCircle2 className="h-3.5 w-3.5 stroke-[2.5]" />
                    )}
                  </button>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        className={`text-sm font-bold ${
                          isDone
                            ? "line-through text-slate-500"
                            : isNight
                            ? "text-white"
                            : "text-[#17212B]"
                        }`}
                      >
                        {task.title}
                      </h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeStyle(
                          task.status || "Pending"
                        )}`}
                      >
                        {task.status || "Pending"}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getPriorityBadgeStyle(
                          task.priority || "Medium"
                        )}`}
                      >
                        {task.priority || "Medium"}
                      </span>
                    </div>

                    <div
                      className={`mt-2 flex flex-wrap items-center gap-3 text-xs ${
                        isNight ? "text-slate-400" : "text-[#687785]"
                      }`}
                    >
                      <span className="inline-flex items-center gap-1">
                        <FolderKanban className="h-3.5 w-3.5 text-[#2583D8]" />
                        <span>
                          {task.project_id
                            ? projectMap[task.project_id] || "Linked Project"
                            : "General / No Project"}
                        </span>
                      </span>

                      {formattedDue && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-[#20A66A]" />
                          <span>Due: {formattedDue}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-1.5 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => openEditForm(task)}
                    className={`rounded-lg p-2 transition ${
                      isNight
                        ? "text-slate-400 hover:bg-slate-800 hover:text-white"
                        : "text-[#687785] hover:bg-[#F5F7F8] hover:text-[#17212B]"
                    }`}
                    title="Edit task"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteTask(task.id)}
                    className={`rounded-lg p-2 transition ${
                      isNight
                        ? "text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                        : "text-[#687785] hover:bg-rose-50 hover:text-rose-600"
                    }`}
                    title="Archive task"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
