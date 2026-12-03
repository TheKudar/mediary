import { useEffect, useState } from "react";
import { Plot } from "./analytics/Plot";

type Publication = { id: number; title: string; image: string; duration: string; privacy?: string; qualityAvailable?: boolean };
type Day = { day: string; views: number; viewers: number };
type Visit = { id: number; date: number; user: string };

function calendarDay(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

export default function ChannelStats({ clips, visits, jobs, upload, details }: {
  clips: Publication[];
  visits?: Visit[];
  jobs: Record<number, string>;
  upload: () => void;
  details?: () => void;
}) {
  const [days, setDays] = useState(28);
  const [video, setVideo] = useState(0);
  const [tab, setTab] = useState("Аналитика");
  const [report, setReport] = useState<{ key: string; rows: Day[]; error?: string } | null>(null);
  const key = days + ":" + video;
  const selected = clips.find((v) => v.id === video);
  useEffect(() => {
    if (visits) return;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function read() {
      try {
        const res = await fetch("/api/stats?days=" + (2 * days) + "&video=" + video, { signal: abort.signal });
        if (!res.ok) throw Error();
        const rows: Day[] = await res.json();
        if (!abort.signal.aborted) setReport({ key, rows });
      } catch {
        if (!abort.signal.aborted) setReport({ key, rows: [], error: "Не удалось получить статистику" });
      } finally {
        if (!abort.signal.aborted) timer = setTimeout(read, 15000);
      }
    }
    void read();
    return () => { abort.abort(); clearTimeout(timer); };
  }, [days, video, key, visits]);

  const clipIds = clips.map((c) => c.id).join(",");
  const rankKey = days + ":" + clipIds;
  const [ranking, setRanking] = useState<{ key: string; counts: Record<number, number> | null } | null>(null);
  useEffect(() => {
    if (visits || (video && tab !== "Контент") || !clipIds) return;
    const controller = new AbortController();
    const ids = clipIds.split(",").map(Number);
    async function load() {
      const counts: Record<number, number> = {};
      for (let i = 0; i < ids.length; i += 4) {
        if (controller.signal.aborted) return;
        await Promise.all(ids.slice(i, i + 4).map(async (id) => {
          const res = await fetch("/api/stats?days=" + days + "&video=" + id, { signal: controller.signal });
          if (!res.ok) throw Error();
          const rows: Day[] = await res.json();
          counts[id] = rows.reduce((sum, r) => sum + Number(r.views), 0);
        }));
      }
      if (!controller.signal.aborted) setRanking({ key: rankKey, counts });
    }
    void load().catch(() => {
      if (!controller.signal.aborted) setRanking({ key: rankKey, counts: null });
    });
    return () => controller.abort();
  }, [clipIds, days, rankKey, visits, video, tab]);

  const dates = Array.from({ length: 2 * days }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - 2 * days + 1 + i);
    return calendarDay(date);
  });
  const currentDates = dates.slice(days);
  const localCounts: Record<number, number> = {};
  const ownIds = new Set(clips.map((c) => c.id));
  const buckets = new Map<string, { views: number; viewers: Set<string> }>();
  for (const visit of visits || []) {
    if (!ownIds.has(visit.id)) continue;
    const day = calendarDay(new Date(visit.date));
    if (day >= currentDates[0] && day <= currentDates[days - 1]) localCounts[visit.id] = (localCounts[visit.id] || 0) + 1;
    if (video && visit.id !== video) continue;
    const bucket = buckets.get(day) || { views: 0, viewers: new Set<string>() };
    bucket.views++;
    bucket.viewers.add(visit.user);
    buckets.set(day, bucket);
  }
  const remote = new Map(report?.rows.map((row) => [row.day, row]));
  const bothPeriods = dates.map((day) => {
    const local = buckets.get(day);
    return visits ? { views: local?.views || 0, viewers: local?.viewers.size || 0 } :
      { views: Number(remote.get(day)?.views || 0), viewers: Number(remote.get(day)?.viewers || 0) };
  });
  const rows = bothPeriods.slice(days);
  const previous = bothPeriods.slice(0, days).reduce((n, r) => n + r.views, 0);
  const counts = visits ? localCounts : ranking?.key === rankKey ? ranking.counts : undefined;
  const top = counts && clips.filter((c) => counts[c.id] > 0).sort((a, b) => counts[b.id] - counts[a.id]).slice(0, 3);
  const total = rows.reduce((sum, row) => sum + row.views, 0);
  const selectVideo = (id: number) => { setVideo(id); setTab("Аналитика"); };
  return <section className="creator-workspace">
    <header className="page-head mb-7 flex flex-wrap items-end justify-between gap-4">
      <h1>Студия автора</h1><button className="primary" onClick={upload}>Загрузить видео</button>
    </header>
    <nav className="tools creator-tabs" aria-label="Разделы студии">{["Аналитика", "Контент"].map((name) =>
      <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>{name}</button>)}</nav>
    {!clips.length ? <section className="creator-chart"><h2>На канале пока нет видео</h2><p>После первой публикации здесь появятся ролики и их статистика.</p></section> :
      tab === "Контент" ? <section><h2>Видео канала</h2><p className="report-period">Просмотры за {days} дн.</p>
      <div className="publication-grid">{clips.map((c) =>
        <button className="publication-card" key={c.id} onClick={() => selectVideo(c.id)} aria-label={"Аналитика: " + c.title}>
          <span className="publication-cover"><img src={c.image} alt="" /><span className="duration-badge">{c.duration}</span>
            <span className="analytics-action">Аналитика ↗</span></span>
          <span className="publication-info"><strong>{c.title}</strong>
            <small>{c.privacy}{counts && " · " + new Intl.NumberFormat("ru-RU").format(counts[c.id] || 0) + " просм."}</small>
            {jobs[c.id] === "Ошибка" && <small>Ошибка обработки</small>}
          </span>
        </button>)}</div>
    </section> : <>
      <h2>{selected ? selected.title : "Аналитика канала"}</h2>
      <div className="tools report-filters"><label>Видео <select value={video} onChange={(e) => setVideo(Number(e.target.value))}>
        <option value={0}>Весь канал</option>{clips.map((v) => <option key={v.id} value={v.id}>{v.title}</option>)}
      </select></label>
      <label>Период <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
        {[7, 28, 90, 365].map((n) => <option key={n} value={n}>{n} дней</option>)}
      </select></label></div>
      {!visits && report?.key !== key ? <p role="status">Загружаем статистику…</p> :
        !visits && report?.error ? <p role="alert">{report.error}</p> : <>
        <dl className="creator-kpis">
          <div><dt>Просмотры за период</dt><dd>{total.toLocaleString("ru-RU")}</dd>
            {previous > 0 && <small className="period-change">{new Intl.NumberFormat("ru-RU", { style: "percent", signDisplay: "exceptZero", maximumFractionDigits: 1 }).format((total - previous) / previous)} к предыдущим {days} дн.</small>}
          </div>
          <div><dt>Просмотры в день</dt><dd>{(total / days).toLocaleString("ru-RU", { maximumFractionDigits: 1 })}</dd></div>
          <div><dt>Максимум зрителей за день</dt><dd>{Math.max(...rows.map((r) => r.viewers))}</dd></div>
        </dl>
        <section className="creator-chart"><h2>Динамика просмотров</h2>
          {total ? <Plot title="Просмотры и уникальные зрители по дням" labels={currentDates.map((day) => day.slice(5).split("-").reverse().join("."))}
            series={[{ label: "Просмотры", data: rows.map((r) => r.views) },
              { label: "Зрители за день", secondary: true, data: rows.map((r) => r.viewers) }]} /> :
            <p>За выбранный период просмотров пока нет.</p>}
        </section>
        {!video && total > 0 && <section className="top-clips"><h2>Самые просматриваемые видео</h2>
          {counts === undefined ? <p role="status">Загружаем видео…</p> : counts === null ? <p>Статистика по роликам недоступна.</p> :
            top?.length ? top.map((c) => <button key={c.id} onClick={() => selectVideo(c.id)}>
              <img src={c.image} alt="" /><strong>{c.title}</strong><span>{counts[c.id].toLocaleString("ru-RU")} просм.</span>
            </button>) : <p>Нет доступных роликов с просмотрами.</p>}
        </section>}
      </>}
      {details && <button onClick={details}>Открыть демонстрационный отчёт</button>}
    </>}
  </section>;
}
