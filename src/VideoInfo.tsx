import { useRef, useState, type Dispatch, type SetStateAction, type ReactNode } from "react";
import {
  Bookmark,
  Check,
  Eye,
  Heart,
  ListPlus,
  LogIn,
  MessageCircle,
  Send,
  Share2,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import type { Clip, Model } from "./libraryTypes";

type Context = { clip: Clip; model: Model; user: string; notify: (message: string) => void };

function Avatar({ name, image }: { name: string; image?: string }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return (
    <span className="watch-avatar" aria-hidden="true">
      {image ? (
        <img src={image} alt="" />
      ) : name === "Mediary Studio" ? (
        <span className="brand-mark" />
      ) : (
        initials
      )}
    </span>
  );
}

export function VideoInfo({
  clip,
  model,
  user,
  notify,
  openChannel,
  toggle,
  reactTo,
  collection,
}: Context & {
  openChannel: () => void;
  toggle: (key: "saved" | "follows", value: string) => void;
  reactTo: (key: "likes" | "dislikes") => void;
  collection: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const author = clip.owner === "demo" ? "Демоавтор" : clip.author;
  const saved = model.saved.includes(user + ":" + clip.id);
  const following = model.follows.includes(user + ":" + clip.owner);
  const topics = [...new Set([...(clip.topics || []), ...(clip.tags || [])])].filter(
    (t) => t && t !== clip.category,
  );
  const short = clip.description?.slice(0, 245).split("\n").slice(0, 4).join("\n");
  const long = short !== clip.description || topics.length > 6;
  async function share() {
    const link = new URL(location.pathname, location.origin);
    link.searchParams.set("video", String(clip.id));
    try {
      await navigator.clipboard.writeText(link.href);
      setCopied(true);
      notify("Ссылка на видео скопирована");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Скопируйте ссылку на видео", link.href);
    }
  }
  return (
    <div className="watch-info">
      <h1>{clip.title}</h1>
      <div className="watch-meta">
        {clip.category && <span className="watch-category">{clip.category}</span>}
        {clip.views && (
          <span>
            {clip.owner !== "Mediary Studio" && <Eye size={15} />}
            {clip.views}
          </span>
        )}
        {clip.date && <span>{clip.date}</span>}
      </div>
      <div className="watch-toolbar">
        <div className="watch-creator">
          <button className="watch-profile" onClick={openChannel} title={"Канал · " + author}>
            <Avatar name={author} image={model.branding[clip.owner]?.avatar} />
            <strong>{author}</strong>
          </button>
          {clip.owner !== user && (
            <button
              className="watch-follow"
              aria-pressed={following}
              title={following ? "Отписаться" : "Подписаться"}
              onClick={() => toggle("follows", user + ":" + clip.owner)}
            >
              {following ? <Check size={16} /> : <Heart size={16} />}
              {following ? "Вы подписаны" : "Подписаться"}
            </button>
          )}
        </div>
        <div className="watch-actions">
          <div className="vote-group">
            {(["likes", "dislikes"] as const).map((key) => (
              <button
                key={key}
                aria-pressed={model[key].includes(user + ":" + clip.id)}
                title={key === "likes" ? "Нравится" : "Не нравится"}
                aria-label={key === "likes" ? "Нравится" : "Не нравится"}
                onClick={() => reactTo(key)}
              >
                {key === "likes" ? <ThumbsUp size={17} /> : <ThumbsDown size={17} />}
                {model[key].filter((v) => v.endsWith(":" + clip.id)).length}
              </button>
            ))}
          </div>
          <button
            title={saved ? "Убрать из сохранённых" : "Сохранить видео"}
            aria-label={saved ? "Убрать из сохранённых" : "Сохранить видео"}
            aria-pressed={saved}
            onClick={() => toggle("saved", user + ":" + clip.id)}
          >
            <Bookmark size={17} fill={saved ? "currentColor" : "none"} />
            <span>{saved ? "Сохранено" : "Сохранить"}</span>
          </button>
          <label className="watch-collection" title="Добавить в подборку">
            <ListPlus size={19} />
            {collection}
          </label>
          <button title="Скопировать ссылку на видео" aria-label="Поделиться" onClick={share}>
            {copied ? <Check size={17} /> : <Share2 size={17} />}
          </button>
        </div>
      </div>
      {(clip.description || topics.length > 0) && (
        <section className="watch-description">
          <h2>Описание</h2>
          {clip.description && (
            <p>{!expanded && short !== clip.description ? short + "…" : clip.description}</p>
          )}
          {!!topics.length && (
            <div>
              {topics.slice(0, expanded ? undefined : 6).map((topic) => (
                <span key={topic}>{topic}</span>
              ))}
            </div>
          )}
          {long && (
            <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              {expanded ? "Свернуть" : "Показать ещё"}
            </button>
          )}
        </section>
      )}
    </div>
  );
}

export function VideoComments({
  clip,
  model,
  user,
  notify,
  update,
}: Context & { update: Dispatch<SetStateAction<Model>> }) {
  const comments = model.comments.filter((c) => c.id === clip.id);
  const list = useRef<HTMLDivElement>(null);
  const [sending, setSending] = useState(false);
  async function remove(key: string) {
    try {
      const response = await fetch("/api/comments/" + clip.id + "/" + encodeURIComponent(key), {
        method: "DELETE",
      });
      if (!response.ok) throw Error();
      update((s) => ({
        ...s,
        comments: s.comments.filter((c) => c.key !== key || c.authorId !== user),
      }));
    } catch {
      notify("Не удалось удалить комментарий");
    }
  }
  async function send(form: HTMLFormElement) {
    const text = String(new FormData(form).get("text")).trim();
    if (!text || sending) return;
    setSending(true);
    try {
      const response = await fetch("/api/comments/" + clip.id, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!response.ok) throw Error();
      const comment = await response.json();
      update((s) =>
        s.comments.some((c) => c.key === comment.key)
          ? s
          : { ...s, comments: [...s.comments, comment] },
      );
      form.reset();
      requestAnimationFrame(() => {
        if (list.current) list.current.scrollTop = list.current.scrollHeight;
      });
    } catch {
      notify("Не удалось отправить комментарий");
    } finally {
      setSending(false);
    }
  }
  return (
    <section className="watch-discussion">
      <h2>
        <MessageCircle size={19} />
        Комментарии <span>{comments.length}</span>
      </h2>
      <div className="watch-messages" ref={list}>
        {comments.length === 0 && (
          <div className="watch-empty">
            <span>
              <MessageCircle size={24} />
            </span>
            <strong>Комментариев пока нет</strong>
            <p>Начните обсуждение видео</p>
          </div>
        )}
        {comments.map((c, i) => {
          const name = model.accounts.find((a) => a.id === c.authorId)?.name || c.user;
          return (
            <article key={c.key || i}>
              <Avatar
                name={name}
                image={c.authorId ? model.branding[c.authorId]?.avatar : undefined}
              />
              <div>
                <strong>{name}</strong>
                {c.authorId === clip.owner && <small>Автор</small>}
                <p>{c.text}</p>
              </div>
              {c.authorId === user && c.key && (
                <button
                  onClick={() => remove(c.key!)}
                  aria-label="Удалить комментарий"
                  title="Удалить"
                >
                  <Trash2 size={15} />
                </button>
              )}
            </article>
          );
        })}
      </div>
      {user === "guest" ? (
        <a className="comment-login" href={"?login&next=video&id=" + clip.id}>
          <LogIn size={16} />
          Войти, чтобы комментировать
        </a>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send(e.currentTarget);
          }}
        >
          <input
            aria-label="Ваш комментарий"
            name="text"
            placeholder="Ваш комментарий"
            maxLength={4000}
            required
            readOnly={sending}
          />
          <button aria-label="Отправить" title="Отправить" disabled={sending}>
            <Send size={17} />
          </button>
        </form>
      )}
    </section>
  );
}
