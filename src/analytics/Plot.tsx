import { useEffect, useRef, useState } from "react";
import Chart from "chart.js/auto";
import { number, compact } from "./data";
type Series = { label: string; data: number[]; secondary?: boolean; previous?: boolean };
export function Plot({
  labels,
  series,
  title,
  bars = false,
  mini = false,
  unit = "",
  previousDates,
}: {
  labels: string[];
  series: Series[];
  title: string;
  bars?: boolean;
  mini?: boolean;
  unit?: string;
  previousDates?: string[];
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [theme, setTheme] = useState(document.documentElement.dataset.theme);
  useEffect(() => {
    const root = document.documentElement;
    const update = () => setTheme(root.dataset.theme);
    const observer = new MutationObserver(update);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    update();
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const light = !canvas.closest(".analytics-shell") && theme === "light";
    const axis = light ? "#455048" : "#aeb6c4";
    const primary = light ? "#446f2c" : "#afce91";
    const fill = ctx.createLinearGradient(0, 0, 0, 260);
    fill.addColorStop(0, "rgba(163,199,137,.22)");
    fill.addColorStop(1, "rgba(163,199,137,0)");
    const chart = new Chart(ctx, {
      type: bars ? "bar" : "line",
      data: {
        labels,
        datasets: series.map((s) => ({
          label: s.label,
          data: s.data,
          borderColor: s.previous ? "#8893a7" : s.secondary ? (light ? "#466d74" : "#85a6ad") : primary,
          backgroundColor: bars ? "#10b981" : s.previous || s.secondary ? "transparent" : fill,
          borderWidth: bars ? 0 : 2,
          borderDash: s.previous ? [4, 5] : s.secondary ? [7, 4] : [],
          fill: !bars && !s.previous && !s.secondary,
          tension: 0.35,
          pointRadius: 0,
          pointHoverRadius: 4,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: {
            display: series.length > 1,
            position: "bottom",
            labels: { color: axis, boxWidth: 12, boxHeight: 2 },
          },
          tooltip: {
            backgroundColor: "#222b37",
            padding: 12,
            callbacks: {
              label: (c) => c.dataset.label + ": " + number(Number(c.raw), 2) + unit,
              afterTitle: (cs) =>
                previousDates?.[cs[0].dataIndex]
                  ? "Сравнение: " + previousDates[cs[0].dataIndex]
                  : "",
            },
          },
        },
        scales: {
          x: {
            display: !mini,
            grid: { display: false },
            ticks: { color: axis, maxTicksLimit: 7, maxRotation: 0 },
          },
          y: {
            display: !mini,
            beginAtZero: true,
            grid: { color: light ? "#22222215" : "#ffffff0c" },
            ticks: {
              color: axis,
              maxTicksLimit: 5,
              callback: (v) => compact(Number(v)) + unit,
            },
          },
        },
      },
    });
    return () => chart.destroy();
  }, [labels, series, bars, mini, unit, previousDates, theme]);
  return (
    <div className={mini ? "plot mini-plot" : "plot"}>
      <canvas role="img" aria-label={title} ref={ref} />
    </div>
  );
}
