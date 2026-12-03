import { useEffect, useState } from "react";
type Account = { id: string; name: string };
type Entry = { id: number; name: string; message: string };
export default function Live({ user, accounts }: { user: string; accounts: Account[] }) {
  const [channel, setChannel] = useState("");
  const [key, setKey] = useState(""),
    [items, setItems] = useState<Entry[]>([]),
    [error, setError] = useState("");
  const [activeIds, setActiveIds] = useState<string[]>([]);
  const [status, setStatus] = useState("Проверяем доступные эфиры…");
  const ids = JSON.stringify(accounts.map(a => a.id));
  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      const list: string[] = JSON.parse(ids);
      const available: string[] = [];
      let unknown = false;
      for (let offset = 0; offset < list.length && alive; offset += 3) {
        await Promise.all(list.slice(offset, offset + 3).map(async id => {
          try {
            const r = await fetch("/stream/" + encodeURIComponent(id) + "/index.m3u8", {
              signal: AbortSignal.any([controller.signal, AbortSignal.timeout(4500)]), cache: "no-store"
            });
            if (r.ok && (await r.text()).trimStart().startsWith("#EXTM3U")) available.push(id);
            else if (r.status !== 404) unknown = true;
          } catch { unknown = true; }
        }));
      }
      if (alive) {
        setActiveIds(available);
        setStatus(unknown ? "Статус части каналов недоступен" : "Сейчас нет активных эфиров");
        timer = setTimeout(refresh, 45000);
      }
    }
    void refresh();
    return () => { alive = false; controller.abort(); clearTimeout(timer); };
  }, [ids]);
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
  return (
    <section>
      <h1>Прямые эфиры</h1><h2>Сейчас в эфире</h2>
      {activeIds.length ? <div className="tools">{activeIds.map(id => <button key={id} onClick={() => setChannel(id)}>{accounts.find(a => a.id === id)?.name || id}</button>)}</div> : <p role="status">{status}</p>}
      {user !== "guest" && (
        <details>
          <summary>Начать эфир</summary>
          <p>Сервер RTMP для OBS · rtmp://{location.hostname}:1935</p>
          <button
            onClick={async () => {
              const r = await fetch("/api/live/key");
              if (r.ok) setKey(await r.text());
            }}
          >
            Показать ключ трансляции
          </button>
          {key && (
            <code>
              {user}?key={key}
            </code>
          )}
        </details>
      )}
      <label>
        Канал{" "}
        <select value={channel || ""} onChange={(e) => setChannel(e.target.value)}>
          <option value="">Выбрать канал</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </label>
      {channel && (
        <div className="live-layout">
          <iframe
            title="Прямой эфир"
            className="studio-player"
            src={"/stream/" + channel + "/"}
            allowFullScreen
          />
          <div className="live-chat"><h2>Чат</h2>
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
          </div>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
