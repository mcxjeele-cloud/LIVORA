"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { useTheme } from "@/context/ThemeContext";
import {
  FolderKanban,
  Plus,
  Search,
  Pencil,
  Trash2,
  CheckCircle2,
  Clock,
  Layers,
  X,
  ArrowUpRight,
} from "lucide-react";

const STATUS_OPTIONS = ["Active", "In Progress", "On Hold", "Completed"];
const PRIORITY_OPTIONS = ["Low", "Medium", "High", "Urgent"];

export default function ProjectsPage() {
  const router = useRouter();
  const { isNight } = useTheme();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [workspaceId, setWorkspaceId] = useState(null);
  const [userId, setUserId] = useState(null);
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");

  // Create / Edit Form
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("Active");
  const [priority, setPriority] = useState("Medium");

  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const hasLoadedRef = useRef(false);

  const loadProjectsData = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const { user, workspaceId: activeWsId } = await getActiveWorkspaceId();
      setUserId(user?.id || null);
      setWorkspaceId(activeWsId);

      const [
        { data: projectRows, error: pErr },
        { data: taskRows, error: tErr },
      ] = await Promise.all([
        supabase
          .from("projects")
          .select("id, title, description, status, priority, created_at")
          .eq("workspace_id", activeWsId)
          .is("archived_at", null)
          .order("created_at", { ascending: false }),
        supabase
          .from("tasks")
          .select("id, project_id, status")
          .eq("workspace_id", activeWsId)
          .is("archived_at", null),
      ]);

      if (pErr) throw pErr;
      if (tErr) throw tErr;

      setProjects(projectRows || []);
      setTasks(taskRows || []);
    } catch (err) {
      if (err.message?.includes("sign in")) {
        router.replace("/login");
        return;
      }
      setErrorMsg(err.message || "Failed to load projects.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;
    loadProjectsData();
  }, [loadProjectsData]);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setStatus("Active");
    setPriority("Medium");
    setIsFormOpen(false);
  };

  const openCreateForm = () => {
    setErrorMsg("");
    setSuccessMsg("");
    setEditingId(null);
    setTitle("");
    setDescription("");
    setStatus("Active");
    setPriority("Medium");
    setIsFormOpen(true);
  };

  const openEditForm = (proj) => {
    setErrorMsg("");
    setSuccessMsg("");
    setEditingId(proj.id);
    setTitle(proj.title || "");
    setDescription(proj.description || "");
    setStatus(proj.status || "Active");
    setPriority(proj.priority || "Medium");
    setIsFormOpen(true);
  };

  const handleSaveProject = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg("Fadlan qor magaca project-ka.");
      return;
    }
    if (!workspaceId) {
      setErrorMsg("Workspace lama helin. Fadlan mar kale gal.");
      return;
    }

    setSaving(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      if (editingId) {
        const { data, error } = await supabase
          .from("projects")
          .update({
            title: title.trim(),
            description: description.trim() || null,
            status,
            priority,
          })
          .eq("id", editingId)
          .eq("workspace_id", workspaceId)
          .select("id, title, description, status, priority, created_at")
          .single();

        if (error) throw error;

        setProjects((prev) =>
          prev.map((item) => (item.id === editingId ? data : item))
        );
        setSuccessMsg("Project-ka si guul leh ayaa loo cusboonaysiiyay.");
      } else {
        const { data, error } = await supabase
          .from("projects")
          .insert({
            workspace_id: workspaceId,
            created_by: userId,
            title: title.trim(),
            description: description.trim() || null,
            status,
            priority,
          })
          .select("id, title, description, status, priority, created_at")
          .single();

        if (error) throw error;

        setProjects((prev) => [data, ...prev]);
        setSuccessMsg("Project cusub ayaa lagu daray workspace-ka.");
      }

      resetForm();
    } catch (err) {
      setErrorMsg(err.message || "Waxaa dhacay khalad markii la kaydinayay.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProject = async (projId) => {
    if (!workspaceId) return;
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const { error } = await supabase
        .from("projects")
        .update({ archived_at: new Date().toISOString() })
        .eq("id", projId)
        .eq("workspace_id", workspaceId);

      if (error) throw error;

      setProjects((prev) => prev.filter((item) => item.id !== projId));
      if (editingId === projId) {
        resetForm();
      }
      setSuccessMsg("Project-ka waa la kaydiyay (archived).");
    } catch (err) {
      setErrorMsg(err.message || "Lama tirtiri karin project-ka.");
    }
  };

  const taskStatsByProject = tasks.reduce((acc, t) => {
    if (!t.project_id) return acc;
    if (!acc[t.project_id]) {
      acc[t.project_id] = { total: 0, completed: 0 };
    }
    acc[t.project_id].total += 1;
    if (t.status === "Completed") {
      acc[t.project_id].completed += 1;
    }
    return acc;
  }, {});

  const filteredProjects = projects.filter((proj) => {
    const matchesSearch =
      !searchQuery.trim() ||
      (proj.title || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (proj.description || "")
        .toLowerCase()
        .includes(searchQuery.toLowerCase());

    const matchesStatus =
      statusFilter === "All" || (proj.status || "Active") === statusFilter;

    const matchesPriority =
      priorityFilter === "All" ||
      (proj.priority || "Medium") === priorityFilter;

    return matchesSearch && matchesStatus && matchesPriority;
  });

  const totalCount = projects.length;
  const activeCount = projects.filter((p) => p.status !== "Completed").length;
  const completedCount = projects.filter((p) => p.status === "Completed").length;
  const highPriorityCount = projects.filter(
    (p) => p.priority === "High" || p.priority === "Urgent"
  ).length;

  const getStatusBadgeStyle = (st) => {
    if (st === "Completed") {
      return "bg-[#20A66A]/15 text-[#20A66A] border border-[#20A66A]/30";
    }
    if (st === "In Progress") {
      return "bg-[#2583D8]/15 text-[#2583D8] border border-[#2583D8]/30";
    }
    if (st === "On Hold") {
      return "bg-amber-500/15 text-amber-500 border border-amber-500/30";
    }
    return "bg-[#8BEA38]/20 text-[#20A66A] border border-[#8BEA38]/30";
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
        Loading LIVORA projects...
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
              PROJECTS MODULE
            </span>
          </span>
          <h1
            className={`mt-2 text-2xl font-bold tracking-tight ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            Projects
          </h1>
          <p
            className={`mt-1 text-sm ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            Maamul mashaariicdaada, heerarka socodka, iyo horumarka tasks-ka.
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
            <span>View Tasks</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>

          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#8BEA38] px-4 py-2 text-xs font-semibold text-[#101B30] transition hover:brightness-95"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>New Project</span>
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
              Total Projects
            </span>
            <FolderKanban className="h-4 w-4 text-[#2583D8]" />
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
              In Progress / Active
            </span>
            <Clock className="h-4 w-4 text-[#2583D8]" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {activeCount}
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
              High / Urgent
            </span>
            <Layers className="h-4 w-4 text-rose-500" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {highPriorityCount}
          </p>
        </div>
      </section>

      {/* Create / Edit Project Form Card */}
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
                {editingId ? "Edit Project" : "Create New Project"}
              </h2>
              <p
                className={`text-xs ${
                  isNight ? "text-slate-400" : "text-[#687785]"
                }`}
              >
                {editingId
                  ? "Cusboonaysii faahfaahinta project-kan."
                  : "Ku dar project cusub oo aad tasks-kaaga ku xiri karto."}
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

          <form onSubmit={handleSaveProject} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="md:col-span-1">
                <label
                  className={`block text-xs font-semibold ${
                    isNight ? "text-slate-200" : "text-[#17212B]"
                  }`}
                >
                  Project Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Tusaale: Horseed print system"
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

            <div>
              <label
                className={`block text-xs font-semibold ${
                  isNight ? "text-slate-200" : "text-[#17212B]"
                }`}
              >
                Description (Optional)
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Qoraal kooban oo sharraxaya ujeeddada project-kan..."
                className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none ${
                  isNight
                    ? "border-slate-700 bg-slate-900 text-white placeholder-slate-500 focus:border-[#8BEA38]"
                    : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] focus:border-[#101B30] focus:bg-white"
                }`}
              />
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
                  ? "Update Project"
                  : "Save Project"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Search & Filter Bar */}
      <section
        className={`flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between transition-colors ${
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
            placeholder="Raadi project magac ama sharrax..."
            className={`w-full rounded-xl border py-2 pl-9 pr-3.5 text-sm focus:outline-none ${
              isNight
                ? "border-slate-700 bg-slate-900 text-white placeholder-slate-500 focus:border-[#8BEA38]"
                : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] focus:border-[#101B30] focus:bg-white"
            }`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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

      {/* Projects Grid */}
      {filteredProjects.length === 0 ? (
        <div
          className={`rounded-2xl border p-12 text-center transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <FolderKanban
            className={`mx-auto h-10 w-10 ${
              isNight ? "text-slate-600" : "text-[#94A3B8]"
            }`}
          />
          <h3
            className={`mt-3 text-base font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            Ma jiraan projects la helay
          </h3>
          <p
            className={`mt-1 text-sm ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            {projects.length === 0
              ? "Ku bilow inaad abuurto project-kaaga ugu horreeya."
              : "Isku day inaad beddesho search-ka ama filter-ka."}
          </p>
          {projects.length === 0 && (
            <button
              type="button"
              onClick={openCreateForm}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#8BEA38] px-4 py-2 text-xs font-semibold text-[#101B30] transition hover:brightness-95"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Create First Project</span>
            </button>
          )}
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredProjects.map((proj) => {
            const pStats = taskStatsByProject[proj.id] || {
              total: 0,
              completed: 0,
            };
            const progressPct =
              pStats.total > 0
                ? Math.round((pStats.completed / pStats.total) * 100)
                : 0;

            return (
              <article
                key={proj.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 transition-colors ${
                  isNight
                    ? "border-slate-800 bg-[#101B30]"
                    : "border-[#E4E9ED] bg-white"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeStyle(
                          proj.status || "Active"
                        )}`}
                      >
                        {proj.status || "Active"}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getPriorityBadgeStyle(
                          proj.priority || "Medium"
                        )}`}
                      >
                        {proj.priority || "Medium"}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditForm(proj)}
                        className={`rounded-lg p-1.5 transition ${
                          isNight
                            ? "text-slate-400 hover:bg-slate-800 hover:text-white"
                            : "text-[#687785] hover:bg-[#F5F7F8] hover:text-[#17212B]"
                        }`}
                        title="Edit project"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProject(proj.id)}
                        className={`rounded-lg p-1.5 transition ${
                          isNight
                            ? "text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                            : "text-[#687785] hover:bg-rose-50 hover:text-rose-600"
                        }`}
                        title="Archive project"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <h3
                    className={`mt-3 text-base font-bold ${
                      isNight ? "text-white" : "text-[#17212B]"
                    }`}
                  >
                    {proj.title}
                  </h3>
                  <p
                    className={`mt-1.5 line-clamp-2 text-xs leading-relaxed ${
                      isNight ? "text-slate-400" : "text-[#687785]"
                    }`}
                  >
                    {proj.description || "Ma jiro sharrax dheeraad ah."}
                  </p>
                </div>

                <div
                  className={`mt-5 border-t pt-4 ${
                    isNight ? "border-slate-800" : "border-[#E4E9ED]"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span
                      className={isNight ? "text-slate-400" : "text-[#687785]"}
                    >
                      Tasks: {pStats.completed}/{pStats.total} done
                    </span>
                    <span
                      className={`font-bold ${
                        isNight ? "text-[#8BEA38]" : "text-[#101B30]"
                      }`}
                    >
                      {progressPct}%
                    </span>
                  </div>

                  <div
                    className={`mt-2 h-2 w-full overflow-hidden rounded-full ${
                      isNight ? "bg-slate-800" : "bg-[#F5F7F8]"
                    }`}
                  >
                    <div
                      className="h-full rounded-full bg-[#8BEA38] transition-all"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
