import { useEffect, useRef, useState } from "react";
import LivePlayer from "./LivePlayer";
import ObsSettings from "./ObsSettings";
import { Link2, MessageSquare, Send } from "lucide-react";
import { useStreams, viewerLabel } from "./LiveRecommendations";

type Account = { id: string; name: string };
type Entry = { id: number; name: string; message: string };
export default function Live({ user, accounts }: { user: string; accounts: Account[] }) {
  const [selected, setChannel] = useState(
    () => new URLSearchParams(location.search).get("live") || (user === "guest" ? "" : user),
  );
  const channel = selected ? accounts.find((a) => a.id === selected)?.id : accounts[0]?.id;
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
        if (r.ok) {
          const rows = await r.json();
          if (active) setItems(rows);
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
  if (!accounts.length && user === "guest") {
    return (
      <section className="empty">
        <h2>Каналов пока нет</h2>
        <p>Создайте аккаунт, чтобы открыть свой канал и подключить OBS.</p>
        <a className="inline-block font-semibold underline" href="?register&next=live">
          Создать аккаунт
        </a>
      </section>
    );
  }
  return (
    <section className="live-room">
      <div className="live-main">
        <div className="live-tools">
          <label>
            Канал{" "}
            <select
              value={channel || ""}
              onChange={(e) => {
                setChannel(e.target.value);
                window.history.replaceState(null, "", "?live=" + encodeURIComponent(e.target.value));
              }}
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          {channel && (
            <a className="flex items-center gap-2" href={"?live=" + encodeURIComponent(channel)}>
              <Link2 size={16} />
              Ссылка для зрителей
            </a>
          )}
        </div>
        {channel ? (
          <LivePlayer key={channel} channel={channel} />
        ) : (
          <p className="empty">{selected ? "Канал не найден" : "Эфир пока не начался"}</p>
        )}
        {user !== "guest" && user === channel && <ObsSettings key={user} user={user} />}
      </div>
      {channel && (
        <aside className="live-discussion">
          <div className="discussion-heading">
            <MessageSquare size={18} />
            <strong>Чат</strong>
            {stream && <small className="ml-auto">{viewerLabel(stream.viewers)}</small>}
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
            {!items.length && <span>Сообщений пока нет</span>}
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
        </aside>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
