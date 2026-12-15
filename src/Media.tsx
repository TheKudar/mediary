import { playbackRates, type Preferences } from "./usePreferences";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type KeyboardEvent,
} from "react";
import {
  Captions,
  Check,
  ChevronDown,
  Download,
  Gauge,
  Languages,
  ListVideo,
  Maximize,
  Minimize2,
  Minimize,
  Monitor,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  Settings,
  TextQuote,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { loadCaptions } from "./captions";
import type { Clip } from "./libraryTypes";
import Transcript from "./Transcript";
import { usePlaybackAnalytics } from "./usePlaybackAnalytics";

function clock(value: number) {
  const time = Math.floor(value);
  return (
    (time >= 3600 ? Math.floor(time / 3600) + ":" : "") +
    String(Math.floor(time / 60) % 60).padStart(time >= 3600 ? 2 : 1, "0") +
    ":" +
    String(time % 60).padStart(2, "0")
  );
}

function downloadSrt(transcript: string, file: string) {
  const cues = transcript
    .trim()
    .split(/\r?\n\s*\n/)
    .slice(1);
  const text = cues
    .map((cue, i) => i + 1 + "\n" + cue.replace(/(\d{2}:\d{2}:\d{2})\.(\d{3})/g, "$1,$2"))
    .join("\n\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = file + ".srt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Media({
  preferences,
  clip,
  start,
  onProgress,
  onPlayingChange,
  mini = false,
  minimize,
  children,
}: {
  preferences: Preferences;
  clip: Clip;
  start: number;
  onProgress: (time: number, duration: number) => void;
  onPlayingChange?: (playing: boolean) => void;
  mini?: boolean;
  minimize?: () => void;
  children?: ReactNode;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLVideoElement>(null);
  const gear = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [settings, setSettings] = useState(false);
  useEffect(() => {
    setSettings(false);
  }, [mini]);
  const [playing, setPlaying] = useState(false);
  const [idle, setIdle] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [duration, setDuration] = useState(clip.seconds || 0);
  const [volume, setVolume] = useState(preferences.volume / 100);
  const [speed, setSpeed] = useState<number>(preferences.speed);
  const [subtitles, setSubtitles] = useState(preferences.captions);
  const resumePlay = useRef(preferences.autoplay && Boolean(children));
  useLayoutEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.volume = preferences.volume / 100;
    video.muted = preferences.volume === 0;
  }, [preferences.volume]);
  const revealOnly = useRef(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  function wake() {
    setIdle(false);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setIdle(true), 2800);
  }
  useEffect(() => {
    function sync() {
      setFullscreen(document.fullscreenElement === frame.current);
    }
    document.addEventListener("fullscreenchange", sync);
    return () => {
      clearTimeout(hideTimer.current);
      document.removeEventListener("fullscreenchange", sync);
    };
  }, []);
  useEffect(() => {
    if (!settings) return;
    function close(event: PointerEvent) {
      if (
        !popup.current?.contains(event.target as Node) &&
        !gear.current?.contains(event.target as Node)
      )
        setSettings(false);
    }
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [settings]);
  const src = clip.source || "./mediary-demo.mp4";
  const [error, setError] = useState("");
  const playback = usePlaybackAnalytics(clip.id, ref);
  const [quality, setQuality] = useState<string>(
    clip.qualityAvailable ? preferences.quality : "original",
  );
  const resume = useRef(start);
  const [transcript, setTranscript] = useState("");
  const [current, setCurrent] = useState(start);
  const [lang, setLang] = useState<string>(
    src.startsWith("/api/media/") ? preferences.language : "ru",
  );
  const [trackUrl, setTrackUrl] = useState("");
  const [status, setStatus] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    let url = "";
    setTrackUrl("");
    setTranscript("");
    // These two catalog shorts have no audio track.
    if (src === "/catalog/palace.mp4" || src === "/catalog/petals.mp4") {
      setStatus("");
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    setStatus("Загружаем субтитры…");
    const refresh = () =>
      loadCaptions(src, lang)
        .then((text) => {
          if (!active) return;
          if (text === null) {
            setStatus("Субтитры пока не готовы");
            timer = setTimeout(refresh, 10000);
            return;
          }
          if (text) {
            url = URL.createObjectURL(new Blob([text], { type: "text/vtt" }));
            setTrackUrl(url);
            setTranscript(text);
          }
          setStatus(text ? "Субтитры готовы" : "Речь не обнаружена");
        })
        .catch(() => {
          if (active) setStatus("Не удалось распознать речь");
        });
    void refresh();
    return () => {
      active = false;
      clearTimeout(timer);
      if (url) URL.revokeObjectURL(url);
    };
  }, [src, attempt, lang]);
  const file = clip.id + "." + lang;
  const retryCaptions = status === "Не удалось распознать речь";
  const canTranslate = src.startsWith("/api/media/");
  const showCaptions = Boolean(trackUrl && subtitles);
  function togglePlay() {
    const video = ref.current;
    if (!video) return;
    if (!video.paused) video.pause();
    else
      void video.play().catch((e) => {
        if (e.name !== "AbortError") setError("Не удалось запустить видео");
      });
  }
  async function toggleScreen() {
    const native = ref.current as
      | (HTMLVideoElement & { webkitEnterFullscreen?: () => void })
      | null;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.fullscreenEnabled) await frame.current?.requestFullscreen();
      else native?.webkitEnterFullscreen?.();
    } catch {
      setError("Полноэкранный режим недоступен");
    }
  }
  function seek(time: number) {
    const video = ref.current;
    if (!video) return;
    video.currentTime = Math.min(duration || Infinity, Math.max(0, time));
    setCurrent(video.currentTime);
  }
  function jumpTo(time: number) {
    seek(time);
    const player = frame.current;
    if (player && player.getBoundingClientRect().top < 64) {
      player.scrollIntoView({ block: "start" });
    }
  }
  function changeVolume(level: number) {
    const video = ref.current!;
    video.volume = Math.min(1, Math.max(0, level));
    video.muted = video.volume === 0;
  }
  function mute() {
    const video = ref.current!;
    if (!video.volume) changeVolume(1);
    else video.muted = !video.muted;
  }
  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" && settings) {
      setSettings(false);
      gear.current?.focus();
      return;
    }
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      (event.target as HTMLElement).matches("input, select, button, a")
    )
      return;
    const video = ref.current!;
    switch (event.code) {
      case "Space":
      case "KeyK":
        togglePlay();
        break;
      case "KeyF":
        void toggleScreen();
        break;
      case "KeyM":
        mute();
        break;
      case "ArrowLeft":
        seek(video.currentTime - 5);
        break;
      case "ArrowRight":
        seek(video.currentTime + 5);
        break;
      case "ArrowUp":
        changeVolume(volume + 0.05);
        break;
      case "ArrowDown":
        changeVolume(volume - 0.05);
        break;
      default:
        return;
    }
    wake();
    event.preventDefault();
  }
  const playLabel = playing ? "Пауза" : "Воспроизвести";
  const screenLabel = fullscreen ? "Выйти из полноэкранного режима" : "Во весь экран";
  const switchCaptions = () => {
    const track = ref.current?.textTracks[0];
    if (track) track.mode = subtitles ? "disabled" : "showing";
    setSubtitles(!subtitles);
  };
  return (
    <>
      <div
        className={"movie-frame" + (idle && playing && !settings ? " idle" : "")}
        ref={frame}
        role="group"
        tabIndex={0}
        aria-label={"Видеоплеер · " + clip.title}
        onKeyDown={handleKey}
        onPointerMove={(e) => {
          if (e.pointerType === "mouse") wake();
        }}
        onPointerDown={(e) => {
          revealOnly.current =
            e.target === ref.current &&
            (settings || (playing && idle && e.pointerType === "touch"));
          wake();
        }}
        onFocus={wake}
      >
        <video
          aria-label={clip.title}
          poster={clip.image}
          ref={ref}
          playsInline
          preload="metadata"
          onClick={() => {
            if (revealOnly.current) return;
            frame.current?.focus({ preventScroll: true });
            togglePlay();
          }}
          onDoubleClick={() => void toggleScreen()}
          src={src + (quality === "480" ? "?quality=480" : "")}
          onPlaying={() => {
            setPlaying(true);
            onPlayingChange?.(true);
            setError("");
            wake();
            playback.start();
          }}
          onPause={(e) => {
            setPlaying(false);
            onPlayingChange?.(false);
            playback.update(e.currentTarget);
            playback.flush();
          }}
          onEnded={(e) => {
            setPlaying(false);
            onPlayingChange?.(false);
            playback.update(e.currentTarget);
            playback.flush();
          }}
          onVolumeChange={(e) => setVolume(e.currentTarget.muted ? 0 : e.currentTarget.volume)}
          onError={() => {
            setError("Браузер не смог воспроизвести файл");
            setPlaying(false);
            onPlayingChange?.(false);
          }}
          onLoadedMetadata={(e) => {
            const video = e.currentTarget;
            if (Number.isFinite(video.duration)) setDuration(video.duration);
            video.currentTime = resume.current;
            video.playbackRate = speed;
            if (resumePlay.current) {
              resumePlay.current = false;
              void video.play().catch(() => setPlaying(false));
            }
          }}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            setCurrent(v.currentTime);
            playback.update(v);
            if (Number.isFinite(v.duration)) onProgress(v.currentTime, v.duration);
          }}
        >
          {trackUrl && (
            <track
              key={trackUrl}
              kind="subtitles"
              srcLang={lang}
              label={lang === "ru" ? "Русский" : "English"}
              default={subtitles}
              src={trackUrl}
              onLoad={(e) => {
                e.currentTarget.track.mode = subtitles ? "showing" : "disabled";
              }}
            />
          )}
        </video>
        {!playing && !settings && !error && (
          <button
            className="movie-start"
            aria-label="Смотреть видео"
            onClick={() => {
              frame.current?.focus({ preventScroll: true });
              togglePlay();
            }}
          >
            <Play size={30} fill="currentColor" />
          </button>
        )}
        {error && (
          <div className="movie-error" role="alert">
            {error}
            <button
              onClick={() => {
                setError("");
                ref.current?.load();
              }}
            >
              Повторить
            </button>
          </div>
        )}
        <div className="movie-controls">
          <input
            type="range"
            aria-label="Позиция воспроизведения"
            aria-valuetext={clock(current)}
            min={0}
            max={duration || 1}
            step="0.1"
            value={current}
            disabled={!duration}
            onChange={(e) => seek(Number(e.target.value))}
            style={{ backgroundSize: (duration ? (100 * current) / duration : 0) + "% 4px" }}
          />
          <div className="movie-row">
            <button onClick={togglePlay} aria-label={playLabel} title={playLabel}>
              {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
            </button>
            <button
              onClick={mute}
              aria-label={volume ? "Выключить звук" : "Включить звук"}
              title={volume ? "Выключить звук" : "Включить звук"}
            >
              {volume ? <Volume2 /> : <VolumeX />}
            </button>
            <input
              type="range"
              className="movie-volume"
              aria-label="Громкость"
              min="0"
              max="1"
              step="0.01"
              value={volume}
              onChange={(e) => changeVolume(Number(e.target.value))}
              style={{ backgroundSize: volume * 100 + "% 4px" }}
            />
            <span className="movie-time">
              {clock(current)} <span>/ {duration ? clock(duration) : clip.duration}</span>
            </span>
            <span className="grow" />
            {trackUrl && (
              <button
                title="Субтитры"
                aria-label="Субтитры"
                aria-pressed={showCaptions}
                onClick={switchCaptions}
              >
                <Captions />
              </button>
            )}
            <button
              ref={gear}
              title="Настройки видео"
              aria-label="Настройки видео"
              aria-expanded={settings}
              onClick={() => setSettings(!settings)}
            >
              <Settings />
            </button>
            {minimize && !mini && !fullscreen && (
              <button title="Мини-плеер" aria-label="Мини-плеер" onClick={minimize}>
                <Minimize2 />
              </button>
            )}
            {document.pictureInPictureEnabled && (
              <button
                className="movie-pip"
                title="Картинка в картинке"
                aria-label="Картинка в картинке"
                onClick={async () => {
                  try {
                    if (document.pictureInPictureElement) await document.exitPictureInPicture();
                    else await ref.current?.requestPictureInPicture();
                  } catch {
                    setError("Режим «Картинка в картинке» недоступен");
                  }
                }}
              >
                <PictureInPicture2 />
              </button>
            )}
            <button
              title={screenLabel}
              aria-label={screenLabel}
              onClick={() => void toggleScreen()}
            >
              {fullscreen ? <Minimize /> : <Maximize />}
            </button>
          </div>
        </div>
        {settings && (
          <div ref={popup} className="movie-popup">
            <div>
              <strong>Настройки видео</strong>
              <button onClick={() => setSettings(false)} aria-label="Закрыть настройки">
                <X />
              </button>
            </div>
            <label>
              <Monitor />
              Качество
              {clip.qualityAvailable ? (
                <select
                  value={quality}
                  onChange={(e) => {
                    const video = ref.current!;
                    resume.current = video.currentTime;
                    resumePlay.current = !video.paused;
                    setQuality(e.target.value);
                  }}
                >
                  <option value="original">Оригинал</option>
                  <option value="480">До 480p</option>
                </select>
              ) : (
                <span className="original-only">Оригинал</span>
              )}
            </label>
            <label>
              <Gauge />
              Скорость
              <select
                value={speed}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  ref.current!.playbackRate = next;
                  setSpeed(next);
                }}
              >
                {playbackRates.map((rate) => (
                  <option key={rate} value={rate}>
                    {rate}×
                  </option>
                ))}
              </select>
            </label>
            {canTranslate && (
              <label>
                <Languages />
                Язык субтитров
                <select
                  value={lang}
                  onChange={(e) => {
                    setLang(e.target.value);
                    setSubtitles(true);
                  }}
                >
                  <option value="ru">Русский</option>
                  <option value="en">English</option>
                </select>
              </label>
            )}
            {trackUrl && (
              <button className="movie-cc" aria-pressed={showCaptions} onClick={switchCaptions}>
                <Captions />
                Субтитры {showCaptions ? <Check /> : "Выкл."}
              </button>
            )}
            {!trackUrl && status && (
              <div role="status">
                {status}
                {retryCaptions && (
                  <button
                    aria-label="Повторить распознавание"
                    onClick={() => setAttempt((n) => n + 1)}
                  >
                    <RotateCcw />
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
      {!mini && children}
      {!mini && !!clip.chapters?.length && (
        <details className="movie-extra">
          <summary>
            <ListVideo size={18} />
            Главы видео <small>{clip.chapters.length}</small>
            <ChevronDown size={17} />
          </summary>
          <div className="chapter-links">
            {clip.chapters.map((c) => (
              <button key={c.time} onClick={() => jumpTo(c.time)}>
                <time>{clock(c.time)}</time>
                {c.title}
              </button>
            ))}
          </div>
        </details>
      )}
      {!mini && transcript && (
        <details className="movie-extra" open={children ? undefined : true}>
          <summary>
            <TextQuote size={18} />
            Расшифровка <small>{lang === "ru" ? "RU" : "EN"}</small>
            <ChevronDown size={17} />
          </summary>
          <Transcript vtt={transcript} current={current} seek={jumpTo} />
          <div className="movie-files">
            <Download size={15} />
            <a href={trackUrl} download={file + ".vtt"}>
              Скачать WebVTT
            </a>
            <button onClick={() => downloadSrt(transcript, file)}>Скачать SRT</button>
          </div>
        </details>
      )}
      {!children && !trackUrl && status && (
        <p role="status">
          {status}{" "}
          {retryCaptions && <button onClick={() => setAttempt((n) => n + 1)}>Повторить</button>}
        </p>
      )}
    </>
  );
}
