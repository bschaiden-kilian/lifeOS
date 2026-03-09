"use client";

import { useCallback, useEffect, useState } from "react";
import { Settings } from "@/lib/types";
import { subscribeSettings, saveSettings } from "@/lib/firestore";
import { useAuth } from "@/contexts/AuthContext";

const DEFAULT_SETTINGS: Settings = { anthropicApiKey: "" };

export function useSettings() {
  const { user } = useAuth();
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (!user) return;
    const unsub = subscribeSettings(user.uid, (s) => {
      setSettings(s);
      setHydrated(true);
    });
    return unsub;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  const update = useCallback(
    (changes: Partial<Settings>) => {
      if (!user) return;
      setSettings((prev) => ({ ...prev, ...changes }));
      saveSettings(user.uid, changes);
    },
    [user]
  );

  return { settings, update, hydrated };
}
