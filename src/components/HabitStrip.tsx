"use client";

import { useState } from "react";
import { useHabits } from "@/hooks/useHabits";

export default function HabitStrip() {
  const { habits, toggle, add, remove } = useHabits();
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");

  function handleAdd() {
    if (newName.trim()) {
      add(newName.trim());
      setNewName("");
      setAdding(false);
    }
  }

  return (
    <div className="flex items-center gap-3 overflow-x-auto pb-1 scrollbar-hide">
      {habits.map((h) => (
        <button
          key={h.id}
          onClick={() => toggle(h.id)}
          onContextMenu={(e) => {
            e.preventDefault();
            if (confirm(`Remove habit "${h.name}"?`)) remove(h.id);
          }}
          className={`flex items-center gap-2 px-3 py-2 rounded-lg border shrink-0 transition-all text-left group ${
            h.doneToday
              ? "border-white/20 bg-white/[0.06] text-white/80"
              : "border-white/[0.07] bg-transparent text-white/35 hover:border-white/[0.12] hover:text-white/55"
          }`}
        >
          {/* Checkbox */}
          <div
            className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-all ${
              h.doneToday
                ? "border-white/40 bg-white/15"
                : "border-white/20"
            }`}
          >
            {h.doneToday && (
              <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
                <path
                  d="M1.5 4L3 5.5L6.5 2"
                  stroke="white"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </div>
          <span className="text-sm whitespace-nowrap">{h.name}</span>
          {h.streak > 1 && (
            <span className="text-xs text-white/25 font-mono">
              {h.streak}
            </span>
          )}
        </button>
      ))}

      {/* Add habit */}
      {adding ? (
        <div className="flex items-center gap-1 shrink-0">
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleAdd();
              if (e.key === "Escape") setAdding(false);
            }}
            placeholder="habit name"
            className="bg-white/[0.04] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-white/80 placeholder:text-white/20 outline-none focus:border-white/20 w-28"
          />
          <button
            onClick={handleAdd}
            className="text-white/30 hover:text-white/60 px-1 text-sm transition-colors"
          >
            add
          </button>
        </div>
      ) : habits.length < 7 ? (
        <button
          onClick={() => setAdding(true)}
          className="text-white/20 hover:text-white/40 text-xl shrink-0 w-8 h-8 flex items-center justify-center transition-colors"
        >
          +
        </button>
      ) : null}
    </div>
  );
}
