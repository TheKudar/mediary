import { useEffect, useRef, useState } from "react";
import LivePlayer from "./LivePlayer";
import ObsSettings from "./ObsSettings";
import StreamEditor, { type StreamDetails } from "./StreamEditor";
import {
  Activity,
  ChevronDown,
  Clock3,
  Eye,
  Link2,
  MessageSquare,
  MonitorPlay,
  PanelRightClose,
  Send,
  Users,
} from "lucide-react";
import { useStreams, viewerLabel } from "./LiveRecommendations";
import type { Account, Model } from "./libraryTypes";

type Entry = { id: number; name: string; message: string };

function Elapsed({ startedAt }: { startedAt?: string }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!startedAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);
  const start = Date.parse(startedAt || "");
  const duration = Number.isFinite(start) ? Math.max(0, Math.floor((now - start) / 1000)) : 0;
  return (
    <>
      {[Math.floor(duration / 3600), Math.floor(duration / 60) % 60, duration % 60]
        .map((n) => String(n).padStart(2, "0"))
        .join(":")}
    </>
  );
}

function SessionInfo({ account }: { account: Account }) {
  const { active } = useStreams();
  const stream = active?.find((item) => item.channel === account.id);
  return (
    <section className="live-panel live-session">
      <header className="live-heading">
        <Activity size={18} />
        <h2>Информация о сессии</h2>
        <span className="session-status" data-live={!!stream}>
          {stream ? "В эфире" : active ? "Офлайн" : "Нет данных"}
        </span>
      </header>
      <dl className="session-stats">
        <div>
          <dt>
            <Eye size={16} />
            Зрители
          </dt>
          <dd>{active ? (stream?.viewers ?? 0) : "—"}</dd>
        </div>
        <div>
          <dt>
            <Users size={16} />
            Подписчики
          </dt>
          <dd>{account.subscribers ?? "—"}</dd>
        </div>
        <div>
          <dt>
            <Clock3 size={16} />
            Время в эфире
          </dt>
          <dd>
            {active ? <Elapsed key={stream?.startedAt} startedAt={stream?.startedAt} /> : "—"}
          </dd>
        </div>
      </dl>
    </section>
  );
}

export default function Live({
  user,
  accounts,
  branding,
  selected,
  selectChannel,
  categories,
  saveStream,
}: {
  user: string;
  accounts: Account[];
  branding: Model["branding"];
  selected: string;
  selectChannel: (owner: string) => void;
  categories: string[];
  saveStream: (details: StreamDetails) => void;
}) {
  const account = selected ? accounts.find((a) => a.id === selected) : accounts[0];
  const channel = account?.id;
  const mine = channel === user && user !== "guest";
  const brand = channel ? branding[channel] : undefined;
  return (
    <section className="live-page">
      <header className="live-toolbar">
        <h1>Прямая трансляция</h1>
        {!!accounts.length && (
          <label className="live-picker">
            <span className="user-bubble" aria-hidden="true">
              {brand?.avatar ? (
                <img className="channel-mini" src={brand.avatar} alt="" />
              ) : (
                account?.name[0]?.toUpperCase()
              )}
            </span>
            <select
              aria-label="Канал"
              value={channel || ""}
              onChange={(e) => selectChannel(e.target.value)}
            >
              {!channel && (
                <option value="" disabled>
                  Выберите канал
                </option>
              )}
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </label>
        )}
        {channel && (
          <a
            className="live-link"
            aria-label="Ссылка для зрителей"
            title="Ссылка для зрителей"
            href={"?live=" + encodeURIComponent(channel)}
          >
            <Link2 size={17} />
            <span>Ссылка для зрителей</span>
          </a>
        )}
      </header>
      {!accounts.length ? (
        <div className="empty grid justify-items-start gap-3">
          <h2 className="text-xl font-bold">Каналов пока нет</h2>
          <p>Создайте аккаунт, чтобы открыть свой канал и подключить OBS.</p>
          <a className="green-button" href="?register&next=live">
            Создать аккаунт
          </a>
        </div>
      ) : !account || !channel ? (
        <p className="empty">Канал не найден</p>
      ) : (
        <div className={mine ? "live-room is-author" : "live-room"} key={channel}>
          {mine && <SessionInfo account={account} />}
          <section className="live-panel stream-preview">
            <header className="live-heading">
              <MonitorPlay size={18} />
              <h2>{mine ? "Предпросмотр трансляции" : account.name}</h2>
              {mine && <StreamEditor account={account} categories={categories} save={saveStream}/>}
            </header>
            <div className="stream-stage">
              {brand?.banner && (
                <img
                  className="absolute inset-0 size-full object-cover"
                  src={brand.banner}
                  alt=""
                />
              )}
              <LivePlayer channel={channel} />
            </div>
            {(mine || account.stream) && <div className="stream-caption">
              <strong>{account.stream?.title || "Эфир канала " + account.name}</strong>
              <span>{account.stream?.category || "Категория не выбрана"}</span>
            </div>}
          </section>
          {mine && <ObsSettings user={user} />}
          <LiveChat channel={channel} user={user} />
        </div>
      )}
    </section>
  );
}

