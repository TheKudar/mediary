import { useEffect, useRef, useState } from "react";
import {
  Bell,
  BellRing,
  CheckCheck,
  CircleCheck,
  MessageCircle,
  Radio,
  Settings,
  ThumbsUp,
  UserPlus,
  Video,
  X,
} from "lucide-react";
import type { Model } from "./libraryTypes";
import type { Notice, Notifications } from "./useNotifications";

const icons = {
  legacy: Bell,
  comment: MessageCircle,
  live: Radio,
  video: Video,
  ready: CircleCheck,
  follow: UserPlus,
  like: ThumbsUp,
};
const relative = new Intl.RelativeTimeFormat("ru", { numeric: "auto" });

function timeLabel(value: string) {
  const date = new Date(value);
  const minutes = Math.floor((Date.now() - date.getTime()) / 60000);
  if (minutes < 1) return "Только что";
  const today = new Date();
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const days = (day(today) - day(date)) / 86400000;
  if (days === 1) return "Вчера";
  if (days > 1)
    return date.toLocaleDateString("ru", {
      day: "numeric",
      month: "short",
      year: today.getFullYear() === date.getFullYear() ? undefined : "numeric",
    });
  return minutes < 60
    ? relative.format(-minutes, "minute")
    : relative.format(-Math.floor(minutes / 60), "hour");
}

function NoticeRow({
  item,
  model,
  read,
}: {
  item: Notice;
  model: Model;
  read: Notifications["read"];
}) {
  const actor = model.accounts.find((a) => a.id === item.actor);
  const avatar = item.actor && model.branding[item.actor]?.avatar;
  const clip = item.video && model.clips.find((c) => c.id === item.video);
  const Icon = icons[item.kind] ?? Bell;
  const href = item.video
    ? "?video=" + item.video
    : item.actor
      ? (item.kind === "live" ? "?live=" : "?channel=") + item.actor
      : undefined;
  return (
    <a
      href={href}
      role={href ? undefined : "button"}
      tabIndex={0}
      onKeyDown={(e) => {
        if (!href && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          void read(item.id);
        }
      }}
      onClick={() => {
        if (!item.seen) void read(item.id);
      }}
      className={"notice-row" + (item.seen ? "" : " unseen")}
    >
      <span className="notice-person" aria-hidden="true">
        {avatar ? (
          <img src={avatar} alt="" />
        ) : actor ? (
          actor.name[0].toUpperCase()
        ) : (
          <Bell size={18} />
        )}
        <i className={"notice-kind kind-" + item.kind}>
          <Icon size={12} strokeWidth={2.5} />
        </i>
      </span>
      <span className="min-w-0 flex-1">
        <span className="notice-copy">{item.message}</span>
        {clip && (
          <span className="mt-0.5 block truncate text-xs text-[var(--muted)]">{clip.title}</span>
        )}
        {item.kind === "live" && actor?.stream && (
          <span className="block truncate text-xs text-[var(--muted)]">{actor.stream.title}</span>
        )}
        <time dateTime={item.created} title={new Date(item.created).toLocaleString("ru")}>
          {timeLabel(item.created)}
        </time>
      </span>
      {clip && clip.image && (
        <img className="notice-cover" src={clip.image} alt="" loading="lazy" />
      )}
      {!item.seen && <span className="notice-dot" aria-label="Не прочитано" />}
    </a>
  );
}

export function NotificationBell({
  feed,
  model,
  open,
  setOpen,
  settings,
}: {
  feed: Notifications;
  model: Model;
  open: boolean;
  setOpen: (open: boolean) => void;
  settings: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [onlyNew, setOnlyNew] = useState(false);
  const [, tick] = useState(0);
  const { inbox, error, read, refresh, popup, dismiss } = feed;
  const count = inbox?.unread ?? 0;
  const items = inbox?.items.filter((n) => !onlyNew || !n.seen);
  useEffect(() => {
    if (!open) return;
    void refresh();
    function outside(e: Event) {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    }
    const timer = setInterval(() => tick((x) => x + 1), 30000);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      clearInterval(timer);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open, refresh, setOpen]);
  return (
    <div className="relative" ref={box}>
      <button
        ref={button}
        aria-label="Уведомления"
        aria-expanded={open}
        aria-description={count + " непрочитанных"}
        className="action-glyph relative"
        onClick={() => {
          dismiss();
          setOpen(!open);
        }}
      >
        <Bell size={19} />
        {count > 0 && <span className="notice-counter">{count > 99 ? "99+" : count}</span>}
      </button>
      {open && (
        <section className="notice-panel" aria-label="Уведомления">
          <div className="flex items-center justify-between px-4 pt-3 pb-2">
            <h2 className="text-lg font-extrabold tracking-tight">Уведомления</h2>
            <button
              className="action-glyph"
              title="Настройки уведомлений"
              aria-label="Настройки уведомлений"
              onClick={settings}
            >
              <Settings size={17} />
            </button>
          </div>
          <div className="notice-filters">
            <button aria-pressed={!onlyNew} onClick={() => setOnlyNew(false)}>
              Все
            </button>
            <button aria-pressed={onlyNew} onClick={() => setOnlyNew(true)}>
              Новые{count > 0 && " · " + count}
            </button>
            <button className="notice-read" disabled={!count} onClick={() => void read()}>
              <CheckCheck size={15} />
              Прочитать все
            </button>
          </div>
          {error && (
            <p className="p-3 text-sm" role="alert">
              {error} <button onClick={() => void refresh()}>Обновить</button>
            </p>
          )}
          <div className="min-h-0 overflow-y-auto overscroll-contain">
            {items?.map((item) => (
              <NoticeRow key={item.id} item={item} model={model} read={read} />
            ))}
            {!items?.length && !error && (
              <div className="notice-empty">
                <BellRing size={24} />
                <strong>
                  {!inbox ? "Загружаем…" : onlyNew ? "Всё прочитано" : "Пока нет уведомлений"}
                </strong>
                {inbox && !onlyNew && (
                  <p>Здесь появятся новости подписок и реакции на ваши видео.</p>
                )}
              </div>
            )}
          </div>
        </section>
      )}
      {popup && !open && (
        <div role="status" className="notice-popup">
          <NoticeRow item={popup} model={model} read={read} />
          <button aria-label="Закрыть уведомление" className="action-glyph" onClick={dismiss}>
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
