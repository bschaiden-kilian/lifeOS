import { CalendarEvent } from "./types";

interface GoogleUser {
  name: string;
  email: string;
  picture?: string;
}

declare global {
  interface Window {
    gapi: {
      load: (lib: string, callback: () => void) => void;
      client: {
        init: (config: object) => Promise<void>;
        calendar: {
          events: {
            list: (params: object) => Promise<{ result: { items: GCalEvent[] } }>;
          };
        };
        setToken: (token: { access_token: string }) => void;
        getToken: () => { access_token: string } | null;
      };
    };
    google: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: { access_token?: string; error?: string }) => void;
          }) => { requestAccessToken: () => void };
        };
      };
    };
  }
}

interface GCalEvent {
  id: string;
  summary?: string;
  start: { dateTime?: string; date?: string };
  end: { dateTime?: string; date?: string };
  colorId?: string;
  htmlLink?: string;
}

const COLOR_MAP: Record<string, string> = {
  "1": "#7986cb",
  "2": "#33b679",
  "3": "#8e24aa",
  "4": "#e67c73",
  "5": "#f6c026",
  "6": "#f5511d",
  "7": "#039be5",
  "8": "#616161",
  "9": "#3f51b5",
  "10": "#0b8043",
  "11": "#d60000",
};

export async function loadGoogleApis(): Promise<void> {
  if (typeof window === "undefined") return;

  if (!window.gapi) {
    await new Promise<void>((resolve) => {
      const script = document.createElement("script");
      script.src = "https://apis.google.com/js/api.js";
      script.onload = () => resolve();
      document.head.appendChild(script);
    });
  }

  if (!window.google?.accounts?.oauth2) {
    await new Promise<void>((resolve) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.onload = () => resolve();
      document.head.appendChild(script);
    });
  }

  await new Promise<void>((resolve) => {
    window.gapi.load("client", async () => {
      await window.gapi.client.init({
        discoveryDocs: [
          "https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest",
        ],
      });
      resolve();
    });
  });
}

export async function requestGoogleAuth(clientId: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: "openid email profile https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/calendar.events",
      callback: (resp: { access_token?: string; error?: string; error_description?: string }) => {
        if (resp.error) {
          const desc = resp.error_description ? ` — ${resp.error_description}` : "";
          let hint = "";
          if (resp.error === "redirect_uri_mismatch" || resp.error === "origin_mismatch") {
            hint = ` (Add "${location.origin}" to Authorized JavaScript origins in Google Cloud Console)`;
          } else if (resp.error === "access_denied") {
            hint = " (Add your email as a test user on the OAuth consent screen, or publish the app)";
          }
          reject(new Error(`${resp.error}${desc}${hint}`));
          return;
        }
        if (resp.access_token) {
          resolve(resp.access_token);
        } else {
          reject(new Error("No access token returned"));
        }
      },
    });
    tokenClient.requestAccessToken();
  });
}

export async function fetchGoogleUser(accessToken: string): Promise<GoogleUser> {
  const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error("Failed to fetch user info");
  const data = await res.json() as { name?: string; email?: string; picture?: string };
  return {
    name: data.name ?? data.email ?? "Google User",
    email: data.email ?? "",
    picture: data.picture,
  };
}

export async function fetchEventsForDate(
  accessToken: string,
  dateStr: string // "YYYY-MM-DD"
): Promise<CalendarEvent[]> {
  const startOfDay = new Date(`${dateStr}T00:00:00`);
  const endOfDay = new Date(`${dateStr}T23:59:59`);

  const params = new URLSearchParams({
    calendarId: "primary",
    timeMin: startOfDay.toISOString(),
    timeMax: endOfDay.toISOString(),
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "50",
  });

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (!res.ok) {
    if (res.status === 401) throw new Error("Token expired");
    if (res.status === 403) {
      const body = await res.json().catch(() => ({}));
      const msg = (body as { error?: { message?: string } }).error?.message ?? "";
      throw new Error(
        `Calendar access denied (403)${msg ? `: ${msg}` : ""}. Enable the Google Calendar API in Google Cloud Console for your Firebase project.`
      );
    }
    throw new Error(`Calendar fetch failed: ${res.status}`);
  }

  const data = await res.json();
  return (data.items as GCalEvent[])
    .filter((e) => e.start.dateTime)
    .map((e) => ({
      id: e.id,
      title: e.summary || "Untitled",
      start: e.start.dateTime!,
      end: e.end.dateTime || e.start.dateTime!,
      color: e.colorId ? COLOR_MAP[e.colorId] : undefined,
      htmlLink: e.htmlLink,
    }));
}

export async function updateCalendarEvent(
  accessToken: string,
  eventId: string,
  start: string,
  end: string
): Promise<void> {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        start: { dateTime: start, timeZone },
        end: { dateTime: end, timeZone },
      }),
    }
  );
  if (!res.ok) {
    if (res.status === 401) throw new Error("Token expired");
    const body = await res.json().catch(() => ({}));
    throw new Error(
      (body as { error?: { message?: string } }).error?.message ||
        `Update failed (${res.status})`
    );
  }
}

export async function createCalendarEvent(
  accessToken: string,
  event: { title: string; start: string; end: string }
): Promise<void> {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const res = await fetch(
    "https://www.googleapis.com/calendar/v3/calendars/primary/events",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        summary: event.title,
        start: { dateTime: event.start, timeZone },
        end: { dateTime: event.end, timeZone },
      }),
    }
  );

  if (!res.ok) {
    if (res.status === 401) {
      throw new Error("Token expired — reconnect Google Calendar in Settings");
    }
    const body = await res.json().catch(() => ({}));
    throw new Error(
      (body as { error?: { message?: string } }).error?.message ||
        `Request failed (${res.status})`
    );
  }
}
