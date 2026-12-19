import { useEffect, useRef, useState } from "react";
import type Hls from "hls.js";
import { Radio } from "lucide-react";
import type { RefObject } from "react";

export default function LivePlayer({ channel }: { channel: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<"checking" | "unavailable" | { startedAt: string | null }>(
    "checking",
  );

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let startedAt: string | null = null;
    let previousTime: number | undefined;
    async function checkStatus() {
      try {
        const video = videoRef.current;
        const watching =
          startedAt &&
          video &&
          !video.paused &&
          !video.ended &&
          !video.seeking &&
          video.currentTime > 0 &&
          video.currentTime !== previousTime;
        previousTime = video?.currentTime;
        const response = await fetch("/api/live/" + encodeURIComponent(channel) + "/status", {
          ...(watching && {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ startedAt }),
          }),
          cache: "no-store",
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
        });
        if (!response.ok) throw Error();
        const stream = await response.json();
        startedAt = stream.startedAt;
        if (!controller.signal.aborted) setStatus(stream);
      } catch {
        // A failed status request does not interrupt video that is already playing.
        if (!controller.signal.aborted && !startedAt) setStatus("unavailable");
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(checkStatus, 3000);
      }
    }
    void checkStatus();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [channel]);

  if (typeof status === "object" && status.startedAt) {
    return (
      <HlsPlayer
        key={status.startedAt}
        videoRef={videoRef}
        manifest={"/stream/" + encodeURIComponent(channel) + "/index.m3u8"}
      />
    );
  }
  const message =
    status === "checking"
      ? "Проверяем эфир…"
      : status === "unavailable"
        ? "Связь с медиасервером потеряна. Переподключаемся…"
        : "Эфир пока не начался";
  return (
    <div
      className="empty grid min-h-48 place-content-center justify-items-center gap-3"
      role="status"
    >
      <Radio aria-hidden="true" size={28} />
      {message}
    </div>
  );
}

function HlsPlayer({
  manifest,
  videoRef,
}: {
  manifest: string;
  videoRef: RefObject<HTMLVideoElement | null>;
}) {
  const [ready, setReady] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let active = true;
    let player: Hls | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    setReady(false);
    function reconnect() {
      if (!active || retry) return;
      setReady(false);
      retry = setTimeout(() => setAttempt((n) => n + 1), 2000);
    }
    video.addEventListener("error", reconnect);
    video.addEventListener("ended", reconnect);
    // Some browsers advertise native HLS but fail to parse separate fMP4 audio and video tracks.
    void import("hls.js")
      .then(({ default: Hls }) => {
        if (!active) return;
        if (!Hls.isSupported()) {
          if (video.canPlayType("application/vnd.apple.mpegurl")) video.src = manifest;
          else setUnsupported(true);
          return;
        }
        player = new Hls({
          liveSyncDurationCount: 3,
          liveMaxLatencyDurationCount: 6,
          maxLiveSyncPlaybackRate: 1.05,
        });
        player.on(Hls.Events.ERROR, (_, data) => {
          if (data.fatal) reconnect();
        });
        player.loadSource(manifest);
        player.attachMedia(video);
      })
      .catch(reconnect);
    return () => {
      active = false;
      clearTimeout(retry);
      video.removeEventListener("error", reconnect);
      video.removeEventListener("ended", reconnect);
      player?.destroy();
      video.removeAttribute("src");
      video.load();
    };
  }, [manifest, attempt, videoRef]);
  return (
    <div className="my-4">
      <p role="status" className="flex items-center gap-2 font-semibold">
        {ready && <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />}
        {unsupported
          ? "Этот браузер не поддерживает воспроизведение HLS"
          : ready
            ? "В эфире"
            : "Подключаем видео…"}
      </p>
      <video
        ref={videoRef}
        className="studio-player aspect-video"
        controls
        playsInline
        autoPlay
        aria-label="Прямая трансляция"
        onCanPlay={() => setReady(true)}
      />
    </div>
  );
}
