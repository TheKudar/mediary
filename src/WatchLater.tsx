import { ArrowLeft, ArrowUp, Clock3, LockKeyhole, Play, Plus, X } from "lucide-react";
import type { Clip, Group } from "./libraryTypes";
import "./watch-later.css";
import VideoPreview from "./VideoPreview";

export default function WatchLater({ group, videos, back, open, update }: {
  group: Group; videos: Clip[]; back: () => void; open: (clip: Clip) => void; update: (group: Group) => void;
}) {
  const queue = group.items.flatMap(id => videos.find(v => v.id === id) ?? []);
  const available = videos.filter(v => !group.items.includes(v.id));
  const first = queue[0];
  function moveUp(index: number) {
    const items = [...group.items];
    const from = items.indexOf(queue[index].id);
    const to = items.indexOf(queue[index - 1].id);
    [items[from], items[to]] = [items[to], items[from]];
    update({ ...group, items });
  }
  return <section className="later">
    <button className="later-back" onClick={back}><ArrowLeft size={16} />К коллекциям</button>
    <div className="later-layout">
      <header className="later-cover">
        {first?.image && <img src={first.image} alt="" />}
        <div className="later-cover-body">
          <Clock3 size={28} strokeWidth={1.6} />
          <h1>{group.name}</h1>
          <div className="later-meta">{group.visibility === "Приватный" && <LockKeyhole size={14} />}{group.visibility} · {queue.length} видео</div>
          {group.description && <p>{group.description}</p>}
          {first && <button className="later-play" onClick={() => open(first)}><Play size={16} fill="currentColor" />Смотреть с начала</button>}
          {group.visibility !== "Приватный" && <a href={"?group=" + group.id}>Ссылка на подборку</a>}
        </div>
      </header>
      <section className="later-queue" aria-label="Видео в коллекции">
        <header><h2>Видео в коллекции</h2>
          <label className="later-add"><Plus size={16} />Добавить видео
            <select aria-label="Добавить видео" value="" disabled={!available.length}
              onChange={e => update({ ...group, items: [...group.items, Number(e.target.value)] })}>
              <option value="" disabled>Выберите видео</option>
              {available.map(v => <option value={v.id} key={v.id}>{v.title}</option>)}
            </select>
          </label>
        </header>
        {queue.length ? <ol>{queue.map((v, i) => <li key={v.id}>
          <button className="later-video" onClick={() => open(v)}>
            <VideoPreview className="later-thumb" video={v}><small>{v.duration}</small></VideoPreview>
            <span className="later-info"><strong>{v.title}</strong><span>{v.author}</span></span>
          </button>
          <div className="later-actions">
            {i > 0 && <button aria-label={"Поднять выше: " + v.title} title="Поднять выше" onClick={() => moveUp(i)}><ArrowUp size={17} /></button>}
            <button aria-label={"Убрать из коллекции: " + v.title} title="Убрать из коллекции" onClick={() => update({ ...group, items: group.items.filter(id => id !== v.id) })}><X size={17} /></button>
          </div>
        </li>)}</ol> : <p className="later-empty">Здесь пока нет видео. Добавьте первый ролик в коллекцию.</p>}
      </section>
    </div>
  </section>;
}
