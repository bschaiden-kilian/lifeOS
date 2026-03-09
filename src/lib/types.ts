export interface Habit {
  id: string;
  name: string;
  completedDates: string[]; // "YYYY-MM-DD"
}

export type TaskPriority = "high" | "medium" | "low";

export interface Task {
  id: string;
  title: string;
  deadline?: string; // ISO date string
  completed: boolean;
  createdAt: string; // ISO
  completedAt?: string; // ISO
  date: string; // "YYYY-MM-DD" — the day this task was created/belongs to
  backlog?: boolean; // stored in backlog, not today's active list
  priority?: TaskPriority;
}

export interface CalendarEvent {
  id: string;
  title: string;
  start: string; // ISO datetime
  end: string; // ISO datetime
  color?: string;
  allDay?: boolean;
  htmlLink?: string; // direct URL to event in Google Calendar
}

export interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export interface Settings {
  anthropicApiKey: string;
  googleAccessToken?: string;
  googleTokenExpiry?: number;
}

export interface ParsedCapture {
  tasks: Array<{
    title: string;
    deadline?: string;
    today?: boolean; // true if explicitly needed today, absent/false → backlog
  }>;
  events: Array<{
    title: string;
    start: string;
    end: string;
  }>;
}
