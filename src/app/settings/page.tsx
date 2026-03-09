"use client";

import { useState, useEffect } from "react";
import { useSettings } from "@/hooks/useSettings";
import { useHabits } from "@/hooks/useHabits";
import { useAuth } from "@/contexts/AuthContext";
import { useCalendar } from "@/hooks/useCalendar";
import { saveSettings, saveHabits, saveTasks } from "@/lib/firestore";

export default function SettingsPage() {
  const { settings, update, hydrated } = useSettings();
  const { habits, add: addHabit, remove: removeHabit, rename: renameHabit } =
    useHabits();
  const { user, signOut } = useAuth();
  const { reconnect } = useCalendar();

  const [apiKey, setApiKey] = useState("");
  const [saved, setSaved] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [newHabit, setNewHabit] = useState("");
  const [editingHabit, setEditingHabit] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  useEffect(() => {
    if (hydrated) setApiKey(settings.anthropicApiKey);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  function handleSave() {
    update({ anthropicApiKey: apiKey });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  async function handleReconnectCalendar() {
    setReconnecting(true);
    await reconnect();
    setReconnecting(false);
  }

  function handleAddHabit() {
    if (newHabit.trim()) {
      addHabit(newHabit.trim());
      setNewHabit("");
    }
  }

  function startRename(id: string, name: string) {
    setEditingHabit(id);
    setEditName(name);
  }

  function commitRename(id: string) {
    if (editName.trim()) renameHabit(id, editName.trim());
    setEditingHabit(null);
  }

  const calConnected = !!settings.googleAccessToken;
  const tokenExpired =
    settings.googleTokenExpiry != null &&
    settings.googleTokenExpiry < Date.now();

  return (
    <>
      <div className="mb-6">
        <h1 className="text-lg font-medium text-white/80">Settings</h1>
        <p className="text-xs text-white/25 mt-0.5">
          Configure integrations and habits
        </p>
      </div>

      <div className="space-y-8 max-w-xl">

        {/* Account */}
        <section>
          <SectionLabel>Account</SectionLabel>
          {user && (
            <div className="flex items-center gap-3 mb-3">
              {user.photoURL ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.photoURL} alt="" className="w-8 h-8 rounded-full" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-sm text-white/50">
                  {(user.displayName ?? user.email ?? "?")[0].toUpperCase()}
                </div>
              )}
              <div>
                <p className="text-sm text-white/70">{user.displayName}</p>
                <p className="text-xs text-white/30">{user.email}</p>
              </div>
            </div>
          )}
          <button
            onClick={signOut}
            className="text-xs text-white/30 hover:text-white/60 border border-white/8 hover:border-white/15 px-3 py-2 rounded-lg transition-colors"
          >
            Sign out
          </button>
        </section>

        {/* AI */}
        <section>
          <SectionLabel>AI (Anthropic)</SectionLabel>
          <div>
            <label className="block text-xs text-white/35 mb-1.5">
              API Key
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="sk-ant-..."
              className="w-full bg-white/3 border border-white/8 rounded-lg px-4 py-2.5 text-sm text-white/70 placeholder:text-white/20 outline-none focus:border-white/15 transition-colors font-mono"
            />
            <p className="text-[10px] text-white/20 mt-1.5">
              Stored in Firestore under your account. Only ever sent to Anthropic.
            </p>
          </div>
        </section>

        {/* Google Calendar */}
        <section>
          <SectionLabel>Google Calendar</SectionLabel>
          <div className="flex items-center gap-3 flex-wrap">
            {calConnected && !tokenExpired ? (
              <span className="flex items-center gap-1.5 text-xs text-green-400/60">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400/60 inline-block" />
                Calendar connected
              </span>
            ) : (
              <span className="text-xs text-yellow-400/50">
                {tokenExpired ? "Calendar token expired" : "Calendar not connected"}
              </span>
            )}
            <button
              onClick={handleReconnectCalendar}
              disabled={reconnecting}
              className="text-xs text-white/30 hover:text-white/60 border border-white/8 hover:border-white/15 px-3 py-2 rounded-lg transition-colors disabled:opacity-40"
            >
              {reconnecting ? "Reconnecting..." : "Reconnect Calendar"}
            </button>
          </div>
          <p className="text-[10px] text-white/20 mt-2">
            Calendar access is granted through your Google sign-in. If events
            stop loading, click Reconnect.
          </p>
        </section>

        {/* Save */}
        <button
          onClick={handleSave}
          className="px-5 py-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08] text-sm text-white/70 hover:text-white/90 transition-all"
        >
          {saved ? "Saved ✓" : "Save Settings"}
        </button>

        {/* Habits */}
        <section>
          <SectionLabel>Habits</SectionLabel>
          <div className="space-y-1 mb-3">
            {habits.map((h) => (
              <div
                key={h.id}
                className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/[0.02] group"
              >
                {editingHabit === h.id ? (
                  <input
                    autoFocus
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitRename(h.id);
                      if (e.key === "Escape") setEditingHabit(null);
                    }}
                    onBlur={() => commitRename(h.id)}
                    className="flex-1 bg-transparent text-sm text-white/80 outline-none border-b border-white/20"
                  />
                ) : (
                  <>
                    <span className="flex-1 text-sm text-white/60">{h.name}</span>
                    <span className="text-xs text-white/20 font-mono">{h.streak}d</span>
                    <button
                      onClick={() => startRename(h.id, h.name)}
                      className="opacity-0 group-hover:opacity-100 text-xs text-white/25 hover:text-white/50 transition-all"
                    >
                      rename
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`Remove "${h.name}"?`)) removeHabit(h.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 text-white/20 hover:text-red-400/60 transition-all text-base leading-none"
                    >
                      ×
                    </button>
                  </>
                )}
              </div>
            ))}
          </div>

          {habits.length < 7 && (
            <div className="flex items-center gap-2">
              <input
                value={newHabit}
                onChange={(e) => setNewHabit(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAddHabit();
                }}
                placeholder="New habit name"
                className="flex-1 bg-white/[0.03] border border-white/[0.08] rounded-lg px-3 py-2 text-sm text-white/70 placeholder:text-white/20 outline-none focus:border-white/[0.14] transition-colors"
              />
              <button
                onClick={handleAddHabit}
                disabled={!newHabit.trim()}
                className="px-3 py-2 rounded-lg bg-white/[0.05] border border-white/[0.08] text-sm text-white/50 hover:text-white/80 transition-colors disabled:opacity-30"
              >
                Add
              </button>
            </div>
          )}
        </section>

        {/* Danger zone */}
        <section>
          <SectionLabel>Data</SectionLabel>
          <button
            onClick={async () => {
              if (!user) return;
              if (confirm("Clear all tasks and habits? This cannot be undone.")) {
                await Promise.all([
                  saveHabits(user.uid, []),
                  saveTasks(user.uid, []),
                  saveSettings(user.uid, { anthropicApiKey: "" }),
                ]);
                window.location.reload();
              }
            }}
            className="text-xs text-red-400/40 hover:text-red-400/70 border border-red-400/10 hover:border-red-400/20 px-3 py-2 rounded-lg transition-colors"
          >
            Clear all data
          </button>
        </section>
      </div>
    </>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-mono uppercase tracking-widest text-white/20 mb-3">
      {children}
    </p>
  );
}