export function LiveChat({
  user,
  channel,
  onClose,
}: {
  user: string;
  channel: string;
  onClose?: () => void;
}) {
  const { active: streams } = useStreams();
  const stream = streams?.find((item) => item.channel === channel);
  const [items, setItems] = useState<Entry[]>([]),
    [error, setError] = useState("");
  const messages = useRef<HTMLDivElement>(null);
  const followChat = useRef(true);
  const lastMessage = items[items.length - 1]?.id;
  useEffect(() => {
    const list = messages.current;
    if (list && followChat.current) list.scrollTop = list.scrollHeight;
  }, [lastMessage]);
  useEffect(() => {
    if (!channel) return;
    followChat.current = true;
    setError("");
    let active = true;
    const update = async () => {
      try {
        const r = await fetch("/api/live/" + channel + "/chat");
        if (!r.ok) throw Error();
        const rows = await r.json();
        if (active) {
          setItems(rows);
          setError((prev) => (prev === "Чат недоступен" ? "" : prev));
        }
      } catch {
        if (active) setError("Чат недоступен");
      }
    };
    setItems([]);
    void update();
    const timer = setInterval(update, 2500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [channel]);
  return (
    <aside className="live-discussion">
      <div className="discussion-heading">
        <MessageSquare size={18} />
        <strong>Чат</strong>
        {stream && <small className="ml-auto">{viewerLabel(stream.viewers)}</small>}
        {onClose && (
          <button
            className="action-glyph ml-auto"
            onClick={onClose}
            aria-label="Скрыть чат"
            title="Скрыть чат"
          >
            <PanelRightClose size={17} />
          </button>
        )}
      </div>
      <div
        className="messages"
        role="log"
        ref={messages}
        onScroll={(event) => {
          const list = event.currentTarget;
          followChat.current = list.scrollHeight - list.scrollTop - list.clientHeight < 48;
        }}
      >
        {!items.length && (
          <span>
            {!onClose && <MessageSquare size={30} strokeWidth={1.5} aria-hidden="true" />}
            Сообщений пока нет
          </span>
        )}
        {items.map((x) => (
          <p key={x.id}>
            <b>{x.name}</b> {x.message}
          </p>
        ))}
      </div>
      {user === "guest" ? (
        <a href={"?login&next=live&channel=" + encodeURIComponent(channel)} className="chat-login">
          Войти в чат
        </a>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const message = new FormData(form).get("message");
            try {
              const r = await fetch("/api/live/" + channel + "/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ message }),
              });
              if (!r.ok) throw Error();
              followChat.current = true;
              setError("");
              form.reset();
            } catch {
              setError("Сообщение не отправлено");
            }
          }}
        >
          <input
            name="message"
            aria-label="Сообщение"
            placeholder="Написать сообщение"
            maxLength={2000}
            required
          />
          <button className="primary" aria-label="Отправить">
            <Send size={17} />
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className="px-3 pb-3 text-sm">
          {error}
        </p>
      )}
    </aside>
  );
}
