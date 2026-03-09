import Anthropic from "@anthropic-ai/sdk";
import { Task, Habit, CalendarEvent, ParsedCapture, Message } from "./types";
import { todayStr } from "./utils";

export function createClient(apiKey: string) {
  return new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
}

// ── Context builder ───────────────────────────────────────────────────────────

function buildContext(tasks: Task[], habits: Habit[], events: CalendarEvent[]) {
  const today = todayStr();
  const activeTasks = tasks.filter((t) => !t.completed && !t.backlog);
  const backlogTasks = tasks.filter((t) => t.backlog && !t.completed);

  return `Today is ${new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  })}, ${new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}.

TASKS – today (${activeTasks.length}/5):
${activeTasks.map((t) => `[${t.id}] ${t.title}${t.deadline ? ` (due ${t.deadline})` : ""}`).join("\n") || "Empty"}

TASKS – backlog (${backlogTasks.length}):
${backlogTasks.map((t) => `[${t.id}] ${t.title}${t.deadline ? ` (due ${t.deadline})` : ""}`).join("\n") || "Empty"}

HABITS today:
${
  habits
    .map(
      (h) =>
        `[${h.id}] ${h.name}: ${h.completedDates.includes(today) ? "✓ done" : "○ not done"}`
    )
    .join("\n") || "None configured"
}

CALENDAR today:
${
  events.length
    ? events
        .map(
          (e) =>
            `- ${e.title}: ${new Date(e.start).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} – ${new Date(e.end).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`
        )
        .join("\n")
    : "No events"
}`;
}

// ── Tools ─────────────────────────────────────────────────────────────────────

const TOOLS: Anthropic.Tool[] = [
  {
    name: "add_task",
    description:
      "Add a task to today's active list. Use for things the user wants to do today.",
    input_schema: {
      type: "object",
      properties: {
        title: { type: "string" },
        deadline: { type: "string", description: "Optional YYYY-MM-DD" },
      },
      required: ["title"],
    },
  },
  {
    name: "add_to_backlog",
    description: "Add a task to the backlog (not for today — future or lower priority).",
    input_schema: {
      type: "object",
      properties: {
        title: { type: "string" },
        deadline: { type: "string", description: "Optional YYYY-MM-DD" },
      },
      required: ["title"],
    },
  },
  {
    name: "complete_task",
    description: "Mark a task as completed. Use the task ID from context.",
    input_schema: {
      type: "object",
      properties: {
        task_id: { type: "string", description: "Task ID shown in brackets in context" },
      },
      required: ["task_id"],
    },
  },
  {
    name: "promote_task",
    description: "Move a backlog task to today's list.",
    input_schema: {
      type: "object",
      properties: {
        task_id: { type: "string" },
      },
      required: ["task_id"],
    },
  },
  {
    name: "toggle_habit",
    description: "Toggle a habit as done or undone for today.",
    input_schema: {
      type: "object",
      properties: {
        habit_id: { type: "string", description: "Habit ID shown in brackets in context" },
      },
      required: ["habit_id"],
    },
  },
  {
    name: "create_calendar_event",
    description: "Create a new Google Calendar event.",
    input_schema: {
      type: "object",
      properties: {
        title: { type: "string" },
        start: { type: "string", description: "ISO datetime e.g. 2025-01-15T14:00:00" },
        end: { type: "string", description: "ISO datetime e.g. 2025-01-15T15:00:00" },
      },
      required: ["title", "start", "end"],
    },
  },
];

// ── Tool executor interface ───────────────────────────────────────────────────

export interface ToolActions {
  addTask: (title: string, deadline?: string) => void;
  addToBacklog: (title: string, deadline?: string) => void;
  completeTask: (taskId: string) => void;
  promoteTask: (taskId: string) => void;
  toggleHabit: (habitId: string) => void;
  createEvent: (title: string, start: string, end: string) => Promise<string>;
}

// ── Chat with tool use ────────────────────────────────────────────────────────

export async function sendChatWithTools(
  apiKey: string,
  messages: Message[],
  tasks: Task[],
  habits: Habit[],
  events: CalendarEvent[],
  actions: ToolActions,
  hasCalendar: boolean
): Promise<{ reply: string; performed: string[] }> {
  const client = createClient(apiKey);
  const context = buildContext(tasks, habits, events);
  const performed: string[] = [];

  const systemPrompt = `You are LifeOS, a personal daily operating system assistant. Be concise and direct — no markdown formatting, no bullet points unless listing things.
Use tools when the user asks you to take an action. For questions or advice, just reply in plain text.
${hasCalendar ? "Google Calendar is connected." : "Google Calendar is NOT connected — don't offer to create events."}

${context}`;

  const activeTools = hasCalendar
    ? TOOLS
    : TOOLS.filter((t) => t.name !== "create_calendar_event");

  const apiMessages: Anthropic.MessageParam[] = messages.map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 1024,
    system: systemPrompt,
    tools: activeTools,
    messages: apiMessages,
  });

  if (response.stop_reason !== "tool_use") {
    const text = response.content.find((b) => b.type === "text");
    return { reply: text?.type === "text" ? text.text : "", performed };
  }

  // Execute each tool call
  const toolResults: Anthropic.ToolResultBlockParam[] = [];

  for (const block of response.content) {
    if (block.type !== "tool_use") continue;
    const input = block.input as Record<string, string>;
    let resultText = "done";

    try {
      switch (block.name) {
        case "add_task":
          actions.addTask(input.title, input.deadline);
          performed.push(`Added task: "${input.title}"`);
          break;
        case "add_to_backlog":
          actions.addToBacklog(input.title, input.deadline);
          performed.push(`Added to backlog: "${input.title}"`);
          break;
        case "complete_task":
          actions.completeTask(input.task_id);
          performed.push(`Marked task complete`);
          break;
        case "promote_task":
          actions.promoteTask(input.task_id);
          performed.push(`Moved task to today`);
          break;
        case "toggle_habit":
          actions.toggleHabit(input.habit_id);
          performed.push(`Toggled habit`);
          break;
        case "create_calendar_event": {
          const err = await actions.createEvent(input.title, input.start, input.end);
          if (err) {
            resultText = `error: ${err}`;
            performed.push(`Failed to create event: ${err}`);
          } else {
            performed.push(`Created event: "${input.title}"`);
          }
          break;
        }
      }
    } catch (e) {
      resultText = e instanceof Error ? e.message : "error";
    }

    toolResults.push({ type: "tool_result", tool_use_id: block.id, content: resultText });
  }

  // Follow-up call with tool results
  const followUp = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 512,
    system: systemPrompt,
    tools: activeTools,
    messages: [
      ...apiMessages,
      { role: "assistant", content: response.content },
      { role: "user", content: toolResults },
    ],
  });

  const finalText = followUp.content.find((b) => b.type === "text");
  return {
    reply: finalText?.type === "text" ? finalText.text : "",
    performed,
  };
}

