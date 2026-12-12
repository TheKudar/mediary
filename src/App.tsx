import WatchLater from "./WatchLater";
import Transcript from "./Transcript";
import { loadCaptions } from "./captions";
import { useLibrary } from "./useLibrary";
import type { VideoItem, Clip, Group, ServerState } from "./libraryTypes";
import { studioUrl } from "./siteUrls";
import { usePlaybackAnalytics } from "./usePlaybackAnalytics";
import Live from "./Live";
import LiveRecommendations, { FeedTabs, StreamImage, useStreams, viewerLabel } from "./LiveRecommendations";
import { CreateDialog, CreateButton, EmptyShelf, type CreateKind } from "./LibraryControls";
import { DropZone, Metadata, CardTools } from "./StudioFields";
import { inspectVideo, imageCover, parseChapters, type Chapter } from "./videoDetails";
import { createContext, useContext, useEffect, useRef, useState, type ComponentType } from "react";
import {
  Activity,
  Airplay,
  Atom,
  ChefHat,
  GraduationCap,
  Palette,
  BarChart3,
  Bell,
  Bookmark,
  Bot,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Compass,
  Copy,
  Download,
  Eye,
  FileText,
  Folder,
  FolderPlus,
  Globe2,
  Grid2X2,
  HardDrive,
  Heart,
  History,
  Home,
  Languages,
  Library,
  List,
  Lock,
  Menu,
  MessageCircle,
  Mic2,
  Moon,
  MoreHorizontal,
  Pause,
  Play,
  PlaySquare,
  Plus,
  Radio,
  RotateCcw,
  Search,
  Send,
  Settings,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  ThumbsUp,
  ThumbsDown,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Video,
  Volume2,
  WandSparkles,
  X,
  Zap,
} from "lucide-react";

type Page =
  | "channel"
  | "home"
  | "recommended"
  | "subscriptions"
  | "history"
  | "library"
  | "collections"
  | "playlists"
  | "live"
  | "analytics"
  | "settings"
  | "player"
  | "upload"
  | "ai"
  | "search"
  | "profile";

const navTop: [Page, string, ComponentType<{ size?: number; strokeWidth?: number }>][] = [
  ["home", "Главная", Home],
  ["recommended", "Для вас", Compass],
  ["live", "Прямые эфиры", Radio],
  ["subscriptions", "Подписки", Heart],
];
const navLibrary: typeof navTop = [
  ["library", "Видеотека", Library],
  ["history", "История просмотров", History],
  ["collections", "Коллекции", Folder],
  ["playlists", "Плейлисты", PlaySquare],
];
const navBottom: typeof navTop = [
  ["upload", "Загрузить видео", Upload],
  ["analytics", "Студия автора", BarChart3],
  ["ai", "ИИ-анализ", Sparkles],
  ["settings", "Настройки", Settings],
];

function Header({
  onNavigate,
  query,
  setQuery,
  theme,
  toggleTheme,
  avatar,
  initials,
  notices,
  notificationsOpen,
  setNotificationsOpen,
  menuOpen,
  toggleMenu,
  guest,
  authenticate,
}: {
  onNavigate: (p: Page) => void;
  query: string;
  setQuery: (v: string) => void;
  theme: string;
  toggleTheme: () => void;
  initials: string;
  avatar?: string;
  notices: string[];
  notificationsOpen: boolean;
  setNotificationsOpen: (v: boolean) => void;
  menuOpen: boolean;
  toggleMenu: () => void;
  guest: boolean;
  authenticate: (register: boolean) => void;
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  return (
    <header className={`site-header ${searchOpen ? "search-open" : ""}`}>
      <div className="flex items-center gap-3">
        <button aria-label="Меню" aria-expanded={menuOpen} onClick={toggleMenu} className="action-glyph">
          <Menu size={21} strokeWidth={2.4} />
        </button>
        <button onClick={() => onNavigate("home")} className="wordmark">
          <span className="brand-mark" aria-hidden="true" />
          Mediary
        </button>
      </div>
      <form
        className="top-search"
        onSubmit={(e) => {
          e.preventDefault();
          setSearchOpen(false);
          onNavigate("search");
        }}
      >
        <button type="submit" className="action-glyph" aria-label="Найти">
          <Search size={18} />
        </button>
        <input
          aria-label="Поисковый запрос"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Поиск"
          onKeyDown={(e) => {
            if (e.key === "Escape") setSearchOpen(false);
          }}
        />
        {searchOpen && (
          <button
            type="button"
            className="action-glyph"
            aria-label="Закрыть поиск"
            onClick={() => setSearchOpen(false)}
          >
            <X size={18} />
          </button>
        )}
      </form>
      <div className="header-actions">
        <button
          className="action-glyph mobile-lookup"
          aria-label="Поиск"
          onClick={() => {
            setSearchOpen(true);
            requestAnimationFrame(() =>
              document.querySelector<HTMLInputElement>(".top-search input")?.focus(),
            );
          }}
        >
          <Search size={19} />
        </button>
        <button aria-label="Сменить тему" onClick={toggleTheme} className="action-glyph theme-switch">
          {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
        </button>
        {guest ? (
          <>
            <button className="sign-in" onClick={() => authenticate(false)}>
              Вход
            </button>
            <button className="green-button register" onClick={() => authenticate(true)}>
              Регистрация
            </button>
          </>
        ) : (
          <>
            <button
              className="green-button upload-action"
              aria-label="Загрузить видео"
              onClick={() => onNavigate("upload")}
            >
              <Upload size={16} />
              <span>Загрузить</span>
            </button>
            <div className="relative">
              <button
                aria-label="Уведомления"
                aria-expanded={notificationsOpen}
                onClick={() => setNotificationsOpen(!notificationsOpen)}
                className="action-glyph relative"
              >
                <Bell size={19} />
                {notices.length > 0 && (
                  <span className="absolute right-1 top-1 size-2 rounded-full bg-[var(--accent)]" />
                )}
              </button>
              {notificationsOpen && (
                <div className="notice-box">
                  <strong>Уведомления</strong>
                  {notices.length ? (
                    notices.map((n, i) => <p key={i}>{n}</p>)
                  ) : (
                    <p>Новых уведомлений нет</p>
                  )}
                </div>
              )}
            </div>
            <button
              aria-label="Личный кабинет"
              title="Личный кабинет"
              onClick={() => onNavigate("profile")}
              className="user-bubble"
            >
              {avatar ? <img className="channel-mini" src={avatar} alt="" /> : initials}
            </button>
          </>
        )}
      </div>
    </header>
  );
}

function Sidebar({
  page,
  onNavigate,
  open,
  close,
  model,
  videos,
  showChannel,
}: {
  page: Page;
  onNavigate: (p: Page) => void;
  open: boolean;
  close: () => void;
  model: ServerState["model"];
  videos: Clip[];
  showChannel: (id: string) => void;
}) {
  const { active } = useStreams();
  const live = new Map(active?.map((stream) => [stream.channel, stream.viewers]));
  const channels = new Map<string, { name: string; category: string }>();
  for (const stream of active || []) {
    const author = model.accounts.find((a) => a.id === stream.channel);
    if (author) channels.set(author.id, { name: author.name, category: "В эфире" });
  }
  for (const video of videos) {
    if (!channels.has(video.owner))
      channels.set(video.owner, { name: video.author, category: video.category });
  }
  const section = (items: typeof navTop) =>
    items.map(([id, label, Icon]) => (
      <button
        key={id}
        onClick={() => onNavigate(id)}
        title={label}
        aria-label={label}
        aria-current={page === id ? "page" : undefined}
        className={`sidebar-link ${page === id ? "active" : ""}`}
      >
        <Icon size={19} strokeWidth={page === id ? 2.4 : 2} />
        <span>{label}</span>
        {id === "live" && !!live.size && <span className="online-marker" />}
      </button>
    ));
  return (
    <>
      {open && (
        <button
          onClick={close}
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          aria-label="Закрыть меню"
        />
      )}
      <aside className={`site-sidebar ${open ? "is-open" : ""}`}>
        <nav>{section(navTop)}</nav>
        {!!channels.size && (
          <section className="side-channels">
            <h2>Рекомендуемые каналы</h2>
            {Array.from(channels)
              .slice(0, 6)
              .map(([id, info]) => {
                const avatar = model.branding[id]?.avatar;
                const viewers = live.get(id);
                return (
                  <button
                    key={id}
                    title={info.name}
                    aria-label={info.name}
                    onClick={() => {
                      if (viewers !== undefined) location.assign("?live=" + encodeURIComponent(id));
                      else showChannel(id);
                    }}
                  >
                    <span className="user-bubble">
                      {avatar ? (
                        <img src={avatar} alt="" className="channel-mini" />
                      ) : id === "Mediary Studio" ? (
                        <span className="brand-mark" />
                      ) : (
                        info.name[0]
                      )}
                    </span>
                    <span className="channel-identity">
                      <strong>{info.name}</strong>
                      <small>{info.category}</small>
                    </span>
                    {viewers !== undefined && (
                      <span className="viewer-count">
                        <i className="online-marker" />
                        {viewers}
                      </span>
                    )}
                  </button>
                );
              })}
          </section>
        )}
        <nav>
          <h2>Медиатека</h2>
          {section(navLibrary)}
        </nav>
        <nav>{section(navBottom)}</nav>
      </aside>
    </>
  );
}

function DurationBadge({ video }: { video: VideoItem }) {
  const clip = video as Clip;
  const value = clip.seconds ? clock(clip.seconds) : clip.duration;
  return /^\d{1,}:\d{2}(:\d{2})?$/.test(value) ? (
    <span className="duration-badge" aria-label={"Длительность " + value}>
      {value}
    </span>
  ) : null;
}
const BookmarkContext = createContext<{ items: number[]; toggle: (id: number) => void } | null>(null);

function VideoCard({
  video,
  onOpen,
  selected = false,
  onSelect,
  compact = false,
}: {
  video: VideoItem;
  onOpen: () => void;
  selected?: boolean;
  onSelect?: () => void;
  compact?: boolean;
}) {
  const bookmarks = useContext(BookmarkContext);
  const bookmarked = bookmarks?.items.includes(video.id) ?? false;
  const bookmarkLabel = bookmarked ? "Убрать из «Смотреть позже»" : "Сохранить в «Смотреть позже»";
  return (
    <article
      className={`group min-w-0 ${selected ? "rounded-2xl ring-2 ring-[var(--text)] ring-offset-4 ring-offset-[var(--bg)]" : ""}`}
    >
      <div
        className={`relative overflow-hidden rounded-2xl bg-[var(--surface-2)] ${compact ? "aspect-[16/9]" : "aspect-video"}`}
      >
        <img
          src={video.image}
          alt=""
          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.035]"
        />

        {onSelect && (
          <button
            aria-label="Выбрать видео"
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
            }}
            className={`absolute left-3 top-3 grid h-6 w-6 place-items-center rounded-lg border transition ${selected ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]" : "border-white/50 bg-black/35 text-transparent opacity-0  group-hover:opacity-100"}`}
          >
            <Check size={14} />
          </button>
        )}
        <button
          onClick={onOpen}
          aria-label={`Открыть: ${video.title}`}
          className="absolute inset-0 grid place-items-center"
        >
          <span className="grid h-12 w-12 scale-90 place-items-center rounded-full bg-white/90 text-black opacity-0  transition group-hover:scale-100 group-hover:opacity-100">
            <Play size={18} fill="currentColor" />
          </span>
        </button>
        {bookmarks && (
          <button type="button" className="card-bookmark" style={onSelect ? { top: 46 } : undefined}
            aria-pressed={bookmarked} aria-label={bookmarkLabel + ": " + video.title}
            title={bookmarkLabel} onClick={() => bookmarks.toggle(video.id)}>
            <Bookmark size={18} strokeWidth={1.8} fill={bookmarked ? "currentColor" : "none"} aria-hidden="true" />
          </button>
        )}
        <DurationBadge video={video} />
        {video.progress && (
          <div className="clip-progress absolute inset-x-0 bottom-0 h-1 bg-white/20">
            <div style={{ width: `${video.progress}%` }} className="h-full bg-[var(--accent)]" />
          </div>
        )}
      </div>
      <div className="mt-3 flex gap-2.5">
        {!compact && (
          <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--surface-3)] text-[10px] font-bold text-[var(--text)]">
            {video.author
              .split(" ")
              .map((x) => x[0])
              .join("")
              .slice(0, 2)}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <h3
            onClick={onOpen}
            className="line-clamp-2 cursor-pointer text-[14px] font-semibold leading-[1.35] tracking-[-.01em]"
          >
            {video.title}
          </h3>
          <p className="mt-1 truncate text-xs text-[var(--muted)]">{video.author}</p>
          <p className="film-meta mt-0.5 truncate text-[11px] text-[var(--muted)]">
            {video.views} · {video.date}
          </p>
        </div>
      </div>
    </article>
  );
}

