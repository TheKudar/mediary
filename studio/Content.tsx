import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowDownUp, ChartNoAxesColumn, Film, Search, Upload, X } from "lucide-react";
import { Metadata } from "../src/StudioFields";
import type { Account, Clip } from "../src/libraryTypes";
import { imageCover, inspectVideo, parseChapters } from "../src/videoDetails";
import { Empty, Thumbnail } from "./Analytics";
import { count, emptyTotals, formatDay, rate, watchTime, type Report } from "./data";

const privacyOptions = ["Приватное", "По приглашению", "Публичное"] as const;
const accept = "video/mp4,video/webm,video/ogg,video/quicktime,video/x-matroska";

export function Content({
  clips,
  report,
  demo,
  edit,
  analyze,
}: {
  clips: Clip[];
  report?: Report;
  demo: boolean;
  edit: (clip: Clip) => void;
  analyze: (id: number) => void;
}) {
  const [query, setQuery] = useState("");
  const [visibility, setVisibility] = useState("");
  const [sort, setSort] = useState("recent");
  const stats = new Map(report?.videos.map((row) => [row.id, row]));
  const videos = clips
    .filter(
      (clip) =>
        (!visibility || clip.privacy === visibility) &&
        `${clip.title} ${clip.category}`
          .toLocaleLowerCase("ru")
          .includes(query.trim().toLocaleLowerCase("ru")),
    )
    .map((clip) => ({ clip, row: stats.get(clip.id) }))
    .sort((a, b) =>
      sort === "recent"
        ? b.clip.id - a.clip.id
        : (b.row?.[sort as "views" | "seconds" | "comments"] ?? 0) -
          (a.row?.[sort as "views" | "seconds" | "comments"] ?? 0),
    );
  return (
    <section className="panel content-panel">
      <div className="panel-heading">
        <div>
          <h2>
            Библиотека видео <small className="counter">{count(clips.length)}</small>
          </h2>
          <p className="subtitle">Показатели за выбранный период</p>
        </div>
      </div>
      <div className="table-filters">
        <label className="search-field">
          <Search size={16} />
          <input
            type="search"
            aria-label="Поиск по видео"
            placeholder="Найти видео"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <select
          aria-label="Видимость"
          value={visibility}
          onChange={(event) => setVisibility(event.target.value)}
        >
          <option value="">Любая видимость</option>
          {privacyOptions.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
        <label className="sort-field">
          <ArrowDownUp size={15} />
          <select
            aria-label="Сортировка"
            value={sort}
            onChange={(event) => setSort(event.target.value)}
          >
            <option value="recent">Сначала новые</option>
            <option value="views">По просмотрам</option>
            <option value="seconds">По времени просмотра</option>
            <option value="comments">По комментариям</option>
          </select>
        </label>
      </div>
      {videos.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Видео</th>
                <th>Видимость</th>
                <th>Просмотры</th>
                <th>Зрители</th>
                <th>Время</th>
                <th>Досмотр ≥90%</th>
                <th>Комментарии</th>
                <th>
                  <span className="sr-only">Аналитика по видео</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {videos.map(({ clip, row }) => {
                const stats = row ?? emptyTotals;
                return (
                  <tr key={clip.id}>
                    <td>
                      <button
                        className="video-title"
                        onClick={() => (demo ? analyze(clip.id) : edit(clip))}
                      >
                        <Thumbnail clip={clip} />
                        <span>
                          <strong>{clip.title}</strong>
                          <small>
                            {row ? formatDay(row.published) + " · " : ""}
                            {clip.category}
                          </small>
                        </span>
                      </button>
                    </td>
                    <td>
                      <span className="privacy" data-public={clip.privacy === "Публичное"}>
                        {clip.privacy}
                      </span>
                    </td>
                    <td data-label="Просмотры">{row ? count(stats.views) : "—"}</td>
                    <td data-label="Зрители">{row ? count(stats.viewers) : "—"}</td>
                    <td data-label="Время">{stats.measured ? watchTime(stats.seconds) : "—"}</td>
                    <td data-label="Досмотр ≥90%">{rate(stats.completed, stats.measured)}</td>
                    <td data-label="Комментарии">{row ? count(row.comments) : "—"}</td>
                    <td>
                      <button
                        className="icon-button"
                        aria-label={`Аналитика: ${clip.title}`}
                        title="Аналитика по видео"
                        onClick={() => analyze(clip.id)}
                      >
                        <ChartNoAxesColumn size={17} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty
          icon={Film}
          text={clips.length ? "Видео по этому запросу не найдено" : "Загрузите своё первое видео"}
        />
      )}
    </section>
  );
}

export function VideoEditor({
  clip,
  accounts,
  user,
  close,
  saved,
}: {
  clip: Clip | null;
  accounts: Account[];
  user: string;
  close: () => void;
  saved: () => void;
}) {
  const [file, setFile] = useState<File>();
  const [seconds, setSeconds] = useState(clip?.seconds ?? 0);
  const [frame, setFrame] = useState(clip?.image ?? "");
  const [cover, setCover] = useState("");
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState("");
  const [privacy, setPrivacy] = useState(clip?.privacy ?? "Приватное");
  const pending = useRef<{ file: File; id: Promise<number> } | undefined>(undefined);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => {
    if (!file) return;
    let active = true;
    setSeconds(0);
    setFrame("");
    setReading(true);
    const url = URL.createObjectURL(file);
    void inspectVideo(url)
      .then((video) => {
        if (!active) return;
        if (
          Math.max(video.width, video.height) > 4096 ||
          Math.min(video.width, video.height) > 2160
        ) {
          setReading(false);
          setFile(undefined);
          setIssue("Максимальное разрешение видео — 4K.");
          return;
        }
        setSeconds(video.seconds);
        setFrame(video.image);
      })
      .catch(() => {
        if (active) setIssue("Браузер не смог открыть видео. Попробуйте выбрать MP4.");
      })
      .finally(() => {
        if (active) setReading(false);
      });
    return () => {
      active = false;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  function assetId() {
    if (clip) return Promise.resolve(clip.id);
    if (!file) return Promise.reject(new Error("Выберите видео."));
    if (pending.current?.file === file) return pending.current.id;
    const body = new FormData();
    body.append("file", file);
    const id = fetch("/api/media", { method: "POST", body })
      .then(async (response) => {
        if (!response.ok) throw new Error("Не удалось загрузить видео.");
        return Number((await response.json()).id);
      })
      .catch((error: unknown) => {
        if (pending.current?.file === file) pending.current = undefined;
        throw error;
      });
    pending.current = { file, id };
    return id;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!clip && (!file || !seconds)) {
      setIssue("Выберите видео и дождитесь чтения файла.");
      return;
    }
    const fields = new FormData(event.currentTarget);
    const read = (key: string) => String(fields.get(key) ?? "").trim();
    const list = (key: string) =>
      read(key)
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    setBusy(true);
    setIssue("");
    try {
      const chapters = parseChapters(read("chapters"), seconds);
      if (!read("title") || !read("category")) throw new Error("Укажите название и категорию.");
      const id = await assetId();
      const response = await fetch(`/api/studio/clips/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: read("title"),
          category: read("category"),
          description: read("description"),
          tags: list("tags"),
          topics: list("topics"),
          chapters,
          privacy,
          invites: privacy === "По приглашению" ? fields.getAll("invites").map(String) : [],
          image: cover || frame,
          coverMode: cover ? "custom" : (clip?.coverMode ?? "auto"),
          ...(clip
            ? {}
            : {
                seconds,
                date: "Сегодня",
                duration: `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`,
              }),
        }),
      });
      if (!response.ok)
        throw new Error("Не удалось сохранить видео. Проверьте подключение и повторите.");
      saved();
    } catch (error) {
      setIssue(error instanceof Error ? error.message : "Не удалось сохранить видео.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      className="editor-dialog"
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}
    >
      <form onSubmit={submit}>
        <div className="dialog-heading">
          <div>
            <h2>{clip ? "Редактирование видео" : "Загрузить видео"}</h2>
            <p className="subtitle">Настройте описание, обложку и доступ</p>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={close}
            disabled={busy}
            aria-label="Закрыть"
          >
            <X size={20} />
          </button>
        </div>
        {!clip && (
          <label className="upload-field">
            <Upload size={19} />
            <span>{file?.name ?? "Выберите видеофайл"}</span>
            <input
              type="file"
              accept={accept}
              disabled={busy}
              onChange={(event) => {
                setIssue("");
                setFile(event.target.files?.[0]);
              }}
            />
          </label>
        )}
        {reading && (
          <p className="subtitle" role="status">
            Читаем видео…
          </p>
        )}
        {(frame || cover) && (
          <img className="editor-cover" src={cover || frame} alt="Обложка видео" />
        )}
        <label className="cover-picker">
          Своя обложка{" "}
          <input
            type="file"
            accept="image/*"
            disabled={busy}
            onChange={(event) => {
              const image = event.target.files?.[0];
              if (image)
                void imageCover(image)
                  .then(setCover)
                  .catch(() => setIssue("Не удалось прочитать изображение."));
            }}
          />
        </label>
        <Metadata
          assetId={clip || (file && seconds) ? assetId : undefined}
          title={clip?.title}
          description={clip?.description}
          category={clip?.category}
          tags={clip?.tags}
          topics={clip?.topics}
          chapters={clip?.chapters}
        />
        <label>
          Видимость
          <select
            value={privacy}
            onChange={(event) => setPrivacy(event.target.value as typeof privacy)}
          >
            {privacyOptions.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        </label>
        {privacy === "По приглашению" && (
          <fieldset>
            <legend>Доступ для пользователей</legend>
            <div className="invite-list">
              {accounts
                .filter((account) => account.id !== user)
                .map((account) => (
                  <label key={account.id}>
                    <input
                      type="checkbox"
                      name="invites"
                      value={account.id}
                      defaultChecked={clip?.invites.includes(account.id)}
                    />{" "}
                    {account.name}
                  </label>
                ))}
            </div>
          </fieldset>
        )}
        {issue && (
          <p role="alert" className="error">
            {issue}
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" onClick={close} disabled={busy}>
            Отмена
          </button>
          <button type="submit" className="primary" disabled={busy || reading}>
            {busy ? "Сохраняем…" : "Сохранить видео"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
