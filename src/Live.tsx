import { useEffect, useState } from "react";
import LivePlayer from "./LivePlayer";
import ObsSettings from "./ObsSettings";

type Account = { id: string; name: string };
type Entry = { id: number; name: string; message: string };
export default function Live({ user, accounts }: { user: string; accounts: Account[] }) {
  const [selected, setChannel] = useState(
    () => new URLSearchParams(location.search).get("live") || (user === "guest" ? "" : user),
  );
  const channel = selected ? accounts.find((a) => a.id === selected)?.id : accounts[0]?.id;
  const [items, setItems] = useState<Entry[]>([]),
    [error, setError] = useState("");
  useEffect(() => {
    if (!channel) return;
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
    <section>
      {user !== "guest" && user === channel && <ObsSettings key={user} user={user} />}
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
        <>
          <a className="inline-block mt-3 underline" href={"?live=" + encodeURIComponent(channel)}>
            Ссылка для зрителей
          </a>
          <LivePlayer key={channel} channel={channel} />
          <h2>Чат</h2>
          {items.map((x) => (
            <p key={x.id}>
              <b>{x.name}</b> {x.message}
            </p>
          ))}
          {user !== "guest" && (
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
                  form.reset();
                } catch {
                  setError("Сообщение не отправлено");
                }
              }}
            >
              <input name="message" maxLength={2000} required />
              <button>Отправить</button>
            </form>
          )}
        </>
      )}
      {!channel && <p className="empty">{selected ? "Канал не найден" : "Эфир пока не начался"}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