// ── Image to text ─────────────────────────────────────────────────────────────

export async function imageToText(apiKey: string, imageBase64: string): Promise<string> {
  const client = createClient(apiKey);
  const mimeType = imageBase64.startsWith("data:image/png") ? "image/png" : "image/jpeg";
  const base64Data = imageBase64.split(",")[1] || imageBase64;

  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 1024,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: { type: "base64", media_type: mimeType, data: base64Data },
          },
          {
            type: "text",
            text: "Transcribe all text visible in this image exactly as written. If it's a photo/scene with no text, describe what you see concisely. Output only the transcription or description, nothing else.",
          },
        ],
      },
    ],
  });

  const block = response.content[0];
  return block.type === "text" ? block.text : "";
}

// ── Parse capture ─────────────────────────────────────────────────────────────

export async function parseCapture(
  apiKey: string,
  text: string,
  imageBase64?: string
): Promise<ParsedCapture> {
  const client = createClient(apiKey);
  const today = new Date();
  const todayIso = todayStr();

  const content: Anthropic.MessageParam["content"] = [];

  if (imageBase64) {
    const mimeType = imageBase64.startsWith("data:image/png") ? "image/png" : "image/jpeg";
    const base64Data = imageBase64.split(",")[1] || imageBase64;
    content.push({
      type: "image",
      source: { type: "base64", media_type: mimeType, data: base64Data },
    });
  }

  if (text) content.push({ type: "text", text });

  content.push({
    type: "text",
    text: `Today is ${today.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    })} (${todayIso}).

Extract all tasks and calendar events. Return ONLY valid JSON:
{
  "tasks": [{ "title": "string", "deadline": "YYYY-MM-DD or null", "today": true/false }],
  "events": [{ "title": "string", "start": "ISO datetime", "end": "ISO datetime" }]
}

Rules:
- Resolve relative dates to actual dates.
- Assume 1h duration for events with no end time.
- Time-specific items (meetings, calls at a set time) → events. Standalone to-dos → tasks.
- Set "today": true only if the task is explicitly for today or clearly urgent/time-sensitive. Otherwise "today": false (it goes to the backlog).`,
  });

  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 1024,
    messages: [{ role: "user", content }],
  });

  const block = response.content[0];
  if (block.type !== "text") return { tasks: [], events: [] };

  try {
    const jsonMatch = block.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return { tasks: [], events: [] };
    return JSON.parse(jsonMatch[0]) as ParsedCapture;
  } catch {
    return { tasks: [], events: [] };
  }
}

// ── Task suggestions ──────────────────────────────────────────────────────────

export interface TaskSuggestion {
  taskId: string;
  reason: string;
}

export async function suggestTasksForToday(
  apiKey: string,
  tasks: Task[],
  events: CalendarEvent[]
): Promise<{ suggestions: TaskSuggestion[]; summary: string }> {
  const client = createClient(apiKey);
  const today = todayStr();

  const activeTasks = tasks.filter((t) => !t.completed && !t.backlog);
  const backlogTasks = tasks.filter((t) => t.backlog && !t.completed);
  const slotsLeft = Math.max(0, 5 - activeTasks.length);

  const eventSummary = events.length
    ? events
        .map(
          (e) =>
            `${new Date(e.start).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} ${e.title}`
        )
        .join(", ")
    : "none";

  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 512,
    messages: [
      {
        role: "user",
        content: `Today is ${today}. I have ${slotsLeft} open task slots today.

TODAY'S CALENDAR: ${eventSummary}

TODAY'S ACTIVE TASKS (${activeTasks.length}):
${activeTasks.map((t) => `[${t.id}] ${t.title}${t.deadline ? ` due ${t.deadline}` : ""}`).join("\n") || "none"}

BACKLOG (${backlogTasks.length}):
${backlogTasks.map((t) => `[${t.id}] ${t.title}${t.deadline ? ` due ${t.deadline}` : ""}`).join("\n") || "none"}

Pick the best ${slotsLeft} backlog tasks to do today based on deadlines and importance. Return ONLY valid JSON:
{
  "suggestions": [{ "taskId": "string", "reason": "one short sentence" }],
  "summary": "one sentence overview"
}`,
      },
    ],
  });

  const block = response.content[0];
  if (block.type !== "text") return { suggestions: [], summary: "" };

  try {
    const match = block.text.match(/\{[\s\S]*\}/);
    if (!match) return { suggestions: [], summary: "" };
    return JSON.parse(match[0]);
  } catch {
    return { suggestions: [], summary: "" };
  }
}
