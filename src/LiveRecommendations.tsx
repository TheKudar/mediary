import { createContext, useContext, useEffect, useState } from "react";
import { Eye, Play, Radio } from "lucide-react";
import type { ReactNode } from "react";
import type { Account } from "./libraryTypes";

type RankedStream = { channel: string; viewers: number; startedAt: string; elapsedMs: number | null };
type SampledStream = RankedStream & { sampledAt: number };
const StreamContext = createContext<{ active: SampledStream[] | null; failed: boolean }>({
  active: null,
  failed: false,
});

export function useStreams() {
  return useContext(StreamContext);
}
const plurals = new Intl.PluralRules("ru");
export function viewerLabel(count: number) {
  const form = plurals.select(count);
  return count + " " + (form === "one" ? "зритель" : form === "few" ? "зрителя" : "зрителей");
}

export function FeedTabs({ accounts, children }: { accounts: Account[]; children: ReactNode }) {
  const [streams, setStreams] = useState(
    () => new URLSearchParams(location.search).get("feed") === "streams",
  );
  function select(onlyStreams: boolean) {
    setStreams(onlyStreams);
    window.history.replaceState(null, "", onlyStreams ? "?feed=streams" : "?feed=all");
  }
  return (
    <>
      <div role="group" aria-label="Раздел ленты" className="category-strip mb-5 flex gap-2">
        <button className="px-4 py-2" aria-pressed={!streams} onClick={() => select(false)}>
          Все
        </button>
        <button className="px-4 py-2" aria-pressed={streams} onClick={() => select(true)}>
          Стримы
        </button>
      </div>
      <div className="studio-grid">
        <LiveRecommendations accounts={accounts} standalone={streams} />
        {!streams && children}
      </div>
    </>
  );
}

export function StreamImage({ stream }: { stream: RankedStream }) {
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(Date.now);
  useEffect(() => {
    const timer = setTimeout(() => setVersion(Date.now()), failed ? 5000 : 20000);
    return () => clearTimeout(timer);
  }, [failed, version]);
  const url =
    "/api/live/" + stream.channel + "/cover.jpg?startedAt=" + encodeURIComponent(stream.startedAt);
  return (
    <img
      src={url + "&v=" + version}
      alt=""
      loading="lazy"
      onLoad={() => setFailed(false)}
      onError={() => setFailed(true)}
      className={`relative transition duration-500 group-hover:scale-[1.035] ${failed ? "opacity-0" : ""}`}
    />
  );
}

function LiveCover({ stream, compact }: { stream: RankedStream; compact: boolean }) {
  return (
    <div className={`thumb-wrap aspect-video bg-[var(--surface-2)] ${compact ? "related-thumb" : ""}`}>
      <span className="absolute inset-0 grid place-items-center text-[var(--muted)]">
        <Radio size={compact ? 20 : 32} aria-hidden="true" />
      </span>
      <StreamImage stream={stream} />
      {!compact && (
        <>
          <span className="absolute left-2.5 top-2.5 flex items-center gap-1.5 rounded bg-red-600 px-2 py-1 text-[11px] font-semibold leading-none text-white">
            <span className="size-1.5 rounded-full bg-white" />В эфире
          </span>
          <span className="absolute bottom-1.5 right-1.5 flex items-center gap-1 rounded bg-black/80 px-1.5 py-0.5 text-[11px] font-semibold text-white">
            <Eye size={13} aria-hidden="true" />
            {viewerLabel(stream.viewers)}
          </span>
          <span className="absolute inset-0 grid place-items-center opacity-0 transition group-hover:opacity-100">
            <span className="grid size-12 place-items-center rounded-full bg-white/90 text-black">
              <Play size={18} fill="currentColor" />
            </span>
          </span>
        </>
      )}
    </div>
  );
}

function StreamCard({
  stream,
  account,
  compact,
}: {
  stream: RankedStream;
  account: Account;
  compact: boolean;
}) {
  const href = "?live=" + encodeURIComponent(stream.channel);
  const {name, stream: details} = account;
  const cover = <LiveCover stream={stream} compact={compact} />;
  if (compact)
    return (
      <a href={href} className="group flex items-center gap-3 border-t border-[var(--border)] py-2.5">
        {cover}
        <span className="min-w-0">
          <strong className="block truncate">{details?.title || name}</strong>
          {details && <small className="block truncate">{name} · {details.category}</small>}
          <small>В эфире · {viewerLabel(stream.viewers)}</small>
        </span>
      </a>
    );
  const initials = name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2);
  const start = new Date(stream.startedAt).toLocaleTimeString("ru", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return (
    <article className="group min-w-0">
      <a href={href} className="block h-full">
        {cover}
        <div className="mt-3 flex gap-2.5">
          <span
            aria-hidden="true"
            className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-[var(--surface-3)] text-[10px] font-bold"
          >
            {initials}
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-[14px] font-semibold leading-[1.35]">{details?.title || name}</h3>
            {details && <div className="mt-1 truncate text-xs text-[var(--muted)]">{name} · {details.category}</div>}
            <div className="mt-1 text-xs text-[var(--muted)]">В эфире с {start}</div>
          </div>
        </div>
      </a>
    </article>
  );
}

export function StreamProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<SampledStream[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const response = await fetch("/api/live/ranked", {
          cache: "no-store",
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
        });
        if (!response.ok) throw Error();
        const channels: RankedStream[] = await response.json();
        if (!controller.signal.aborted) {
          const sampledAt = performance.now();
          setActive(channels.map((stream) => ({ ...stream, sampledAt })));
          setFailed(false);
        }
      } catch {
        if (!controller.signal.aborted) {
          // Keep the last known streams so a failed poll doesn't unmount channel playback.
          setFailed(true);
        }
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(refresh, 4000);
      }
    }
    void refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, []);

  return <StreamContext.Provider value={{ active, failed }}>{children}</StreamContext.Provider>;
}

export default function LiveRecommendations({
  accounts,
  limit,
  standalone = false,
  compact = false,
}: {
  accounts: Account[];
  limit?: number;
  standalone?: boolean;
  compact?: boolean;
}) {
  const { active, failed } = useStreams();
  const byId = new Map(accounts.map((account) => [account.id, account]));
  const channels = active?.filter((stream) => byId.has(stream.channel)).slice(0, limit);
  if (!channels?.length)
    return standalone ? (
      <p className="empty col-span-full" role="status">
        {failed
          ? "Не удалось загрузить эфиры. Повторяем запрос…"
          : active
            ? "Сейчас нет прямых эфиров"
            : "Загружаем эфиры…"}
      </p>
    ) : null;
  return channels.map((stream) => (
    <StreamCard
      key={stream.channel + stream.startedAt}
      stream={stream}
      account={byId.get(stream.channel)!}
      compact={compact}
    />
  ));
}
