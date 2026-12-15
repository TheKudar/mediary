import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import {
  Camera,
  Check,
  ChevronRight,
  Heart,
  Layers,
  LogOut,
  MessageSquare,
  MonitorPlay,
  Pencil,
  Plus,
  Radio,
  Share2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { LiveChat } from "./Live";
import LivePlayer from "./LivePlayer";
import { useStreams } from "./LiveRecommendations";
import { imageCover } from "./videoDetails";
import type { Account, Clip, Model } from "./libraryTypes";

type Brand = Model["branding"][string];
type Props = {
  owner: string;
  user: string;
  model: Model;
  update: Dispatch<SetStateAction<Model>>;
  videos: Clip[];
  grid: (videos: Clip[]) => ReactNode;
  upload: () => void;
  createGroup: () => void;
  follow: () => void;
  notify: (message: string) => void;
  logout: () => void;
};

function Avatar({ name, image }: { name: string; image?: string }) {
  return (
    <span className="channel-avatar" aria-hidden="true">
      {image ? (
        <img className="channel-mini" src={image} alt="" />
      ) : name === "Mediary Studio" ? (
        <span className="brand-mark" />
      ) : (
        name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((word) => word[0])
          .join("")
          .toUpperCase()
      )}
    </span>
  );
}

function Cover({ banner, children }: { banner?: string; children?: ReactNode }) {
  return (
    <div className="channel-cover">
      {banner && (
        <img
          src={banner}
          className="absolute inset-0 size-full object-cover"
          alt="Обложка канала"
        />
      )}
      {children}
    </div>
  );
}

function EditProfile({
  account,
  brand,
  update,
  close,
  logout,
}: {
  account: Account;
  brand: Brand;
  update: Props["update"];
  close: () => void;
  logout: Props["logout"];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(brand);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  function picker(key: "avatar" | "banner") {
    const label = key === "avatar" ? "Изменить аватар" : "Изменить обложку";
    return (
      <label title={label} className="channel-camera">
        <Camera size={17} />
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label={label}
          disabled={busy}
          className="sr-only"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            e.target.value = "";
            setBusy(true);
            setError("");
            try {
              const data =
                key === "avatar"
                  ? await imageCover(file, 192, 192)
                  : await imageCover(file, 1200, 320);
              setDraft((prev) => ({ ...prev, [key]: data }));
            } catch {
              setError("Не удалось прочитать изображение. Выберите JPG, PNG или WebP.");
            } finally {
              setBusy(false);
            }
          }}
        />
      </label>
    );
  }
  return (
    <dialog
      className="channel-editor"
      aria-labelledby="profile-heading"
      ref={dialog}
      onCancel={close}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fields = new FormData(e.currentTarget);
          const name = String(fields.get("name")).trim();
          if (!name) return setError("Введите имя профиля");
          const description = String(fields.get("description")).trim();
          const interests = fields.getAll("interests").map(String);
          update((s) => ({
            ...s,
            accounts: s.accounts.map((a) => (a.id === account.id ? { ...a, name, interests } : a)),
            clips: s.clips.map((v) => (v.owner === account.id ? { ...v, author: name } : v)),
            branding: { ...s.branding, [account.id]: { ...draft, description } },
          }));
          close();
        }}
      >
        <header className="flex items-center justify-between">
          <h2 id="profile-heading" className="text-xl font-bold">
            Изменить профиль
          </h2>
          <button type="button" className="action-glyph" onClick={close} aria-label="Закрыть">
            <X size={19} />
          </button>
        </header>
        <div>
          <Cover banner={draft.banner}>{picker("banner")}</Cover>
          <div className="flex items-center gap-4 px-3">
            <div className="relative -mt-7">
              <Avatar name={account.name} image={draft.avatar} />
              {picker("avatar")}
            </div>
            <span className="min-w-0 truncate text-sm text-[var(--muted)]">{account.email}</span>
          </div>
        </div>
        <label>
          Имя профиля
          <input name="name" required maxLength={100} defaultValue={account.name} />
        </label>
        <label>
          Описание канала
          <textarea
            name="description"
            maxLength={1000}
            rows={3}
            defaultValue={brand.description}
            placeholder="Расскажите зрителям о своём канале"
          />
        </label>
        <InterestFields selected={account.interests} />
        {error && <p role="alert">{error}</p>}
        <footer className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-4">
          <button
            type="button"
            className="mr-auto flex items-center gap-2 py-2 text-sm font-semibold text-[var(--muted)] hover:text-[var(--text)]"
            onClick={logout}
          >
            <LogOut size={16} />
            Выйти
          </button>
          <button type="button" className="channel-button" onClick={close}>
            Отмена
          </button>
          <button className="green-button" disabled={busy}>
            Сохранить изменения
          </button>
        </footer>
      </form>
    </dialog>
  );
}

