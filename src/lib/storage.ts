import { Habit, Task, Settings, Message, CalendarEvent } from "./types";

const KEYS = {
  habits: "lifeos_habits",
  tasks: "lifeos_tasks",
  settings: "lifeos_settings",
  chat: "lifeos_chat",
  calendarEvents: "lifeos_calendar_events",
} as const;

function get<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function set<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(key, JSON.stringify(value));
}

// Habits
export const loadHabits = (): Habit[] => get(KEYS.habits, []);
export const saveHabits = (habits: Habit[]) => set(KEYS.habits, habits);

// Tasks
export const loadTasks = (): Task[] => get(KEYS.tasks, []);
export const saveTasks = (tasks: Task[]) => set(KEYS.tasks, tasks);

// Settings
const defaultSettings: Settings = {
  anthropicApiKey: "",
};
export const loadSettings = (): Settings => get(KEYS.settings, defaultSettings);
export const saveSettings = (settings: Settings) =>
  set(KEYS.settings, settings);

// Chat history
export const loadChat = (): Message[] => get(KEYS.chat, []);
export const saveChat = (messages: Message[]) => set(KEYS.chat, messages);

// Calendar events cache
export const loadCachedEvents = (): CalendarEvent[] =>
  get(KEYS.calendarEvents, []);
export const saveCachedEvents = (events: CalendarEvent[]) =>
  set(KEYS.calendarEvents, events);
