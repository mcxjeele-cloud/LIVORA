"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { useTheme } from "@/context/ThemeContext";
import {
  StickyNote,
  Plus,
  Search,
  Pencil,
  Trash2,
  Pin,
  X,
  Clock,
} from "lucide-react";

const CATEGORIES = [
  "General",
  "Ideas",
  "Work & Projects",
  "Personal",
  "Meeting Notes",
];

export default function NotesPage() {
  const router = useRouter();
  const { isNight } = useTheme();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [workspaceId, setWorkspaceId] = useState(null);
  const [userId, setUserId] = useState(null);
  const [notes, setNotes] = useState([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [pinnedOnly, setPinnedOnly] = useState(false);

  // Create / Edit Form
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("General");
  const [isPinned, setIsPinned] = useState(false);

  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const hasLoadedRef = useRef(false);

  const loadNotesData = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const { user, workspaceId: activeWsId } = await getActiveWorkspaceId();
      setUserId(user?.id || null);
      setWorkspaceId(activeWsId);

      const { data, error } = await supabase
        .from("notes")
        .select(
          "id, title, content, category, is_pinned, created_at, updated_at"
        )
        .eq("workspace_id", activeWsId)
        .is("archived_at", null)
        .order("is_pinned", { ascending: false })
        .order("updated_at", { ascending: false });

      if (error) throw error;
      setNotes(data || []);
    } catch (err) {
      if (err.message?.includes("sign in")) {
        router.replace("/login");
        return;
      }
      setErrorMsg(err.message || "Failed to load notes.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;
    loadNotesData();
  }, [loadNotesData]);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setContent("");
    setCategory("General");
    setIsPinned(false);
    setIsFormOpen(false);
  };

  const openCreateForm = () => {
    setErrorMsg("");
    setSuccessMsg("");
    setEditingId(null);
    setTitle("");
    setContent("");
    setCategory("General");
    setIsPinned(false);
    setIsFormOpen(true);
  };

  const openEditForm = (note) => {
    setErrorMsg("");
    setSuccessMsg("");
    setEditingId(note.id);
    setTitle(note.title || "");
    setContent(note.content || "");
    setCategory(note.category || "General");
    setIsPinned(Boolean(note.is_pinned));
    setIsFormOpen(true);
  };

  const handleSaveNote = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg("Fadlan qor cinwaanka qoraalka (Note Title).");
      return;
    }
    if (!workspaceId) {
      setErrorMsg("Workspace lama helin. Fadlan mar kale gal.");
      return;
    }

    setSaving(true);
    setErrorMsg("");
    setSuccessMsg("");

    const nowIso = new Date().toISOString();
    const payload = {
      title: title.trim(),
      content: content.trim() || null,
      category,
      is_pinned: Boolean(isPinned),
      updated_at: nowIso,
    };

    try {
      if (editingId) {
        const { data, error } = await supabase
          .from("notes")
          .update(payload)
          .eq("id", editingId)
          .eq("workspace_id", workspaceId)
          .select(
            "id, title, content, category, is_pinned, created_at, updated_at"
          )
          .single();

        if (error) throw error;

        setNotes((prev) =>
          prev.map((row) => (row.id === editingId ? data : row))
        );
        setSuccessMsg("Qoraalka si guul leh ayaa loo cusboonaysiiyay.");
      } else {
        const { data, error } = await supabase
          .from("notes")
          .insert({
            workspace_id: workspaceId,
            created_by: userId,
            ...payload,
          })
          .select(
            "id, title, content, category, is_pinned, created_at, updated_at"
          )
          .single();

        if (error) throw error;

        setNotes((prev) => [data, ...prev]);
        setSuccessMsg("Qoraal cusub ayaa lagu daray.");
      }

      resetForm();
    } catch (err) {
      setErrorMsg(
        err.message || "Waxaa dhacay khalad markii la kaydinayay qoraalka."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = async (note) => {
    if (!workspaceId) return;
    const nextPinned = !Boolean(note.is_pinned);
    setErrorMsg("");

    try {
      const { data, error } = await supabase
        .from("notes")
        .update({
          is_pinned: nextPinned,
          updated_at: new Date().toISOString(),
        })
        .eq("id", note.id)
        .eq("workspace_id", workspaceId)
        .select(
          "id, title, content, category, is_pinned, created_at, updated_at"
        )
        .single();

      if (error) throw error;

      setNotes((prev) =>
        prev.map((row) => (row.id === note.id ? data : row))
      );
    } catch (err) {
      setErrorMsg(err.message || "Lama beddeli karin pin-ka qoraalka.");
    }
  };

  const handleDeleteNote = async (noteId) => {
    if (!workspaceId) return;
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const { error } = await supabase
        .from("notes")
        .update({ archived_at: new Date().toISOString() })
        .eq("id", noteId)
        .eq("workspace_id", workspaceId);

      if (error) throw error;

      setNotes((prev) => prev.filter((row) => row.id !== noteId));
      if (editingId === noteId) {
        resetForm();
      }
      setSuccessMsg("Qoraalka waa la kaydiyay (archived).");
    } catch (err) {
      setErrorMsg(err.message || "Lama tirtiri karin qoraalka.");
    }
  };

  const sortedAndFilteredNotes = [...notes]
    .sort((a, b) => {
      if (Boolean(a.is_pinned) !== Boolean(b.is_pinned)) {
        return a.is_pinned ? -1 : 1;
      }
      const timeA = new Date(a.updated_at || a.created_at || 0).getTime();
      const timeB = new Date(b.updated_at || b.created_at || 0).getTime();
      return timeB - timeA;
    })
    .filter((note) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        (note.title || "").toLowerCase().includes(q) ||
        (note.content || "").toLowerCase().includes(q);

      const matchesCategory =
        categoryFilter === "All" || (note.category || "General") === categoryFilter;

      const matchesPinned = !pinnedOnly || Boolean(note.is_pinned);

      return matchesSearch && matchesCategory && matchesPinned;
    });

  const totalNotes = notes.length;
  const pinnedCount = notes.filter((n) => Boolean(n.is_pinned)).length;

  if (loading) {
    return (
      <div
        className={`mx-auto max-w-4xl rounded-2xl border p-10 text-center text-sm ${
          isNight
            ? "border-slate-800 bg-[#101B30] text-slate-300"
            : "border-[#E4E9ED] bg-white text-[#687785]"
        }`}
      >
        Loading LIVORA notes...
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
              NOTES MODULE
            </span>
          </span>
          <h1
            className={`mt-2 text-2xl font-bold tracking-tight ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            Notes
          </h1>
          <p
            className={`mt-1 text-sm ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            Ku qor fikradahaaga, xusuusaha kulammada, iyo qoraallada muhiimka ah ee maalinlaha ah.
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
            <span className="font-bold text-[#2583D8]">{totalNotes}</span> Notes •{" "}
            <span className="font-bold text-[#20A66A]">{pinnedCount}</span> Pinned
          </div>

          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#8BEA38] px-4 py-2 text-xs font-semibold text-[#101B30] transition hover:brightness-95"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>New Note</span>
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

      {/* Create / Edit Note Form */}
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
                {editingId ? "Edit Note" : "Create New Note"}
              </h2>
              <p
                className={`text-xs ${
                  isNight ? "text-slate-400" : "text-[#687785]"
                }`}
              >
                Qor cinwaan cad iyo faahfaahinta qoraalkaaga.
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

          <form onSubmit={handleSaveNote} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="md:col-span-2">
                <label
                  className={`block text-xs font-semibold ${
                    isNight ? "text-slate-200" : "text-[#17212B]"
                  }`}
                >
                  Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Cinwaanka qoraalka..."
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

            <div>
              <label
                className={`block text-xs font-semibold ${
                  isNight ? "text-slate-200" : "text-[#17212B]"
                }`}
              >
                Content
              </label>
              <textarea
                rows={5}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Halkan ku qor qoraalkaaga, fikradahaaga, ama qodobbada aad rabto inaad xasuusato..."
                className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none ${
                  isNight
                    ? "border-slate-700 bg-slate-900 text-white placeholder-slate-500 focus:border-[#8BEA38]"
                    : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] focus:border-[#101B30] focus:bg-white"
                }`}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="h-4 w-4 rounded border-[#CBD5E1] accent-[#8BEA38]"
                />
                <span className={isNight ? "text-slate-200" : "text-[#17212B]"}>
                  Pin note to top
                </span>
              </label>

              <div className="flex items-center gap-2.5">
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
                  {saving ? "Saving..." : editingId ? "Update Note" : "Save Note"}
                </button>
              </div>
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
            placeholder="Raadi cinwaan ama nuxurka qoraallada..."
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

          <button
            type="button"
            onClick={() => setPinnedOnly((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              pinnedOnly
                ? "border-[#8BEA38] bg-[#8BEA38]/20 text-[#20A66A]"
                : isNight
                ? "border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
                : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] hover:bg-white"
            }`}
          >
            <Pin className="h-3.5 w-3.5" />
            <span>Pinned Only</span>
          </button>
        </div>
      </section>

      {/* Notes Grid */}
      {sortedAndFilteredNotes.length === 0 ? (
        <div
          className={`rounded-2xl border p-12 text-center transition-colors ${
            isNight
              ? "border-slate-800 bg-[#101B30]"
              : "border-[#E4E9ED] bg-white"
          }`}
        >
          <StickyNote
            className={`mx-auto h-10 w-10 ${
              isNight ? "text-slate-600" : "text-[#94A3B8]"
            }`}
          />
          <h3
            className={`mt-3 text-base font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            Ma jiraan qoraallo la helay
          </h3>
          <p
            className={`mt-1 text-sm ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            {notes.length === 0
              ? "Ku bilow inaad qorto qoraalkaaga ama fikraddaada ugu horreysa."
              : "Isku day inaad beddesho search-ka ama filter-ka."}
          </p>
          {notes.length === 0 && (
            <button
              type="button"
              onClick={openCreateForm}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#8BEA38] px-4 py-2 text-xs font-semibold text-[#101B30] transition hover:brightness-95"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Create First Note</span>
            </button>
          )}
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {sortedAndFilteredNotes.map((note) => {
            const pinned = Boolean(note.is_pinned);
            const displayDate = note.updated_at || note.created_at;

            return (
              <article
                key={note.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 transition-colors ${
                  pinned
                    ? "border-[#8BEA38]/70"
                    : isNight
                    ? "border-slate-800"
                    : "border-[#E4E9ED]"
                } ${isNight ? "bg-[#101B30]" : "bg-white"}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-[#2583D8]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#2583D8]">
                        {note.category || "General"}
                      </span>
                      {pinned && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#8BEA38]/25 px-2.5 py-0.5 text-[11px] font-bold text-[#20A66A]">
                          <Pin className="h-3 w-3" />
                          <span>Pinned</span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleTogglePin(note)}
                        className={`rounded-lg p-1.5 transition ${
                          pinned
                            ? "text-[#20A66A] bg-[#8BEA38]/15"
                            : isNight
                            ? "text-slate-400 hover:bg-slate-800 hover:text-white"
                            : "text-[#687785] hover:bg-[#F5F7F8] hover:text-[#17212B]"
                        }`}
                        title={pinned ? "Unpin note" : "Pin note"}
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditForm(note)}
                        className={`rounded-lg p-1.5 transition ${
                          isNight
                            ? "text-slate-400 hover:bg-slate-800 hover:text-white"
                            : "text-[#687785] hover:bg-[#F5F7F8] hover:text-[#17212B]"
                        }`}
                        title="Edit note"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteNote(note.id)}
                        className={`rounded-lg p-1.5 transition ${
                          isNight
                            ? "text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                            : "text-[#687785] hover:bg-rose-50 hover:text-rose-600"
                        }`}
                        title="Archive note"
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
                    {note.title}
                  </h3>

                  {note.content && (
                    <p
                      className={`mt-2 whitespace-pre-line line-clamp-5 text-xs leading-relaxed ${
                        isNight ? "text-slate-300" : "text-[#687785]"
                      }`}
                    >
                      {note.content}
                    </p>
                  )}
                </div>

                <div
                  className={`mt-5 flex items-center justify-between border-t pt-3.5 text-[11px] ${
                    isNight
                      ? "border-slate-800 text-slate-400"
                      : "border-[#E4E9ED] text-[#687785]"
                  }`}
                >
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    <span>
                      {displayDate
                        ? new Date(displayDate).toLocaleDateString()
                        : "Saved"}
                    </span>
                  </span>

                  <button
                    type="button"
                    onClick={() => openEditForm(note)}
                    className="font-semibold text-[#2583D8] hover:underline"
                  >
                    Edit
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