const plural = new Intl.PluralRules("ru");
function subscribers(count: number) {
  const form = plural.select(count);
  return count + (form === "one" ? " подписчик" : form === "few" ? " подписчика" : " подписчиков");
}

export default function ChannelPage({
  owner,
  user,
  model,
  update,
  videos,
  grid,
  upload,
  createGroup,
  follow,
  notify,
  logout,
}: Props) {
  const [tab, setTab] = useState("Главная");
  const [editing, setEditing] = useState(false);
  const [chat, setChat] = useState(() => window.matchMedia("(min-width: 1200px)").matches);
  const { active, failed } = useStreams();
  const stream = active?.find((item) => item.channel === owner);
  const account = model.accounts.find((a) => a.id === owner);
  const mine = user === owner && user !== "guest";
  const name = account?.name || videos[0]?.author;
  if (!name) return <p className="empty">Канал не найден</p>;
  const brand = model.branding[owner] || {};
  const following = model.follows.includes(user + ":" + owner);
  const groups = model.groups.filter((g) => g.owner === owner);
  const posts = model.posts.filter((p) => p.owner === owner);
  const liveUrl = "?live=" + encodeURIComponent(owner);
  async function share() {
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set("channel", owner);
    try {
      await navigator.clipboard.writeText(url.href);
      notify("Ссылка на канал скопирована");
    } catch {
      window.prompt("Скопируйте ссылку на канал", url.href);
    }
  }
  const home = tab === "Главная";
  return (
    <section className="channel-page">
      <div className="channel-layout">
        <div className="channel-main">
          {stream ? (
            <>
              <LivePlayer channel={owner} />
              {account?.stream && <div className="stream-caption">
                <strong>{account.stream.title}</strong>
                <span>{account.stream.category}</span>
              </div>}
            </>
          ) : (
            <Cover banner={brand.banner}>
              {account && (
                <span className="channel-status" role="status">
                  <span className="size-2 rounded-full bg-zinc-400" />
                  {failed ? "Статус недоступен" : active ? "Не в эфире" : "Проверяем эфир…"}
                </span>
              )}
            </Cover>
          )}
          <div className="channel-heading">
            <div className="flex min-w-0 flex-1 items-center gap-4">
              <Avatar name={name} image={brand.avatar} />
              <div className="min-w-0">
                <h1 className="truncate font-extrabold" title={name}>
                  {name}
                </h1>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {account?.subscribers != null && <>{subscribers(account.subscribers)} · </>}
                  {videos.length} видео
                </p>
              </div>
            </div>
            <div className="channel-actions">
              {mine ? (
                <>
                  <a className="green-button" href={liveUrl}>
                    <Radio size={17} />
                    {stream ? "К эфиру" : "Настроить эфир"}
                  </a>
                  <button className="channel-button" onClick={() => setEditing(true)}>
                    <Pencil size={16} />
                    Изменить профиль
                  </button>
                </>
              ) : (
                <button
                  className={following ? "channel-button" : "green-button"}
                  aria-pressed={following}
                  title={following ? "Отписаться" : "Подписаться"}
                  onClick={follow}
                >
                  {following ? <Check size={16} /> : <Heart size={16} />}
                  {following ? "Вы подписаны" : "Подписаться"}
                </button>
              )}
              <button
                className="channel-button"
                aria-label="Поделиться каналом"
                title="Поделиться каналом"
                onClick={share}
              >
                <Share2 size={17} />
              </button>
              {account && !chat && (
                <button
                  className="channel-button"
                  onClick={() => setChat(true)}
                  aria-label="Открыть чат"
                  title="Открыть чат"
                >
                  <MessageSquare size={17} />
                </button>
              )}
            </div>
          </div>
          <div className="channel-content">
            <nav className="channel-tabs scrollbar-hide" aria-label="Разделы канала">
              {["Главная", "Описание", "Видео", "Подборки", "Сообщество"].map((label) => (
                <button key={label} aria-pressed={label === tab} onClick={() => setTab(label)}>
                  {label}
                </button>
              ))}
            </nav>
            {tab === "Описание" && (
              <article className="channel-panel">
                <h2>О канале</h2>
                <p>{brand.description || "Автор пока не добавил описание."}</p>
              </article>
            )}
            {(home || tab === "Видео") &&
              (videos.length ? (
                <>
                  {home && (
                    <div className="flex items-center justify-between">
                      <h2>Видео канала</h2>
                      <button
                        className="flex items-center gap-1 text-sm font-semibold text-[var(--accent-text)]"
                        onClick={() => setTab("Видео")}
                      >
                        Все видео <ChevronRight size={16} />
                      </button>
                    </div>
                  )}
                  {grid(home ? videos.slice(0, 6) : videos)}
                </>
              ) : (
                <div className="channel-empty">
                  <MonitorPlay size={38} strokeWidth={1.6} />
                  <h2>На канале пока нет видео</h2>
                  {mine && (
                    <button className="channel-button" onClick={upload}>
                      <Upload size={16} />
                      Загрузить видео
                    </button>
                  )}
                </div>
              ))}
            {(tab === "Подборки" || (home && groups.length > 0)) && (
              <section className="grid gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2>Подборки</h2>
                  {mine && (
                    <button className="channel-button" onClick={createGroup}>
                      <Plus size={16} />
                      Создать коллекцию
                    </button>
                  )}
                </div>
                {!groups.length && (
                  <p className="text-sm text-[var(--muted)]">Доступных подборок пока нет.</p>
                )}
                {groups.map((group) => (
                  <a
                    className="channel-group"
                    href={"?group=" + encodeURIComponent(group.id)}
                    key={group.id}
                  >
                    <Layers size={20} />
                    <div className="min-w-0 flex-1">
                      <strong className="block truncate">{group.name}</strong>
                      <small className="text-[var(--muted)]">
                        {group.items.length} видео
                        {mine && group.visibility && " · " + group.visibility}
                      </small>
                    </div>
                    <ChevronRight size={18} />
                  </a>
                ))}
              </section>
            )}
            {(tab === "Сообщество" || (home && posts.length > 0)) && (
              <section className="grid gap-4">
                <h2>{home ? "Последняя запись" : "Сообщество"}</h2>
                {mine && !home && (
                  <form
                    className="channel-panel"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const text = String(new FormData(e.currentTarget).get("post")).trim();
                      if (!text) return;
                      const post = { id: crypto.randomUUID(), owner, text, date: Date.now() };
                      update((s) => ({ ...s, posts: [post, ...s.posts] }));
                      e.currentTarget.reset();
                    }}
                  >
                    <textarea
                      name="post"
                      required
                      maxLength={5000}
                      rows={3}
                      aria-label="Новая запись"
                      placeholder="Чем хотите поделиться?"
                    />
                    <button className="green-button justify-self-end">Опубликовать</button>
                  </form>
                )}
                {!posts.length && (
                  <p className="text-sm text-[var(--muted)]">На канале пока нет записей</p>
                )}
                {(home ? posts.slice(0, 1) : posts).map((post) => (
                  <article className="channel-panel" key={post.id}>
                    <header className="flex items-center gap-3">
                      <Avatar name={name} image={brand.avatar} />
                      <div className="min-w-0 flex-1">
                        <strong className="block truncate">{name}</strong>
                        <time
                          className="text-xs text-[var(--muted)]"
                          dateTime={new Date(post.date).toISOString()}
                        >
                          {new Date(post.date).toLocaleString("ru-RU")}
                        </time>
                      </div>
                      {mine && (
                        <button
                          className="action-glyph"
                          aria-label="Удалить запись"
                          title="Удалить запись"
                          onClick={() =>
                            update((s) => ({
                              ...s,
                              posts: s.posts.filter((p) => p.owner !== owner || p.id !== post.id),
                            }))
                          }
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </header>
                    <p>{post.text}</p>
                  </article>
                ))}
              </section>
            )}
          </div>
        </div>
        {account && chat && (
          <div className="channel-chat studio">
            <LiveChat channel={owner} user={user} onClose={() => setChat(false)} />
          </div>
        )}
      </div>
      {mine && account && editing && (
        <EditProfile
          account={account}
          brand={brand}
          update={update}
          close={() => setEditing(false)}
          logout={logout}
        />
      )}
    </section>
  );
}

export const interestOptions = [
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
export function InterestFields({ selected = [] }: { selected?: string[] }) {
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