function PageTitle({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="page-head mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && (
          <p className="mb-2 text-xs font-bold uppercase tracking-[.16em] text-[var(--text)]">
            {eyebrow}
          </p>
        )}
        <h1 className="text-2xl font-bold tracking-[-.035em] sm:text-[30px]">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

const categoryArt = [
  "Архитектура",
  "Природа",
  "Игры",
  "Музыка",
  "Путешествия",
  "Спорт",
  "Кино",
  "Технологии",
];

const topicIcons: Record<string, typeof Atom> = {
  Наука: Atom,
  Обучение: GraduationCap,
  Творчество: Palette,
  Кулинария: ChefHat,
};

function Featured({
  accounts,
  videos,
  openVideo,
}: {
  accounts: ServerState["model"]["accounts"];
  videos: Clip[];
  openVideo: (v: VideoItem) => void;
}) {
  const { active } = useStreams();
  const bookmarks = useContext(BookmarkContext);
  const items = [
    ...(active || []).flatMap((stream) => {
      const account = accounts.find((a) => a.id === stream.channel);
      return account ? [{ id: stream.channel, title: account.name, stream, video: null }] : [];
    }),
    ...videos.map((video) => ({ id: String(video.id), title: video.title, video, stream: null })),
  ].slice(0, 8);
  const [picked, setPicked] = useState("");
  const index = Math.max(
    0,
    items.findIndex((item) => item.id === picked),
  );
  const item = items[index];
  if (!item) return null;
  const { video, stream } = item;
  const saved = Boolean(video && bookmarks?.items.includes(video.id));
  function openFeature() {
    if (video) openVideo(video);
    else location.assign("?live=" + encodeURIComponent(item.id));
  }
  return (
    <section className="spotlight" aria-label="В центре внимания">
      <button className="spotlight-photo" onClick={openFeature} aria-label={"Смотреть " + item.title}>
        {stream ? (
          <StreamImage stream={stream} />
        ) : (
          <img
            key={video.id}
            src={video.image === "/catalog/palace.jpg" ? "/catalog/palace-feature.webp" : video.image}
            alt=""
            fetchPriority="high"
          />
        )}
      </button>
      <div className="spotlight-info">
        <div className="spotlight-label">
          {stream ? (
            <>
              <Radio size={16} />В эфире
            </>
          ) : (
            <>
              <Star size={15} fill="currentColor" />
              Выбор редакции
            </>
          )}
        </div>
        <h1>{item.title}</h1>
        <div className="spotlight-meta">
          {video ? (
            <>
              <strong>{video.author}</strong>
              <span>{video.category}</span>
              <span>{video.duration}</span>
            </>
          ) : (
            <>
              <Eye size={16} />
              {viewerLabel(stream.viewers)}
            </>
          )}
        </div>
        <div className="flex items-center gap-2.5">
          <button className="green-button" onClick={openFeature}>
            <Play size={16} fill="currentColor" />
            Смотреть сейчас
          </button>
          {video && bookmarks && (
            <button
              className="glass-control"
              aria-pressed={saved}
              aria-label={saved ? "Убрать из «Смотреть позже»" : "Смотреть позже"}
              onClick={() => bookmarks.toggle(video.id)}
            >
              <Bookmark size={18} fill={saved ? "currentColor" : "none"} />
            </button>
          )}
        </div>
      </div>
      {items.length > 1 && (
        <div className="spotlight-pages">
          <div className="page-dots">
            {items.map((entry, i) => (
              <button
                key={entry.id}
                aria-label={entry.title}
                aria-pressed={i === index}
                onClick={() => setPicked(entry.id)}
              />
            ))}
          </div>
          <button
            className="glass-control"
            aria-label="Предыдущий ролик"
            onClick={() => setPicked(items[(index + items.length - 1) % items.length].id)}
          >
            <ChevronLeft size={20} />
          </button>
          <button
            className="glass-control"
            aria-label="Следующий ролик"
            onClick={() => setPicked(items[(index + 1) % items.length].id)}
          >
            <ChevronRight size={20} />
          </button>
        </div>
      )}
    </section>
  );
}

