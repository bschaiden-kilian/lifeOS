"use client";

import { useState } from "react";
import { useTasks } from "@/hooks/useTasks";
import { useSettings } from "@/hooks/useSettings";
import { useCalendar } from "@/hooks/useCalendar";
import { suggestTasksForToday, TaskSuggestion } from "@/lib/anthropic";
import { todayStr } from "@/lib/utils";
import { Task, TaskPriority } from "@/lib/types";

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

type Section = "today" | "backlog" | "completed";

export default function TasksPage() {
  const { tasks, activeTasks, backlogTasks, add, addToBacklog, toggle, remove, promoteToToday, sendToBacklog, update, setPriority } =
    useTasks();
  const { settings, hydrated } = useSettings();
  const { events } = useCalendar();

  const [activeSection, setActiveSection] = useState<Section>("today");
  const [adding, setAdding] = useState<"today" | "backlog" | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newDeadline, setNewDeadline] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");

  // AI suggestions
  const [suggesting, setSuggesting] = useState(false);
  const [suggestions, setSuggestions] = useState<TaskSuggestion[]>([]);
  const [suggestionSummary, setSuggestionSummary] = useState("");
  const [suggestionError, setSuggestionError] = useState("");

  const completedRecently = tasks
    .filter((t) => {
      if (!t.completed || !t.completedAt) return false;
      const daysAgo = (Date.now() - new Date(t.completedAt).getTime()) / 86400000;
      return daysAgo <= 7;
    })
    .sort((a, b) => new Date(b.completedAt!).getTime() - new Date(a.completedAt!).getTime());

  function handleAdd(target: "today" | "backlog") {
    if (!newTitle.trim()) return;
    if (target === "today") add(newTitle.trim(), newDeadline || undefined);
    else addToBacklog(newTitle.trim(), newDeadline || undefined);
    setNewTitle("");
    setNewDeadline("");
    setAdding(null);
  }

  function startEdit(task: Task) {
    setEditingId(task.id);
    setEditTitle(task.title);
  }

  function commitEdit(id: string) {
    if (editTitle.trim()) update(id, { title: editTitle.trim() });
    setEditingId(null);
  }

  async function handleSuggest() {
    if (!settings.anthropicApiKey) {
      setSuggestionError("Add your Anthropic API key in Settings.");
      return;
    }
    setSuggesting(true);
    setSuggestions([]);
    setSuggestionSummary("");
    setSuggestionError("");
    try {
      const result = await suggestTasksForToday(settings.anthropicApiKey, tasks, events);
      setSuggestions(result.suggestions);
      setSuggestionSummary(result.summary);
    } catch (e) {
      setSuggestionError(e instanceof Error ? e.message : "Failed");
    } finally {
      setSuggesting(false);
    }
  }

  function applySuggestion(taskId: string) {
    promoteToToday(taskId);
    setSuggestions((prev) => prev.filter((s) => s.taskId !== taskId));
  }

  const slotsLeft = Math.max(0, 5 - activeTasks.filter((t) => !t.completed).length);

  const sections: { id: Section; label: string; count: number }[] = [
    { id: "today", label: "Today", count: activeTasks.length },
    { id: "backlog", label: "Backlog", count: backlogTasks.length },
    { id: "completed", label: "Completed", count: completedRecently.length },
  ];

  return (
    <>
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h1 className="text-lg font-medium text-white/80">Tasks</h1>
          <p className="text-xs text-white/25 mt-0.5">{todayStr()}</p>
        </div>
        {hydrated && settings.anthropicApiKey && (
          <button
            onClick={handleSuggest}
            disabled={suggesting || backlogTasks.length === 0 || slotsLeft === 0}
            className="flex items-center gap-2 text-xs text-white/40 hover:text-white/70 border border-white/8 hover:border-white/15 px-3 py-2 rounded-lg transition-colors disabled:opacity-30"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M6 1v2M6 9v2M1 6h2M9 6h2M2.5 2.5l1.5 1.5M8 8l1.5 1.5M2.5 9.5L4 8M8 4l1.5-1.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
            </svg>
            {suggesting ? "Thinking..." : "Suggest today's tasks"}
          </button>
        )}
      </div>

      {/* AI suggestion panel */}
      {(suggestions.length > 0 || suggestionSummary || suggestionError) && (
        <div className="mb-6 border border-white/6 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/5 flex items-center justify-between">
            <p className="text-xs font-mono uppercase tracking-widest text-white/20">
              AI Suggestions
            </p>
            <button
              onClick={() => { setSuggestions([]); setSuggestionSummary(""); }}
              className="text-white/20 hover:text-white/40 text-base leading-none transition-colors"
            >
              ×
            </button>
          </div>
          {suggestionError && (
            <p className="px-4 py-3 text-sm text-red-400/70">{suggestionError}</p>
          )}
          {suggestionSummary && (
            <p className="px-4 py-3 text-sm text-white/45 border-b border-white/5">
              {suggestionSummary}
            </p>
          )}
          {suggestions.map((s) => {
            const task = tasks.find((t) => t.id === s.taskId);
            if (!task) return null;
            return (
              <div key={s.taskId} className="flex items-start gap-3 px-4 py-3 border-b border-white/[0.03] last:border-0">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-white/70">{task.title}</p>
                  <p className="text-xs text-white/30 mt-0.5">{s.reason}</p>
                </div>
                <button
                  onClick={() => applySuggestion(s.taskId)}
                  className="text-xs text-white/35 hover:text-white/65 border border-white/8 hover:border-white/15 px-2.5 py-1 rounded-lg transition-colors shrink-0"
                >
                  → today
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Section tabs */}
      <div className="flex gap-1 mb-4">
        {sections.map((s) => (
          <button
            key={s.id}
            onClick={() => setActiveSection(s.id)}
            className={`px-3 py-1.5 text-sm rounded-lg transition-colors flex items-center gap-1.5 ${
              activeSection === s.id
                ? "bg-white/8 text-white/80"
                : "text-white/30 hover:text-white/60 hover:bg-white/4"
            }`}
          >
            {s.label}
            <span className={`text-[10px] font-mono ${activeSection === s.id ? "text-white/40" : "text-white/20"}`}>
              {s.count}
            </span>
          </button>
        ))}
      </div>

      {/* TODAY */}
      {activeSection === "today" && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10px] font-mono text-white/20">
              {activeTasks.filter((t) => !t.completed).length}/5 active
            </p>
            {slotsLeft > 0 && (
              <button
                onClick={() => { setAdding("today"); }}
                className="text-xs text-white/25 hover:text-white/50 transition-colors"
              >
                + add task
              </button>
            )}
          </div>

          <div className="space-y-0.5">
            {activeTasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                editingId={editingId}
                editTitle={editTitle}
                onToggle={() => toggle(task.id)}
                onRemove={() => remove(task.id)}
                onStartEdit={() => startEdit(task)}
                onEditChange={setEditTitle}
                onCommitEdit={() => commitEdit(task.id)}
                onCancelEdit={() => setEditingId(null)}
                onSetPriority={(p) => setPriority(task.id, p)}
                extraAction={
                  !task.completed
                    ? { label: "→ backlog", onClick: () => sendToBacklog(task.id) }
                    : null
                }
              />
            ))}
            {activeTasks.length === 0 && !adding && (
              <p className="text-sm text-white/20 py-3">No tasks for today.</p>
            )}
          </div>

          {adding === "today" && (
            <AddForm
              title={newTitle}
              deadline={newDeadline}
              onTitleChange={setNewTitle}
              onDeadlineChange={setNewDeadline}
              onAdd={() => handleAdd("today")}
              onCancel={() => { setAdding(null); setNewTitle(""); setNewDeadline(""); }}
            />
          )}
        </div>
      )}

      {/* BACKLOG */}
      {activeSection === "backlog" && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10px] font-mono text-white/20">{backlogTasks.length} tasks</p>
            <button
              onClick={() => setAdding("backlog")}
              className="text-xs text-white/25 hover:text-white/50 transition-colors"
            >
              + add to backlog
            </button>
          </div>

          <div className="space-y-0.5">
            {backlogTasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                editingId={editingId}
                editTitle={editTitle}
                onToggle={() => toggle(task.id)}
                onRemove={() => remove(task.id)}
                onStartEdit={() => startEdit(task)}
                onEditChange={setEditTitle}
                onCommitEdit={() => commitEdit(task.id)}
                onCancelEdit={() => setEditingId(null)}
                onSetPriority={(p) => setPriority(task.id, p)}
                extraAction={
                  slotsLeft > 0
                    ? { label: "→ today", onClick: () => promoteToToday(task.id) }
                    : null
                }
              />
            ))}
            {backlogTasks.length === 0 && !adding && (
              <p className="text-sm text-white/20 py-3">Backlog is empty.</p>
            )}
          </div>

          {adding === "backlog" && (
            <AddForm
              title={newTitle}
              deadline={newDeadline}
              onTitleChange={setNewTitle}
              onDeadlineChange={setNewDeadline}
              onAdd={() => handleAdd("backlog")}
              onCancel={() => { setAdding(null); setNewTitle(""); setNewDeadline(""); }}
            />
          )}
        </div>
      )}

      {/* COMPLETED */}
      {activeSection === "completed" && (
        <div className="space-y-0.5">
          {completedRecently.map((task) => (
            <div key={task.id} className="flex items-center gap-3 px-3 py-2.5 rounded-lg opacity-40 group hover:opacity-60 transition-opacity">
              <div className="w-4 h-4 rounded border border-white/30 bg-white/10 flex items-center justify-center shrink-0">
                <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
                  <path d="M1.5 4L3 5.5L6.5 2" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
              <span className="text-sm text-white/50 line-through flex-1">{task.title}</span>
              <span className="text-[10px] text-white/20 font-mono">
                {task.completedAt
                  ? new Date(task.completedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })
                  : ""}
              </span>
              <button
                onClick={() => remove(task.id)}
                className="opacity-0 group-hover:opacity-100 text-white/20 hover:text-red-400/60 transition-all text-base leading-none"
              >
                ×
              </button>
            </div>
          ))}
          {completedRecently.length === 0 && (
            <p className="text-sm text-white/20 py-3">No completed tasks in the last 7 days.</p>
          )}
        </div>
      )}
    </>
  );
}

