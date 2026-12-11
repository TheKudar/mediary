import { useEffect, useRef, type RefObject } from "react";

type Playback = {
  play?: Promise<number | undefined>;
  seconds: number;
  duration: number;
  lastSent: number;
};

export function usePlaybackAnalytics(id: number, ref: RefObject<HTMLVideoElement | null>) {
  const current = useRef<Playback>({ seconds: 0, duration: 0, lastSent: 0 });

  function start() {
    const state = current.current;
    if (!state.play) {
      state.play = fetch(`/api/views/${id}`, { method: "POST" })
        .then(async (response) => response.ok && response.status !== 204
          ? Number((await response.json()).play) || undefined
          : undefined)
        .catch(() => undefined);
    }
  }

  function flush() {
    const state = current.current;
    if (!state.play || state.seconds <= state.lastSent) return;
    const { seconds, duration } = state;
    state.lastSent = seconds;
    void state.play.then(async (play) => {
      if (!play) return;
      const response = await fetch(`/api/views/${id}/${play}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seconds, duration }),
        keepalive: true,
      });
      if (!response.ok) throw new Error("Playback update failed");
    }).catch(() => {
      if (state.lastSent === seconds) state.lastSent = 0;
    });
  }

  function update(video: HTMLVideoElement) {
    if (!Number.isFinite(video.duration) || !video.duration || video.duration > 604800) return;
    let seconds = 0;
    for (let i = 0; i < video.played.length; i++) seconds += video.played.end(i) - video.played.start(i);
    const state = current.current;
    state.duration = Math.ceil(video.duration);
    state.seconds = Math.min(state.duration, Math.max(state.seconds, Math.floor(seconds)));
    if (state.seconds >= state.lastSent + 15) flush();
  }

  useEffect(() => {
    current.current = { seconds: 0, duration: 0, lastSent: 0 };
    const video = ref.current;
    const finish = () => {
      if (video) update(video);
      flush();
    };
    window.addEventListener("pagehide", finish);
    return () => {
      finish();
      window.removeEventListener("pagehide", finish);
    };
  }, [id, ref]);

  return { start, update, flush };
}
