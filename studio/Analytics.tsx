import { useEffect, useRef, useState } from "react";
import Chart from "chart.js/auto";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Clock3,
  Eye,
  Film,
  MessageSquare,
  Users,
  Video,
} from "lucide-react";
import type { Clip } from "../src/libraryTypes";
import {
  count,
  daysFrom,
  decimal,
  emptyPeriod,
  formatDay,
  metrics,
  rate,
  videoRows,
  watchTime,
  type Day,
  type Metric,
  type Report,
} from "./data";

type VideoRow = ReturnType<typeof videoRows>[number];

export function Thumbnail({ clip }: { clip: Clip }) {
  return (
    <span className="thumb">
      {clip.image ? (
        <img src={clip.image} alt="" loading="lazy" />
      ) : clip.owner === "demo" ? (
        <span
          className="demo-cover"
          style={{
            backgroundPosition: `${((clip.id - 1) % 2) * 100}% ${Math.floor((clip.id - 1) / 2) * 50}%`,
          }}
        />
      ) : (
        <Film size={19} />
      )}
      {clip.duration && <small>{clip.duration}</small>}
    </span>
  );
}

function Trend({ value, previous }: { value: number; previous: number }) {
  if (!previous)
    return (
      <small className="trend neutral">
        {value ? "Нет данных для сравнения" : "Без изменений"}
      </small>
    );
  const diff = ((value - previous) / previous) * 100;
  const Icon = diff >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <small className={`trend ${diff > 0 ? "up" : diff < 0 ? "down" : "neutral"}`}>
      {diff !== 0 && <Icon size={14} />} {diff > 0 ? "+" : ""}
      {decimal(diff)}% <span>к прошлому периоду</span>
    </small>
  );
}

function TrendChart({ rows, earlier, metric }: { rows: Day[]; earlier: Day[]; metric: Metric }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!canvas.current) return;
    const ctx = canvas.current.getContext("2d");
    if (!ctx) return;
    const styles = getComputedStyle(canvas.current);
    const color = (name: string) => styles.getPropertyValue(name).trim();
    const accent = color("--accent-text");
    const fill = ctx.createLinearGradient(0, 0, 0, canvas.current.clientHeight);
    fill.addColorStop(0, accent + "48");
    fill.addColorStop(1, accent + "00");
    const ticks = { color: color("--muted"), font: { family: styles.fontFamily, size: 11 } };
    const chart = new Chart(ctx, {
      type: "line",
      data: {
        labels: rows.map((row) => formatDay(row.day)),
        datasets: [
          {
            label: metrics[metric],
            data: rows.map((row) => row[metric]),
            borderColor: accent,
            pointBackgroundColor: accent,
            backgroundColor: fill,
            fill: true,
            borderWidth: 2.5,
            pointRadius: 0,
            pointHoverRadius: 4,
            tension: 0.3,
          },
          {
            label: "Прошлый период",
            data: earlier.map((row) => row[metric]),
            borderColor: color("--previous"),
            borderDash: [4, 5],
            borderWidth: 1.5,
            pointRadius: 0,
            pointHoverRadius: 3,
            tension: 0.3,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        interaction: { intersect: false, mode: "index" },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "#1b1e22",
            borderColor: "#383f43",
            borderWidth: 1,
            padding: 11,
            usePointStyle: true,
            callbacks: {
              label: ({ datasetIndex, raw }) =>
                `${datasetIndex ? "Прошлый период" : metrics[metric]}: ${metric === "seconds" ? watchTime(Number(raw)) : count(Number(raw))}`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: { ...ticks, maxTicksLimit: 7, maxRotation: 0 },
          },
          y: {
            beginAtZero: true,
            border: { display: false },
            grid: { color: color("--border") },
            ticks: {
              ...ticks,
              maxTicksLimit: 5,
              precision: 0,
              callback: (value) =>
                metric === "seconds" ? watchTime(Number(value)) : count(Number(value)),
            },
          },
        },
      },
    });
    return () => chart.destroy();
  }, [rows, earlier, metric]);
  return (
    <div className="chart-area">
      <canvas ref={canvas} role="img" aria-label={`График: ${metrics[metric]}`} />
    </div>
  );
}