// ── Shared sub-components ─────────────────────────────────────────────────────

function TaskRow({
  task,
  editingId,
  editTitle,
  onToggle,
  onRemove,
  onStartEdit,
  onEditChange,
  onCommitEdit,
  onCancelEdit,
  onSetPriority,
  extraAction,
}: {
  task: Task;
  editingId: string | null;
  editTitle: string;
  onToggle: () => void;
  onRemove: () => void;
  onStartEdit: () => void;
  onEditChange: (v: string) => void;
  onCommitEdit: () => void;
  onCancelEdit: () => void;
  onSetPriority: (p: TaskPriority | undefined) => void;
  extraAction: { label: string; onClick: () => void } | null;
}) {
  const isEditing = editingId === task.id;

  return (
    <div
      className={`group flex items-start gap-3 px-3 py-2.5 rounded-lg hover:bg-white/2 transition-colors ${
        task.completed ? "opacity-40" : ""
      }`}
    >
      <button
        onClick={onToggle}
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
          onClick={() => {
            const next = task.priority ? PRIORITY_CYCLE[task.priority] : "high";
            onSetPriority(next);
          }}
          className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 transition-opacity hover:opacity-80 ${
            task.priority ? PRIORITY_COLORS[task.priority] : "bg-white/10"
          }`}
        />
      )}

      <div className="flex-1 min-w-0">
        {isEditing ? (
          <input
            autoFocus
            value={editTitle}
            onChange={(e) => onEditChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") onCommitEdit();
              if (e.key === "Escape") onCancelEdit();
            }}
            onBlur={onCommitEdit}
            className="w-full bg-transparent text-sm text-white/80 outline-none border-b border-white/20"
          />
        ) : (
          <span
            onDoubleClick={onStartEdit}
            className={`text-sm cursor-text ${task.completed ? "line-through text-white/30" : "text-white/70"}`}
          >
            {task.title}
          </span>
        )}
        {task.deadline && !task.completed && (
          <span className="ml-2 text-xs text-white/20 font-mono">
            {new Date(task.deadline).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
        {extraAction && (
          <button
            onClick={extraAction.onClick}
            className="text-[10px] text-white/30 hover:text-white/60 border border-white/8 hover:border-white/15 px-2 py-0.5 rounded transition-colors"
          >
            {extraAction.label}
          </button>
        )}
        <button
          onClick={onRemove}
          className="text-white/20 hover:text-red-400/60 transition-colors text-base leading-none"
        >
          ×
        </button>
      </div>
    </div>
  );
}

function AddForm({
  title,
  deadline,
  onTitleChange,
  onDeadlineChange,
  onAdd,
  onCancel,
}: {
  title: string;
  deadline: string;
  onTitleChange: (v: string) => void;
  onDeadlineChange: (v: string) => void;
  onAdd: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="mt-2 px-3 py-3 border border-white/6 rounded-xl space-y-2">
      <input
        autoFocus
        value={title}
        onChange={(e) => onTitleChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") onAdd();
          if (e.key === "Escape") onCancel();
        }}
        placeholder="Task title"
        className="w-full bg-transparent text-sm text-white/80 placeholder:text-white/20 outline-none border-b border-white/8 pb-1"
      />
      <div className="flex items-center gap-3">
        <input
          type="date"
          value={deadline}
          onChange={(e) => onDeadlineChange(e.target.value)}
          className="bg-white/4 border border-white/8 rounded px-2 py-1 text-xs text-white/40 outline-none [color-scheme:dark]"
        />
        <button onClick={onAdd} className="text-xs text-white/35 hover:text-white/60 transition-colors">
          add ↵
        </button>
        <button onClick={onCancel} className="text-xs text-white/20 hover:text-white/40 transition-colors">
          cancel
        </button>
      </div>
    </div>
  );
}
