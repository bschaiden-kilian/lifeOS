"use client";

import { useCallback, useEffect, useState } from "react";
import { Habit } from "@/lib/types";
import { subscribeHabits, saveHabits } from "@/lib/firestore";
import { useAuth } from "@/contexts/AuthContext";
import { todayStr, generateId, calcStreak } from "@/lib/utils";

const DEFAULT_HABITS: Habit[] = [
  { id: "1", name: "Exercise", completedDates: [] },
  { id: "2", name: "Read", completedDates: [] },
  { id: "3", name: "Meditate", completedDates: [] },
];

export function useHabits() {
  const { user } = useAuth();
  const [rawHabits, setRawHabits] = useState<Habit[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (!user) return;
    const unsub = subscribeHabits(user.uid, (habits) => {
      setRawHabits(habits.length ? habits : DEFAULT_HABITS);
      setHydrated(true);
    });
    return unsub;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  const persist = useCallback(
    (updated: Habit[]) => {
      if (!user) return;
      setRawHabits(updated);
      saveHabits(user.uid, updated);
    },
    [user]
  );

  const toggle = useCallback(
    (id: string) => {
      const today = todayStr();
      const updated = rawHabits.map((h) => {
        if (h.id !== id) return h;
        const done = h.completedDates.includes(today);
        return {
          ...h,
          completedDates: done
            ? h.completedDates.filter((d) => d !== today)
            : [...h.completedDates, today],
        };
      });
      persist(updated);
    },
    [rawHabits, persist]
  );

  const add = useCallback(
    (name: string) => {
      persist([...rawHabits, { id: generateId(), name, completedDates: [] }]);
    },
    [rawHabits, persist]
  );

  const remove = useCallback(
    (id: string) => {
      persist(rawHabits.filter((h) => h.id !== id));
    },
    [rawHabits, persist]
  );

  const rename = useCallback(
    (id: string, name: string) => {
      persist(rawHabits.map((h) => (h.id === id ? { ...h, name } : h)));
    },
    [rawHabits, persist]
  );

  const today = todayStr();
  const habits = rawHabits.map((h) => ({
    ...h,
    doneToday: h.completedDates.includes(today),
    streak: calcStreak(h),
  }));

  return { habits, toggle, add, remove, rename, hydrated };
}
