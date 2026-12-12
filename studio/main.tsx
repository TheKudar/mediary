import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Download,
  Film,
  LayoutDashboard,
  Home,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Radio,
  RefreshCw,
  Sun,
  Upload,
  Users,
  X,
} from "lucide-react";
import type { Clip, ServerState } from "../src/libraryTypes";
import { mediaryUrl } from "../src/siteUrls";
import Analytics, { Empty } from "./Analytics";
import { Content, VideoEditor } from "./Content";
import { downloadReport, periods, type Metric, type Report } from "./data";
import { demoClips, demoReport } from "./demo";
import "./style.css";

const navigation = [
  {
    id: "overview",
    title: "Обзор",
    icon: LayoutDashboard,
    description: "Главные показатели вашего канала",
  },
  {
    id: "content",
    title: "Контент",
    icon: Film,
    description: "Управляйте роликами и следите за их результатами",
  },
  {
    id: "audience",
    title: "Аудитория",
    icon: Users,
    description: "Новые и вернувшиеся зрители вашего канала",
  },
  {
    id: "activity",
    title: "Активность",
    icon: BarChart3,
    description: "Время просмотра, досмотры и комментарии",
  },
] as const;
type Page = (typeof navigation)[number]["id"];

function currentPage(): Page {
  return navigation.find(({ id }) => "#" + id === location.hash)?.id ?? "overview";
}

function AuthDialog({
  close,
  authorized,
}: {
  close: () => void;
  authorized: (state: ServerState) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const registerUrl = new URL(mediaryUrl());
  registerUrl.searchParams.set("register", "1");
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
      });
      if (!response.ok) {
        setError(
          response.status === 401
            ? "Проверьте почту и пароль."
            : "Не удалось войти. Попробуйте ещё раз.",
        );
        return;
      }
      authorized(await response.json());
    } catch {
      setError("Сервер Mediary недоступен. Попробуйте ещё раз.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      className="auth-dialog"
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}
    >
      <form onSubmit={submit}>
        <div className="dialog-heading">
          <div>
            <h2>Вход в Studio</h2>
            <p className="subtitle">Войдите с аккаунтом Mediary</p>
          </div>
          <button
            type="button"
            className="icon-button"
            disabled={busy}
            onClick={close}
            aria-label="Закрыть"
          >
            <X size={20} />
          </button>
        </div>
        <label>
          Эл. почта
          <input type="email" name="email" required autoComplete="username" />
        </label>
        <label>
          Пароль
          <input type="password" name="password" required autoComplete="current-password" />
        </label>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button type="submit" className="primary" disabled={busy}>
          {busy ? "Входим…" : "Войти"}
        </button>
        <a className="text-link" href={registerUrl.href}>
          Создать аккаунт в Mediary <ArrowUpRight size={14} />
        </a>
      </form>
    </dialog>
  );
}

