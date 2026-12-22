import { useEffect, useRef, useState } from "react";
import LivePlayer from "./LivePlayer";
import ObsSettings from "./ObsSettings";
import StreamEditor, { type StreamDetails } from "./StreamEditor";
import {
  Eye,
  Link2,
  MessageSquare,
  MonitorPlay,
  PanelRightClose,
  Send,
} from "lucide-react";
import LiveRecommendations, { useStreams, viewerLabel } from "./LiveRecommendations";
import type { Account, Model } from "./libraryTypes";

type Entry = { id: number; name: string; message: string };

export function LiveDetails({
  channel,
  title,
  category,
}: {
  channel: string;
  title?: string;
  category?: string;
}) {
  const { active, failed } = useStreams();
  const stream = failed ? undefined : active?.find((item) => item.channel === channel);
  if (!title && !stream) return null;
  return (
    <div className="stream-caption">
      {title && <strong>{title}</strong>}
      {category && <span>{category}</span>}
      {stream && (
        <p className="live-viewers">
          <Eye size={16} aria-hidden="true" />
          {viewerLabel(stream.viewers)}
        </p>
      )}
    </div>
  );
}

export default function Live({
  user,
  accounts,
  branding,
  selected,
  categories,
  saveStream,
}: {
  user: string;
  accounts: Account[];
  branding: Model["branding"];
  selected: string;
  categories: string[];
  saveStream: (details: StreamDetails) => void;
}) {
  const account = accounts.find((a) => a.id === selected);
  const channel = account?.id;
  const mine = channel === user && user !== "guest";
  const brand = channel ? branding[channel] : undefined;
  return (
    <section className="live-page">
      <header className="live-toolbar">
        <h1>{selected ? "Прямая трансляция" : "Прямые эфиры"}</h1>
        {mine && channel && (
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
      ) : !selected ? (
        <div className="studio-grid">
          <LiveRecommendations accounts={accounts} standalone />
        </div>
      ) : !account || !channel ? (
        <p className="empty">Канал не найден</p>
      ) : (
        <div className={mine ? "live-room is-author" : "live-room"} key={channel}>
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
              <LivePlayer channel={channel} muted={mine} />
            </div>
            <LiveDetails
              channel={channel}
              title={account.stream?.title || (mine ? "Эфир канала " + account.name : undefined)}
              category={account.stream?.category || (mine ? "Категория не выбрана" : undefined)}
            />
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
