import { useEffect, useLayoutEffect, useState } from "react";

export const playbackRates = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

export type Preferences = {
  theme: "dark" | "light" | "system";
  cards: "normal" | "compact";
  collapsed: boolean;
  featured: boolean;
  categories: boolean;
  autoplay: boolean;
  speed: number;
  quality: "original" | "480";
  volume: number;
  captions: boolean;
  language: "ru" | "en";
  captionSize: "small" | "medium" | "large";
};

export const defaults: Preferences = {
  theme: "dark",
  cards: "normal",
  collapsed: false,
  featured: true,
  categories: true,
  autoplay: false,
  speed: 1,
  quality: "original",
  volume: 100,
  captions: true,
  language: "ru",
  captionSize: "medium",
};

const key = "mediary.preferences";

function loadPreferences(): Preferences {
  let stored: Partial<Preferences> = {};
  try {
    stored = JSON.parse(localStorage.getItem(key) || "{}") ?? {};
  } catch {}
  // Migrate the two settings supported by earlier versions of the site.
  let theme = stored.theme,
    cards = stored.cards;
  try {
    if (!theme && localStorage.getItem("mediary.theme") === "light") theme = "light";
    if (!cards && localStorage.getItem("mediary.cards") === "compact") cards = "compact";
  } catch {}
  const flag = (name: keyof Preferences) =>
    typeof stored[name] === "boolean" ? Boolean(stored[name]) : Boolean(defaults[name]);
  return {
    theme: theme === "system" || theme === "light" ? theme : defaults.theme,
    cards: cards === "compact" ? cards : defaults.cards,
    collapsed: flag("collapsed"),
    featured: flag("featured"),
    categories: flag("categories"),
    autoplay: flag("autoplay"),
    captions: flag("captions"),
    speed: stored.speed && playbackRates.includes(stored.speed) ? stored.speed : defaults.speed,
    volume:
      typeof stored.volume === "number" && stored.volume >= 0 && stored.volume <= 100
        ? stored.volume
        : defaults.volume,
    quality: stored.quality === "480" ? "480" : "original",
    language: stored.language === "en" ? "en" : "ru",
    captionSize:
      stored.captionSize === "small" || stored.captionSize === "large"
        ? stored.captionSize
        : "medium",
  };
}

export function usePreferences() {
  const [settings, setSettings] = useState(loadPreferences);
  const [saved, setSaved] = useState(true);
  const [systemLight, setSystemLight] = useState(
    () => matchMedia("(prefers-color-scheme: light)").matches,
  );
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: light)");
    const update = () => setSystemLight(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const theme = settings.theme === "system" ? (systemLight ? "light" : "dark") : settings.theme;
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.dataset.cards = settings.cards;
    root.dataset.captionSize = settings.captionSize;
  }, [theme, settings.cards, settings.captionSize]);
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(settings));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }, [settings]);
  function change(patch: Partial<Preferences>) {
    setSettings((before) => ({ ...before, ...patch }));
  }
  return { settings, theme, change, saved };
}