function Sparkline({ rows, metric }: { rows: Day[]; metric: Metric }) {
  const values = rows.map((row) => row[metric]);
  const max = Math.max(...values);
  if (!max || values.length < 2) return null;
  const min = Math.min(...values);
  const points = values
    .map(
      (value, i) =>
        `${(i * 100) / (values.length - 1)},${29 - (26 * (value - min)) / (max - min || 1)}`,
    )
    .join(" ");
  return (
    <svg className="sparkline" viewBox="0 0 100 32" aria-hidden="true">
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function AudienceSplit({ viewers, returning }: { viewers: number; returning: number }) {
  const percent = viewers ? (100 * returning) / viewers : 0;
  return (
    <article className="panel audience-card">
      <h2>Состав аудитории</h2>
      <p className="subtitle">Зрители за выбранный период</p>
      <div
        className="donut"
        role="img"
        aria-label={`Всего зрителей: ${viewers}, вернулись: ${returning}`}
        style={{
          background: viewers
            ? `conic-gradient(var(--accent-text) 0 ${100 - percent}%, var(--returning) ${100 - percent}% 100%)`
            : "var(--surface-3)",
        }}
      >
        <div>
          <strong>{count(viewers)}</strong>
          <small>зрителей</small>
        </div>
      </div>
      <div className="audience-legend">
        <div>
          <span>
            <i />
            Новые
          </span>
          <strong>{count(viewers - returning)}</strong>
        </div>
        <div>
          <span>
            <i />
            Вернувшиеся
          </span>
          <strong>{count(returning)}</strong>
        </div>
      </div>
    </article>
  );
}

function Ranking({ videos, choose }: { videos: VideoRow[]; choose: (id: number) => void }) {
  const ranked = [...videos]
    .filter((video) => video.views > 0)
    .sort((a, b) => b.views - a.views)
    .slice(0, 5);
  return (
    <article className="panel ranking">
      <div className="panel-heading">
        <div>
          <h2>Популярные видео</h2>
          <p className="subtitle">По просмотрам за выбранный период</p>
        </div>
        <Video size={20} />
      </div>
      {ranked.length ? (
        <ol>
          {ranked.map((row) => (
            <li key={row.id}>
              <button onClick={() => choose(row.id)}>
                <Thumbnail clip={row.clip} />
                <span>
                  <strong>{row.clip.title}</strong>
                  <small>{row.clip.category}</small>
                </span>
                <b>{count(row.views)}</b>
                <ArrowUpRight size={16} />
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <Empty icon={Film} text="Здесь появятся видео с просмотрами" />
      )}
    </article>
  );
}

function ActivityGrid({ report }: { report: Report }) {
  const [picked, setPicked] = useState<number>();
  const labels = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
  const values = new Map(
    report.activity.map((cell) => [cell.weekday * 24 + cell.hour, cell.views]),
  );
  const max = Math.max(1, ...values.values());
  return (
    <article className="panel activity">
      <div className="panel-heading">
        <div>
          <h2>Когда смотрят видео</h2>
          <p className="subtitle">Просмотры по дням недели и часам, UTC</p>
        </div>
        <Clock3 size={20} />
      </div>
      <div className="heat-scroll">
        <div className="heat-grid">
          <div className="heat-hours">
            <span />
            {[0, 4, 8, 12, 16, 20].map((hour) => (
              <span key={hour}>{String(hour).padStart(2, "0")}:00</span>
            ))}
          </div>
          {labels.map((label, day) => (
            <div className="heat-row" key={label}>
              <span>{label}</span>
              {Array.from({ length: 24 }, (_, hour) => {
                const value = values.get((day + 1) * 24 + hour) ?? 0;
                return (
                  <span
                    key={hour}
                    className="heat-cell"
                    onPointerEnter={() => setPicked(day * 24 + hour)}
                    onClick={() => setPicked(day * 24 + hour)}
                    data-picked={picked === day * 24 + hour}
                    title={`${label} · ${String(hour).padStart(2, "0")}:00 UTC · ${count(value)}`}
                    style={{
                      backgroundColor: value
                        ? `color-mix(in srgb, var(--accent-text) ${13 + (87 * value) / max}%, var(--surface-2))`
                        : "var(--surface-2)",
                    }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <p className="subtitle">
        {!report.activity.length
          ? "За этот период просмотров пока нет."
          : picked === undefined
            ? "Выберите ячейку, чтобы увидеть число просмотров."
            : `${labels[Math.floor(picked / 24)]} · ${String(picked % 24).padStart(2, "0")}:00 UTC · Просмотры: ${count(values.get(picked + 24) ?? 0)}`}
      </p>
    </article>
  );
}

export function Empty({ icon: Icon = BarChart3, text }: { icon?: typeof BarChart3; text: string }) {
  return (
    <div className="empty">
      <span>
        <Icon size={23} />
      </span>
      <p>{text}</p>
    </div>
  );
}

export default function Analytics({
  report,
  clips,
  metric,
  setMetric,
  page,
  choose,
}: {
  report: Report;
  clips: Clip[];
  metric: Metric;
  setMetric: (metric: Metric) => void;
  page: "overview" | "audience" | "activity";
  choose: (id: number) => void;
}) {
  const rows = daysFrom(report);
  const earlier = daysFrom(report, true);
  const current = report.periods.find((period) => period.current) ?? emptyPeriod;
  const previous = report.periods.find((period) => !period.current) ?? emptyPeriod;
  const comments = rows.reduce((sum, row) => sum + row.comments, 0);
  const previousComments = earlier.reduce((sum, row) => sum + row.comments, 0);
  const cards = [
    {
      id: "views",
      icon: Eye,
      value: current.views,
      previous: previous.views,
      label: count(current.views),
    },
    {
      id: "viewers",
      icon: Users,
      value: current.viewers,
      previous: previous.viewers,
      label: count(current.viewers),
    },
    {
      id: "seconds",
      icon: Clock3,
      value: current.seconds,
      previous: previous.seconds,
      label: current.measured ? watchTime(current.seconds) : "—",
    },
    {
      id: "comments",
      icon: MessageSquare,
      value: comments,
      previous: previousComments,
      label: count(comments),
    },
  ] as const;
  const selected = page === "audience" ? "viewers" : page === "activity" ? "comments" : metric;
  const ranked = videoRows(clips, report);
  const chart = (
    <article className="panel chart-panel">
      <div className="panel-heading chart-heading">
        <div>
          <h2>{page === "overview" ? "Динамика канала" : metrics[selected] + " по дням"}</h2>
          <p className="subtitle">
            {formatDay(report.start)} — {formatDay(report.end)}
          </p>
        </div>
        <div className="chart-legend">
          <span>
            <i />
            Текущий период
          </span>
          <span>
            <i />
            Прошлый период
          </span>
        </div>
      </div>
      <TrendChart rows={rows} earlier={earlier} metric={selected} />
    </article>
  );

  if (page === "audience")
    return (
      <div className="stack">
        <article className="panel detail-metrics">
          <div>
            <small>Подписчики канала сейчас</small>
            <strong>{count(report.subscribers)}</strong>
          </div>
          <div>
            <small>Просмотров на зрителя</small>
            <strong>{current.viewers ? decimal(current.views / current.viewers) : "—"}</strong>
          </div>
          <div>
            <small>Доля вернувшихся зрителей</small>
            <strong>{rate(current.returning, current.viewers)}</strong>
          </div>
        </article>
        <div className="dashboard-grid">
          {chart}
          <AudienceSplit viewers={current.viewers} returning={current.returning} />
        </div>
        <ActivityGrid report={report} />
      </div>
    );
  if (page === "activity")
    return (
      <div className="stack">
        <article className="panel detail-metrics">
          <div>
            <small>Смотрели в среднем</small>
            <strong>
              {current.measured ? watchTime(current.seconds / current.measured) : "—"}
            </strong>
          </div>
          <div>
            <small>Посмотрели ≥ 90% видео</small>
            <strong>{rate(current.completed, current.measured)}</strong>
          </div>
          <div>
            <small>Просмотры с замером времени</small>
            <strong>{count(current.measured)}</strong>
          </div>
        </article>
        <article className="panel">
          <h2>Реакции на видео</h2>
          <p className="subtitle">Текущие счётчики за всё время</p>
          <div className="detail-metrics">
            <div>
              <small>Отметки «Нравится»</small>
              <strong>{count(report.reactions.reduce((sum, item) => sum + item.likes, 0))}</strong>
            </div>
            <div>
              <small>Отметки «Не нравится»</small>
              <strong>
                {count(report.reactions.reduce((sum, item) => sum + item.dislikes, 0))}
              </strong>
            </div>
            <div>
              <small>Сохранения</small>
              <strong>{count(report.reactions.reduce((sum, item) => sum + item.saves, 0))}</strong>
            </div>
          </div>
        </article>
        <div className="dashboard-grid">
          {chart}
          <Ranking videos={ranked} choose={choose} />
        </div>
        <ActivityGrid report={report} />
      </div>
    );
  return (
    <div className="stack">
      <div className="metric-grid">
        {cards.map(({ id, icon: Icon, label, value, previous: before }) => (
          <button
            key={id}
            className="metric-card"
            aria-pressed={metric === id}
            onClick={() => setMetric(id)}
          >
            <span className="metric-label">
              <span>
                <Icon size={16} />
              </span>
              {metrics[id]}
            </span>
            <span className="metric-value">
              <strong>{label}</strong>
              <Sparkline rows={rows} metric={id} />
            </span>
            <Trend value={value} previous={before} />
          </button>
        ))}
      </div>
      <div className="dashboard-grid">
        {chart}
        <AudienceSplit viewers={current.viewers} returning={current.returning} />
      </div>
      <div className="dashboard-grid lower-grid">
        <Ranking videos={ranked} choose={choose} />
        <ActivityGrid report={report} />
      </div>
    </div>
  );
}