function HomePage({
  accounts,
  videos,
  openVideo,
  navigate,
}: {
  accounts: ServerState["model"]["accounts"];
  videos: Clip[];
  openVideo: (v: VideoItem) => void;
  navigate: (p: Page) => void;
}) {
  const [category, setCategory] = useState<string | null>(() =>
    new URLSearchParams(location.search).get("feed") === "popular" ? null : "Все",
  );
  const streams = category === null;
  const feeds = useRef<HTMLElement>(null);
  const [expanded, setExpanded] = useState(false);
  const categories = [
    ...new Set([...categoryArt, ...videos.map((v) => v.category), ...interestOptions]),
  ];
  const shown = category === "Все" ? videos : videos.filter((v) => v.category === category);
  function select(value: string | null) {
    setCategory(value);
    window.history.replaceState(null, "", value === null ? "?feed=popular" : location.pathname);
    requestAnimationFrame(() => feeds.current?.scrollIntoView({ block: "start" }));
  }
  useEffect(() => {
    if (new URLSearchParams(location.search).get("feed") === "popular") {
      feeds.current?.scrollIntoView({ block: "start" });
    }
  }, []);
  return (
    <div className="discovery">
      <Featured accounts={accounts} videos={videos} openVideo={openVideo} />
      <section>
        <div className="section-rule">
          <h2>
            <Grid2X2 size={21} />
            Категории
          </h2>
          <button onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
            {expanded ? "Свернуть" : "Все категории"}
            <ChevronDown size={16} className={expanded ? "rotate-180" : ""} />
          </button>
        </div>
        <div className={`poster-row ${expanded ? "expanded" : ""}`}>
          {categories.slice(0, expanded ? undefined : 8).map((title) => {
            const index = categoryArt.indexOf(title);
            const image = videos.find((v) => v.category === title)?.image;
            const Icon = topicIcons[title] ?? Video;
            return (
              <button
                key={title}
                aria-pressed={category === title}
                onClick={() => select(category === title ? "Все" : title)}
              >
                <div className="topic-poster">
                  {index >= 0 ? (
                    <span
                      style={{
                        backgroundPosition: `${((index % 4) * 100) / 3}% ${index < 4 ? 0 : 100}%`,
                      }}
                    />
                  ) : image ? (
                    <img src={image} alt="" />
                  ) : (
                    <strong>
                      <Icon size={44} strokeWidth={1.6} aria-hidden="true" />
                    </strong>
                  )}
                </div>
                <span>{title}</span>
              </button>
            );
          })}
        </div>
      </section>
      <section ref={feeds} className="feed-section">
        <div className="category-strip scrollbar-hide">
          {["Все", null, ...new Set(videos.map((v) => v.category))].map((value) => (
            <button
              key={value === null ? "live" : "category-" + value}
              aria-pressed={category === value}
              onClick={() => select(value)}
            >
              {value === null && <Radio size={16} />}
              {value ?? "Прямые трансляции"}
            </button>
          ))}
          {category && category !== "Все" && !shown.length && (
            <button aria-pressed="true" onClick={() => select("Все")}>
              {category}
              <X size={14} />
            </button>
          )}
        </div>
        <div className="section-rule">
          <h2>
            {streams ? (
              <>
                <Radio size={23} />
                Популярные стримы
              </>
            ) : (
              <>
                <Sparkles size={21} />
                {category === "Все" ? "Рекомендуем вам" : category}
              </>
            )}
          </h2>
          {!streams && category === "Все" && (
            <button onClick={() => navigate("recommended")}>
              Смотреть все
              <ChevronRight size={16} />
            </button>
          )}
        </div>
        <div className="home-video-grid grid gap-x-4 gap-y-7 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {(streams || category === "Все") && (
            <LiveRecommendations
              accounts={accounts}
              limit={streams ? undefined : 8}
              standalone={streams}
            />
          )}
          {shown.slice(0, category === "Все" ? 8 : undefined).map((v) => (
            <VideoCard key={v.id} video={v} onOpen={() => openVideo(v)} />
          ))}
        </div>
        {!streams && !shown.length && (
          <div className="empty flex flex-wrap items-center justify-between gap-4">
            В этой категории пока нет видео
            <button className="green-button" onClick={() => navigate("upload")}>
              <Upload size={16} />
              Загрузить видео
            </button>
          </div>
        )}
      </section>
      {category === "Все" && videos.length > 8 && (
        <section>
          <div className="section-rule">
            <h2>
              <Activity size={21} />
              Сейчас в тренде
            </h2>
          </div>
          <div className="home-video-grid grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {videos.slice(8, 12).map((v) => (
              <VideoCard key={v.id} video={v} onOpen={() => openVideo(v)} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

const interestOptions = [
  "Игры",
  "Природа",
  "Путешествия",
  "Спорт",
  "Музыка",
  "Кино",
  "Технологии",
  "Наука",
  "Обучение",
  "Творчество",
  "Кулинария",
];
function InterestFields({ selected = [] }: { selected?: string[] }) {
  return (
    <fieldset className="topics">
      <legend>Что вам интересно?</legend>
      {interestOptions.map((t) => (
        <label key={t}>
          <input type="checkbox" name="interests" value={t} defaultChecked={selected.includes(t)} />
          {t}
        </label>
      ))}
    </fieldset>
  );
}
const demo = "demo";
const clock = (n: number) => Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
function Media({
  clip,
  start,
  onProgress,
}: {
  clip: Clip;
  start: number;
  onProgress: (time: number, duration: number) => void;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const src = clip.source || "./mediary-demo.mp4";
  const [error, setError] = useState("");
  const playback = usePlaybackAnalytics(clip.id, ref);
  const [quality, setQuality] = useState("original");
  const resume = useRef(start);
  const [transcript, setTranscript] = useState("");
  const [current, setCurrent] = useState(start);
  const [lang, setLang] = useState("ru");
  const [trackUrl, setTrackUrl] = useState("");
  const [status, setStatus] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    let url = "";
    setTrackUrl("");
    setTranscript("");
    // These two catalog shorts have no audio track.
    if (src === "/catalog/palace.mp4" || src === "/catalog/petals.mp4") {
      setStatus("");
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    setStatus("Загружаем субтитры…");
    const refresh = () => loadCaptions(src, lang).then(text => {
      if (!active) return;
      if (text === null) {
        setStatus("Субтитры пока не готовы");
        timer = setTimeout(refresh, 10000);
        return;
      }
      if (text) {
        url = URL.createObjectURL(new Blob([text], { type: "text/vtt" }));
        setTrackUrl(url);
        setTranscript(text);
      }
      setStatus(text ? "Субтитры готовы" : "Речь не обнаружена");
    }).catch(() => {
      if (active) setStatus("Не удалось распознать речь");
    });
    void refresh();
    return () => { active = false; clearTimeout(timer); if (url) URL.revokeObjectURL(url); };
  }, [src, attempt, lang]);
  return (
    <>
      <video
        poster={clip.image}
        ref={ref}
        controls
        src={src ? src + (quality === "480" ? "?quality=480" : "") : undefined}
        onPlaying={playback.start}
        onPause={(event) => {
          playback.update(event.currentTarget);
          playback.flush();
        }}
        onEnded={(event) => {
          playback.update(event.currentTarget);
          playback.flush();
        }}
        className="studio-player"
        onError={() => setError("Браузер не смог воспроизвести файл")}
        onLoadedMetadata={(e) => {
          e.currentTarget.currentTime = resume.current;
        }}
        onTimeUpdate={(e) => {
          const v = e.currentTarget;
          setCurrent(v.currentTime);
          playback.update(v);
          if (Number.isFinite(v.duration)) onProgress(v.currentTime, v.duration);
        }}
      >
        {trackUrl && <track key={trackUrl} kind="subtitles" srcLang={lang} label={lang === "ru" ? "Русский" : "English"} default src={trackUrl} />}
      </video>
      {clip.qualityAvailable && (
        <label>
          Качество{" "}
          <select
            value={quality}
            onChange={(e) => {
              resume.current = ref.current?.currentTime || 0;
              setQuality(e.target.value);
            }}
          >
            <option value="original">Оригинал</option>
            <option value="480">До 480p</option>
          </select>
        </label>
      )}
      {!!clip.chapters?.length && (
        <section aria-label="Главы видео">
          <h2>Главы видео</h2>
          <div className="tools">
            {clip.chapters.map((c) => (
              <button
                key={c.time}
                onClick={() => {
                  if (ref.current) ref.current.currentTime = c.time;
                }}
              >
                {clock(c.time)} · {c.title}
              </button>
            ))}
          </div>
        </section>
      )}
      {error && <p role="alert">{error}</p>}
      {src.startsWith("/api/media/") && <label>Язык субтитров <select value={lang} onChange={e => setLang(e.target.value)}>
        <option value="ru">Русский</option><option value="en">English</option>
      </select></label>}
      {status && <p role="status">{status}</p>}
      {trackUrl && <>
        <a href={trackUrl} download={clip.id + "." + lang + ".vtt"}>Скачать WebVTT</a>
        <button onClick={() => {
          const cues = transcript.trim().split(/\r?\n\s*\n/).slice(1);
          const text = cues.map((cue, i) => (i + 1) + "\n" +
            cue.replace(/(\d{2}:\d{2}:\d{2})\.(\d{3})/g, "$1,$2")).join("\n\n");
          const url = URL.createObjectURL(new Blob([text], {type: "text/plain;charset=utf-8"}));
          const link = document.createElement("a");
          link.href = url;
          link.download = clip.id + "." + lang + ".srt";
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }}>Скачать SRT</button>
      </>}
      {trackUrl && <button onClick={() => {
        const track = ref.current?.textTracks[0];
        if (track) track.mode = track.mode === "showing" ? "disabled" : "showing";
      }}>Вкл./выкл. субтитры</button>}
      {status === "Не удалось распознать речь" && <button onClick={() => setAttempt(n => n + 1)}>Повторить</button>}
      {transcript && <Transcript vtt={transcript} current={current} seek={time => {
        resume.current = time;
        if (ref.current) ref.current.currentTime = time;
      }} />}
    </>
  );
}
export default function App({ state }: { state: ServerState }) {
  const [msg, setMsg] = useState("");
  const { model: m, setModel: setM, logout } = useLibrary(state, setMsg);
  const user = state.user;
  const account = m.accounts.find((a) => a.id === user);
  const name = account?.name || (user === demo ? "Демоавтор" : "Гость");
  const entry = new URLSearchParams(location.search);
  const [page, setPage] = useState<Page>(
      entry.has("video") ? "player" : entry.has("live") ? "live" : entry.has("register") || entry.has("login") ? "profile"
        : ["streams", "all"].includes(entry.get("feed") || "") ? "recommended" : "home",
    ),
    [theme, setTheme] = useState(() =>
      localStorage.getItem("mediary.theme") === "light" ? "light" : "dark",
    ),
    [cardSize, setCardSize] = useState(() =>
      localStorage.getItem("mediary.cards") === "compact" ? "compact" : "normal",
    ),
    [query, setQuery] = useState(""),
    [menu, setMenu] = useState(false),
    [collapsed, setCollapsed] = useState(false),
    [homeKey, setHomeKey] = useState(0),
    [bell, setBell] = useState(false);
  const [id, setId] = useState(Number(entry.get("video")) || 1),
    [start, setStart] = useState(0),
    [group, setGroup] = useState(""),
    [folder, setFolder] = useState(""),
    [category, setCategory] = useState(""),
    [tag, setTag] = useState(""),
    [auth, setAuth] = useState(entry.has("register") ? "register" : "login"),
    [analysisId, setAnalysisId] = useState(1),
    [list, setList] = useState(false);
  const [step, setStep] = useState(1),
    [savedTab, setSavedTab] = useState(false);
  const [edit, setEdit] = useState<Clip | null>(null),
    [remove, setRemove] = useState<Clip | null>(null),
    [file, setFile] = useState<File | null>(null),
    [preview, setPreview] = useState(""),
    [busy, setBusy] = useState(false),
    [privacy, setPrivacy] = useState("Приватное");
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("mediary.theme", theme);
    } catch {}
  }, [theme]);
  useEffect(() => {
    document.documentElement.dataset.cards = cardSize;
    try {
      localStorage.setItem("mediary.cards", cardSize);
    } catch {}
  }, [cardSize]);
  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const u = URL.createObjectURL(file);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(""), 3500);
    return () => clearTimeout(t);
  }, [msg]);
  const navigate = (p: Page) => {
    if (p === "analytics") {
      location.assign(studioUrl());
      return;
    }
    if (p !== "player") window.history.replaceState(null, "", location.pathname);
    if (
      user === "guest" &&
      [
        "upload",
        "library",
        "collections",
        "playlists",
        "subscriptions",
        "history",
      ].includes(p)
    )
      p = "profile";
    if (p === "home" && page === "home") {
      setHomeKey(key => key + 1);
      setShared(null);
    }
    setPage(p);
    setStep(1);
    setSavedTab(false);
    setPrivacy("Приватное");
    setMenu(false);
    setBell(false);
    setGroup("");
    setPickVideo(false);
    setFolder("");
    setEdit(null);
    setFile(null);

    window.scrollTo(0, 0);
  };

  const visible = m.clips.filter(
    (v) => v.privacy === "Публичное" || v.owner === user || v.invites.includes(user),
  );
  const clip = visible.find((v) => v.id === id);
  const own = visible.filter((v) => v.owner === user);
  const groups = m.groups.filter((g) => g.owner === user);
  const folders = m.folders[user] || [];
  const open = (v: VideoItem, time = 0) => {
    window.history.replaceState(null, "", "?video=" + v.id);
    setId(v.id);
    setStart(time);
    navigate("player");
    setM((s) => ({
      ...s,
      visits: [...s.visits, { id: v.id, user, time, duration: 0, date: Date.now() }],
    }));
  };
  const changeClip = (updated: Clip) =>
    setM((s) => ({ ...s, clips: s.clips.map((v) => (v.id === updated.id ? updated : v)) }));
  const isWatchLater = (g: Group) => g.owner === user && g.kind === "collections" && g.name === "Смотреть позже";
  const watchLater = groups.find(isWatchLater);
  function toggleBookmark(id: number) {
    if (user === "guest") {
      setAuth("login");
      navigate("profile");
      setMsg("Войдите, чтобы сохранить видео в «Смотреть позже»");
      return;
    }
    const groupId = watchLater?.id ?? crypto.randomUUID();
    setM(model => {
      const existing = model.groups.find(isWatchLater);
      if (!existing) {
        const group: Group = { id: groupId, owner: user, kind: "collections", name: "Смотреть позже",
          visibility: "Приватный", items: [id] };
        return { ...model, groups: [...model.groups, group] };
      }
      const items = existing.items.includes(id) ? existing.items.filter(item => item !== id) : [...existing.items, id];
      return { ...model, groups: model.groups.map(group => group === existing ? { ...group, items } : group) };
    });
  }
  const updateGroup = (g: Group) =>
    setM((s) => ({ ...s, groups: s.groups.map((x) => (x.id === g.id ? g : x)) }));
  const toggle = (key: "saved" | "follows", value: string) =>
    user === "guest"
      ? navigate("profile")
      : setM((s) => ({
          ...s,
          [key]: s[key].includes(value) ? s[key].filter((x) => x !== value) : [...s[key], value],
        }));
  const groupsSelect = (v: Clip) => (
    <select
      aria-label="Добавить в подборку"
      value=""
      onChange={(e) => {
        const g = groups.find((g) => g.id === e.target.value);
        if (g) {
          updateGroup({ ...g, items: [...new Set([...g.items, v.id])] });
          setMsg("Сохранено в «" + g.name + "»");
        } else navigate("collections");
      }}
    >
      <option value="" disabled>
        Добавить в подборку
      </option>
      {groups.map((g) => (
        <option key={g.id} value={g.id}>
          {g.name}
        </option>
      ))}
      <option value="+">Создать подборку…</option>
    </select>
  );
  const savedIds = new Set(
    visible.filter((v) => m.saved.includes(user + ":" + v.id)).map((v) => v.id),
  );
  function reactTo(key: "likes" | "dislikes") {
    if (user === "guest") {
      navigate("profile");
      return;
    }
    const pair = user + ":" + id,
      opposite = key === "likes" ? "dislikes" : "likes";
    setM((s) => ({
      ...s,
      [key]: s[key].includes(pair) ? s[key].filter((v) => v !== pair) : [...s[key], pair],
      [opposite]: s[opposite].filter((v) => v !== pair),
    }));
  }
  const grid = (items: Clip[]) =>
    items.length ? (
      <div className={list ? "studio-list" : "studio-grid"}>
        {items.map((v) => (
          <VideoCard key={v.id} video={v} onOpen={() => open(v)} />
        ))}
      </div>
    ) : (
      <p className="empty">Здесь пока нет видео</p>
    );
  const authForm = (
    <form
      key={auth}
      className="account-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget),
          email = String(f.get("email")).trim().toLowerCase(),
          pw = String(f.get("password"));
        try {
          const res = await fetch("/api/auth/" + auth, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email,
              password: pw,
              name: f.get("name"),
              interests: f.getAll("interests"),
            }),
          });
          if (res.ok && entry.get("next") === "live") location.replace("?live=" + encodeURIComponent(entry.get("channel") || ""));
          else if (res.ok) location.reload();
          else
            setMsg(
              res.status === 409 ? "Эта почта уже зарегистрирована" : "Проверьте данные для входа",
            );
        } catch {
          setMsg("Сервер недоступен");
        }
      }}
    >
      <div className="flex items-center gap-3">
        <span className="brand-mark" aria-hidden="true" />
        <h2>{auth === "login" ? "Вход в Mediary" : "Регистрация"}</h2>
      </div>
      {auth === "register" && (
        <label>
          Имя
          <input name="name" required />
        </label>
      )}
      {auth === "register" && <InterestFields />}
      <label>
        Почта
        <input name="email" type="email" required />
      </label>
      <label>
        Пароль
        <input name="password" type="password" minLength={8} required />
      </label>
      <button className="primary">{auth === "login" ? "Войти" : "Зарегистрироваться"}</button>
      <button type="button" onClick={() => setAuth(auth === "login" ? "register" : "login")}>
        {auth === "login" ? "Создать аккаунт" : "Уже есть аккаунт"}
      </button>
    </form>
  );
  const [custom, setCustom] = useState<string | null>(null),
    [frame, setFrame] = useState(""),
    [seconds, setSeconds] = useState(0),
    [detailError, setDetailError] = useState(""),
    [readingImage, setReadingImage] = useState(false);
  const imgVersion = useRef(0);
  useEffect(() => {
    setCustom(edit && edit.coverMode !== "auto" ? edit.image : null);
    setDetailError("");
    setReadingImage(false);
    imgVersion.current++;
    return () => {
      imgVersion.current++;
    };
  }, [page, edit]);
  useEffect(() => {
    let active = true,
      url = "";
    setFrame("");
    setFrames([]);
    setSeconds(edit?.seconds || 0);
    if (page === "upload" && (file || edit)) {
      (async () => {
        const blob = file;
        if (!active) return;

        url = blob ? URL.createObjectURL(blob) : "";
        const details = await inspectVideo(url || edit?.source || "./mediary-demo.mp4");
        if (active) {
          if (
            file &&
            (Math.max(details.width, details.height) > 4096 ||
              Math.min(details.width, details.height) > 2160)
          ) {
            setFile(null);
            setDetailError("Максимальное разрешение видео — 4K.");
            return;
          }
          setFrame(edit?.coverMode === "auto" ? edit.image : details.image);
          setSeconds(details.seconds);
          setFrames(details.frames);
        }
      })().catch(() => {
        if (active) setDetailError("Не удалось извлечь кадр. Можно выбрать свою обложку.");
      });
    }
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [file, edit, page]);
  const [frames, setFrames] = useState<string[]>([]);
  const [fileRevision, setFileRevision] = useState(0);
  const pendingUpload = useRef<{file: File; result: Promise<number>} | null>(null);
  useEffect(() => {
    if (pendingUpload.current?.file !== file) pendingUpload.current = null;
  }, [file]);
  function assetId(): Promise<number> {
    if (edit) return Promise.resolve(edit.id);
    if (!file) return Promise.reject(Error("Выберите видео"));
    if (pendingUpload.current?.file === file) return pendingUpload.current.result;
    const data = new FormData();
    data.append("file", file);
    const result = fetch("/api/media", {method: "POST", body: data}).then(async res => {
      if (!res.ok) throw Error("Ошибка загрузки");
      return Number((await res.json()).id);
    }).catch(error => {
      if (pendingUpload.current?.file === file) pendingUpload.current = null;
      throw error;
    });
    pendingUpload.current = {file, result};
    return result;
  }
  const upload = (
    <form
      className="publish-form"
      key={edit?.id || "new"}
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        if (!edit && !file) {
          setDetailError("Выберите видео для загрузки.");
          setStep(1);
          return;
        }
        let chapters: Chapter[];
        try {
          chapters = parseChapters(
            String(new FormData(e.currentTarget).get("chapters") || ""),
            seconds,
          );
        } catch (err) {
          setDetailError((err as Error).message);
          setStep(1);
          return;
        }
        if (file && !seconds) {
          setDetailError("Дождитесь чтения видео или выберите файл в поддерживаемом формате.");
          return;
        }
        if (!custom && !frame) {
          setDetailError("Дождитесь кадра или выберите изображение.");
          setStep(1);
          return;
        }
        setDetailError("");
        if (!edit && step < 3) {
          setStep(step + 1);
          return;
        }
        const f = new FormData(e.currentTarget);
        const title = String(f.get("title")).trim();
        if (!title || (!file && !edit)) return;
        setBusy(true);
        try {
          const key = await assetId();
          const v: Clip = {
            ...(edit || {
              id: key,
              author: name,
              owner: user,
              image: frame,
              views: "0 просмотров",
              date: "Сегодня",
              duration: "Видео",
              folder: "",
              local: false,
              source: "/api/media/" + key,
            }),
            title,
            image: custom || frame,
            coverMode: custom ? "custom" : "auto",
            seconds,
            chapters,
            duration: seconds ? clock(seconds) : edit?.duration || "Видео",
            description: String(f.get("description") || "").trim(),
            topics: String(f.get("topics") || "").split(",").map(x => x.trim()).filter(Boolean),
            category: String(f.get("category")),
            tags: String(f.get("tags"))
              .split(",")
              .map((x) => x.trim())
              .filter(Boolean),
            privacy: privacy as Clip["privacy"],
            invites: privacy === "По приглашению" ? f.getAll("invites").map(String) : [],
          };
          if (edit) changeClip(v);
          else setM((s) => ({ ...s, clips: [v, ...s.clips] }));
          navigate("library");
          setMsg("Видео сохранено");
        } catch {
          setMsg("Файл не сохранён. Проверьте свободное место");
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2>{edit ? "Редактирование видео" : "Загрузить видео"}</h2>
      {!edit && (
        <div className="publish-steps">
          <progress aria-label="Этап загрузки" max={3} value={step} />
          <div>
            {["Файл и описание", "Доступ", "Проверка"].map((x, i) => (
              <span key={x} aria-current={step === i + 1 ? "step" : undefined}>
                {i + 1}. {x}
              </span>
            ))}
          </div>
        </div>
      )}
      <div hidden={!edit && step !== 1}>
        {!edit && (
          <DropZone
            accept="video/*"
            label={file?.name || "Перетащите видео сюда"}
            detail={file ? (file.size / 1048576).toFixed(1) + " МБ" : "Видео до 4K · до 2 ГБ"}
            button="Обзор"
            onFile={(f) => {
              if (
                f.size > 2 * 1024 ** 3 ||
                (!f.type.startsWith("video/") && !/\.(mp4|webm|mov|m4v)$/i.test(f.name))
              ) {
                setDetailError("Выберите видео размером до 2 ГБ.");
                return;
              }
              setDetailError("");
              setFileRevision(n => n + 1);
              setFile(f);
            }}
          />
        )}
        <fieldset className="frame-pick">
          <legend>Обложка видео</legend>
          {frames.length > 0 && (
            <div className="frame-strip">
              {frames.map((image, i) => (
                <button
                  type="button"
                  key={i}
                  aria-label={"Выбрать кадр " + (i + 1)}
                  aria-pressed={!custom && frame === image}
                  onClick={() => {
                    imgVersion.current++;
                    setReadingImage(false);
                    setFrame(image);
                    setCustom(null);
                  }}
                >
                  <img src={image} alt="" />
                  <span>{clock(seconds * [0.14, 0.5, 0.84][i])}</span>
                </button>
              ))}
            </div>
          )}
          {custom && <img className="custom-cover" src={custom} alt="Своя обложка" />}
          <DropZone
            accept="image/jpeg,image/png,image/webp"
            button="Загрузить свой файл"
            label="Своя обложка"
            detail="JPG, PNG или WebP"
            onFile={async (f) => {
              const version = ++imgVersion.current;
              setReadingImage(true);
              try {
                if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) throw Error();
                const image = await imageCover(f);
                if (version === imgVersion.current) {
                  setCustom(image);
                  setDetailError("");
                }
              } catch {
                if (version === imgVersion.current)
                  setDetailError("Не удалось открыть изображение.");
              } finally {
                if (version === imgVersion.current) setReadingImage(false);
              }
            }}
          />
        </fieldset>
        <Metadata
          key={edit?.id ?? fileRevision}
          description={edit?.description}
          topics={edit?.topics}
          assetId={edit || file ? assetId : undefined}
          title={edit?.title}
          category={edit?.category}
          tags={edit?.tags}
          chapters={edit?.chapters}
        />
        {preview && (
          <details>
            <summary>Предпросмотр видео</summary>
            <video className="studio-player" controls src={preview} />
          </details>
        )}
        {detailError && <p role="alert">{detailError}</p>}
      </div>
      <div hidden={!edit && step !== 2}>
        <label>
          Видимость
          <select value={privacy} onChange={(e) => setPrivacy(e.target.value)}>
            {["Публичное", "Приватное", "По приглашению"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {privacy === "По приглашению" && (
          <label>
            Кто может смотреть
            <select multiple name="invites" defaultValue={edit?.invites}>
              {m.accounts
                .filter((a) => a.id !== user)
                .map((a) => (
                  <option value={a.id} key={a.id}>
                    {a.name}
                  </option>
                ))}
            </select>
          </label>
        )}
      </div>
      {!edit && step === 3 && (
        <p>
          {file?.name} · {privacy}
        </p>
      )}
      {!edit && step > 1 && (
        <button type="button" onClick={() => setStep(step - 1)}>
          Назад
        </button>
      )}
      <button className="primary" disabled={busy || readingImage}>
        {busy ? "Сохранение…" : !edit && step < 3 ? "Далее" : "Сохранить видео"}
      </button>
    </form>
  );
  const matches = visible.filter(
    (v) =>
      v.privacy === "Публичное" &&
      (category === "" || v.category === category) &&
      (!tag || v.tags.includes(tag)),
  );
  const q = query.trim().toLowerCase();
  type CaptionHit = { id: number; time: number; text: string };
  const [speech, setSpeech] = useState<{query: string; hits: CaptionHit[]; ids?: number[]; failed?: boolean}>({query: "", hits: []});
  useEffect(() => {
    if (page !== "search" || !q) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const [captions, metadata] = await Promise.all(["/api/search/captions", "/api/search"].map(
          path => fetch(path + "?q=" + encodeURIComponent(q), { signal: controller.signal })));
        if (!captions.ok || !metadata.ok) throw Error();
        const [hits, ids] = await Promise.all([captions.json(), metadata.json()]);
        if (!controller.signal.aborted) setSpeech({query: q, hits, ids});
      } catch {
        if (!controller.signal.aborted) setSpeech({query: q, hits: [], failed: true});
      }
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [page, q, user]);

  const visits = m.visits.filter((h) => h.user === user);
  const recent = [...new Map(visits.map((h) => [h.id, h])).values()].sort(
    (a, b) => b.date - a.date,
  );
  const [ranking, setRanking] = useState<number[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/recommendations", {signal: controller.signal})
      .then(async response => { if (response.ok) setRanking(await response.json()); })
      .catch(() => {});
    return () => controller.abort();
  }, [user, page, m.clips]);
  const publicClips = visible.filter(v => v.privacy === "Публичное" && !m.dislikes.includes(user + ":" + v.id));
  const ranked = new Set(ranking);
  const recommended = [...ranking.flatMap(id => publicClips.filter(v => v.id === id)),
                       ...publicClips.filter(v => !ranked.has(v.id))];
  const [channel, setChannel] = useState(user),
    [channelTab, setChannelTab] = useState("Видео"),
    [customizing, setCustomizing] = useState(false);
  const showChannel = (owner: string) => {
    setChannel(owner);
    setChannelTab("Видео");
    setCustomizing(false);
    navigate("channel");
  };
  const channelName =
    m.accounts.find((a) => a.id === channel)?.name || (channel === demo ? "Демоавтор" : channel);
  const brand = m.branding[channel] || {};
  const isOwner = channel === user && user !== "guest";
  function libraryProgress(v: Clip) {
    const last = recent.find((h) => h.id === v.id);
    return last?.duration ? Math.min(100, (last.time / last.duration) * 100) : v.progress;
  }
  const [createKind, setCreateKind] = useState<CreateKind | null>(null);
  const [pickVideo, setPickVideo] = useState(false);
  const pickRef = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    if (pickVideo) pickRef.current?.focus();
  }, [pickVideo]);
  const [shared, setShared] = useState<Group | null>(null);
  useEffect(() => {
    const link = new URLSearchParams(location.search).get("group");
    if (link)
      fetch("/api/groups/" + encodeURIComponent(link))
        .then(async (r) => {
          if (!r.ok) throw Error();
          setShared(await r.json());
        })
        .catch(() => setMsg("Подборка недоступна"));
  }, []);
  const activeGroup = groups.find((g) => g.id === group);
  let body;
  if (shared && page === "home")
    body = (
      <>
        <PageTitle title={shared.name} subtitle={shared.description} />
        {grid(shared.items.flatMap((i) => visible.filter((v) => v.id === i)))}
        <button
          onClick={() => {
            setShared(null);
            navigate("home");
          }}
        >
          На главную
        </button>
      </>
    );
  else if (page === "home")
    body = <HomePage key={homeKey} accounts={m.accounts} videos={recommended} openVideo={open} navigate={navigate} />;
  else if (page === "channel")
    body = (
      <section className="channel-page">
        <div className="channel-banner">
          {brand.banner && <img src={brand.banner} alt="Обложка канала" />}
        </div>
        <div className="channel-heading">
          <span className="channel-avatar">
            {brand.avatar ? (
              <img src={brand.avatar} alt="Аватар канала" />
            ) : (
              channelName.slice(0, 1)
            )}
          </span>
          <h1>{channelName}</h1>
          {isOwner && (
            <button onClick={() => setCustomizing(!customizing)}>
              {customizing ? "Готово" : "Оформить канал"}
            </button>
          )}
        </div>
        {isOwner && customizing && (
          <div className="channel-settings">
            {(["avatar", "banner"] as const).map((key) => (
              <label key={key}>
                {key === "avatar" ? "Аватар канала" : "Обложка канала"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const data = await imageCover(
                        file,
                        key === "avatar" ? 192 : 1200,
                        key === "avatar" ? 192 : 320,
                      );
                      setM((s) => ({
                        ...s,
                        branding: {
                          ...s.branding,
                          [channel]: { ...s.branding[channel], [key]: data },
                        },
                      }));
                    } catch {
                      setMsg("Не удалось прочитать изображение");
                    }
                  }}
                />
              </label>
            ))}
          </div>
        )}
        <nav className="tools">
          {["Видео", "Подборки", "Сообщество"].map((tab) => (
            <button key={tab} aria-pressed={channelTab === tab} onClick={() => setChannelTab(tab)}>
              {tab}
            </button>
          ))}
        </nav>
        {channelTab === "Видео" ? (
          grid(visible.filter((v) => v.owner === channel))
        ) : channelTab === "Подборки" ? (
          <section>
            {m.groups
              .filter((g) => g.owner === channel)
              .map((g) => (
                <p key={g.id}>
                  <a href={"?group=" + g.id}>{g.name}</a>
                </p>
              ))}
            {!m.groups.some((g) => g.owner === channel) && <p>Доступных подборок пока нет.</p>}
          </section>
        ) : (
          <>
            {isOwner && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const text = String(new FormData(e.currentTarget).get("post")).trim();
                  if (!text) return;
                  const post = { id: crypto.randomUUID(), owner: user, text, date: Date.now() };
                  setM((s) => ({ ...s, posts: [post, ...s.posts] }));
                  e.currentTarget.reset();
                }}
              >
                <label>
                  Новая запись
                  <textarea
                    name="post"
                    required
                    maxLength={5000}
                    rows={3}
                    placeholder="Чем хотите поделиться?"
                  />
                </label>
                <button className="primary">Опубликовать</button>
              </form>
            )}
            {!m.posts.some((p) => p.owner === channel) && (
              <p className="empty">На канале пока нет записей</p>
            )}
            {m.posts
              .filter((p) => p.owner === channel)
              .map((post) => (
                <article className="channel-post" key={post.id}>
                  <header>
                    {brand.avatar && <img className="post-avatar" src={brand.avatar} alt="" />}
                    <strong>{channelName}</strong> ·{" "}
                    <time dateTime={new Date(post.date).toISOString()}>
                      {new Date(post.date).toLocaleString("ru-RU")}
                    </time>
                  </header>
                  <p>{post.text}</p>
                  {isOwner && (
                    <button
                      onClick={() =>
                        setM((s) => ({ ...s, posts: s.posts.filter((p) => p.id !== post.id) }))
                      }
                    >
                      Удалить запись
                    </button>
                  )}
                </article>
              ))}
          </>
        )}
      </section>
    );
  else if (page === "settings")
    body = (
      <>
        <PageTitle title="Настройки" subtitle="Оформление Mediary на этом устройстве" />
        <div className="preferences">
          <fieldset>
            <legend>Тема оформления</legend>
            <div>
              {[
                ["dark", "Тёмная", Moon],
                ["light", "Светлая", Sun],
              ].map((entry) => {
                const [value, label, Icon] = entry as [string, string, typeof Moon];
                return (
                  <label key={value}>
                    <input
                      type="radio"
                      name="theme"
                      checked={theme === value}
                      onChange={() => setTheme(value)}
                    />
                    <Icon size={18} />
                    {label}
                  </label>
                );
              })}
            </div>
          </fieldset>
          <fieldset>
            <legend>Размер карточек видео</legend>
            <div>
              {[
                ["normal", "Обычные"],
                ["compact", "Компактные"],
              ].map(([value, label]) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="cards"
                    checked={cardSize === value}
                    onChange={() => setCardSize(value)}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </>
    );
  else if (page === "profile")
    body = (
      <>
        {account && <PageTitle
          title={name}
          subtitle="Личный профиль"
          actions={<button onClick={() => showChannel(user)}>Мой канал</button>}
        />}
        {account ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fields = new FormData(e.currentTarget);
              const n = String(fields.get("name")).trim();
              const interests = fields.getAll("interests").map(String);
              if (n)
                setM((s) => ({
                  ...s,
                  accounts: s.accounts.map((a) =>
                    a.id === user ? { ...a, name: n, interests } : a,
                  ),
                  clips: s.clips.map((v) => (v.owner === user ? { ...v, author: n } : v)),
                }));
              setMsg("Профиль сохранён");
            }}
          >
            <label>
              Имя профиля
              <input required name="name" defaultValue={name} />
            </label>
            <p>{account.email}</p>
            <InterestFields key={account.id} selected={account.interests} />
            <button>Сохранить изменения</button>
            <button type="button" onClick={() => logout()}>
              Выйти
            </button>
          </form>
        ) : (
          authForm
        )}
      </>
    );
  else if (page === "upload") body = user === "guest" ? authForm : upload;
  else if (page === "library")
    body = (
      <>
        <PageTitle title="Видеотека" />
        <div className="shelf-toolbar">
          <nav className="segment" aria-label="Разделы видеотеки">
            {["Мои видео", "Сохранённые"].map((label, i) => (
              <button
                key={label}
                aria-pressed={savedTab === Boolean(i)}
                onClick={() => setSavedTab(Boolean(i))}
              >
                {label}
              </button>
            ))}
          </nav>
          <div className="toolbar-right">
            {!savedTab && (
              <select
                aria-label="Фильтр по разделу"
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
              >
                <option value="">Все разделы</option>
                {folders.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            )}
            <div className="segment">
              {[
                { icon: Grid2X2, label: "Сетка", value: false },
                { icon: List, label: "Список", value: true },
              ].map(({ icon: Icon, label, value }) => (
                <button
                  key={label}
                  title={label}
                  aria-label={label}
                  aria-pressed={list === value}
                  onClick={() => setList(value)}
                >
                  <Icon size={17} />
                </button>
              ))}
            </div>
            {!savedTab && <CreateButton kind="folder" onClick={() => setCreateKind("folder")} />}
          </div>
        </div>
        <div className={list ? "studio-list" : "studio-grid"}>
          {savedTab &&
            (savedIds.size ? (
              visible
                .filter((v) => savedIds.has(v.id))
                .map((v) => (
                  <div className="shelf-card" key={v.id}>
                    <VideoCard
                      video={{ ...v, progress: libraryProgress(v) }}
                      onOpen={() => open(v)}
                    />
                    <CardTools>
                      <button onClick={() => toggle("saved", user + ":" + v.id)}>
                        Убрать из сохранённых
                      </button>
                    </CardTools>
                  </div>
                ))
            ) : (
              <EmptyShelf
                kind="saved"
                title="Пока нет сохранённых видео"
                text="Сохраняйте ролики во время просмотра, чтобы вернуться к ним позже."
                action="Найти видео"
                onClick={() => navigate("search")}
              />
            ))}
          {!savedTab &&
            own
              .filter((v) => !folder || v.folder === folder)
              .map((v) => (
                <div className="shelf-card" key={v.id}>
                  <VideoCard
                    video={{ ...v, progress: libraryProgress(v) }}
                    onOpen={() => open(v)}
                  />

                  <CardTools>
                    <button
                      onClick={() => {
                        navigate("upload");
                        setEdit(v);
                        setPrivacy(v.privacy || "Приватное");
                      }}
                    >
                      Изменить
                    </button>
                    <button onClick={() => setRemove(v)}>Удалить</button>
                    <select
                      aria-label="Раздел видео"
                      value={v.folder}
                      onChange={(e) => changeClip({ ...v, folder: e.target.value })}
                    >
                      <option value="">Без раздела</option>
                      {folders.map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </CardTools>
                </div>
              ))}
        </div>
        {!savedTab && !own.some((v) => !folder || v.folder === folder) && (
          <EmptyShelf
            kind="folder"
            title={folder ? "Раздел пока пуст" : "Ваша видеотека пока пуста"}
            text={
              folder
                ? "Перенесите ролик сюда через меню на его обложке."
                : "Добавьте первый ролик с компьютера."
            }
            action={folder ? "Все видео" : "Загрузить видео"}
            onClick={() => (folder ? setFolder("") : navigate("upload"))}
          />
        )}
      </>
    );
  else if (page === "player" && clip)
    body = (
      <>
        <div className="watch-layout">
          <section className="watch-main">
            <Media
              key={id}
              clip={clip}
              start={start}
              onProgress={(time, duration) =>
                setM((s) => {
                  const h = s.visits[s.visits.length - 1];
                  if (
                    !h ||
                    h.id !== id ||
                    h.user !== user ||
                    (Math.floor(h.time) === Math.floor(time) && h.duration === duration)
                  )
                    return s;
                  return { ...s, visits: [...s.visits.slice(0, -1), { ...h, time, duration }] };
                })
              }
            />
            <PageTitle title={clip.title} subtitle={clip.category} />
            {clip.description && <p>{clip.description}</p>}
            {!!clip.topics?.length && <p>Темы · {clip.topics.join(", ")}</p>}
            <button className="channel-link" onClick={() => showChannel(clip.owner)}>
              {m.branding[clip.owner]?.avatar && (
                <img className="post-avatar" src={m.branding[clip.owner].avatar} alt="" />
              )}
              Канал · {clip.owner === demo ? "Демоавтор" : clip.author}
            </button>
            <div className="tools">
              {(["likes", "dislikes"] as const).map((key) => (
                <button
                  key={key}
                  aria-pressed={m[key].includes(user + ":" + id)}
                  className="reaction-glyph"
                  aria-label={key === "likes" ? "Нравится" : "Не нравится"}
                  title={key === "likes" ? "Нравится" : "Не нравится"}
                  onClick={() => reactTo(key)}
                >
                  {key === "likes" ? (
                    <ThumbsUp size={18} aria-hidden="true" />
                  ) : (
                    <ThumbsDown size={18} aria-hidden="true" />
                  )}
                  {m[key].filter((x) => x.endsWith(":" + id)).length}
                </button>
              ))}
              <button
                aria-pressed={savedIds.has(id)}
                onClick={() => toggle("saved", user + ":" + id)}
              >
                {savedIds.has(id) ? "В сохранённых ✓" : "Сохранить видео"}
              </button>
              {clip.owner !== user && (
                <button onClick={() => toggle("follows", user + ":" + clip.owner)}>
                  {m.follows.includes(user + ":" + clip.owner) ? "Отписаться" : "Подписаться"}
                </button>
              )}
              {groupsSelect(clip)}
            </div>
            <h2>Комментарии</h2>
            {m.comments
              .filter((c) => c.id === id)
              .map((c, i) => (
                <p key={i}>
                  <b>{m.accounts.find((a) => a.id === c.authorId)?.name || c.user}</b> · {c.text}{" "}
                  {c.authorId === user && (
                    <button
                      onClick={async () => {
                        try {
                          const response = await fetch("/api/comments/" + id + "/" + encodeURIComponent(c.key!), {method: "DELETE"});
                          if (!response.ok) throw Error();
                          setM(s => ({...s, comments: s.comments.filter(n => n.key !== c.key || n.authorId !== user)}));
                        } catch { setMsg("Не удалось удалить комментарий"); }
                      }}
                    >
                      Удалить
                    </button>
                  )}
                </p>
              ))}
            <form
              className="inline"
              onSubmit={async e => {
                e.preventDefault();
                if (user === "guest") { navigate("profile"); return; }
                const form = e.currentTarget;
                const text = String(new FormData(form).get("text")).trim();
                if (!text) return;
                try {
                  const response = await fetch("/api/comments/" + id, {method: "POST",
                    headers: {"Content-Type": "application/json"}, body: JSON.stringify({text})});
                  if (!response.ok) throw Error();
                  const comment = await response.json();
                  setM(s => ({...s, comments: [...s.comments, comment]}));
                  form.reset();
                } catch { setMsg("Не удалось отправить комментарий"); }
              }}
            >
              <input name="text" required placeholder="Ваш комментарий" />
              <button>Отправить</button>
            </form>
          </section>
          <aside className="watch-related">
            <h2>Рекомендуем вам</h2>
            <LiveRecommendations accounts={m.accounts} limit={6} compact />
            {recommended
              .filter((v) => v.id !== id)
              .slice(0, 6)
              .map((v) => (
                <button key={v.id} onClick={() => open(v)}>
                  <span className="thumb-wrap related-thumb">
                    <img src={v.image} alt="" />
                    <DurationBadge video={v} />
                  </span>
                  <span>
                    <strong>{v.title}</strong>
                    <small>
                      {v.author} · {v.category}
                    </small>
                  </span>
                </button>
              ))}
            {!recommended.some((v) => v.id !== id) && <p>Пока нет других видео</p>}
          </aside>
        </div>
      </>
    );
  else if (page === "player") body = <p>Видео недоступно.</p>;
  else if (page === "collections" && activeGroup?.name === "Смотреть позже")
    body = <WatchLater group={activeGroup} videos={visible} back={() => setGroup("")} open={open} update={updateGroup} />;
  else if (page === "collections" || page === "playlists")
    body = (
      <>
        <PageTitle
          actions={!activeGroup && <CreateButton kind={page} onClick={() => setCreateKind(page)} />}
          subtitle={
            activeGroup
              ? [activeGroup.visibility, activeGroup.description].filter(Boolean).join(" · ")
              : undefined
          }
          title={activeGroup?.name || (page === "collections" ? "Коллекции" : "Плейлисты")}
        />
        {activeGroup ? (
          <>
            <button onClick={() => setGroup("")}>← Назад</button>
            {activeGroup.visibility !== "Приватный" && (
              <a href={"?group=" + activeGroup.id}>Ссылка на подборку</a>
            )}
            {!activeGroup.items.length && !pickVideo ? (
              <EmptyShelf
                kind={page}
                title="Здесь пока нет видео"
                text="Выберите первый ролик для этой подборки."
                action="Добавить видео"
                onClick={() => setPickVideo(true)}
              />
            ) : (
              <select
                ref={pickRef}
                value=""
                aria-label="Добавить видео"
                onChange={(e) =>
                  updateGroup({
                    ...activeGroup,
                    items: [...activeGroup.items, Number(e.target.value)],
                  })
                }
              >
                <option value="">Добавить видео…</option>
                {visible
                  .filter((v) => !activeGroup.items.includes(v.id))
                  .map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.title}
                    </option>
                  ))}
              </select>
            )}
            {activeGroup.items.map((id, i) => {
              const v = visible.find((v) => v.id === id);
              if (!v) return null;
              return (
                <div className="row" key={id}>
                  <button onClick={() => open(v)}>
                    {i + 1}. {v.title}
                  </button>
                  <button
                    disabled={!i}
                    onClick={() => {
                      const a = [...activeGroup.items];
                      [a[i - 1], a[i]] = [a[i], a[i - 1]];
                      updateGroup({ ...activeGroup, items: a });
                    }}
                  >
                    Выше
                  </button>
                  <button
                    onClick={() =>
                      updateGroup({
                        ...activeGroup,
                        items: activeGroup.items.filter((x) => x !== id),
                      })
                    }
                  >
                    Убрать
                  </button>
                </div>
              );
            })}
          </>
        ) : (
          <>
            {!groups.some((g) => g.kind === page) && (
              <EmptyShelf
                kind={page}
                title={page === "playlists" ? "Плейлистов пока нет" : "Коллекций пока нет"}
                text={
                  page === "playlists"
                    ? "Соберите ролики и задайте порядок просмотра."
                    : "Соберите свои и сохранённые видео по одной теме."
                }
                action={page === "playlists" ? "Создать плейлист" : "Создать коллекцию"}
                onClick={() => setCreateKind(page)}
              />
            )}
            {groups
              .filter((g) => g.kind === page)
              .map((g) => (
                <button
                  key={g.id}
                  onClick={() => {
                    setPickVideo(false);
                    setGroup(g.id);
                  }}
                >
                  {g.name} · {g.items.length} видео
                </button>
              ))}
          </>
        )}
      </>
    );
  else if (page === "search") {
    const hits = speech.query === q ? speech.hits : [];
    const results = visible.filter(v => (!category || category === v.category) && (!tag || v.tags.includes(tag)) &&
      ([v.title, v.author, v.category, ...v.tags].join(" ").toLowerCase().includes(q) || (speech.query === q && speech.ids?.includes(v.id)) || hits.some(h => h.id === v.id)));
    body = (
      <>
        <PageTitle title="Поиск" />
        <div className="tools">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Видео, автор или фраза"
          />
          {[
            [
              category,
              setCategory,
              [...new Set(matches.concat(visible).map((v) => v.category))],
              "Все категории",
            ],
            [tag, setTag, [...new Set(visible.flatMap((v) => v.tags))], "Все теги"],
          ].map((row, i) => {
            const [value, set, options, label] = row as [
              string,
              (v: string) => void,
              string[],
              string,
            ];
            return (
              <select
                key={i}
                aria-label={label}
                value={value}
                onChange={(e) => set(e.target.value)}
              >
                <option value="">{label}</option>
                {options.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            );
          })}
        </div>
        {q && speech.query === q && speech.failed && <p role="alert">Не удалось выполнить поиск по субтитрам</p>}
        {results.length ? (
          <div className="studio-grid">
            {results.map((v) => (
              <div key={v.id}>
                <VideoCard video={v} onOpen={() => open(v)} />
                {hits.filter(h => h.id === v.id).map((h, i) => (
                  <button key={i} onClick={() => open(v, h.time)}>{clock(h.time)} · {h.text}</button>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <p className="empty">{q && speech.query !== q ? "Ищем в субтитрах…" : "Ничего не найдено"}</p>
        )}
      </>
    );
  } else if (page === "ai") {
    const target = visible.find(v => v.id === analysisId);
    body = <>
      <PageTitle title="Анализ видео" subtitle="Расшифровка речи и перевод субтитров" />
      <select aria-label="Видео для анализа" value={target?.id || ""} onChange={e => setAnalysisId(Number(e.target.value))}>
        <option value="" disabled>Выберите видео</option>
        {visible.map(v => <option value={v.id} key={v.id}>{v.title}</option>)}
      </select>
      {target && <Media key={target.id} clip={target} start={0} onProgress={() => {}} />}
    </>;
  } else if (page === "history")
    body = (
      <>
        <PageTitle title="История просмотров" />
        {!recent.some((h) => visible.some((v) => v.id === h.id)) && (
          <p>Вы пока не смотрели доступные видео</p>
        )}
        {recent.map((h) => {
          const video = visible.find((v) => v.id === h.id);
          if (!video) return null;
          return (
            <button className="history-entry" key={h.id} onClick={() => open(video, h.time)}>
              <span className="history-cover">
                <img src={video.image} alt="" loading="lazy" />
                <DurationBadge video={video} />
                {h.duration > 0 && (
                  <progress aria-label="Прогресс просмотра" value={h.time} max={h.duration} />
                )}
              </span>
              <span className="history-caption">
                <strong>{video.title}</strong>
                <small>{video.author}</small>
                <span>Продолжить с {clock(h.time)}</span>
              </span>
            </button>
          );
        })}
      </>
    );
  else if (page === "live") body = <>
    <PageTitle title="Прямая трансляция" />
    <Live user={user} accounts={m.accounts} />
  </>;
  else {
    const subs = page === "subscriptions";

    body = (
      <>
        <PageTitle title={subs ? "Подписки" : "Для вас"} />
        {subs ? grid(visible.filter((v) => m.follows.includes(user + ":" + v.owner))) :
          <FeedTabs accounts={m.accounts}>
            {recommended.map(v => <VideoCard key={v.id} video={v} onOpen={() => open(v)} />)}
          </FeedTabs>}
      </>
    );
  }
  return (
    <BookmarkContext.Provider value={{ items: watchLater?.items ?? [], toggle: toggleBookmark }}>
      <div className={collapsed ? "platform collapsed" : "platform"}>
      <Header
        onNavigate={navigate}
        avatar={m.branding[user]?.avatar}
        initials={name.slice(0, 1)}
        notices={m.notices[user] || []}
        query={query}
        setQuery={setQuery}
        theme={theme}
        toggleTheme={() => setTheme(theme === "dark" ? "light" : "dark")}
        notificationsOpen={bell}
        setNotificationsOpen={setBell}
        guest={user === "guest"}
        authenticate={register => {
          setAuth(register ? "register" : "login");
          navigate("profile");
        }}
        menuOpen={window.matchMedia("(min-width: 1024px)").matches ? !collapsed : menu}
        toggleMenu={() => {
          if (window.matchMedia("(min-width: 1024px)").matches) setCollapsed(v => !v);
          else setMenu(v => !v);
        }}
      />
      <Sidebar page={page} onNavigate={navigate} open={menu} close={() => setMenu(false)}
        model={m} videos={recommended} showChannel={showChannel} />
      <main className="platform-content">
        <div className={page === "home" ? "" : "studio"}>{body}</div>
      </main>
      </div>
      {createKind && (
        <CreateDialog
          kind={createKind}
          close={() => setCreateKind(null)}
          save={(name, description, visibility) => {
            if (createKind === "folder") {
              if (folders.some((x) => x.toLocaleLowerCase() === name.toLocaleLowerCase()))
                return "Раздел с таким названием уже есть";
              setM((s) => ({
                ...s,
                folders: { ...s.folders, [user]: [...(s.folders[user] || []), name] },
              }));
              setFolder(name);
              setSavedTab(false);
            } else {
              const id = crypto.randomUUID();
              const g = {
                id,
                name,
                description,
                visibility,
                items: [],
                kind: createKind,
                owner: user,
              };
              setM((s) => ({ ...s, groups: [...s.groups, g] }));
              setPickVideo(false);
              setGroup(id);
            }
          }}
        />
      )}
      {remove && (
        <div className="confirm studio" role="alertdialog">
          <div>
            <h2>Удалить «{remove.title}»?</h2>
            <button onClick={() => setRemove(null)}>Отмена</button>
            <button
              onClick={() => {
                setM((s) => ({
                  ...s,
                  clips: s.clips.filter((v) => v.id !== remove.id),
                  groups: s.groups.map((g) => ({
                    ...g,
                    items: g.items.filter((id) => id !== remove.id),
                  })),
                }));
                setRemove(null);
              }}
            >
              Удалить видео
            </button>
          </div>
        </div>
      )}
      {msg && (
        <div role="status" className="toast">
          {msg}
        </div>
      )}
    </BookmarkContext.Provider>
  );
}
