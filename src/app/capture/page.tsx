"use client";

import { useState, useRef } from "react";
import { useSettings } from "@/hooks/useSettings";
import { useTasks } from "@/hooks/useTasks";
import { parseCapture, imageToText } from "@/lib/anthropic";
import { createCalendarEvent } from "@/lib/googleCalendar";
import { ParsedCapture } from "@/lib/types";

export default function CapturePage() {
  const { settings, hydrated } = useSettings();
  const { addMany } = useTasks();

  const [text, setText] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [imageName, setImageName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ParsedCapture | null>(null);
  const [eventResults, setEventResults] = useState<Record<number, "ok" | "error" | "no-cal">>({});
  const [added, setAdded] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageName(file.name);
    const reader = new FileReader();
    reader.onload = () => setImage(reader.result as string);
    reader.readAsDataURL(file);
  }

  async function handleParse() {
    if (!text.trim() && !image) return;
    if (!settings.anthropicApiKey) {
      setError("Add your Anthropic API key in Settings first.");
      return;
    }
    setLoading(true);
    setError("");
    setResult(null);
    setAdded(false);
    setEventResults({});
    try {
      let combinedText = text;
      if (image) {
        const extracted = await imageToText(settings.anthropicApiKey, image);
        if (extracted) combinedText = combinedText ? `${combinedText}\n\n${extracted}` : extracted;
      }
      const parsed = await parseCapture(settings.anthropicApiKey, combinedText, image || undefined);
      setResult(parsed);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to parse");
    } finally {
      setLoading(false);
    }
  }

  async function handleAdd() {
    if (!result) return;

    // Route tasks: explicitly "today" → today list, everything else → backlog
    const todayTasks = result.tasks.filter((t) => t.today);
    const backlogTasks = result.tasks.filter((t) => !t.today);
    if (todayTasks.length > 0) addMany(todayTasks, false);
    if (backlogTasks.length > 0) addMany(backlogTasks, true);

    // Add calendar events, tracking success per event
    if (result.events.length > 0) {
      const statuses: Record<number, "ok" | "error" | "no-cal"> = {};
      for (let i = 0; i < result.events.length; i++) {
        const ev = result.events[i];
        if (!settings.googleAccessToken) {
          statuses[i] = "no-cal";
        } else {
          try {
            await createCalendarEvent(settings.googleAccessToken, ev);
            statuses[i] = "ok";
          } catch {
            statuses[i] = "error";
          }
        }
      }
      setEventResults(statuses);
    }

    setAdded(true);
    setText("");
    setImage(null);
    setImageName("");
    // keep result visible so user can see what was added / which events failed
  }

  const hasContent = text.trim() || image;
  const hasCalendar = hydrated && !!settings.googleAccessToken;

  return (
    <>
      <div className="mb-6">
        <h1 className="text-lg font-medium text-white/80">Quick Capture</h1>
        <p className="text-xs text-white/25 mt-0.5">
          Type anything or upload a photo — AI will extract tasks and events
        </p>
      </div>

      {/* Main input */}
      <div className="relative mb-4">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) handleParse();
          }}
          placeholder={`e.g. "call the gym tomorrow at 3pm and finish CV before Friday"\nor upload a photo of handwritten notes`}
          className="w-full bg-white/3 border border-white/7 rounded-xl px-5 py-4 text-white/75 placeholder:text-white/20 text-sm leading-relaxed outline-none focus:border-white/14 transition-colors resize-none"
          style={{ minHeight: "160px" }}
        />
        <div className="absolute bottom-3 right-3">
          <span className="text-[10px] text-white/15 font-mono">⌘↵ to parse</span>
        </div>
      </div>

      {/* Image upload */}
      <div className="flex items-center gap-3 mb-5">
        <button
          onClick={() => fileRef.current?.click()}
          className="flex items-center gap-2 text-xs text-white/30 hover:text-white/55 border border-white/7 hover:border-white/12 px-3 py-2 rounded-lg transition-colors"
        >
          <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
            <rect x="1" y="2" width="11" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.2"/>
            <circle cx="4.5" cy="5.5" r="1" stroke="currentColor" strokeWidth="1.2"/>
            <path d="M1 9l3-3 2 2 2-2.5 3 3.5" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round"/>
          </svg>
          {imageName || "Attach image"}
        </button>
        {image && (
          <button
            onClick={() => { setImage(null); setImageName(""); }}
            className="text-xs text-white/20 hover:text-white/40 transition-colors"
          >
            remove
          </button>
        )}
        <input ref={fileRef} type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
      </div>

      {image && (
        <div className="mb-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt="Attached" className="max-h-48 rounded-lg border border-white/7 object-contain" />
        </div>
      )}

      {/* Parse button */}
      <button
        onClick={handleParse}
        disabled={!hasContent || loading}
        className="w-full py-3 rounded-xl bg-white/6 hover:bg-white/9 border border-white/8 text-sm text-white/70 hover:text-white/90 transition-all disabled:opacity-30 font-medium"
      >
        {loading ? <span className="animate-pulse">Parsing with Claude...</span> : "Parse with AI"}
      </button>

      {!hasCalendar && hydrated && (
        <p className="mt-2 text-xs text-white/20 text-center">
          Connect Google Calendar in Settings to also save events
        </p>
      )}

      {error && <p className="mt-3 text-sm text-red-400/70">{error}</p>}

      {/* Results */}
      {result && (
        <div className="mt-6 border border-white/7 rounded-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-white/5 flex items-center justify-between">
            <p className="text-xs font-mono uppercase tracking-widest text-white/20">Extracted</p>
            {added && <span className="text-xs text-white/30">✓ added</span>}
          </div>

          {result.tasks.length > 0 && (
            <div className="px-5 py-4 border-b border-white/5">
              <p className="text-[10px] text-white/25 mb-3 font-mono uppercase tracking-wider">
                Tasks ({result.tasks.length})
              </p>
              <ul className="space-y-2">
                {result.tasks.map((t, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <div className="w-1.5 h-1.5 rounded-full bg-white/20 mt-1.5 shrink-0" />
                    <div>
                      <span className="text-sm text-white/70">{t.title}</span>
                      {t.deadline && (
                        <span className="ml-2 text-xs text-white/25 font-mono">due {t.deadline}</span>
                      )}
                      <span className={`ml-2 text-[10px] font-mono ${t.today ? "text-white/35" : "text-white/18"}`}>
                        {t.today ? "→ today" : "→ backlog"}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.events.length > 0 && (
            <div className="px-5 py-4 border-b border-white/5">
              <p className="text-[10px] text-white/25 mb-3 font-mono uppercase tracking-wider">
                Calendar Events ({result.events.length})
                {!hasCalendar && (
                  <span className="ml-2 normal-case text-white/20">· no calendar connected</span>
                )}
              </p>
              <ul className="space-y-2">
                {result.events.map((e, i) => {
                  const status = eventResults[i];
                  return (
                    <li key={i} className="flex items-start gap-3">
                      <div className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${
                        status === "ok" ? "bg-green-400/50" :
                        status === "error" ? "bg-red-400/50" :
                        "bg-blue-400/30"
                      }`} />
                      <div className="flex-1">
                        <span className="text-sm text-white/70">{e.title}</span>
                        <span className="ml-2 text-xs text-white/25 font-mono">
                          {new Date(e.start).toLocaleDateString("en-US", { month: "short", day: "numeric" })}{" "}
                          {new Date(e.start).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                          {" – "}
                          {new Date(e.end).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                        </span>
                        {status === "ok" && <span className="ml-2 text-[10px] text-green-400/50">added to calendar</span>}
                        {status === "error" && <span className="ml-2 text-[10px] text-red-400/50">failed to add</span>}
                        {status === "no-cal" && <span className="ml-2 text-[10px] text-white/20">no calendar</span>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {result.tasks.length === 0 && result.events.length === 0 && (
            <div className="px-5 py-4 text-sm text-white/25">Nothing found — try rephrasing.</div>
          )}

          {(result.tasks.length > 0 || result.events.length > 0) && !added && (
            <div className="px-5 py-4 flex gap-3">
              <button
                onClick={handleAdd}
                className="px-4 py-2 rounded-lg bg-white/6 hover:bg-white/10 border border-white/8 text-sm text-white/70 hover:text-white/90 transition-all"
              >
                Add to LifeOS
              </button>
              <button
                onClick={() => setResult(null)}
                className="px-4 py-2 text-sm text-white/25 hover:text-white/45 transition-colors"
              >
                Discard
              </button>
            </div>
          )}

          {added && (
            <div className="px-5 py-4">
              <a href="/" className="text-sm text-white/40 hover:text-white/70 underline underline-offset-2 transition-colors">
                Go to Today →
              </a>
            </div>
          )}
        </div>
      )}
    </>
  );
}
