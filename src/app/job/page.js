"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { useTheme } from "@/context/ThemeContext";
import {
  Briefcase,
  Plus,
  Search,
  Pencil,
  Trash2,
  Building2,
  MapPin,
  ExternalLink,
  X,
  Send,
  Award,
} from "lucide-react";

const EMPLOYMENT_TYPES = [
  "Full-Time",
  "Part-Time",
  "Contract",
  "Freelance",
  "Remote",
];

const STATUS_OPTIONS = [
  "Saved",
  "Applied",
  "Interview",
  "Offer",
  "Rejected",
];

export default function JobPage() {
  const router = useRouter();
  const { isNight } = useTheme();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [workspaceId, setWorkspaceId] = useState(null);
  const [userId, setUserId] = useState(null);
  const [jobs, setJobs] = useState([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");

  // Create / Edit Form
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [roleTitle, setRoleTitle] = useState("");
  const [company, setCompany] = useState("");
  const [location, setLocation] = useState("");
  const [employmentType, setEmploymentType] = useState("Full-Time");
  const [compensation, setCompensation] = useState("");
  const [applicationUrl, setApplicationUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState("Saved");

  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const hasLoadedRef = useRef(false);

  const loadJobData = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const { user, workspaceId: activeWsId } = await getActiveWorkspaceId();
      setUserId(user?.id || null);
      setWorkspaceId(activeWsId);

      const { data, error } = await supabase
        .from("job_items")
        .select(
          "id, role_title, company, location, employment_type, compensation, application_url, notes, status, created_at"
        )
        .eq("workspace_id", activeWsId)
        .is("archived_at", null)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setJobs(data || []);
    } catch (err) {
      if (err.message?.includes("sign in")) {
        router.replace("/login");
        return;
      }
      setErrorMsg(err.message || "Failed to load job items.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;
    loadJobData();
  }, [loadJobData]);

  const resetForm = () => {
    setEditingId(null);
    setRoleTitle("");
    setCompany("");
    setLocation("");
    setEmploymentType("Full-Time");
    setCompensation("");
    setApplicationUrl("");
    setNotes("");
    setStatus("Saved");
    setIsFormOpen(false);
  };

  const openCreateForm = () => {
    setErrorMsg("");
    setSuccessMsg("");
    setEditingId(null);
    setRoleTitle("");
    setCompany("");
    setLocation("");
    setEmploymentType("Full-Time");
    setCompensation("");
    setApplicationUrl("");
    setNotes("");
    setStatus("Saved");
    setIsFormOpen(true);
  };

  const openEditForm = (job) => {
    setErrorMsg("");
    setSuccessMsg("");
    setEditingId(job.id);
    setRoleTitle(job.role_title || "");
    setCompany(job.company || "");
    setLocation(job.location || "");
    setEmploymentType(job.employment_type || "Full-Time");
    setCompensation(job.compensation || "");
    setApplicationUrl(job.application_url || "");
    setNotes(job.notes || "");
    setStatus(job.status || "Saved");
    setIsFormOpen(true);
  };

  const handleSaveJob = async (e) => {
    e.preventDefault();
    if (!roleTitle.trim()) {
      setErrorMsg("Fadlan qor magaca booska shaqada (Role Title).");
      return;
    }
    if (!company.trim()) {
      setErrorMsg("Fadlan qor magaca shirkadda ama mashruuca.");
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
      role_title: roleTitle.trim(),
      company: company.trim(),
      location: location.trim() || null,
      employment_type: employmentType,
      compensation: compensation.trim() || null,
      application_url: applicationUrl.trim() || null,
      notes: notes.trim() || null,
      status,
    };

    try {
      if (editingId) {
        const { data, error } = await supabase
          .from("job_items")
          .update(payload)
          .eq("id", editingId)
          .eq("workspace_id", workspaceId)
          .select(
            "id, role_title, company, location, employment_type, compensation, application_url, notes, status, created_at"
          )
          .single();

        if (error) throw error;

        setJobs((prev) =>
          prev.map((row) => (row.id === editingId ? data : row))
        );
        setSuccessMsg("Xogta shaqada si guul leh ayaa loo cusboonaysiiyay.");
      } else {
        const { data, error } = await supabase
          .from("job_items")
          .insert({
            workspace_id: workspaceId,
            created_by: userId,
            ...payload,
          })
          .select(
            "id, role_title, company, location, employment_type, compensation, application_url, notes, status, created_at"
          )
          .single();

        if (error) throw error;

        setJobs((prev) => [data, ...prev]);
        setSuccessMsg("Shaqo / fursad cusub ayaa lagu daray.");
      }

      resetForm();
    } catch (err) {
      setErrorMsg(
        err.message || "Waxaa dhacay khalad markii la kaydinayay shaqada."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatusChange = async (job, nextStatus) => {
    if (!workspaceId) return;
    setErrorMsg("");

    try {
      const { data, error } = await supabase
        .from("job_items")
        .update({ status: nextStatus })
        .eq("id", job.id)
        .eq("workspace_id", workspaceId)
        .select(
          "id, role_title, company, location, employment_type, compensation, application_url, notes, status, created_at"
        )
        .single();

      if (error) throw error;

      setJobs((prev) =>
        prev.map((row) => (row.id === job.id ? data : row))
      );
    } catch (err) {
      setErrorMsg(err.message || "Lama cusboonaysiin karin xaaladda shaqada.");
    }
  };

  const handleDeleteJob = async (jobId) => {
    if (!workspaceId) return;
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const { error } = await supabase
        .from("job_items")
        .update({ archived_at: new Date().toISOString() })
        .eq("id", jobId)
        .eq("workspace_id", workspaceId);

      if (error) throw error;

      setJobs((prev) => prev.filter((row) => row.id !== jobId));
      if (editingId === jobId) {
        resetForm();
      }
      setSuccessMsg("Shaqada waa la kaydiyay (archived).");
    } catch (err) {
      setErrorMsg(err.message || "Lama tirtiri karin shaqada.");
    }
  };

  const filteredJobs = jobs.filter((job) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      (job.role_title || "").toLowerCase().includes(q) ||
      (job.company || "").toLowerCase().includes(q) ||
      (job.location || "").toLowerCase().includes(q) ||
      (job.notes || "").toLowerCase().includes(q);

    const matchesStatus =
      statusFilter === "All" || (job.status || "Saved") === statusFilter;

    const matchesType =
      typeFilter === "All" ||
      (job.employment_type || "Full-Time") === typeFilter;

    return matchesSearch && matchesStatus && matchesType;
  });

  const totalJobs = jobs.length;
  const appliedJobs = jobs.filter((j) =>
    ["Applied", "Interview", "Offer"].includes(j.status)
  ).length;
  const interviewJobs = jobs.filter((j) => j.status === "Interview").length;
  const offerJobs = jobs.filter((j) => j.status === "Offer").length;

  const getStatusBadgeStyle = (st) => {
    switch (st) {
      case "Offer":
        return "bg-[#20A66A]/15 text-[#20A66A]";
      case "Interview":
        return "bg-[#2583D8]/15 text-[#2583D8]";
      case "Applied":
        return "bg-[#8BEA38]/25 text-[#20A66A]";
      case "Rejected":
        return "bg-rose-500/15 text-rose-500";
      default:
        return isNight
          ? "bg-slate-800 text-slate-300"
          : "bg-[#F5F7F8] text-[#17212B]";
    }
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
        Loading LIVORA jobs...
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
              JOB MODULE
            </span>
          </span>
          <h1
            className={`mt-2 text-2xl font-bold tracking-tight ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            Job Tracker
          </h1>
          <p
            className={`mt-1 text-sm ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            Maaree fursadaha shaqo, codsiyada aad dirtay, wareysiyada (interviews), iyo mashaariicda shaqada.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#8BEA38] px-4 py-2 text-xs font-semibold text-[#101B30] transition hover:brightness-95 self-start sm:self-auto"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          <span>New Job</span>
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
              Tracked Roles
            </span>
            <Briefcase className="h-4 w-4 text-[#2583D8]" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {totalJobs}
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
              Applied / Active
            </span>
            <Send className="h-4 w-4 text-[#2583D8]" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {appliedJobs}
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
              Interviews
            </span>
            <Building2 className="h-4 w-4 text-[#20A66A]" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {interviewJobs}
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
              Offers
            </span>
            <Award className="h-4 w-4 text-[#20A66A]" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            {offerJobs}
          </p>
        </div>
      </section>

      {/* Create / Edit Job Form */}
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
                {editingId ? "Edit Job" : "Add New Job Opportunity"}
              </h2>
              <p
                className={`text-xs ${
                  isNight ? "text-slate-400" : "text-[#687785]"
                }`}
              >
                Geli booska shaqada, shirkadda, nooca shaqada, iyo xaaladda codsiga.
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

          <form onSubmit={handleSaveJob} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  className={`block text-xs font-semibold ${
                    isNight ? "text-slate-200" : "text-[#17212B]"
                  }`}
                >
                  Role Title *
                </label>
                <input
                  type="text"
                  required
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  placeholder="Full-Stack Developer"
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
                  Company / Client *
                </label>
                <input
                  type="text"
                  required
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Shirkadda ama macmiilka"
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
                  Employment Type
                </label>
                <select
                  value={employmentType}
                  onChange={(e) => setEmploymentType(e.target.value)}
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none ${
                    isNight
                      ? "border-slate-700 bg-slate-900 text-white focus:border-[#8BEA38]"
                      : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] focus:border-[#101B30] focus:bg-white"
                  }`}
                >
                  {EMPLOYMENT_TYPES.map((tp) => (
                    <option key={tp} value={tp}>
                      {tp}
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

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label
                  className={`block text-xs font-semibold ${
                    isNight ? "text-slate-200" : "text-[#17212B]"
                  }`}
                >
                  Location (Optional)
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Mogadishu / Remote"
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
                  Salary / Compensation (Optional)
                </label>
                <input
                  type="text"
                  value={compensation}
                  onChange={(e) => setCompensation(e.target.value)}
                  placeholder="$1,200/mo ama negotiable"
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
                  Job / Application URL (Optional)
                </label>
                <input
                  type="url"
                  value={applicationUrl}
                  onChange={(e) => setApplicationUrl(e.target.value)}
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
                placeholder="Shuruudaha booska, xilliga wareysiga, ama xusuusin kale..."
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
                {saving ? "Saving..." : editingId ? "Update Job" : "Save Job"}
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
            placeholder="Raadi boos shaqo, shirkad, ama goob..."
            className={`w-full rounded-xl border py-2 pl-9 pr-3.5 text-sm focus:outline-none ${
              isNight
                ? "border-slate-700 bg-slate-900 text-white placeholder-slate-500 focus:border-[#8BEA38]"
                : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] focus:border-[#101B30] focus:bg-white"
            }`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold focus:outline-none ${
              isNight
                ? "border-slate-700 bg-slate-900 text-slate-200"
                : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B]"
            }`}
          >
            <option value="All">All Types</option>
            {EMPLOYMENT_TYPES.map((tp) => (
              <option key={tp} value={tp}>
                {tp}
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

      {/* Jobs Grid */}
      {filteredJobs.length === 0 ? (
        <div
          className={`rounded-2xl border p-12 text-center transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <Briefcase
            className={`mx-auto h-10 w-10 ${
              isNight ? "text-slate-600" : "text-[#94A3B8]"
            }`}
          />
          <h3
            className={`mt-3 text-base font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            Ma jiraan fursado shaqo la helay
          </h3>
          <p
            className={`mt-1 text-sm ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            {jobs.length === 0
              ? "Ku bilow inaad ku darto shaqadaada ama codsigaaga ugu horreeya."
              : "Isku day inaad beddesho search-ka ama filter-ka."}
          </p>
          {jobs.length === 0 && (
            <button
              type="button"
              onClick={openCreateForm}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#8BEA38] px-4 py-2 text-xs font-semibold text-[#101B30] transition hover:brightness-95"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Add First Job</span>
            </button>
          )}
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredJobs.map((job) => {
            const currentSt = job.status || "Saved";

            return (
              <article
                key={job.id}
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
                        {job.employment_type || "Full-Time"}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeStyle(
                          currentSt
                        )}`}
                      >
                        {currentSt}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditForm(job)}
                        className={`rounded-lg p-1.5 transition ${
                          isNight
                            ? "text-slate-400 hover:bg-slate-800 hover:text-white"
                            : "text-[#687785] hover:bg-[#F5F7F8] hover:text-[#17212B]"
                        }`}
                        title="Edit job"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteJob(job.id)}
                        className={`rounded-lg p-1.5 transition ${
                          isNight
                            ? "text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                            : "text-[#687785] hover:bg-rose-50 hover:text-rose-600"
                        }`}
                        title="Archive job"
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
                    {job.role_title}
                  </h3>

                  <p
                    className={`mt-1 inline-flex items-center gap-1.5 text-xs font-semibold ${
                      isNight ? "text-slate-300" : "text-[#17212B]"
                    }`}
                  >
                    <Building2 className="h-3.5 w-3.5 text-[#2583D8]" />
                    <span>{job.company}</span>
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                    {job.location && (
                      <span
                        className={`inline-flex items-center gap-1 ${
                          isNight ? "text-slate-400" : "text-[#687785]"
                        }`}
                      >
                        <MapPin className="h-3.5 w-3.5 text-[#20A66A]" />
                        <span>{job.location}</span>
                      </span>
                    )}
                    {job.compensation && (
                      <span
                        className={`font-semibold ${
                          isNight ? "text-[#8BEA38]" : "text-[#101B30]"
                        }`}
                      >
                        {job.compensation}
                      </span>
                    )}
                  </div>

                  {job.notes && (
                    <p
                      className={`mt-2 line-clamp-2 text-xs leading-relaxed ${
                        isNight ? "text-slate-400" : "text-[#687785]"
                      }`}
                    >
                      {job.notes}
                    </p>
                  )}
                </div>

                <div
                  className={`mt-5 flex items-center justify-between gap-2 border-t pt-4 ${
                    isNight ? "border-slate-800" : "border-[#E4E9ED]"
                  }`}
                >
                  {job.application_url ? (
                    <a
                      href={job.application_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#2583D8] hover:underline"
                    >
                      <span>Apply / Link</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <span className="text-[11px] text-slate-500">No link</span>
                  )}

                  <select
                    value={currentSt}
                    onChange={(e) => handleQuickStatusChange(job, e.target.value)}
                    aria-label="Update job status"
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold focus:outline-none ${
                      isNight
                        ? "border-slate-700 bg-slate-900 text-slate-200"
                        : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B]"
                    }`}
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
