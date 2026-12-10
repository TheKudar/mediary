import { useEffect, useRef, useState, type ReactNode } from "react";
import { Upload, MoreHorizontal, X, Plus } from "lucide-react";
import type { Chapter } from "./videoDetails";

export function DropZone({
  accept,
  onFile,
  label,
  detail,
  button,
}: {
  accept: string;
  onFile: (f: File) => void;
  label: string;
  detail: string;
  button: string;
}) {
  const picker = useRef<HTMLInputElement>(null),
    [over, setOver] = useState(false);
  return (
    <div
      className="drop-zone"
      data-over={over}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files[0];
        if (f) onFile(f);
      }}
    >
      <Upload size={22} />
      <div>
        <strong>{label}</strong>
        <small>{detail}</small>
      </div>
      <button type="button" onClick={() => picker.current?.click()}>
        {button}
      </button>
      <input
        hidden
        ref={picker}
        type="file"
        accept={accept}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}

export function Metadata({
  assetId, description = "", topics = [],
  title = "",
  tags = [],
  category = "",
  chapters = [],
}: {
  assetId?: () => Promise<number>;
  description?: string;
  topics?: string[];
  title?: string;
  tags?: string[];
  category?: string;
  chapters?: Chapter[];
}) {
  const [name, setName] = useState(title),
    [chips, setChips] = useState(tags),
    [draft, setDraft] = useState("");
  const [rows, setRows] = useState(
    chapters.map((c) => ({
      id: crypto.randomUUID(),
      time:
        String(Math.floor(c.time / 60)).padStart(2, "0") +
        ":" +
        String(c.time % 60).padStart(2, "0"),
      name: c.title,
    })),
  );
  const [summary, setSummary] = useState(description);
  const [subjects, setSubjects] = useState(topics.join(", "));
  const [status, setStatus] = useState("");
  const [proposal, setProposal] = useState<{description:string; topics:string[]; tags:string[]}>();
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  async function suggest() {
    if (!assetId || controller.current) return;
    const request = new AbortController();
    controller.current = request;
    try {
      setStatus("Подготавливаем видео…");
      const id = await assetId();
      for (let i = 0; i < 180 && !request.signal.aborted; i++) {
        setStatus(i ? "Ожидаем расшифровку и анализ…" : "Анализируем расшифровку…");
        const response = await fetch("/api/media/" + id + "/suggestions", {method:"POST", signal:request.signal});
        if (response.status === 202) {
          await new Promise(resolve => setTimeout(resolve, 5000));
          continue;
        }
        if (response.status === 204) {setStatus("В видео не обнаружена речь."); return;}
        if (!response.ok) throw Error();
        setProposal(await response.json());
        setStatus("");
        return;
      }
      if (!request.signal.aborted) setStatus("Обработка продолжается. Попробуйте позднее.");
    } catch {
      if (!request.signal.aborted) setStatus("Анализ недоступен. Можно повторить или заполнить поля вручную.");
    } finally {controller.current = null;}
  }
  const nextFocus = useRef("");
  function add() {
    const id = crypto.randomUUID();
    nextFocus.current = id;
    setRows([...rows, { id, time: "", name: "" }]);
  }
  function commit() {
    if (draft.trim()) setChips([...new Set([...chips, draft.trim()])]);
    setDraft("");
  }
  return (
    <div className="meta-fields">
      {assetId && <button type="button" disabled={!!controller.current} onClick={suggest}>Предложить по расшифровке</button>}
      {status && <p role="status">{status}</p>}
      {proposal && <section>
        <strong>Предложение модели</strong><p>{proposal.description}</p>
        <p>Темы · {proposal.topics.join(", ")}</p><p>Теги · {proposal.tags.join(", ")}</p>
        <button type="button" onClick={() => {
          setSummary(proposal.description); setSubjects(proposal.topics.join(", "));
          setChips([...new Set([...chips, ...proposal.tags])]); setProposal(undefined);
        }}>Применить к черновику</button>
      </section>}
      <label>Описание<textarea name="description" maxLength={2000} value={summary} onChange={e => setSummary(e.target.value)} /></label>
      <label>Темы через запятую<input name="topics" value={subjects} onChange={e => setSubjects(e.target.value)} /></label>
      <label>
        <span>
          Название <small>{name.length}/100</small>
        </span>
        <input
          required
          maxLength={100}
          name="title"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Название видео"
        />
      </label>
      <label>
        Категория
        <input
          required
          name="category"
          defaultValue={category}
          placeholder="Например, путешествия"
        />
      </label>
      <div>
        <label>
          Теги
          <input
            value={draft}
            placeholder="Введите тег и нажмите Enter"
            onBlur={commit}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                commit();
              }
            }}
          />
        </label>
        <div className="chip-line">
          {chips.map((t) => (
            <button
              type="button"
              key={t}
              aria-label={"Удалить тег " + t}
              onClick={() => setChips(chips.filter((x) => x !== t))}
            >
              {t}
              <X size={12} />
            </button>
          ))}
        </div>
        <input type="hidden" name="tags" value={chips.join(",")} />
      </div>
      <fieldset>
        <legend>Главы видео</legend>
        {rows.map((r) => (
          <div className="chapter-row" key={r.id}>
            <input
              ref={(el) => {
                if (el && nextFocus.current === r.id) {
                  el.focus();
                  nextFocus.current = "";
                }
              }}
              aria-label="Начало главы"
              placeholder="00:00"
              inputMode="numeric"
              value={r.time}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "").slice(0, 7);
                setRows(
                  rows.map((x) =>
                    x === r
                      ? {
                          ...x,
                          time:
                            digits.length > 2
                              ? digits.slice(0, -2) + ":" + digits.slice(-2)
                              : digits,
                        }
                      : x,
                  ),
                );
              }}
            />
            <input
              aria-label="Название главы"
              placeholder="Название главы"
              value={r.name}
              onChange={(e) =>
                setRows(rows.map((x) => (x === r ? { ...x, name: e.target.value } : x)))
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  add();
                }
              }}
            />
            <button
              type="button"
              aria-label="Удалить главу"
              onClick={() => setRows(rows.filter((x) => x !== r))}
            >
              <X size={15} />
            </button>
          </div>
        ))}
        <button type="button" onClick={add}>
          <Plus size={14} /> Добавить главу
        </button>
        <input
          type="hidden"
          name="chapters"
          value={rows
            .filter((r) => r.time || r.name.trim())
            .map((r) => r.time + " " + r.name)
            .join("\n")}
        />
      </fieldset>
    </div>
  );
}

export function CardTools({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  return (
    <details
      className="clip-menu"
      ref={ref}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false;
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && ref.current) {
          ref.current.open = false;
          ref.current.querySelector("summary")?.focus();
        }
      }}
    >
      <summary aria-label="Действия с видео">
        <MoreHorizontal size={18} />
      </summary>
      <div
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("button") && ref.current) ref.current.open = false;
        }}
      >
        {children}
      </div>
    </details>
  );
}
