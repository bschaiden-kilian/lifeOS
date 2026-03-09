/**
 * Firestore helpers — thin wrappers around Firebase SDK for each data type.
 * Structure: users/{uid}/data/{habits|tasks|settings}
 */
import {
  doc,
  onSnapshot,
  setDoc,
  Unsubscribe,
  DocumentReference,
} from "firebase/firestore";
import { db } from "./firebase";
import { Habit, Task, Settings } from "./types";

function dataRef(uid: string, key: string): DocumentReference {
  return doc(db, "users", uid, "data", key);
}

/** Firestore rejects `undefined` values — strip them via JSON round-trip. */
function clean<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

// ─── Habits ──────────────────────────────────────────────────────────────────

export function subscribeHabits(
  uid: string,
  cb: (habits: Habit[]) => void
): Unsubscribe {
  return onSnapshot(dataRef(uid, "habits"), (snap) => {
    cb((snap.data()?.items as Habit[]) ?? []);
  });
}

export function saveHabits(uid: string, habits: Habit[]): Promise<void> {
  return setDoc(dataRef(uid, "habits"), clean({ items: habits }));
}

// ─── Tasks ───────────────────────────────────────────────────────────────────

export function subscribeTasks(
  uid: string,
  cb: (tasks: Task[]) => void
): Unsubscribe {
  return onSnapshot(dataRef(uid, "tasks"), (snap) => {
    cb((snap.data()?.items as Task[]) ?? []);
  });
}

export function saveTasks(uid: string, tasks: Task[]): Promise<void> {
  return setDoc(dataRef(uid, "tasks"), clean({ items: tasks }));
}

// ─── Settings ─────────────────────────────────────────────────────────────────

const DEFAULT_SETTINGS: Settings = { anthropicApiKey: "" };

export function subscribeSettings(
  uid: string,
  cb: (settings: Settings) => void
): Unsubscribe {
  return onSnapshot(dataRef(uid, "settings"), (snap) => {
    cb({ ...DEFAULT_SETTINGS, ...(snap.data() as Partial<Settings>) });
  });
}

export function saveSettings(
  uid: string,
  settings: Partial<Settings>
): Promise<void> {
  return setDoc(dataRef(uid, "settings"), settings, { merge: true });
}
