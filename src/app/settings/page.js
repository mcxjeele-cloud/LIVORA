"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { useTheme } from "@/context/ThemeContext";
import {
  Settings as SettingsIcon,
  User,
  Sun,
  Moon,
  Layers,
  LogOut,
  Save,
  CheckCircle2,
} from "lucide-react";

export default function SettingsPage() {
  const router = useRouter();
  const { isNight, setTheme } = useTheme();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const [userEmail, setUserEmail] = useState("");
  const [userId, setUserId] = useState("");
  const [workspaceId, setWorkspaceId] = useState(null);

  // Workspace & Preferences state
  const [workspaceName, setWorkspaceName] = useState("LIVORA Workspace");
  const [defaultFocusMinutes, setDefaultFocusMinutes] = useState(25);
  const [dailyTaskTarget, setDailyTaskTarget] = useState(5);

  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const hasLoadedRef = useRef(false);

  const loadSettingsData = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const {
        data: { user },
        error: userErr,
      } = await supabase.auth.getUser();

      if (userErr || !user) {
        router.replace("/login");
        return;
      }

      setUserEmail(user.email || "");
      setUserId(user.id || "");

      const wsRes = await getActiveWorkspaceId();
      const activeWsId =
        typeof wsRes === "string"
          ? wsRes
          : wsRes?.workspaceId || wsRes?.id || null;
      setWorkspaceId(activeWsId);

      if (activeWsId) {
        const { data: wsRow, error: wsErr } = await supabase
          .from("workspaces")
          .select("*")
          .eq("id", activeWsId)
          .maybeSingle();

        if (!wsErr && wsRow) {
          if (wsRow.name) setWorkspaceName(wsRow.name);
          if (wsRow.title && !wsRow.name) setWorkspaceName(wsRow.title);
          if (typeof wsRow.default_focus_minutes === "number") {
            setDefaultFocusMinutes(wsRow.default_focus_minutes);
          }
          if (typeof wsRow.daily_task_target === "number") {
            setDailyTaskTarget(wsRow.daily_task_target);
          }
        }
      }

      // Local fallback preferences haddii columns dheeraad ah aysan ku jirin jadwalka `workspaces`
      if (typeof window !== "undefined") {
        const savedPrefs = window.localStorage.getItem("livora_preferences");
        if (savedPrefs) {
          try {
            const parsed = JSON.parse(savedPrefs);
            if (parsed.defaultFocusMinutes) {
              setDefaultFocusMinutes(Number(parsed.defaultFocusMinutes));
            }
            if (parsed.dailyTaskTarget) {
              setDailyTaskTarget(Number(parsed.dailyTaskTarget));
            }
          } catch {
            // ignore invalid JSON
          }
        }
      }
    } catch (err) {
      setErrorMsg(err.message || "Failed to load settings.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;
    loadSettingsData();
  }, [loadSettingsData]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg("");
    setSuccessMsg("");

    const cleanFocus = Math.max(1, Math.min(240, Number(defaultFocusMinutes) || 25));
    const cleanTarget = Math.max(1, Math.min(100, Number(dailyTaskTarget) || 5));
    const cleanName = (workspaceName || "").trim() || "LIVORA Workspace";

    setDefaultFocusMinutes(cleanFocus);
    setDailyTaskTarget(cleanTarget);
    setWorkspaceName(cleanName);

    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(
          "livora_preferences",
          JSON.stringify({
            defaultFocusMinutes: cleanFocus,
            dailyTaskTarget: cleanTarget,
          })
        );
      }

      if (workspaceId) {
        // Marka hore isku day update-ka magaca workspace-ka
        const { error: nameErr } = await supabase
          .from("workspaces")
          .update({ name: cleanName })
          .eq("id", workspaceId);

        if (nameErr) {
          // Haddii column-ka magacu uu yahay `title` halkii laga isticmaali lahaa `name`
          const { error: titleErr } = await supabase
            .from("workspaces")
            .update({ title: cleanName })
            .eq("id", workspaceId);

          if (titleErr && !titleErr.message?.includes("column")) {
            throw nameErr;
          }
        }
      }

      setSuccessMsg("Settings-kaaga si guul leh ayaa loo kaydiyay.");
    } catch (err) {
      setErrorMsg(err.message || "Lama kaydin karin settings-ka.");
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    setErrorMsg("");
    try {
      await supabase.auth.signOut();
      router.replace("/login");
    } catch (err) {
      setErrorMsg(err.message || "Waxaa dhacay khalad markii la baxayay.");
      setSigningOut(false);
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
        Loading LIVORA settings...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Page Header */}
      <header>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#8BEA38]/25 px-3 py-1 text-xs font-bold">
          <span className={isNight ? "text-[#8BEA38]" : "text-[#101B30]"}>
            SETTINGS MODULE
          </span>
        </span>
        <h1
          className={`mt-2 text-2xl font-bold tracking-tight ${
            isNight ? "text-white" : "text-[#17212B]"
          }`}
        >
          Settings
        </h1>
        <p
          className={`mt-1 text-sm ${
            isNight ? "text-slate-400" : "text-[#687785]"
          }`}
        >
          Maaree xogta akoonkaaga, muuqaalka (Day / Night theme), iyo doorbidka workspace-kaaga LIVORA.
        </p>
      </header>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="inline-flex w-full items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Appearance / Theme Card */}
      <section
        className={`rounded-2xl border p-6 transition-colors ${
          isNight
            ? "border-slate-800 bg-[#101B30]"
            : "border-[#E4E9ED] bg-white"
        }`}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              className={`text-base font-bold ${
                isNight ? "text-white" : "text-[#17212B]"
              }`}
            >
              Appearance & Theme
            </h2>
            <p
              className={`mt-1 text-xs ${
                isNight ? "text-slate-400" : "text-[#687785]"
              }`}
            >
              U beddel u dhexeeya Day mode iyo Night mode dhammaan bogagga LIVORA.
            </p>
          </div>

          <div className="inline-flex rounded-xl border p-1 border-[#E4E9ED] dark:border-slate-800">
            <button
              type="button"
              onClick={() => setTheme?.("day")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                !isNight
                  ? "bg-[#8BEA38] text-[#101B30]"
                  : "text-slate-300 hover:bg-slate-800"
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>Day</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme?.("night")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                isNight
                  ? "bg-[#8BEA38] text-[#101B30]"
                  : "text-[#687785] hover:bg-[#F5F7F8]"
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>Night</span>
            </button>
          </div>
        </div>
      </section>

      {/* Workspace & Productivity Preferences Form */}
      <section
        className={`rounded-2xl border p-6 transition-colors ${
          isNight
            ? "border-slate-800 bg-[#101B30]"
            : "border-[#E4E9ED] bg-white"
        }`}
      >
        <div className="mb-4 flex items-center gap-2">
          <Layers className="h-4 w-4 text-[#2583D8]" />
          <h2
            className={`text-base font-bold ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            Workspace & Productivity Defaults
          </h2>
        </div>

        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label
                className={`block text-xs font-semibold ${
                  isNight ? "text-slate-200" : "text-[#17212B]"
                }`}
              >
                Workspace Name
              </label>
              <input
                type="text"
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                placeholder="LIVORA Workspace"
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
                Default Focus Timer (Mins)
              </label>
              <input
                type="number"
                min="1"
                max="240"
                value={defaultFocusMinutes}
                onChange={(e) => setDefaultFocusMinutes(e.target.value)}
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
                Daily Task Target
              </label>
              <input
                type="number"
                min="1"
                max="100"
                value={dailyTaskTarget}
                onChange={(e) => setDailyTaskTarget(e.target.value)}
                className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none ${
                  isNight
                    ? "border-slate-700 bg-slate-900 text-white focus:border-[#8BEA38]"
                    : "border-[#E4E9ED] bg-[#F5F7F8] text-[#17212B] focus:border-[#101B30] focus:bg-white"
                }`}
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#8BEA38] px-5 py-2.5 text-xs font-bold text-[#101B30] transition hover:brightness-95 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? "Saving..." : "Save Preferences"}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Account & Session Card */}
      <section
        className={`rounded-2xl border p-6 transition-colors ${
          isNight
            ? "border-slate-800 bg-[#101B30]"
            : "border-[#E4E9ED] bg-white"
        }`}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                isNight
                  ? "bg-slate-800 text-[#8BEA38]"
                  : "bg-[#F5F7F8] text-[#17212B]"
              }`}
            >
              <User className="h-5 w-5" />
            </div>
            <div>
              <h2
                className={`text-base font-bold ${
                  isNight ? "text-white" : "text-[#17212B]"
                }`}
              >
                Account Information
              </h2>
              <p
                className={`mt-0.5 text-xs font-semibold ${
                  isNight ? "text-slate-300" : "text-[#17212B]"
                }`}
              >
                {userEmail || "Signed-in User"}
              </p>
              {userId && (
                <p
                  className={`mt-0.5 font-mono text-[11px] ${
                    isNight ? "text-slate-400" : "text-[#687785]"
                  }`}
                >
                  User ID: {userId}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60 self-start sm:self-auto"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
