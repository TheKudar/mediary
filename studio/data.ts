import type { Clip } from "../src/libraryTypes";

export type Totals = { views: number; viewers: number; seconds: number; measured: number; completed: number };
export type Day = Omit<Totals, "measured" | "completed"> & { day: string; comments: number };
export type Period = Totals & { current: boolean; returning: number };
export type VideoStats = Totals & { id: number; published: string; comments: number };
export type Activity = { weekday: number; hour: number; views: number };
export type Reactions = { id: number; likes: number; dislikes: number; saves: number };
export type Report = {
  start: string;
  end: string;
  previousStart: string;
  daily: Day[];
  periods: Period[];
  videos: VideoStats[];
  activity: Activity[];
  reactions: Reactions[];
  subscribers: number;
};

export const periods = [7, 28, 90, 365];
export const emptyTotals: Totals = { views: 0, viewers: 0, seconds: 0, measured: 0, completed: 0 };
export const emptyPeriod: Period = { ...emptyTotals, current: true, returning: 0 };
export const metrics = {
  views: "Просмотры",
  viewers: "Зрители",
  seconds: "Время просмотра",
  comments: "Комментарии",
} as const;
export type Metric = keyof typeof metrics;

const numberFormat = new Intl.NumberFormat("ru-RU");
const decimalFormat = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });
const dateFormat = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", timeZone: "UTC" });

export const count = (value: number) => numberFormat.format(value);
export const decimal = (value: number) => decimalFormat.format(value);
export const formatDay = (day: string) => dateFormat.format(new Date(day + "T00:00:00Z"));
export const rate = (completed: number, measured: number) => measured ? decimal(100 * completed / measured) + "%" : "—";
export const watchTime = (seconds: number) => seconds >= 3600 ? decimal(seconds / 3600) + " ч"
  : seconds >= 60 ? decimal(seconds / 60) + " мин" : count(seconds) + " с";

export function offsetDay(day: string, offset: number) {
  const date = new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function daysFrom(report: Report, previous = false) {
  const start = previous ? report.previousStart : report.start;
  const end = previous ? offsetDay(report.start, -1) : report.end;
  const rows = new Map(report.daily.map((row) => [row.day, row]));
  const days: Day[] = [];
  for (let day = start; day <= end; day = offsetDay(day, 1)) {
    days.push(rows.get(day) ?? { day, views: 0, viewers: 0, seconds: 0, comments: 0 });
  }
  return days;
}

export function videoRows(clips: Clip[], report: Report) {
  const byId = new Map(report.videos.map((row) => [row.id, row]));
  return clips.flatMap((clip) => {
    const stats = byId.get(clip.id);
    return stats ? [{ ...stats, clip }] : [];
  });
}

export function downloadReport(report: Report, author: string) {
  const lines = [
    ["Канал", author],
    ["Период (UTC)", report.start, report.end],
    ["Дата (UTC)", "Просмотры", "Зрители за день", "Секунды просмотра", "Комментарии"],
    ...daysFrom(report).map((row) => [row.day, row.views, row.viewers, row.seconds, row.comments]),
  ];
  const csv = lines.map((row) => row.map((field) => {
    const value = typeof field === "string" && /^[\s]*[=+@-]/.test(field) ? "'" + field : String(field);
    return '"' + value.replace(/"/g, '""') + '"';
  }).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `mediary-studio-${report.start}-${report.end}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
