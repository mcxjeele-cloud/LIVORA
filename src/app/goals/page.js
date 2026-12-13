"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { useTheme } from "@/context/ThemeContext";
import {
  Target,
  Plus,
  Search,
  Pencil,
  Trash2,
  CheckCircle2,
  TrendingUp,
  Calendar,
  X,
} from "lucide-react";

const CATEGORIES = ["Personal", "Career", "Health", "Finance", "Learning"];
const STATUS_OPTIONS = ["In Progress", "Completed", "On Hold"];

export default function GoalsPage() {
  const router = useRouter();
  const { isNight } = useTheme();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [workspaceId, setWorkspaceId] = useState(null);
  const [userId, setUserId] = useState(null);
  const [goals, setGoals] = useState([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");

  // Create / Edit Form
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Personal");
  const [currentValue, setCurrentValue] = useState(0);
  const [targetValue, setTargetValue] = useState(100);
  const [unit, setUnit] = useState("%");
  const [targetDate, setTargetDate] = useState("");
  const [status, setStatus] = useState("In Progress");

  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const hasLoadedRef = useRef(false);

  const loadGoalsData = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const { user, workspaceId: activeWsId } = await getActiveWorkspaceId();
      setUserId(user?.id || null);
      setWorkspaceId(activeWsId);

      const { data, error } = await supabase
        .from("goals")
        .select(
          "id, title, description, category, target_value, current_value, unit, target_date, status, created_at"
        )
        .eq("workspace_id", activeWsId)
        .is("archived_at", null)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setGoals(data || []);
    } catch (err) {
      if (err.message?.includes("sign in")) {
        router.replace("/login");
        return;
      }
      setErrorMsg(err.message || "Failed to load goals.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;
    loadGoalsData();
  }, [loadGoalsData]);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setCategory("Personal");
    setCurrentValue(0);
    setTargetValue(100);
    setUnit("%");
    setTargetDate("");
    setStatus("In Progress");
    setIsFormOpen(false);
  };

  const openCreateForm = () => {
    setErrorMsg("");
    setSuccessMsg("");
    setEditingId(null);
    setTitle("");
    setDescription("");
    setCategory("Personal");
    setCurrentValue(0);
    setTargetValue(100);
    setUnit("%");
    setTargetDate("");
    setStatus("In Progress");
    setIsFormOpen(true);
  };

  const openEditForm = (goal) => {
    setErrorMsg("");
    setSuccessMsg("");
    setEditingId(goal.id);
    setTitle(goal.title || "");
    setDescription(goal.description || "");
    setCategory(goal.category || "Personal");
    setCurrentValue(Number(goal.current_value ?? 0));
    setTargetValue(Number(goal.target_value ?? 100));
    setUnit(goal.unit || "%");
    setTargetDate(goal.target_date || "");
    setStatus(goal.status || "In Progress");
    setIsFormOpen(true);
  };

  const handleSaveGoal = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg("Fadlan qor cinwaanka hadafka (Goal).");
      return;
    }
    const safeTarget = Number(targetValue);
    const safeCurrent = Number(currentValue);
    if (!safeTarget || safeTarget <= 0) {
      setErrorMsg("Target value waa inuu ka weynaadaa 0.");
      return;
    }
    if (!workspaceId) {
      setErrorMsg("Workspace lama helin. Fadlan mar kale gal.");
      return;
    }

    setSaving(true);
    setErrorMsg("");
    setSuccessMsg("");

    const computedStatus =
      safeCurrent >= safeTarget ? "Completed" : status || "In Progress";

    const payload = {
      title: title.trim(),
      description: description.trim() || null,
      category,
      current_value: Math.max(0, safeCurrent),
      target_value: safeTarget,
      unit: unit.trim() || "%",
      target_date: targetDate || null,
      status: computedStatus,
    };

    try {
      if (editingId) {
        const { data, error } = await supabase
          .from("goals")
          .update(payload)
          .eq("id", editingId)
          .eq("workspace_id", workspaceId)
          .select(
            "id, title, description, category, target_value, current_value, unit, target_date, status, created_at"
          )
          .single();

        if (error) throw error;

        setGoals((prev) =>
          prev.map((item) => (item.id === editingId ? data : item))
        );
        setSuccessMsg("Goal-ka si guul leh ayaa loo cusboonaysiiyay.");
      } else {
        const { data, error } = await supabase
          .from("goals")
          .insert({
            workspace_id: workspaceId,
            created_by: userId,
            ...payload,
          })
          .select(
            "id, title, description, category, target_value, current_value, unit, target_date, status, created_at"
          )
          .single();

        if (error) throw error;

        setGoals((prev) => [data, ...prev]);
        setSuccessMsg("Goal cusub ayaa lagu daray.");
      }

      resetForm();
    } catch (err) {
      setErrorMsg(
        err.message || "Waxaa dhacay khalad markii la kaydinayay goal-ka."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAdjustProgress = async (goal, delta) => {
    if (!workspaceId) return;
    const safeTarget = Math.max(1, Number(goal.target_value || 100));
    const step =
      delta === "step" ? Math.max(1, Math.round(safeTarget * 0.1)) : delta;
    const nextCurrent = Math.max(
      0,
      Math.min(safeTarget, Number(goal.current_value || 0) + step)
    );
    const nextStatus = nextCurrent >= safeTarget ? "Completed" : "In Progress";

    setErrorMsg("");

    try {
      const { data, error } = await supabase
        .from("goals")
        .update({
          current_value: nextCurrent,
          status: nextStatus,
        })
        .eq("id", goal.id)
        .eq("workspace_id", workspaceId)
        .select(
          "id, title, description, category, target_value, current_value, unit, target_date, status, created_at"
        )
        .single();

      if (error) throw error;

      setGoals((prev) =>
        prev.map((item) => (item.id === goal.id ? data : item))
      );
    } catch (err) {
      setErrorMsg(err.message || "Lama cusboonaysiin karin horumarka goal-ka.");
    }
  };

  const handleDeleteGoal = async (goalId) => {
    if (!workspaceId) return;
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const { error } = await supabase
        .from("goals")
        .update({ archived_at: new Date().toISOString() })
        .eq("id", goalId)
        .eq("workspace_id", workspaceId);

      if (error) throw error;

      setGoals((prev) => prev.filter((item) => item.id !== goalId));
      if (editingId === goalId) {
        resetForm();
      }
      setSuccessMsg("Goal-ka waa la kaydiyay (archived).");
    } catch (err) {
      setErrorMsg(err.message || "Lama tirtiri karin goal-ka.");
    }
  };

  const filteredGoals = goals.filter((goal) => {
    const matchesSearch =
      !searchQuery.trim() ||
      (goal.title || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (goal.description || "")
        .toLowerCase()
        .includes(searchQuery.toLowerCase());

    const matchesStatus =
      statusFilter === "All" || (goal.status || "In Progress") === statusFilter;

    const matchesCategory =
      categoryFilter === "All" ||
      (goal.category || "Personal") === categoryFilter;

    return matchesSearch && matchesStatus && matchesCategory;
  });

  const totalGoals = goals.length;
  const completedGoals = goals.filter((g) => g.status === "Completed").length;
  const inProgressGoals = goals.filter(
    (g) => g.status !== "Completed"
  ).length;
  const avgProgress =
    totalGoals > 0
      ? Math.round(
          goals.reduce((sum, g) => {
            const target = Math.max(1, Number(g.target_value || 100));
            const curr = Math.max(0, Number(g.current_value || 0));
            return sum + Math.min(100, (curr / target) * 100);
          }, 0) / totalGoals
        )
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
        Loading LIVORA goals...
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
              GOALS MODULE
            </span>
          </span>
          <h1
            className={`mt-2 text-2xl font-bold tracking-tight ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            Goals
          </h1>
          <p
            className={`mt-1 text-sm ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            Deji yoolalkaaga muddada dhow iyo midda dheer, oo la soco horumarkaaga maalinlaha ah.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#8BEA38] px-4 py-2 text-xs font-semibold text-[#101B30] transition hover:brightness-95 self-start sm:self-auto"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          <span>New Goal</span>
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
              Total Goals
            </span>
            <Target className="h-4 w-4 text-[#2583D8]" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {totalGoals}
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
              In Progress
            </span>
            <TrendingUp className="h-4 w-4 text-[#2583D8]" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {inProgressGoals}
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
            {completedGoals}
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
              Avg. Progress
            </span>
            <span
              className={`text-xs font-bold ${
                isNight ? "text-[#8BEA38]" : "text-[#101B30]"
              }`}
            >
              {avgProgress}%
            </span>
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {avgProgress}%
          </p>
        </div>
      </section>

      {/* Create / Edit Goal Form */}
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
                {editingId ? "Edit Goal" : "Create New Goal"}
              </h2>
              <p
                className={`text-xs ${
                  isNight ? "text-slate-400" : "text-[#687785]"
                }`}
              >
                Geli yoolka, qiimaha hadda la joogo, iyo bartilmaameedka (target).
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

          <form onSubmit={handleSaveGoal} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div className="lg:col-span-2">
                <label
                  className={`block text-xs font-semibold ${
                    isNight ? "text-slate-200" : "text-[#17212B]"
                  }`}
                >
                  Goal Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Tusaale: Dhammaystir 15 modules oo LIVORA ah"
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

              <div>
                <label
                  className={`block text-xs font-semibold ${
                    isNight ? "text-slate-200" : "text-[#17212B]"
                  }`}
                >
                  Target Date
                </label>
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none ${
                    isNight
                      ? "border-slate-700 bg-slate-900 text-white focus:border-[#8BEA38]"
                      : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] focus:border-[#101B30] focus:bg-white"
                  }`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  className={`block text-xs font-semibold ${
                    isNight ? "text-slate-200" : "text-[#17212B]"
                  }`}
                >
                  Current Value
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={currentValue}
                  onChange={(e) => setCurrentValue(e.target.value)}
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
                  Target Value *
                </label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  required
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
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
                  Unit
                </label>
                <input
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="%, modules, $, books..."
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
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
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
                placeholder="Faahfaahin kooban oo ku saabsan sida aad yoolkan u gaari doonto..."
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
                {saving ? "Saving..." : editingId ? "Update Goal" : "Save Goal"}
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
            placeholder="Raadi goal magac ama sharrax..."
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

      {/* Goals Grid */}
      {filteredGoals.length === 0 ? (
        <div
          className={`rounded-2xl border p-12 text-center transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <Target
            className={`mx-auto h-10 w-10 ${
              isNight ? "text-slate-600" : "text-[#94A3B8]"
            }`}
          />
          <h3
            className={`mt-3 text-base font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            Ma jiraan goals la helay
          </h3>
          <p
            className={`mt-1 text-sm ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            {goals.length === 0
              ? "Ku bilow inaad abuurto hadafkaaga ugu horreeya."
              : "Isku day inaad beddesho search-ka ama filter-ka."}
          </p>
          {goals.length === 0 && (
            <button
              type="button"
              onClick={openCreateForm}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#8BEA38] px-4 py-2 text-xs font-semibold text-[#101B30] transition hover:brightness-95"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Create First Goal</span>
            </button>
          )}
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredGoals.map((goal) => {
            const target = Math.max(1, Number(goal.target_value || 100));
            const current = Math.max(0, Number(goal.current_value || 0));
            const pct = Math.min(100, Math.round((current / target) * 100));
            const isDone = goal.status === "Completed" || pct >= 100;

            return (
              <article
                key={goal.id}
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
                        {goal.category || "Personal"}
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
                        {isDone ? "Completed" : goal.status || "In Progress"}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditForm(goal)}
                        className={`rounded-lg p-1.5 transition ${
                          isNight
                            ? "text-slate-400 hover:bg-slate-800 hover:text-white"
                            : "text-[#687785] hover:bg-[#F5F7F8] hover:text-[#17212B]"
                        }`}
                        title="Edit goal"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteGoal(goal.id)}
                        className={`rounded-lg p-1.5 transition ${
                          isNight
                            ? "text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                            : "text-[#687785] hover:bg-rose-50 hover:text-rose-600"
                        }`}
                        title="Archive goal"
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
                    {goal.title}
                  </h3>

                  {goal.description && (
                    <p
                      className={`mt-1.5 line-clamp-2 text-xs leading-relaxed ${
                        isNight ? "text-slate-400" : "text-[#687785]"
                      }`}
                    >
                      {goal.description}
                    </p>
                  )}

                  {goal.target_date && (
                    <p
                      className={`mt-2.5 inline-flex items-center gap-1 text-xs ${
                        isNight ? "text-slate-400" : "text-[#687785]"
                      }`}
                    >
                      <Calendar className="h-3.5 w-3.5 text-[#20A66A]" />
                      <span>Target: {goal.target_date}</span>
                    </p>
                  )}
                </div>

                {/* Progress Bar & Quick Increment */}
                <div
                  className={`mt-5 border-t pt-4 ${
                    isNight ? "border-slate-800" : "border-[#E4E9ED]"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span
                      className={isNight ? "text-slate-400" : "text-[#687785]"}
                    >
                      {current} / {target} {goal.unit || "%"}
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

                  <div className="mt-3 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => handleAdjustProgress(goal, -10)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                        isNight
                          ? "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                          : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] hover:bg-white"
                      }`}
                    >
                      -10
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAdjustProgress(goal, "step")}
                      className="rounded-lg bg-[#8BEA38] px-3 py-1 text-xs font-semibold text-[#101B30] transition hover:brightness-95"
                    >
                      + Progress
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