function Studio() {
  const [page, setPage] = useState(currentPage);
  const [light, setLight] = useState(() => {
    try {
      return localStorage.getItem("mediary.theme") === "light";
    } catch {
      return false;
    }
  });
  const [desktop, setDesktop] = useState(() => matchMedia("(min-width: 1024px)").matches);
  const [compact, setCompact] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const theme = light ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    document
      .querySelector("meta[name=theme-color]")
      ?.setAttribute("content", light ? "#ffffff" : "#0c0e11");
    try {
      localStorage.setItem("mediary.theme", theme);
    } catch {}
  }, [light]);

  useEffect(() => {
    if (!menu) return;
    function close(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenu(false);
        menuButton.current?.focus();
      }
    }

    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menu]);

  useEffect(() => {
    const media = matchMedia("(min-width: 1024px)");
    const reset = () => {
      setMenu(false);
      setDesktop(media.matches);
    };
    media.addEventListener("change", reset);
    return () => media.removeEventListener("change", reset);
  }, []);
  const [state, setState] = useState<ServerState>();
  const [days, setDays] = useState(28);
  const [video, setVideo] = useState(0);
  const [metric, setMetric] = useState<Metric>("views");
  const [auth, setAuth] = useState(false);
  const [editor, setEditor] = useState<{ clip: Clip | null }>();
  const [revision, setRevision] = useState(0);
  const [reportResult, setReportResult] = useState<{
    key: string;
    data?: Report;
    error?: string;
  }>();
  const [notice, setNotice] = useState("");
  const [connectionError, setConnectionError] = useState(false);

  const demo = !state || state.user === "guest";
  const author = demo
    ? "Алекс Морган"
    : (state.model.accounts.find((account) => account.id === state.user)?.name ?? "Мой канал");
  const clips = useMemo(
    () => (demo ? demoClips : state.model.clips.filter((clip) => clip.owner === state.user)),
    [demo, state],
  );
  const reportVideo = page === "content" || !clips.some((clip) => clip.id === video) ? 0 : video;
  const key = `${state?.user}:${days}:${reportVideo}`;
  const sample = useMemo(
    () => (demo ? demoReport(days, reportVideo) : undefined),
    [demo, days, reportVideo],
  );
  const report = sample ?? (reportResult?.key === key ? reportResult.data : undefined);
  const error = reportResult?.key === key ? reportResult.error : "";
  const active = navigation.find((entry) => entry.id === page)!;

  useEffect(() => {
    function onRoute() {
      if (location.hash === "#studio-main") return;
      setPage(currentPage());
      window.scrollTo(0, 0);
    }
    addEventListener("hashchange", onRoute);
    return () => removeEventListener("hashchange", onRoute);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/state", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const next = (await response.json()) as ServerState;
        if (!controller.signal.aborted) {
          setState(next);
          setConnectionError(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setConnectionError(true);
      });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    if (demo) return;
    const controller = new AbortController();
    void fetch(`/api/studio/analytics?days=${days}&video=${reportVideo}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (response.status === 401 && !controller.signal.aborted) {
          setState(undefined);
          setAuth(true);
          return;
        }
        if (!response.ok) throw new Error();
        const data = (await response.json()) as Report;
        if (!controller.signal.aborted) setReportResult({ key, data });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setReportResult({ key, error: "Не удалось получить аналитику." });
      });
    return () => controller.abort();
  }, [days, demo, key, reportVideo, revision]);

  function choose(id: number) {
    setVideo(id);
    location.hash = "overview";
    setPage("overview");
  }

  async function signOut() {
    try {
      const response = await fetch("/api/logout", { method: "POST" });
      if (!response.ok) throw new Error();
      setState(undefined);
      setReportResult(undefined);
      setVideo(0);
      setNotice("");
    } catch {
      setNotice("Не удалось выйти из аккаунта.");
    }
  }

  const avatar = !demo && state.model.branding[state.user]?.avatar;
  const initials = author
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
  const liveUrl = new URL(mediaryUrl());
  liveUrl.searchParams.set("live", "");

  return (
    <div className={compact ? "studio compact" : "studio"}>
      <a className="skip" href="#studio-main">
        К содержимому
      </a>
      <header className="topbar">
        <div className="brand-group">
          <button
            ref={menuButton}
            className="icon-button"
            aria-label="Меню"
            aria-controls="navigation"
            aria-expanded={desktop ? !compact : menu}
            onClick={() => {
              if (desktop) setCompact((value) => !value);
              else setMenu((value) => !value);
            }}
          >
            <Menu size={21} strokeWidth={2.4} />
          </button>
          <a
            className="wordmark"
            href="#overview"
            aria-label="Mediary Studio — обзор"
            onClick={() => setMenu(false)}
          >
            <span className="brand-mark" aria-hidden="true" />
            Mediary <b>Studio</b>
          </a>
        </div>
        <div className="topbar-actions">
          {demo && <span className="demo-badge">Демо-данные</span>}
          <button
            className="icon-button"
            aria-label="Сменить тему"
            onClick={() => setLight((value) => !value)}
          >
            {light ? <Moon size={19} /> : <Sun size={19} />}
          </button>
          {demo ? (
            <button
              className="primary"
              onClick={() => {
                setMenu(false);
                setAuth(true);
              }}
            >
              <LogIn size={17} />
              Войти
            </button>
          ) : (
            <button
              className="primary"
              aria-label="Загрузить видео"
              onClick={() => {
                setMenu(false);
                setNotice("");
                setEditor({ clip: null });
              }}
            >
              <Upload size={17} />
              <span>
                Загрузить<span className="full-label"> видео</span>
              </span>
            </button>
          )}
        </div>
      </header>
      {menu && (
        <button className="backdrop" onClick={() => setMenu(false)} aria-label="Закрыть меню" />
      )}
      <aside className={menu ? "sidebar open" : "sidebar"} id="navigation">
        <div className="channel" title={author}>
          <span className="avatar">{avatar ? <img src={avatar} alt="" /> : initials}</span>
          <span>
            <strong>{author}</strong>
            <small>{demo ? "Демоканал" : "Ваш канал"}</small>
          </span>
        </div>
        <nav aria-label="Разделы Studio">
          {navigation.map(({ id, title, icon: Icon }) => (
            <a
              href={"#" + id}
              key={id}
              title={title}
              aria-label={title}
              onClick={() => setMenu(false)}
              aria-current={page === id ? "page" : undefined}
            >
              <Icon size={19} />
              <span>{title}</span>
            </a>
          ))}
        </nav>
        <div className="sidebar-footer">
          <a href={liveUrl.href} title="Прямой эфир" aria-label="Прямой эфир">
            <Radio size={19} />
            <span>Прямой эфир</span>
            <ArrowUpRight size={15} />
          </a>
          <a href={mediaryUrl()} title="На главную Mediary" aria-label="На главную Mediary">
            <Home size={19} />
            <span>На главную</span>
            <ArrowUpRight size={15} />
          </a>
        </div>
        {!demo && (
          <button
            className="logout"
            onClick={() => {
              setMenu(false);
              void signOut();
            }}
            title="Выйти"
            aria-label="Выйти"
          >
            <LogOut size={18} />
            <span>Выйти</span>
          </button>
        )}
      </aside>
      <div className="workspace" inert={menu}>
        <main id="studio-main" tabIndex={-1}>
          <div className="page-heading">
            <div>
              <div className="title-line">
                <h1>{page === "overview" ? "Обзор канала" : active.title}</h1>
                {demo && <span className="demo-badge">Демо</span>}
              </div>
              <p>{active.description}</p>
            </div>
            <div className="filters">
              {page !== "content" && (
                <label className="select-control">
                  <Film size={16} />
                  <select
                    aria-label="Видео"
                    value={reportVideo}
                    onChange={(event) => setVideo(Number(event.target.value))}
                  >
                    <option value={0}>Все видео</option>
                    {clips.map((clip) => (
                      <option value={clip.id} key={clip.id}>
                        {clip.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="select-control">
                <CalendarDays size={16} />
                <select
                  aria-label="Период аналитики"
                  value={days}
                  onChange={(event) => setDays(Number(event.target.value))}
                >
                  {periods.map((period) => (
                    <option key={period} value={period}>
                      {period} дней
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                aria-label="Обновить данные"
                title="Обновить данные"
                className="icon-button"
                onClick={() => setRevision((value) => value + 1)}
              >
                <RefreshCw size={17} />
              </button>
              <button
                type="button"
                className="export-button"
                aria-label="Скачать CSV"
                title="Скачать CSV"
                disabled={!report}
                onClick={() => report && downloadReport(report, author)}
              >
                <Download size={17} /> <span>CSV</span>
              </button>
            </div>
          </div>
          {notice && (
            <p className="notice" role="status">
              {notice}
            </p>
          )}
          {connectionError && (
            <p className="notice" role="status">
              Сервер Mediary недоступен. Можно посмотреть демонстрационные данные.
            </p>
          )}
          {error && (
            <p className="error" role="alert">
              {error}{" "}
              <button type="button" onClick={() => setRevision((value) => value + 1)}>
                Повторить
              </button>
            </p>
          )}
          {page === "content" ? (
            <Content
              clips={clips}
              report={report}
              demo={demo}
              edit={(clip) => {
                setNotice("");
                setEditor({ clip });
              }}
              analyze={choose}
            />
          ) : report ? (
            <Analytics
              report={report}
              clips={clips}
              metric={metric}
              setMetric={setMetric}
              page={page}
              choose={choose}
            />
          ) : (
            !error && (
              <div className="panel" role="status">
                <Empty text="Загружаем аналитику…" />
              </div>
            )
          )}
        </main>
      </div>
      {auth && (
        <AuthDialog
          close={() => setAuth(false)}
          authorized={(account) => {
            setState(account);
            setVideo(0);
            setAuth(false);
            setConnectionError(false);
          }}
        />
      )}
      {state && editor && (
        <VideoEditor
          clip={editor.clip}
          user={state.user}
          accounts={state.model.accounts}
          close={() => setEditor(undefined)}
          saved={() => {
            setEditor(undefined);
            setRevision((value) => value + 1);
            setNotice("Видео сохранено");
            location.hash = "content";
          }}
        />
      )}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<Studio />);
