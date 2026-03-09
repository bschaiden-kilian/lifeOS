"use client";

import { useState, useRef } from "react";
import { useTasks } from "@/hooks/useTasks";
import { CalendarEvent, TaskPriority } from "@/lib/types";
import { createCalendarEvent } from "@/lib/googleCalendar";
import { findFreeSlot, todayStr } from "@/lib/utils";

const PRIORITY_COLORS: Record<string, string> = {
  high: "bg-red-400/70",
  medium: "bg-yellow-400/60",
  low: "bg-white/15",
};

const PRIORITY_CYCLE: Record<string, TaskPriority | undefined> = {
  high: "medium",
  medium: "low",
  low: undefined,
};

interface Props {
  events?: CalendarEvent[];
  accessToken?: string;
  selectedDate?: string;
  onEventAdded?: () => void;
}

export default function TaskList({ events = [], accessToken, selectedDate, onEventAdded }: Props) {
  const { activeTasks, add, toggle, remove, update, setPriority, sendToBacklog } = useTasks();
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDeadline, setNewDeadline] = useState("");
  const [scheduling, setScheduling] = useState<string | null>(null);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDeadline, setEditDeadline] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  function startEdit(id: string, title: string, deadline?: string) {
    setEditingTaskId(id);
    setEditTitle(title);
    setEditDeadline(deadline ?? "");
  }

  function commitEdit(id: string) {
    if (editTitle.trim()) update(id, { title: editTitle.trim(), deadline: editDeadline || undefined });
    setEditingTaskId(null);
  }

  async function scheduleTask(taskId: string, title: string) {
    if (!accessToken) return;
    setScheduling(taskId);
    setScheduleError(null);
    try {
      const day = selectedDate ?? todayStr();
      const slot = findFreeSlot(events, day, 30 * 60 * 1000);
      if (!slot) {
        setScheduleError("No free slot available today");
        return;
      }
      await createCalendarEvent(accessToken, { title, start: slot.start, end: slot.end });
      onEventAdded?.();
    } catch (e) {
      setScheduleError(e instanceof Error ? e.message : "Failed to schedule");
    } finally {
      setScheduling(null);
    }
  }

  function handleAdd() {
    if (newTitle.trim()) {
      add(newTitle.trim(), newDeadline || undefined);
      setNewTitle("");
      setNewDeadline("");
      setAdding(false);
    }
  }

  function startAdding() {
    setAdding(true);
    setTimeout(() => inputRef.current?.focus(), 50);
  }

  const remaining = activeTasks.filter((t) => !t.completed).length;

  return (
    <div className="space-y-1">
      {/* Tasks */}
      {activeTasks.map((task) => {
        const isEditing = editingTaskId === task.id;
        return (
          <div key={task.id}>
            {isEditing ? (
              /* ── Inline edit form ── */
              <div className="px-3 py-2.5 rounded-lg bg-white/3 border border-white/7 space-y-2">
                <input
                  autoFocus
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitEdit(task.id);
                    if (e.key === "Escape") setEditingTaskId(null);
                  }}
                  className="w-full bg-transparent text-sm text-white/80 placeholder:text-white/20 outline-none"
                  placeholder="Task title"
                />
                <div className="flex items-center gap-3">
                  <input
                    type="date"
                    value={editDeadline}
                    onChange={(e) => setEditDeadline(e.target.value)}
                    className="bg-white/4 border border-white/8 rounded px-2 py-1 text-xs text-white/40 outline-none focus:border-white/20 scheme-dark"
                  />
                  <button onClick={() => commitEdit(task.id)} className="text-xs text-white/40 hover:text-white/70 transition-colors">save ↵</button>
                  <button onClick={() => setEditingTaskId(null)} className="text-xs text-white/20 hover:text-white/40 transition-colors">cancel</button>
                </div>
              </div>
            ) : (
              /* ── Normal row ── */
              <div className={`group flex items-start gap-3 px-3 py-2.5 rounded-lg transition-colors hover:bg-white/2 ${task.completed ? "opacity-40" : ""}`}>
                {/* Checkbox */}
                <button
                  onClick={() => toggle(task.id)}
                  className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-all ${
                    task.completed ? "border-white/30 bg-white/10" : "border-white/20 hover:border-white/40"
                  }`}
                >
                  {task.completed && (
                    <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
                      <path d="M1.5 4L3 5.5L6.5 2" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  )}
                </button>

                {/* Priority dot */}
                {!task.completed && (
                  <button
                    title={task.priority ? `Priority: ${task.priority} (click to change)` : "No priority (click to set)"}
                    onClick={() => setPriority(task.id, task.priority ? PRIORITY_CYCLE[task.priority] : "high")}
                    className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 transition-opacity hover:opacity-80 ${task.priority ? PRIORITY_COLORS[task.priority] : "bg-white/10"}`}
                  />
                )}

                {/* Title + deadline */}
                <div className="flex-1 min-w-0">
                  <span className={`text-sm leading-relaxed ${task.completed ? "line-through text-white/30" : "text-white/75"}`}>
                    {task.title}
                  </span>
                  {task.deadline && !task.completed && (
                    <span className="ml-2 text-xs text-white/25 font-mono">
                      {new Date(task.deadline).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </span>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-all mt-0.5">
                  {!task.completed && (
                    <button
                      onClick={() => startEdit(task.id, task.title, task.deadline)}
                      title="Edit task"
                      className="text-white/20 hover:text-white/50 transition-colors"
                    >
                      <svg width="11" height="11" viewBox="0 0 11 11" fill="none">
                        <path d="M6 1.5l3 3L3 10.5H0V7.5L6 1.5z" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round"/>
                      </svg>
                    </button>
                  )}
                  {!task.completed && accessToken && (
                    <button
                      onClick={() => scheduleTask(task.id, task.title)}
                      disabled={scheduling === task.id}
                      title="Schedule on calendar"
                      className="text-white/20 hover:text-white/50 transition-colors disabled:opacity-30"
                    >
                      {scheduling === task.id ? (
                        <span className="text-[10px] font-mono animate-pulse">…</span>
                      ) : (
                        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                          <rect x="1" y="2" width="10" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.1"/>
                          <path d="M4 1v2M8 1v2" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round"/>
                          <path d="M1 5h10" stroke="currentColor" strokeWidth="1.1"/>
                        </svg>
                      )}
                    </button>
                  )}
                  {!task.completed && (
                    <button
                      onClick={() => sendToBacklog(task.id)}
                      className="text-[10px] text-white/20 hover:text-white/45 border border-white/8 hover:border-white/15 px-1.5 py-0.5 rounded transition-colors"
                    >
                      backlog
                    </button>
                  )}
                  <button onClick={() => remove(task.id)} className="text-white/20 hover:text-white/50 text-base leading-none transition-colors">×</button>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {/* Schedule error */}
      {scheduleError && (
        <p className="px-3 py-1 text-[10px] text-red-400/60 font-mono">{scheduleError}</p>
      )}

      {/* Empty state */}
      {activeTasks.length === 0 && !adding && (
        <p className="text-sm text-white/20 px-3 py-2">No tasks for today.</p>
      )}

      {/* Inline add */}
      {adding ? (
        <div className="px-3 py-2 space-y-2">
          <div className="flex items-center gap-3">
            <div className="w-4 h-4 rounded border border-white/12 shrink-0" />
            <input
              ref={inputRef}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAdd();
                if (e.key === "Escape") setAdding(false);
              }}
              placeholder="Task title"
              className="flex-1 bg-transparent text-sm text-white/80 placeholder:text-white/20 outline-none"
            />
          </div>
          <div className="flex items-center gap-3 pl-7">
            <input
              type="date"
              value={newDeadline}
              onChange={(e) => setNewDeadline(e.target.value)}
              className="bg-white/4 border border-white/8 rounded px-2 py-1 text-xs text-white/40 outline-none focus:border-white/20 scheme-dark"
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
      ) : remaining < 5 ? (
        <button
          onClick={startAdding}
          className="w-full flex items-center gap-3 px-3 py-2 text-sm text-white/20 hover:text-white/40 transition-colors rounded-lg hover:bg-white/2 group"
        >
          <span className="w-4 h-4 rounded border border-white/8 group-hover:border-white/15 flex items-center justify-center text-xs transition-colors">
            +
          </span>
          Add task
        </button>
      ) : null}
    </div>
  );
}
