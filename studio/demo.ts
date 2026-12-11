import type { Clip } from "../src/libraryTypes";
import { emptyTotals, offsetDay, type Day, type Report } from "./data";

const titles = [
  ["Утро над городом", "Путешествия"], ["Тихие маршруты", "Документальное"],
  ["Как поймать хороший свет", "Обучение"], ["Северный ветер", "Путешествия"],
  ["За кадром: первый выпуск", "Влог"], ["Один день в мастерской", "Документальное"],
];

export const demoClips: Clip[] = titles.map(([title, category], index) => ({
  id: index + 1, title, category, author: "Алекс Морган", owner: "demo",
  date: "", image: "", duration: ["12:38", "8:24", "16:08", "6:42", "10:31", "14:06"][index],
  views: "", tags: [], invites: [], folder: "", privacy: "Публичное",
}));

export function demoReport(days: number, clipId: number): Report {
  const end = new Date().toISOString().slice(0, 10);
  const start = offsetDay(end, 1 - days);
  const previousStart = offsetDay(start, -days);
  const weights = [0.34, 0.22, 0.17, 0.12, 0.09, 0.06];
  const shape = [380, 420, 360, 515, 460, 615, 548, 441, 525, 716, 654, 592, 798, 850,
    742, 889, 740, 670, 930, 810, 1024, 910, 865, 1110, 995, 850, 1060, 1170];
  const daily: Day[] = Array.from({ length: days * 2 }, (_, index) => {
    const day = offsetDay(previousStart, index);
    const offset = index - days;
    const weight = clipId ? weights[clipId - 1] : 1;
    const views = Math.round(shape[((offset % 28) + 28) % 28] * (offset < 0 ? 0.79 : 1) * weight);
    return { day, views, viewers: Math.round(views * 0.71), seconds: views * 174, comments: Math.floor(views / 160) };
  });
  const periods = [true, false].map((current) => {
    const rows = current ? daily.slice(days) : daily.slice(0, days);
    const views = rows.reduce((sum, row) => sum + row.views, 0);
    const seconds = rows.reduce((sum, row) => sum + row.seconds, 0);
    const viewers = Math.round(views * 0.59);
    return { current, views, viewers, seconds, returning: Math.round(viewers * 0.32),
      measured: Math.round(views * 0.9), completed: Math.round(views * 0.39) };
  });
  const videos = demoClips.filter((clip) => !clipId || clip.id === clipId).map((clip) => {
    const total = periods[0];
    const weight = clipId ? 1 : weights[clip.id - 1];
    const values = Object.fromEntries(Object.keys(emptyTotals).map((key) => [
      key, Math.round(total[key as keyof typeof emptyTotals] * weight),
    ])) as typeof emptyTotals;
    return { ...values, id: clip.id, published: offsetDay(end, -clip.id * 6),
      comments: Math.round(daily.slice(days).reduce((sum, row) => sum + row.comments, 0) * weight) };
  });
  const activity = Array.from({ length: 168 }, (_, i) => ({
    weekday: Math.floor(i / 24) + 1, hour: i % 24,
    views: Math.round((1 + i % 5) * Math.max(0, 10 - Math.abs(19 - i % 24)) * (clipId ? 1 : 3)),
  }));
  const reactions = videos.map(({ id }) => ({
    id, likes: Math.round(1820 * weights[id - 1]), dislikes: Math.round(48 * weights[id - 1]),
    saves: Math.round(684 * weights[id - 1]),
  }));
  return { start, end, previousStart, daily, periods, videos, activity, reactions, subscribers: 2684 };
}
