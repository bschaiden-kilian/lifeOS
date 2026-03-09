"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Task, TaskPriority } from "@/lib/types";
import { subscribeTasks, saveTasks } from "@/lib/firestore";
import { useAuth } from "@/contexts/AuthContext";
import { todayStr, generateId } from "@/lib/utils";

const PRIORITY_RANK: Record<string, number> = { high: 0, medium: 1, low: 2 };

function sortTasks(list: Task[]): Task[] {
  return [...list].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    const ap = PRIORITY_RANK[a.priority ?? "low"] ?? 2;
    const bp = PRIORITY_RANK[b.priority ?? "low"] ?? 2;
    if (ap !== bp) return ap - bp;
    if (a.deadline && b.deadline)
      return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
    if (a.deadline) return -1;
    if (b.deadline) return 1;
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });
}

export function useTasks() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (!user) return;
    const unsub = subscribeTasks(user.uid, (t) => {
      setTasks(t);
      setHydrated(true);
    });
    return unsub;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  const persist = useCallback(
    (updated: Task[]) => {
      if (!user) return;
      setTasks(updated);
      saveTasks(user.uid, updated);
    },
    [user]
  );

  const today = todayStr();

  const activeTasks = useMemo(() => {
    const incomplete = tasks.filter((t) => !t.completed && !t.backlog);
    const completedToday = tasks.filter(
      (t) => t.completed && t.completedAt?.startsWith(today)
    );
    return sortTasks([...incomplete, ...completedToday]).slice(0, 5);
  }, [tasks, today]);

  const backlogTasks = useMemo(
    () => sortTasks(tasks.filter((t) => !!t.backlog && !t.completed)),
    [tasks]
  );

  const add = useCallback(
    (title: string, deadline?: string, priority?: TaskPriority) => {
      persist([
        {
          id: generateId(),
          title,
          deadline,
          priority,
          completed: false,
          createdAt: new Date().toISOString(),
          date: today,
        },
        ...tasks,
      ]);
    },
    [tasks, persist, today]
  );

  const addToBacklog = useCallback(
    (title: string, deadline?: string, priority?: TaskPriority) => {
      persist([
        ...tasks,
        {
          id: generateId(),
          title,
          deadline,
          priority,
          completed: false,
          createdAt: new Date().toISOString(),
          date: today,
          backlog: true,
        },
      ]);
    },
    [tasks, persist, today]
  );

  const addMany = useCallback(
    (newTasks: Array<{ title: string; deadline?: string }>, toBacklog = false) => {
      const created: Task[] = newTasks.map((t) => ({
        id: generateId(),
        title: t.title,
        deadline: t.deadline,
        completed: false,
        createdAt: new Date().toISOString(),
        date: today,
        backlog: toBacklog,
      }));
      persist(toBacklog ? [...tasks, ...created] : [...created, ...tasks]);
    },
    [tasks, persist, today]
  );

  const promoteToToday = useCallback(
    (id: string) => persist(tasks.map((t) => t.id === id ? { ...t, backlog: false } : t)),
    [tasks, persist]
  );

  const sendToBacklog = useCallback(
    (id: string) => persist(tasks.map((t) => t.id === id ? { ...t, backlog: true } : t)),
    [tasks, persist]
  );

  const toggle = useCallback(
    (id: string) => {
      persist(
        tasks.map((t) =>
          t.id === id
            ? {
                ...t,
                completed: !t.completed,
                completedAt: !t.completed ? new Date().toISOString() : undefined,
              }
            : t
        )
      );
    },
    [tasks, persist]
  );

  const remove = useCallback(
    (id: string) => persist(tasks.filter((t) => t.id !== id)),
    [tasks, persist]
  );

  const update = useCallback(
    (id: string, changes: Partial<Task>) =>
      persist(tasks.map((t) => (t.id === id ? { ...t, ...changes } : t))),
    [tasks, persist]
  );

  const setPriority = useCallback(
    (id: string, priority: TaskPriority | undefined) => update(id, { priority }),
    [update]
  );

  return {
    tasks,
    activeTasks,
    backlogTasks,
    add,
    addToBacklog,
    addMany,
    promoteToToday,
    sendToBacklog,
    toggle,
    remove,
    update,
    setPriority,
    hydrated,
  };
}
