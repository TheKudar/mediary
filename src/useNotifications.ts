import { useCallback, useEffect, useRef, useState } from "react";

export type NoticeKind = "live" | "video" | "follow" | "ready" | "comment" | "like";
export type Notice = {
  id: string;
  kind: NoticeKind | "legacy";
  actor: string | null;
  video: number | null;
  message: string;
  created: string;
  seen: boolean;
};
type Option = NoticeKind | "popup" | "sound";
type Inbox = {
  user: string;
  items: Notice[];
  unread: number;
  preferences: Partial<Record<Option, boolean>>;
};

export async function notificationRequest(path = "", method = "GET", body?: unknown) {
  const response = await fetch("/api/notifications" + path, {
    method,
    cache: "no-store",
    keepalive: method === "POST",
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw Error("Не удалось обновить уведомления");
  if (method === "GET") return response.json();
}

function playChime(audio?: AudioContext) {
  if (!audio || audio.state !== "running") return;
  const tone = audio.createOscillator();
  const gain = audio.createGain();
  const start = audio.currentTime;
  tone.frequency.setValueAtTime(660, start);
  tone.frequency.setValueAtTime(880, start + 0.09);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(0.065, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.34);
  tone.connect(gain).connect(audio.destination);
  tone.start();
  tone.stop(start + 0.35);
}

export function useNotifications(user: string) {
  const [inbox, setInbox] = useState<Inbox>();
  const [error, setError] = useState("");
  const [popup, setPopup] = useState<Notice>();
  const latest = useRef<Inbox>(undefined);
  const request = useRef(0);
  const audio = useRef<AudioContext>(undefined);
  const refresh = useCallback(async () => {
    const current = ++request.current;
    try {
      const next: Inbox = await notificationRequest();
      if (current !== request.current || next.user !== user) return;
      const previous = latest.current;
      latest.current = next;
      setInbox(next);
      setError("");
      const newest = next.items[0];
      if (previous && newest && !newest.seen && previous.items[0]?.id !== newest.id) {
        // The inbox can arrive before the library poll has fetched the new cover and avatar.
        window.dispatchEvent(new Event("mediary:notice"));
        if (document.visibilityState !== "visible") return;
        if (next.preferences.popup !== false) setPopup(newest);
        if (next.preferences.sound !== false && document.hasFocus()) playChime(audio.current);
      }
      setPopup((p) => (p && next.items.some((n) => n.id === p.id && !n.seen) ? p : undefined));
    } catch {
      if (current === request.current) setError("Уведомления временно недоступны");
    }
  }, [user]);

  useEffect(() => {
    if (user === "guest") return;
    const stream =
      typeof EventSource === "undefined" ? null : new EventSource("/api/notifications/events");
    if (stream) stream.onmessage = refresh;
    void refresh();
    const timer = setInterval(() => {
      if (!stream || stream.readyState !== EventSource.OPEN || !latest.current) void refresh();
    }, 15000);
    function unlock() {
      if (!window.AudioContext || latest.current?.preferences.sound === false) return;
      audio.current ??= new AudioContext();
      if (audio.current.state === "suspended") void audio.current.resume();
    }
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    window.addEventListener("focus", refresh);
    return () => {
      request.current++;
      stream?.close();
      clearInterval(timer);
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("focus", refresh);
      void audio.current?.close();
      audio.current = undefined;
    };
  }, [user, refresh]);

  useEffect(() => {
    if (!popup) return;
    const timer = setTimeout(() => setPopup(undefined), 6000);
    return () => clearTimeout(timer);
  }, [popup]);

  async function read(id?: string) {
    try {
      await notificationRequest(id ? "/" + id + "/read" : "/read", "POST");
      await refresh();
    } catch {
      setError("Не удалось отметить как прочитанное");
    }
  }
  async function change(option: Option, checked: boolean) {
    try {
      if (option === "sound" && checked && window.AudioContext) {
        audio.current ??= new AudioContext();
        await audio.current.resume();
        playChime(audio.current);
      }
      await notificationRequest("/settings", "PATCH", { [option]: checked });
      await refresh();
    } catch {
      setError("Не удалось сохранить настройки уведомлений");
    }
  }
  return { inbox, error, popup, dismiss: () => setPopup(undefined), refresh, read, change };
}

export type Notifications = ReturnType<typeof useNotifications>;
