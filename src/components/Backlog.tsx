"use client";

import { useState } from "react";
import { useTasks } from "@/hooks/useTasks";

export default function Backlog() {
  const { backlogTasks, promoteToToday, remove, addToBacklog } = useTasks();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDeadline, setNewDeadline] = useState("");

  function handleAdd() {
    if (newTitle.trim()) {
      addToBacklog(newTitle.trim(), newDeadline || undefined);
      setNewTitle("");
      setNewDeadline("");
      setAdding(false);
    }
  }

  return (
    <div className="mt-4 border border-white/[0.05] rounded-xl overflow-hidden">
      {/* Header toggle */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-white/[0.02] transition-colors"
      >
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono uppercase tracking-widest text-white/20">
            Backlog
          </span>
          {backlogTasks.length > 0 && (
            <span className="text-[10px] font-mono text-white/20 bg-white/[0.05] px-1.5 py-0.5 rounded">
              {backlogTasks.length}
            </span>
          )}
        </div>
        <svg
          width="12"
          height="12"
          viewBox="0 0 12 12"
          fill="none"
          className={`text-white/20 transition-transform ${open ? "rotate-180" : ""}`}
        >
          <path
            d="M2 4l4 4 4-4"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open && (
        <div className="border-t border-white/[0.04]">
          {/* Task list */}
          {backlogTasks.length === 0 && !adding && (
            <p className="text-xs text-white/20 px-4 py-3">
              No backlog tasks.
            </p>
          )}

          {backlogTasks.map((task) => (
            <div
              key={task.id}
              className="group flex items-center gap-3 px-4 py-2.5 hover:bg-white/[0.02] transition-colors"
            >
              <div className="flex-1 min-w-0">
                <span className="text-sm text-white/50">{task.title}</span>
                {task.deadline && (
                  <span className="ml-2 text-xs text-white/20 font-mono">
                    {new Date(task.deadline).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => promoteToToday(task.id)}
                  className="text-[10px] text-white/30 hover:text-white/60 border border-white/[0.08] hover:border-white/[0.15] px-2 py-0.5 rounded transition-colors whitespace-nowrap"
                  title="Move to today"
                >
                  → today
                </button>
                <button
                  onClick={() => remove(task.id)}
                  className="text-white/20 hover:text-red-400/60 transition-colors text-base leading-none"
                >
                  ×
                </button>
              </div>
            </div>
          ))}

          {/* Add to backlog */}
          {adding ? (
            <div className="px-4 py-3 space-y-2 border-t border-white/[0.04]">
              <input
                autoFocus
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAdd();
                  if (e.key === "Escape") setAdding(false);
                }}
                placeholder="Task title"
                className="w-full bg-transparent text-sm text-white/70 placeholder:text-white/20 outline-none border-b border-white/[0.08] pb-1"
              />
              <div className="flex items-center gap-3">
                <input
                  type="date"
                  value={newDeadline}
                  onChange={(e) => setNewDeadline(e.target.value)}
                  className="bg-white/[0.04] border border-white/[0.08] rounded px-2 py-1 text-xs text-white/40 outline-none [color-scheme:dark]"
                />
                <button
                  onClick={handleAdd}
                  className="text-xs text-white/30 hover:text-white/60 transition-colors"
                >
                  add ↵
                </button>
                <button
                  onClick={() => setAdding(false)}
                  className="text-xs text-white/20 hover:text-white/40 transition-colors"
                >
                  cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setAdding(true)}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-white/20 hover:text-white/40 transition-colors border-t border-white/[0.04]"
            >
              <span>+ Add to backlog</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
