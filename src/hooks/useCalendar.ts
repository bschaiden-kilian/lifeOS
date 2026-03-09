"use client";

import { useState, useCallback } from "react";
import { CalendarEvent } from "@/lib/types";
import { fetchEventsForDate } from "@/lib/googleCalendar";
import { useSettings } from "./useSettings";
import { useAuth } from "@/contexts/AuthContext";
import { todayStr } from "@/lib/utils";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { auth } from "@/lib/firebase";

export function useCalendar() {
  const { settings, update } = useSettings();
  const { user } = useAuth();
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Re-trigger Google sign-in to obtain a fresh Calendar access token. */
  const reconnect = useCallback(async (): Promise<string | null> => {
    try {
      const provider = new GoogleAuthProvider();
      provider.addScope("https://www.googleapis.com/auth/calendar.readonly");
      provider.addScope("https://www.googleapis.com/auth/calendar.events");
      provider.setCustomParameters({ prompt: "consent" });
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = credential?.accessToken ?? null;
      if (token) {
        update({ googleAccessToken: token, googleTokenExpiry: Date.now() + 3_600_000 });
      }
      return token;
    } catch {
      return null;
    }
  }, [update]);

  const refresh = useCallback(
    async (date?: string, tokenOverride?: string) => {
      const token = tokenOverride ?? settings.googleAccessToken;
      if (!token || !user) return;
      setLoading(true);
      setError(null);
      try {
        const fetched = await fetchEventsForDate(token, date ?? todayStr());
        setEvents(fetched);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to fetch events");
      } finally {
        setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [settings.googleAccessToken, user?.uid]
  );

  return {
    events,
    setEvents,
    loading,
    error,
    reconnect,
    refresh,
    hasToken: !!settings.googleAccessToken,
  };
}
