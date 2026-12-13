"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { useTheme } from "@/context/ThemeContext";
import {
  GraduationCap,
  Plus,
  Search,
  Pencil,
  Trash2,
  CheckCircle2,
  BookOpen,
  ExternalLink,
  X,
} from "lucide-react";

const CATEGORIES = [
  "Web Dev",
  "Mobile Dev",
  "UI/UX & Design",
  "Database & Backend",
  "AI & Tools",
  "Other",
];

const STATUS_OPTIONS = ["In Progress", "Completed", "Planned"];

export default function LearningPage() {
  const router = useRouter();
  const { isNight } = useTheme();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [workspaceId, setWorkspaceId] = useState(null);
  const [userId, setUserId] = useState(null);
  const [items, setItems] = useState([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");

  // Create / Edit Form
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState("");
  const [platform, setPlatform] = useState("");
  const [category, setCategory] = useState("Web Dev");
  const [completedLessons, setCompletedLessons] = useState(0);
  const [totalLessons, setTotalLessons] = useState(10);
  const [resourceUrl, setResourceUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState("In Progress");

  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const hasLoadedRef = useRef(false);

  const loadLearningData = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const { user, workspaceId: activeWsId } = await getActiveWorkspaceId();
      setUserId(user?.id || null);
      setWorkspaceId(activeWsId);

      const { data, error } = await supabase
        .from("learning_items")
        .select(
          "id, title, platform, category, total_lessons, completed_lessons, resource_url, notes, status, created_at"
        )
        .eq("workspace_id", activeWsId)
        .is("archived_at", null)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setItems(data || []);
    } catch (err) {
      if (err.message?.includes("sign in")) {
        router.replace("/login");
        return;
      }
      setErrorMsg(err.message || "Failed to load learning items.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;
    loadLearningData();
  }, [loadLearningData]);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setPlatform("");
    setCategory("Web Dev");
    setCompletedLessons(0);
    setTotalLessons(10);
    setResourceUrl("");
    setNotes("");
    setStatus("In Progress");
    setIsFormOpen(false);
  };

  const openCreateForm = () => {
    setErrorMsg("");
    setSuccessMsg("");
    setEditingId(null);
    setTitle("");
    setPlatform("");
    setCategory("Web Dev");
    setCompletedLessons(0);
    setTotalLessons(10);
    setResourceUrl("");
    setNotes("");
    setStatus("In Progress");
    setIsFormOpen(true);
  };

  const openEditForm = (item) => {
    setErrorMsg("");
    setSuccessMsg("");
    setEditingId(item.id);
    setTitle(item.title || "");
    setPlatform(item.platform || "");
    setCategory(item.category || "Web Dev");
    setCompletedLessons(Number(item.completed_lessons ?? 0));
    setTotalLessons(Number(item.total_lessons ?? 10));
    setResourceUrl(item.resource_url || "");
    setNotes(item.notes || "");
    setStatus(item.status || "In Progress");
    setIsFormOpen(true);
  };

  const handleSaveItem = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg("Fadlan qor cinwaanka koorsada ama mowduuca.");
      return;
    }

    const safeTotal = Math.max(1, Number(totalLessons) || 1);
    const safeCompleted = Math.max(
      0,
      Math.min(safeTotal, Number(completedLessons) || 0)
    );

    if (!workspaceId) {
      setErrorMsg("Workspace lama helin. Fadlan mar kale gal.");
      return;
    }

    setSaving(true);
    setErrorMsg("");
    setSuccessMsg("");

    const computedStatus =
      safeCompleted >= safeTotal ? "Completed" : status || "In Progress";

    const payload = {
      title: title.trim(),
      platform: platform.trim() || null,
      category,
      total_lessons: safeTotal,
      completed_lessons: safeCompleted,
      resource_url: resourceUrl.trim() || null,
      notes: notes.trim() || null,
      status: computedStatus,
    };

    try {
      if (editingId) {
        const { data, error } = await supabase
          .from("learning_items")
          .update(payload)
          .eq("id", editingId)
          .eq("workspace_id", workspaceId)
          .select(
            "id, title, platform, category, total_lessons, completed_lessons, resource_url, notes, status, created_at"
          )
          .single();

        if (error) throw error;

        setItems((prev) =>
          prev.map((row) => (row.id === editingId ? data : row))
        );
        setSuccessMsg("Xogta waxbarashada si guul leh ayaa loo cusboonaysiiyay.");
      } else {
        const { data, error } = await supabase
          .from("learning_items")
          .insert({
            workspace_id: workspaceId,
            created_by: userId,
            ...payload,
          })
          .select(
            "id, title, platform, category, total_lessons, completed_lessons, resource_url, notes, status, created_at"
          )
          .single();

        if (error) throw error;

        setItems((prev) => [data, ...prev]);
        setSuccessMsg("Koorso / mowduuc cusub ayaa lagu daray.");
      }

      resetForm();
    } catch (err) {
      setErrorMsg(
        err.message || "Waxaa dhacay khalad markii la kaydinayay xogta."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleIncrementLesson = async (item) => {
    if (!workspaceId) return;
    const total = Math.max(1, Number(item.total_lessons || 1));
    const nextCompleted = Math.min(
      total,
      Number(item.completed_lessons || 0) + 1
    );
    const nextStatus = nextCompleted >= total ? "Completed" : "In Progress";

    setErrorMsg("");

    try {
      const { data, error } = await supabase
        .from("learning_items")
        .update({
          completed_lessons: nextCompleted,
          status: nextStatus,
        })
        .eq("id", item.id)
        .eq("workspace_id", workspaceId)
        .select(
          "id, title, platform, category, total_lessons, completed_lessons, resource_url, notes, status, created_at"
        )
        .single();

      if (error) throw error;

      setItems((prev) =>
        prev.map((row) => (row.id === item.id ? data : row))
      );
    } catch (err) {
      setErrorMsg(err.message || "Lama cusboonaysiin karin casharrada.");
    }
  };

  const handleDeleteItem = async (itemId) => {
    if (!workspaceId) return;
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const { error } = await supabase
        .from("learning_items")
        .update({ archived_at: new Date().toISOString() })
        .eq("id", itemId)
        .eq("workspace_id", workspaceId);

      if (error) throw error;

      setItems((prev) => prev.filter((row) => row.id !== itemId));
      if (editingId === itemId) {
        resetForm();
      }
      setSuccessMsg("Waa la kaydiyay (archived).");
    } catch (err) {
      setErrorMsg(err.message || "Lama tirtiri karin.");
    }
  };

  const filteredItems = items.filter((item) => {
    const matchesSearch =
      !searchQuery.trim() ||
      (item.title || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.platform || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.notes || "").toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus =
      statusFilter === "All" ||
      (item.status || "In Progress") === statusFilter;

    const matchesCategory =
      categoryFilter === "All" || (item.category || "Web Dev") === categoryFilter;

    return matchesSearch && matchesStatus && matchesCategory;
  });

  const totalCourses = items.length;
  const completedCourses = items.filter(
    (i) => i.status === "Completed"
  ).length;
  const totalLessonsDone = items.reduce(
    (sum, i) => sum + Number(i.completed_lessons || 0),
    0
  );
  const totalLessonsAll = items.reduce(
    (sum, i) => sum + Math.max(1, Number(i.total_lessons || 1)),
    0
  );
  const overallPct =
    totalCourses > 0 && totalLessonsAll > 0
      ? Math.min(100, Math.round((totalLessonsDone / totalLessonsAll) * 100))
      : 0;

  if (loading) {
    return (
      <div
        className={`mx-auto max-w-4xl rounded-2xl border p-10 text-center text-sm ${
          isNight
            ? "border-slate-800 bg-[#101B30] text-slate-300"
            : "border-[#E4E9ED] bg-white text-[#687785]"
        }`}
      >
        Loading LIVORA learning...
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
              LEARNING MODULE
            </span>
          </span>
          <h1
            className={`mt-2 text-2xl font-bold tracking-tight ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            Learning
          </h1>
          <p
            className={`mt-1 text-sm ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            La soco koorsooyinkaaga, casharrada aad dhammaystirtay, iyo xirfadaha cusub ee aad baranayso.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#8BEA38] px-4 py-2 text-xs font-semibold text-[#101B30] transition hover:brightness-95 self-start sm:self-auto"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          <span>New Course</span>
        </button>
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

      {/* KPI Summary */}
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
              Total Courses
            </span>
            <GraduationCap className="h-4 w-4 text-[#2583D8]" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {totalCourses}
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
              Completed Courses
            </span>
            <CheckCircle2 className="h-4 w-4 text-[#20A66A]" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {completedCourses}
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
              Lessons Completed
            </span>
            <BookOpen className="h-4 w-4 text-[#2583D8]" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {totalLessonsDone}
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
              Overall Completion
            </span>
            <span
              className={`text-xs font-bold ${
                isNight ? "text-[#8BEA38]" : "text-[#101B30]"
              }`}
            >
              {overallPct}%
            </span>
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {overallPct}%
          </p>
        </div>
      </section>

      {/* Create / Edit Learning Form */}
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
                {editingId ? "Edit Course" : "Add New Course / Topic"}
              </h2>
              <p
                className={`text-xs ${
                  isNight ? "text-slate-400" : "text-[#687785]"
                }`}
              >
                Geli magaca koorsada, tirada casharrada, iyo madasha aad ka baranayso.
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

          <form onSubmit={handleSaveItem} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div className="lg:col-span-2">
                <label
                  className={`block text-xs font-semibold ${
                    isNight ? "text-slate-200" : "text-[#17212B]"
                  }`}
                >
                  Course / Topic Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Tusaale: Next.js App Router & Supabase Mastery"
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
                  Platform / Source
                </label>
                <input
                  type="text"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                  placeholder="YouTube, Udemy, Docs..."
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
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  className={`block text-xs font-semibold ${
                    isNight ? "text-slate-200" : "text-[#17212B]"
                  }`}
                >
                  Completed Lessons
                </label>
                <input
                  type="number"
                  min="0"
                  value={completedLessons}
                  onChange={(e) => setCompletedLessons(e.target.value)}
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
                  Total Lessons *
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={totalLessons}
                  onChange={(e) => setTotalLessons(e.target.value)}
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
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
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
                  Resource Link (Optional)
                </label>
                <input
                  type="url"
                  value={resourceUrl}
                  onChange={(e) => setResourceUrl(e.target.value)}
                  placeholder="https://..."
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none ${
                    isNight
                      ? "border-slate-700 bg-slate-900 text-white placeholder-slate-500 focus:border-[#8BEA38]"
                      : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] focus:border-[#101B30] focus:bg-white"
                  }`}
                />
              </div>
            </div>

            <div>
              <label
                className={`block text-xs font-semibold ${
                  isNight ? "text-slate-200" : "text-[#17212B]"
                }`}
              >
                Notes (Optional)
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Qodobbada muhiimka ah ee aad ka faa'iiday..."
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
                {saving ? "Saving..." : editingId ? "Update Course" : "Save Course"}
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
            placeholder="Raadi koorso, platform, ama qoraal..."
            className={`w-full rounded-xl border py-2 pl-9 pr-3.5 text-sm focus:outline-none ${
              isNight
                ? "border-slate-700 bg-slate-900 text-white placeholder-slate-500 focus:border-[#8BEA38]"
                : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] focus:border-[#101B30] focus:bg-white"
            }`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold focus:outline-none ${
              isNight
                ? "border-slate-700 bg-slate-900 text-slate-200"
                : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B]"
            }`}
          >
            <option value="All">All Categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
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
        </div>
      </section>

      {/* Courses Grid */}
      {filteredItems.length === 0 ? (
        <div
          className={`rounded-2xl border p-12 text-center transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <GraduationCap
            className={`mx-auto h-10 w-10 ${
              isNight ? "text-slate-600" : "text-[#94A3B8]"
            }`}
          />
          <h3
            className={`mt-3 text-base font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            Ma jiraan koorsooyin la helay
          </h3>
          <p
            className={`mt-1 text-sm ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            {items.length === 0
              ? "Ku bilow inaad ku darto koorsadaada ama mowduucaaga ugu horreeya."
              : "Isku day inaad beddesho search-ka ama filter-ka."}
          </p>
          {items.length === 0 && (
            <button
              type="button"
              onClick={openCreateForm}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#8BEA38] px-4 py-2 text-xs font-semibold text-[#101B30] transition hover:brightness-95"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Add First Course</span>
            </button>
          )}
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredItems.map((item) => {
            const total = Math.max(1, Number(item.total_lessons || 1));
            const completed = Math.max(
              0,
              Math.min(total, Number(item.completed_lessons || 0))
            );
            const pct = Math.min(100, Math.round((completed / total) * 100));
            const isDone = item.status === "Completed" || completed >= total;

            return (
              <article
                key={item.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 transition-colors ${
                  isNight
                    ? "border-slate-800 bg-[#101B30]"
                    : "border-[#E4E9ED] bg-white"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-[#2583D8]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#2583D8]">
                        {item.category || "Web Dev"}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          isDone
                            ? "bg-[#20A66A]/15 text-[#20A66A]"
                            : isNight
                            ? "bg-slate-800 text-slate-300"
                            : "bg-[#F5F7F8] text-[#17212B]"
                        }`}
                      >
                        {isDone ? "Completed" : item.status || "In Progress"}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditForm(item)}
                        className={`rounded-lg p-1.5 transition ${
                          isNight
                            ? "text-slate-400 hover:bg-slate-800 hover:text-white"
                            : "text-[#687785] hover:bg-[#F5F7F8] hover:text-[#17212B]"
                        }`}
                        title="Edit course"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item.id)}
                        className={`rounded-lg p-1.5 transition ${
                          isNight
                            ? "text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                            : "text-[#687785] hover:bg-rose-50 hover:text-rose-600"
                        }`}
                        title="Archive course"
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
                    {item.title}
                  </h3>

                  {item.platform && (
                    <p
                      className={`mt-1 text-xs font-medium ${
                        isNight ? "text-slate-300" : "text-[#687785]"
                      }`}
                    >
                      Platform: {item.platform}
                    </p>
                  )}

                  {item.notes && (
                    <p
                      className={`mt-1.5 line-clamp-2 text-xs leading-relaxed ${
                        isNight ? "text-slate-400" : "text-[#687785]"
                      }`}
                    >
                      {item.notes}
                    </p>
                  )}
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
                      Lessons: {completed} / {total}
                    </span>
                    <span
                      className={`font-bold ${
                        isNight ? "text-[#8BEA38]" : "text-[#101B30]"
                      }`}
                    >
                      {pct}%
                    </span>
                  </div>

                  <div
                    className={`mt-2 h-2 w-full overflow-hidden rounded-full ${
                      isNight ? "bg-slate-800" : "bg-[#F5F7F8]"
                    }`}
                  >
                    <div
                      className="h-full rounded-full bg-[#8BEA38] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    {item.resource_url ? (
                      <a
                        href={item.resource_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#2583D8] hover:underline"
                      >
                        <span>Open Resource</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      <span />
                    )}

                    <button
                      type="button"
                      disabled={isDone}
                      onClick={() => handleIncrementLesson(item)}
                      className="rounded-lg bg-[#8BEA38] px-3 py-1 text-xs font-semibold text-[#101B30] transition hover:brightness-95 disabled:opacity-50"
                    >
                      +1 Lesson
                    </button>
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
