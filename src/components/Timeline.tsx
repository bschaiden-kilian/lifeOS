"use client";

import { useRef, useState } from "react";
import { CalendarEvent } from "@/lib/types";
import { updateCalendarEvent } from "@/lib/googleCalendar";
import { todayStr, trimEventToFit, eventsOverlap } from "@/lib/utils";

interface Props {
  events: CalendarEvent[];
  selectedDate: string;
  accessToken?: string;
  onEventsChange?: (events: CalendarEvent[]) => void;
}

function formatTimeRange(start: string, end: string) {
  const fmt = (iso: string) =>
    new Date(iso).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  return `${fmt(start)} – ${fmt(end)}`;
}

function duration(start: string, end: string) {
  const mins = Math.round(
    (new Date(end).getTime() - new Date(start).getTime()) / 60000
  );
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

function isNow(start: string, end: string) {
  const now = Date.now();
  return new Date(start).getTime() <= now && now <= new Date(end).getTime();
}

function toTimeInput(iso: string): string {
  const d = new Date(iso);
  return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
}

function applyTimeInput(refIso: string, timeStr: string): string {
  const d = new Date(refIso);
  const [h, m] = timeStr.split(":").map(Number);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

const EVENT_COLORS = [
  "#5b8de8",
  "#68d391",
  "#f6ad55",
  "#fc8181",
  "#b794f4",
  "#76e4f7",
  "#f687b3",
];

const MIN_DURATION_MS = 5 * 60 * 1000;

function swapTimes(a: CalendarEvent, b: CalendarEvent): [CalendarEvent, CalendarEvent] {
  const durA = new Date(a.end).getTime() - new Date(a.start).getTime();
  const durB = new Date(b.end).getTime() - new Date(b.start).getTime();
  return [
    { ...a, start: b.start, end: new Date(new Date(b.start).getTime() + durA).toISOString() },
    { ...b, start: a.start, end: new Date(new Date(a.start).getTime() + durB).toISOString() },
  ];
}

function EventRow({
  event,
  colorIndex,
  draggable,
  canEdit,
  isEditing,
  isDragging,
  isDragOver,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onEditStart,
  onEditSave,
  onEditCancel,
  editError,
}: {
  event: CalendarEvent;
  colorIndex: number;
  draggable: boolean;
  canEdit: boolean;
  isEditing: boolean;
  isDragging: boolean;
  isDragOver: boolean;
  onDragStart: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: () => void;
  onDragEnd: () => void;
  onEditStart: () => void;
  onEditSave: (start: string, end: string) => void;
  onEditCancel: () => void;
  editError: string | null;
}) {
  const color = event.color ?? EVENT_COLORS[colorIndex % EVENT_COLORS.length];
  const active = isNow(event.start, event.end);

  const [editStart, setEditStart] = useState(toTimeInput(event.start));
  const [editEnd, setEditEnd] = useState(toTimeInput(event.end));

  // Reset inputs when edit opens
  if (isEditing && editStart === "" ) {
    setEditStart(toTimeInput(event.start));
    setEditEnd(toTimeInput(event.end));
  }

  if (isEditing) {
    return (
      <div className="px-3 py-3 rounded-lg bg-white/3 border border-white/8">
        <div
          className="w-0.5 self-stretch rounded-full shrink-0 mb-2"
          style={{ backgroundColor: `${color}99`, height: "2px" }}
        />
        <p className="text-sm text-white/70 mb-3 font-medium truncate">{event.title}</p>
        <div className="flex items-center gap-2 mb-3">
          <div className="flex-1">
            <label className="text-[10px] text-white/25 font-mono uppercase tracking-wider block mb-1">Start</label>
            <input
              type="time"
              value={editStart}
              onChange={(e) => setEditStart(e.target.value)}
              className="w-full bg-white/4 border border-white/8 rounded px-2 py-1 text-xs text-white/70 outline-none focus:border-white/20 scheme-dark"
            />
          </div>
          <div className="flex-1">
            <label className="text-[10px] text-white/25 font-mono uppercase tracking-wider block mb-1">End</label>
            <input
              type="time"
              value={editEnd}
              onChange={(e) => setEditEnd(e.target.value)}
              className="w-full bg-white/4 border border-white/8 rounded px-2 py-1 text-xs text-white/70 outline-none focus:border-white/20 scheme-dark"
            />
          </div>
        </div>
        {editError && (
          <p className="text-[10px] text-red-400/60 font-mono mb-2">{editError}</p>
        )}
        <div className="flex gap-3">
          <button
            onClick={() => onEditSave(
              applyTimeInput(event.start, editStart),
              applyTimeInput(event.start, editEnd)
            )}
            className="text-xs text-white/50 hover:text-white/80 transition-colors"
          >
            save
          </button>
          <button
            onClick={onEditCancel}
            className="text-xs text-white/20 hover:text-white/40 transition-colors"
          >
            cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      className={`flex items-start gap-3 px-3 py-3 rounded-lg transition-all group select-none ${
        active ? "bg-white/4" : "hover:bg-white/2"
      } ${draggable ? "cursor-grab active:cursor-grabbing" : ""} ${
        isDragging ? "opacity-30" : ""
      } ${isDragOver ? "ring-1 ring-white/20 bg-white/4" : ""}`}
    >
      {/* Drag handle */}
      {draggable && (
        <div className="flex flex-col gap-0.5 justify-center self-stretch shrink-0 opacity-0 group-hover:opacity-30 transition-opacity pt-1">
          <div className="w-1 h-1 rounded-full bg-white/60" />
          <div className="w-1 h-1 rounded-full bg-white/60" />
          <div className="w-1 h-1 rounded-full bg-white/60" />
        </div>
      )}

      {/* Color bar */}
      <div
        className="w-0.5 self-stretch rounded-full shrink-0 mt-0.5"
        style={{ backgroundColor: `${color}99` }}
      />

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between gap-2">
          <span
            className={`text-sm font-medium truncate transition-colors ${
              active ? "text-white/85" : "text-white/65 group-hover:text-white/80"
            }`}
          >
            {event.title}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {active && <span className="text-[10px] text-white/30 font-mono">now</span>}
            {canEdit && (
              <button
                onClick={onEditStart}
                title="Edit times"
                className="opacity-0 group-hover:opacity-100 text-white/20 hover:text-white/50 transition-all"
              >
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                  <path d="M6.5 1.5l2 2L3 9H1V7L6.5 1.5z" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round"/>
                </svg>
              </button>
            )}
            {event.htmlLink && (
              <a
                href={event.htmlLink}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="text-white/15 hover:text-white/35 transition-colors"
              >
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                  <path d="M1.5 8.5l7-7M4 1.5h4.5V6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </a>
            )}
          </div>
        </div>
        <p className="text-xs text-white/25 mt-0.5 font-mono">
          {formatTimeRange(event.start, event.end)}
          <span className="text-white/15 mx-1">·</span>
          {duration(event.start, event.end)}
        </p>
      </div>
    </div>
  );
}

export default function Timeline({ events, selectedDate, accessToken, onEventsChange }: Props) {
  const sorted = [...events].sort(
    (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime()
  );

  const now = Date.now();
  const isToday = selectedDate === todayStr();

  const pastEvents = isToday
    ? sorted.filter((e) => new Date(e.end).getTime() < now)
    : [];
  const upcomingEvents = isToday
    ? sorted.filter((e) => new Date(e.end).getTime() >= now)
    : sorted;

  const [pastCollapsed, setPastCollapsed] = useState(true);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const dragId = useRef<string | null>(null);

  const colorIndex = (id: string) => sorted.findIndex((e) => e.id === id);
  const canEdit = !!accessToken && !!onEventsChange;

  async function applyUpdate(eventId: string, newStart: string, newEnd: string) {
    const updated = events.map((e) =>
      e.id === eventId ? { ...e, start: newStart, end: newEnd } : e
    );
    onEventsChange?.(updated);
    setUpdating(true);
    try {
      await updateCalendarEvent(accessToken!, eventId, newStart, newEnd);
    } catch {
      onEventsChange?.(events); // revert
    } finally {
      setUpdating(false);
    }
  }

  async function handleEditSave(eventId: string, newStart: string, newEnd: string) {
    setEditError(null);
    if (new Date(newEnd).getTime() - new Date(newStart).getTime() < MIN_DURATION_MS) {
      setEditError("End must be after start");
      return;
    }
    // Trim to fit other events (don't allow overlap)
    const others = sorted.filter((e) => e.id !== eventId);
    const trimmed = trimEventToFit({ start: newStart, end: newEnd }, others);
    const trimmedDur = new Date(trimmed.end).getTime() - new Date(trimmed.start).getTime();
    if (trimmedDur < MIN_DURATION_MS) {
      setEditError("No room — overlaps another event");
      return;
    }
    setEditingId(null);
    await applyUpdate(eventId, trimmed.start, trimmed.end);
  }

  async function handleDrop(targetId: string) {
    const sourceId = dragId.current;
    setDragOverId(null);
    dragId.current = null;
    if (!sourceId || sourceId === targetId) return;

    const sourceEvent = upcomingEvents.find((e) => e.id === sourceId);
    const targetEvent = upcomingEvents.find((e) => e.id === targetId);
    if (!sourceEvent || !targetEvent) return;

    let [newSource, newTarget] = swapTimes(sourceEvent, targetEvent);

    // Trim each against all other events (not the two being swapped)
    const others = upcomingEvents.filter((e) => e.id !== sourceId && e.id !== targetId);
    newSource = { ...newSource, ...trimEventToFit(newSource, others) };
    newTarget = { ...newTarget, ...trimEventToFit(newTarget, others) };

    // Also resolve overlap between the two swapped events themselves
    if (eventsOverlap(newSource, newTarget)) {
      const srcMs = new Date(newSource.start).getTime();
      const tgtMs = new Date(newTarget.start).getTime();
      if (tgtMs <= srcMs) {
        newTarget = { ...newTarget, end: newSource.start };
      } else {
        newSource = { ...newSource, end: newTarget.start };
      }
    }

    // Reject if either is too short after trimming
    const srcDur = new Date(newSource.end).getTime() - new Date(newSource.start).getTime();
    const tgtDur = new Date(newTarget.end).getTime() - new Date(newTarget.start).getTime();
    if (srcDur < MIN_DURATION_MS || tgtDur < MIN_DURATION_MS) return;

    // Optimistic update
    const updated = events.map((e) => {
      if (e.id === sourceId) return newSource;
      if (e.id === targetId) return newTarget;
      return e;
    });
    onEventsChange?.(updated);

    setUpdating(true);
    try {
      await Promise.all([
        updateCalendarEvent(accessToken!, sourceId, newSource.start, newSource.end),
        updateCalendarEvent(accessToken!, targetId, newTarget.start, newTarget.end),
      ]);
    } catch {
      onEventsChange?.(events);
    } finally {
      setUpdating(false);
    }
  }

  if (sorted.length === 0) {
    return <p className="text-xs text-white/20 py-4 text-center">No events</p>;
  }

  return (
    <div>
      {/* Past events collapsible */}
      {pastEvents.length > 0 && (
        <div className="border-b border-white/5 mb-1">
          <button
            onClick={() => setPastCollapsed((c) => !c)}
            className="w-full flex items-center gap-2 px-3 py-2 text-[10px] font-mono uppercase tracking-widest text-white/20 hover:text-white/35 transition-colors"
          >
            <svg
              width="8" height="8" viewBox="0 0 8 8" fill="none"
              className={`transition-transform ${pastCollapsed ? "" : "rotate-90"}`}
            >
              <path d="M2 1l4 3-4 3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Done ({pastEvents.length})
          </button>
          {!pastCollapsed && (
            <div className="pb-1 opacity-50">
              {pastEvents.map((event) => (
                <EventRow
                  key={event.id}
                  event={event}
                  colorIndex={colorIndex(event.id)}
                  draggable={false}
                  canEdit={false}
                  isEditing={false}
                  isDragging={false}
                  isDragOver={false}
                  onDragStart={() => {}}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {}}
                  onDragEnd={() => {}}
                  onEditStart={() => {}}
                  onEditSave={() => {}}
                  onEditCancel={() => {}}
                  editError={null}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Upcoming events */}
      <div className={`space-y-1 ${updating ? "pointer-events-none opacity-70" : ""}`}>
        {upcomingEvents.length === 0 && pastEvents.length > 0 && (
          <p className="text-xs text-white/20 py-3 text-center">All done for today</p>
        )}
        {upcomingEvents.map((event) => (
          <EventRow
            key={event.id}
            event={event}
            colorIndex={colorIndex(event.id)}
            draggable={canEdit && editingId === null}
            canEdit={canEdit}
            isEditing={editingId === event.id}
            isDragging={dragId.current === event.id}
            isDragOver={dragOverId === event.id}
            onDragStart={() => { dragId.current = event.id; }}
            onDragOver={(e) => { e.preventDefault(); setDragOverId(event.id); }}
            onDrop={() => handleDrop(event.id)}
            onDragEnd={() => { dragId.current = null; setDragOverId(null); }}
            onEditStart={() => { setEditingId(event.id); setEditError(null); }}
            onEditSave={(s, e) => handleEditSave(event.id, s, e)}
            onEditCancel={() => { setEditingId(null); setEditError(null); }}
            editError={editingId === event.id ? editError : null}
          />
        ))}
      </div>

      {updating && (
        <p className="text-[10px] text-white/20 font-mono text-center py-1">updating calendar...</p>
      )}
    </div>
  );
}
