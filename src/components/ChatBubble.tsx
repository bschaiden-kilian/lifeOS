"use client";

import { useState, useRef, useEffect } from "react";
import { Message, CalendarEvent } from "@/lib/types";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { useSettings } from "@/hooks/useSettings";
import { useTasks } from "@/hooks/useTasks";
import { useHabits } from "@/hooks/useHabits";
import { sendChatWithTools, ToolActions } from "@/lib/anthropic";
import { createCalendarEvent } from "@/lib/googleCalendar";

interface Props {
  events?: CalendarEvent[];
}

interface DisplayMessage extends Message {
  performed?: string[];
}

export default function ChatBubble({ events = [] }: Props) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useLocalStorage<DisplayMessage[]>("lifeos_chat", []);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const { settings } = useSettings();
  const { tasks, add, addToBacklog, toggle, promoteToToday } = useTasks();
  const { habits, toggle: toggleHabit } = useHabits();

  useEffect(() => {
    if (open) {
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
      inputRef.current?.focus();
    }
  }, [open, messages]);

  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    if (!settings.anthropicApiKey) {
      setError("Add your Anthropic API key in Settings.");
      return;
    }

    const userMsg: DisplayMessage = {
      role: "user",
      content: text,
      timestamp: new Date().toISOString(),
    };

    const newMessages: DisplayMessage[] = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setLoading(true);
    setError("");

    // Build tool actions
    const actions: ToolActions = {
      addTask: (title, deadline) => add(title, deadline),
      addToBacklog: (title, deadline) => addToBacklog(title, deadline),
      completeTask: (taskId) => toggle(taskId),
      promoteTask: (taskId) => promoteToToday(taskId),
      toggleHabit: (habitId) => toggleHabit(habitId),
      createEvent: async (title, start, end) => {
        if (!settings.googleAccessToken) return "No Google Calendar connected";
        try {
          await createCalendarEvent(settings.googleAccessToken, { title, start, end });
          return "";
        } catch (e) {
          return e instanceof Error ? e.message : "Failed";
        }
      },
    };

    try {
      const { reply, performed } = await sendChatWithTools(
        settings.anthropicApiKey,
        newMessages,
        tasks,
        habits,
        events,
        actions,
        !!settings.googleAccessToken
      );

      const assistantMsg: DisplayMessage = {
        role: "assistant",
        content: reply,
        timestamp: new Date().toISOString(),
        performed: performed.length > 0 ? performed : undefined,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to send");
    } finally {
      setLoading(false);
    }
  }

  function handleKey(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  const QUICK = ["Plan my day", "What should I focus on now?", "Debrief my day"];

  return (
    <>
      {/* FAB */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-6 right-6 z-50 w-11 h-11 rounded-full bg-white/10 border border-white/12 flex items-center justify-center text-white/70 hover:bg-white/15 hover:text-white transition-all shadow-lg"
        aria-label="AI Assistant"
      >
        {open ? (
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M8 1a7 7 0 100 14A7 7 0 008 1zM5.5 6.5h5M5.5 9.5h3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
          </svg>
        )}
      </button>

      {/* Panel */}
      {open && (
        <div className="fixed bottom-20 right-6 z-50 w-85 max-w-[calc(100vw-3rem)] bg-[#111] border border-white/8 rounded-xl shadow-2xl flex flex-col">
          {/* Header */}
          <div className="px-4 py-3 border-b border-white/6 flex items-center justify-between shrink-0">
            <span className="text-sm font-medium text-white/80">AI Assistant</span>
            <button
              onClick={() => setMessages([])}
              className="text-xs text-white/20 hover:text-white/40 transition-colors"
            >
              clear
            </button>
          </div>

          {/* Messages */}
          <div className="overflow-y-auto p-4 space-y-3 max-h-80 min-h-0">
            {messages.length === 0 && (
              <div className="space-y-2">
                <p className="text-xs text-white/20 text-center py-1">Ask anything or give a command</p>
                <div className="space-y-1.5">
                  {QUICK.map((q) => (
                    <button
                      key={q}
                      onClick={() => { setInput(q); inputRef.current?.focus(); }}
                      className="w-full text-left text-xs text-white/35 hover:text-white/60 border border-white/6 hover:border-white/10 rounded-lg px-3 py-2 transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-white/15 text-center pt-1">
                  Can add tasks, complete tasks, toggle habits, create events
                </p>
              </div>
            )}

            {messages.map((m, i) => (
              <div key={i} className={`flex flex-col gap-1 ${m.role === "user" ? "items-end" : "items-start"}`}>
                <div
                  className={`max-w-[88%] px-3 py-2 rounded-xl text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === "user"
                      ? "bg-white/8 text-white/90"
                      : "text-white/65"
                  }`}
                >
                  {m.content}
                </div>
                {/* Actions performed indicator */}
                {m.performed && m.performed.length > 0 && (
                  <div className="max-w-[88%] space-y-0.5 px-1">
                    {m.performed.map((p, j) => (
                      <p key={j} className="text-[10px] text-white/25 font-mono">
                        ✓ {p}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="text-white/25 text-sm px-1">
                <span className="animate-pulse">thinking...</span>
              </div>
            )}
            {error && <p className="text-xs text-red-400/70 px-1">{error}</p>}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="p-3 border-t border-white/6 shrink-0">
            <div className="flex gap-2 items-end">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKey}
                placeholder="Ask or command..."
                rows={1}
                className="flex-1 bg-white/4 border border-white/8 rounded-lg px-3 py-2 text-sm text-white/80 placeholder:text-white/20 resize-none outline-none focus:border-white/15 transition-colors"
                style={{ minHeight: "36px", maxHeight: "100px" }}
              />
              <button
                onClick={send}
                disabled={!input.trim() || loading}
                className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/6 hover:bg-white/10 text-white/50 hover:text-white/80 disabled:opacity-30 transition-all shrink-0"
              >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M1 7h12M7 1l6 6-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
