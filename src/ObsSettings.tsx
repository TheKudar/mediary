import { ChevronDown, Copy, Eye, EyeOff, Radio, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";

async function copyText(value: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }
  // LAN previews can use HTTP, where the Clipboard API is unavailable.
  const field = document.createElement("textarea");
  field.value = value;
  field.style.position = "fixed";
  field.style.opacity = "0";
  const previous = document.activeElement;
  document.body.append(field);
  try {
    field.select();
    if (!document.execCommand("copy")) throw Error();
  } finally {
    field.remove();
    if (previous instanceof HTMLElement) previous.focus();
  }
}

export default function ObsSettings({ user }: { user: string }) {
  const server =
    import.meta.env.VITE_RTMP_URL ||
    `rtmp://${location.hostname}:${import.meta.env.VITE_RTMP_PORT || "1936"}`;
  const [key, setKey] = useState("");
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);
  async function loadKey(method: "GET" | "POST", signal?: AbortSignal) {
    setBusy(true);
    setNotice("");
    setShown(false);
    try {
      const response = await fetch("/api/live/key", { method, cache: "no-store", signal });
      if (!response.ok) throw Error();
      const value = await response.text();
      if (signal?.aborted) return;
      setKey(user + "?key=" + value);
      if (method === "POST") setNotice("Ключ заменён. Вставьте новый ключ в OBS.");
    } catch {
      if (!signal?.aborted) {
        setKey("");
        setNotice("Не удалось получить ключ. Проверьте соединение и повторите запрос.");
      }
    } finally {
      if (!signal?.aborted) setBusy(false);
    }
  }
  useEffect(() => {
    const controller = new AbortController();
    void loadKey("GET", controller.signal);
    return () => controller.abort();
  }, [user, reload]);

  async function copy(value: string, message: string) {
    try {
      await copyText(value);
      setNotice(message);
    } catch {
      setNotice("Браузер заблокировал копирование. Выделите значение в поле и скопируйте вручную.");
    }
  }
  return (
    <details
      className="live-panel obs-card"
      open
      onToggle={(e) => {
        if (!e.currentTarget.open) setShown(false);
      }}
    >
      <summary className="live-heading">
        <Radio size={18} />
        <span>Подключить OBS</span>
        <ChevronDown size={17} className="ml-auto" />
      </summary>
      <div className="obs-body">
        <div className="obs-field">
          <label htmlFor="obs-server">URL сервера</label>
          <button
            aria-label="Скопировать URL сервера"
            onClick={() => copy(server, "URL сервера скопирован")}
          >
            <Copy size={14} />
            Скопировать
          </button>
          <input id="obs-server" readOnly value={server} />
        </div>
        <div className="obs-field">
          <label htmlFor="obs-key">Ключ трансляции</label>
          <button
            disabled={!key || busy}
            aria-label="Скопировать ключ трансляции"
            onClick={() => copy(key, "Ключ скопирован")}
          >
            <Copy size={14} />
            Скопировать
          </button>
          <div className="relative col-span-full">
            <input
              id="obs-key"
              readOnly
              type={shown ? "text" : "password"}
              value={key}
              autoComplete="off"
            />
            <button
              className="obs-reveal"
              disabled={!key || busy}
              onClick={() => setShown((v) => !v)}
              title={shown ? "Скрыть" : "Показать"}
              aria-label={shown ? "Скрыть ключ" : "Показать ключ"}
            >
              {shown ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </div>
        {notice && <span role="status">{notice}</span>}
        <p>
          В OBS открой <strong>Настройки → Трансляция</strong>, выбери пользовательский сервис,
          вставь URL сервера и ключ, затем нажми <strong>«Запустить трансляцию»</strong>.
        </p>
        {key ? (
          <button
            className="obs-reset"
            disabled={busy}
            onClick={() => {
              if (
                window.confirm("Заменить ключ? Текущий эфир завершится, старый ключ будет отозван.")
              )
                void loadKey("POST");
            }}
          >
            <RefreshCw size={15} />
            Заменить ключ
          </button>
        ) : (
          !busy && (
            <button className="obs-reset" onClick={() => setReload((n) => n + 1)}>
              Повторить запрос
            </button>
          )
        )}
      </div>
    </details>
  );
}
