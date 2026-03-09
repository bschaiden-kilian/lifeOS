"use client";

import { useEffect, useState } from "react";
import HabitStrip from "@/components/HabitStrip";
import Timeline from "@/components/Timeline";
import TaskList from "@/components/TaskList";
import ChatBubble from "@/components/ChatBubble";
import { useSettings } from "@/hooks/useSettings";
import { useCalendar } from "@/hooks/useCalendar";
import { todayStr } from "@/lib/utils";

function offsetDate(base: string, days: number): string {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

function formatSelectedDate(dateStr: string) {
  const today = todayStr();
  const yesterday = offsetDate(today, -1);
  const tomorrow = offsetDate(today, 1);
  const d = new Date(dateStr);
  const formatted = d.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  if (dateStr === today) return `${formatted} — Today`;
  if (dateStr === yesterday) return `${formatted} — Yesterday`;
  if (dateStr === tomorrow) return `${formatted} — Tomorrow`;
  return formatted;
}

export default function TodayPage() {
  const { settings, hydrated } = useSettings();
  const { events, setEvents, loading: calLoading, error: calError, reconnect, refresh, hasToken } =
    useCalendar();

  const [selectedDate, setSelectedDate] = useState(todayStr());

  // Load events once settings hydrate with a stored token
  useEffect(() => {
    if (hydrated && settings.googleAccessToken) {
      refresh(selectedDate);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  // Re-fetch when date changes
  useEffect(() => {
    if (hasToken) {
      refresh(selectedDate);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate]);

  async function handleReconnect() {
    const token = await reconnect();
    if (token) refresh(selectedDate, token);
  }

  function prevDay() {
    setSelectedDate((d) => offsetDate(d, -1));
  }

  function nextDay() {
    setSelectedDate((d) => offsetDate(d, 1));
  }

  function goToday() {
    setSelectedDate(todayStr());
  }

  const isToday = selectedDate === todayStr();
  const accessToken = settings.googleAccessToken;

  return (
    <>
      {/* Date header */}
      <div className="mb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {/* Day navigation */}
          <div className="flex items-center gap-1">
            <button
              onClick={prevDay}
              className="w-7 h-7 flex items-center justify-center rounded-lg text-white/30 hover:text-white/60 hover:bg-white/5 transition-colors"
              aria-label="Previous day"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path d="M9 2L4 7l5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
            <button
              onClick={nextDay}
              className="w-7 h-7 flex items-center justify-center rounded-lg text-white/30 hover:text-white/60 hover:bg-white/5 transition-colors"
              aria-label="Next day"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path d="M5 2l5 5-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          </div>

          <div>
            <h1 className="text-base font-medium text-white/80 leading-tight">
              {formatSelectedDate(selectedDate)}
            </h1>
            {!isToday && (
              <button
                onClick={goToday}
                className="text-[10px] text-white/25 hover:text-white/50 transition-colors mt-0.5"
              >
                back to today
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Habits (always today) */}
      {isToday && (
        <section className="mb-6">
          <SectionLabel>Habits</SectionLabel>
          <HabitStrip />
        </section>
      )}

      {/* Two columns on md+ */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_300px] gap-6 items-start">
        {/* Calendar */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <SectionLabel>Calendar</SectionLabel>
            <div className="flex items-center gap-3">
              {calError && (
                <span className="text-[10px] text-red-400/60 flex items-center gap-2">
                  {calError}
                  {calError === "Token expired" && (
                    <button
                      onClick={handleReconnect}
                      className="text-white/30 hover:text-white/60 underline underline-offset-2 transition-colors"
                    >
                      Reconnect
                    </button>
                  )}
                </span>
              )}
              {hasToken && (
                <button
                  onClick={() => refresh(selectedDate)}
                  className="text-[10px] text-white/20 hover:text-white/40 transition-colors font-mono disabled:opacity-30"
                  disabled={calLoading}
                >
                  {calLoading ? "syncing..." : "refresh"}
                </button>
              )}
            </div>
          </div>
          <div className="border border-white/5 rounded-xl py-2">
            {!hasToken && hydrated ? (
              <p className="text-xs text-white/20 px-4 py-3">
                Calendar access is granted when you sign in with Google.
              </p>
            ) : (
              <Timeline
                events={events}
                selectedDate={selectedDate}
                accessToken={accessToken}
                onEventsChange={setEvents}
              />
            )}
          </div>
        </section>

        {/* Tasks (always today) */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <SectionLabel>Tasks</SectionLabel>
            <span className="text-[10px] text-white/20 font-mono">max 5</span>
          </div>
          <div className="border border-white/5 rounded-xl py-2">
            <TaskList
              events={events}
              accessToken={accessToken}
              selectedDate={selectedDate}
              onEventAdded={() => hasToken && refresh(selectedDate)}
            />
          </div>
        </section>
      </div>

      <ChatBubble events={events} />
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
