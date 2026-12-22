import { useEffect, useRef, useState } from "react";
import type Hls from "hls.js";
import { Maximize, Minimize, Pause, Play, Radio, Volume2, VolumeX } from "lucide-react";
import type { RefObject } from "react";
import { useStreams } from "./LiveRecommendations";

export default function LivePlayer({
  channel,
  muted = false,
}: {
  channel: string;
  muted?: boolean;
}) {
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
        key={channel + status.startedAt}
        channel={channel}
        startedAt={status.startedAt}
        videoRef={videoRef}
        muted={muted}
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

function BroadcastElapsed({
  channel,
  startedAt,
  hidden,
}: {
  channel: string;
  startedAt: string;
  hidden: boolean;
}) {
  const { active } = useStreams();
  const stream = active?.find((item) => item.channel === channel && item.startedAt === startedAt);
  if (!stream || typeof stream.elapsedMs !== "number") return null;
  return <Elapsed elapsedMs={stream.elapsedMs} sampledAt={stream.sampledAt} hidden={hidden} />;
}

function Elapsed({ elapsedMs, sampledAt, hidden }: {
  elapsedMs: number;
  sampledAt: number;
  hidden: boolean;
}) {
  // Keep the first server sample as the baseline for this broadcast.
  const [start] = useState(() => sampledAt - elapsedMs);
  const [seconds, setSeconds] = useState(() => Math.floor((performance.now() - start) / 1000));
  useEffect(() => {
    const timer = setInterval(() => setSeconds(Math.floor((performance.now() - start) / 1000)), 250);
    return () => clearInterval(timer);
  }, [start]);
  const time = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
  return (
    <span role="timer" aria-label="Время в эфире" className="live-elapsed" hidden={hidden}>
      {time}
    </span>
  );
}

function HlsPlayer({
  channel,
  startedAt,
  manifest,
  muted,
  videoRef,
}: {
  channel: string;
  startedAt: string;
  manifest: string;
  muted: boolean;
  videoRef: RefObject<HTMLVideoElement | null>;
}) {
  const [ready, setReady] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [soundMuted, setSoundMuted] = useState(muted);
  const [volume, setVolume] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [controlError, setControlError] = useState("");
  const frame = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function updateFullscreen() {
      setFullscreen(document.fullscreenElement === frame.current);
    }
    document.addEventListener("fullscreenchange", updateFullscreen);
    return () => document.removeEventListener("fullscreenchange", updateFullscreen);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let active = true;
    let player: Hls | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    setReady(false);
    setPlaying(false);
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

  function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (!video.paused) video.pause();
    else
      void video.play().catch((error) => {
        if (error.name !== "AbortError") setControlError("Не удалось запустить эфир");
      });
  }

  function changeVolume(level: number) {
    const video = videoRef.current;
    if (!video) return;
    video.volume = level;
    video.muted = level === 0;
  }

  function toggleMute() {
    const video = videoRef.current;
    if (!video) return;
    if (video.volume === 0) changeVolume(1);
    else video.muted = !video.muted;
  }

  async function toggleFullscreen() {
    try {
      if (fullscreen) await document.exitFullscreen();
      else await frame.current?.requestFullscreen();
      setControlError("");
    } catch {
      setControlError("Полноэкранный режим недоступен");
    }
  }

  const playLabel = playing ? "Пауза" : "Воспроизвести";
  const audibleVolume = soundMuted ? 0 : volume;
  const soundLabel = audibleVolume ? "Выключить звук" : "Включить звук";
  const screenLabel = fullscreen ? "Выйти из полноэкранного режима" : "Во весь экран";
  const statusLabel = unsupported
    ? "Этот браузер не поддерживает воспроизведение HLS"
    : controlError || (ready ? "В эфире" : "Подключаем видео…");

  return (
    <div className="movie-frame live-player my-4" ref={frame}>
      <div className="live-player-status flex items-center gap-2 font-semibold">
        <span role="status" className="flex items-center gap-2">
          {ready && !controlError && <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />}
          {statusLabel}
        </span>
        <BroadcastElapsed channel={channel} startedAt={startedAt} hidden={!ready || !!controlError} />
      </div>
      <video
        ref={videoRef}
        className="studio-player aspect-video"
        playsInline
        autoPlay
        muted={soundMuted}
        aria-label="Прямая трансляция"
        onCanPlay={() => setReady(true)}
        onClick={togglePlay}
        onPlay={() => {
          setPlaying(true);
          setControlError("");
        }}
        onPause={() => setPlaying(false)}
        onVolumeChange={(event) => {
          setSoundMuted(event.currentTarget.muted);
          setVolume(event.currentTarget.volume);
        }}
      />
      {!unsupported && (
        <div className="movie-controls" role="group" aria-label="Управление прямым эфиром">
          <div className="movie-row">
            <button type="button" onClick={togglePlay} aria-label={playLabel} title={playLabel}>
              {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
            </button>
            <button type="button" onClick={toggleMute} aria-label={soundLabel} title={soundLabel}>
              {audibleVolume ? <Volume2 /> : <VolumeX />}
            </button>
            <input
              type="range"
              className="movie-volume"
              aria-label="Громкость"
              min="0"
              max="1"
              step="0.01"
              value={audibleVolume}
              onChange={(event) => changeVolume(Number(event.currentTarget.value))}
              style={{ backgroundSize: audibleVolume * 100 + "% 4px" }}
            />
            <span className="grow" />
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={screenLabel}
              title={screenLabel}
            >
              {fullscreen ? <Minimize /> : <Maximize />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
