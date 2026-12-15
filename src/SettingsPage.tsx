import { useRef, type CSSProperties, type ReactNode } from "react";
import PushSwitch from "./PushSwitch";
import type { Notifications } from "./useNotifications";
import {
  Bell,
  Radio,
  Video,
  UserPlus,
  ThumbsUp,
  MessageCircle,
  CircleCheck,
  BellRing,
  PanelsTopLeft,
  Captions,
  Check,
  ChevronDown,
  CirclePlay,
  GalleryHorizontal,
  Gauge,
  Grid2X2,
  Grid3X3,
  House,
  Languages,
  Monitor,
  Moon,
  Palette,
  PanelLeft,
  RotateCcw,
  Sun,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { defaults, playbackRates, type Preferences } from "./usePreferences";

function Toggle({
  title,
  hint,
  checked,
  onChange,
  icon,
  className = "",
}: {
  title: string;
  hint: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <label className={"pref-row toggle-row " + className}>
      {icon}
      <span>
        <strong>{title}</strong>
        <small>{hint}</small>
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-label={title}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

function Choice<T extends string | number>({
  title,
  value,
  choices,
  onChange,
  icon,
}: {
  title: string;
  value: T;
  choices: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
  icon: ReactNode;
}) {
  return (
    <label className="pref-row">
      {icon}
      <strong>{title}</strong>
      <span className="pref-choice">
        <select
          value={value}
          aria-label={title}
          onChange={(event) => onChange(choices[event.currentTarget.selectedIndex][0])}
        >
          {choices.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        <ChevronDown size={15} />
      </span>
    </label>
  );
}

function ThemePicture({ mode }: { mode: Preferences["theme"] }) {
  return (
    <span className={"theme-picture theme-" + mode} aria-hidden="true">
      <span className="mini-bar">
        <i className="brand-mark" />
        <i />
        <i />
      </span>
      <span className="mini-content">
        <i />
        <i />
        <i />
      </span>
    </span>
  );
}

const themes = [
  ["dark", "Тёмная", Moon],
  ["light", "Светлая", Sun],
  ["system", "Системная", Monitor],
] as const;
const sizes = [
  ["normal", "Обычные", Grid2X2],
  ["compact", "Компактные", Grid3X3],
] as const;
const languages = [
  ["ru", "Русский"],
  ["en", "English"],
] as const;
const qualities = [
  ["original", "Оригинал"],
  ["480", "До 480p"],
] as const;
const captionSizes = [
  ["small", "Мелкий"],
  ["medium", "Средний"],
  ["large", "Крупный"],
] as const;
const speeds = playbackRates.map((rate) => [rate, rate.toLocaleString("ru") + "×"] as const);
const notificationTypes = [
  ["live", "Начало эфира", "Канал из подписок вышел в эфир", Radio],
  ["video", "Новые видео", "Канал из подписок опубликовал ролик", Video],
  ["like", "Лайки", "Кому-то понравилось ваше видео", ThumbsUp],
  ["comment", "Комментарии", "Под вашим видео оставили комментарий", MessageCircle],
  ["follow", "Подписчики", "На ваш канал подписались", UserPlus],
  ["ready", "Обработка видео", "Загруженный ролик готов к просмотру", CircleCheck],
] as const;

export default function SettingsPage({
  settings: s,
  change,
  saved,
  feed,
}: {
  feed?: Notifications;
  settings: Preferences;
  change: (patch: Partial<Preferences>) => void;
  saved: boolean;
}) {
  const reset = useRef<HTMLDialogElement>(null);
  const isDefault = (Object.keys(defaults) as (keyof Preferences)[]).every(
    (key) => s[key] === defaults[key],
  );
  return (
    <div className="preferences">
      <div className="pref-heading">
        <div>
          <h1>Настройки</h1>
          <p role="status">
            {saved
              ? "Изменения сохраняются автоматически"
              : "Не удалось сохранить настройки. Изменения действуют до перезагрузки."}
          </p>
        </div>
        <button
          className="reset-prefs"
          onClick={() => reset.current?.showModal()}
          disabled={isDefault}
        >
          <RotateCcw size={16} />
          Сбросить<span> настройки</span>
        </button>
      </div>
      <div className="pref-grid">
        <section>
          <h2>
            <Palette />
            Оформление
          </h2>
          <fieldset>
            <legend>Тема оформления</legend>
            <div className="theme-options">
              {themes.map(([id, title, Icon]) => (
                <label key={id}>
                  <input
                    type="radio"
                    className="sr-only"
                    name="theme"
                    value={id}
                    checked={s.theme === id}
                    onChange={() => change({ theme: id })}
                  />
                  <ThemePicture mode={id} />
                  <span className="theme-label">
                    <Icon size={15} />
                    {title}
                  </span>
                  {s.theme === id && (
                    <span className="theme-check">
                      <Check size={13} strokeWidth={3} />
                    </span>
                  )}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Размер карточек видео</legend>
            <div className="card-options">
              {sizes.map(([id, title, Icon]) => (
                <label key={id}>
                  <input
                    className="sr-only"
                    type="radio"
                    name="cards"
                    value={id}
                    checked={s.cards === id}
                    onChange={() => change({ cards: id })}
                  />
                  <Icon size={16} />
                  {title}
                </label>
              ))}
            </div>
          </fieldset>
        </section>
        <section>
          <h2>
            <CirclePlay />
            Воспроизведение
          </h2>
          <Choice
            icon={<Monitor />}
            title="Качество видео"
            value={s.quality}
            choices={qualities}
            onChange={(quality) => change({ quality })}
          />
          <Choice
            icon={<Gauge />}
            title="Скорость"
            value={s.speed}
            choices={speeds}
            onChange={(speed) => change({ speed })}
          />
          <label className="pref-row volume-row">
            {s.volume ? <Volume2 /> : <VolumeX />}
            <strong>Громкость</strong>
            <input
              type="range"
              aria-label="Громкость"
              aria-valuetext={s.volume + "%"}
              min="0"
              max="100"
              value={s.volume}
              onChange={(event) => change({ volume: Number(event.target.value) })}
              style={{ "--volume": s.volume + "%" } as CSSProperties}
            />
            <output>{s.volume}%</output>
          </label>
          <Toggle
            title="Автовоспроизведение"
            hint="Запускать видео при открытии страницы"
            checked={s.autoplay}
            onChange={(autoplay) => change({ autoplay })}
          />
        </section>
        <section>
          <h2>
            <House />
            Главная и меню
          </h2>
          <Toggle
            icon={<GalleryHorizontal />}
            title="Большой баннер"
            hint="Показывать избранные видео и популярные эфиры"
            checked={s.featured}
            onChange={(featured) => change({ featured })}
          />
          <Toggle
            icon={<Grid2X2 />}
            title="Категории"
            hint="Показывать обложки категорий над лентой"
            checked={s.categories}
            onChange={(categories) => change({ categories })}
          />
          <Toggle
            icon={<PanelLeft />}
            className="desktop-only"
            title="Компактное меню"
            hint="Оставить в боковом меню только значки"
            checked={s.collapsed}
            onChange={(collapsed) => change({ collapsed })}
          />
        </section>
        <section className="pref-captions">
          <h2>
            <Captions />
            Субтитры
          </h2>
          <Toggle
            title="Показывать субтитры"
            hint="Если они доступны для видео"
            checked={s.captions}
            onChange={(captions) => change({ captions })}
          />
          <Choice
            icon={<Languages />}
            title="Язык"
            value={s.language}
            choices={languages}
            onChange={(language) => change({ language })}
          />
          <Choice
            icon={<span className="pref-type">Aa</span>}
            title="Размер текста"
            value={s.captionSize}
            choices={captionSizes}
            onChange={(captionSize) => change({ captionSize })}
          />
          <div className="cue-preview" aria-label="Пример субтитров">
            {s.captions && (
              <span>
                {s.language === "ru" ? "Дворец в вечернем свете" : "A palace in the evening light"}
              </span>
            )}
          </div>
        </section>
        {feed && (
          <>
            <section id="notification-settings">
              <h2>
                <Bell />
                Уведомления
              </h2>
              {feed.error && <p role="alert">{feed.error}</p>}
              {feed.inbox
                ? notificationTypes.map(([key, title, hint, Icon]) => (
                    <Toggle
                      key={key}
                      icon={<Icon />}
                      title={title}
                      hint={hint}
                      checked={feed.inbox?.preferences[key] !== false}
                      onChange={(on) => void feed.change(key, on)}
                    />
                  ))
                : !feed.error && <p>Загружаем…</p>}
            </section>
            <section className="notice-delivery">
              <h2>
                <BellRing />
                Способы получения
              </h2>
              {feed.inbox && (
                <>
                  <Toggle
                    icon={<PanelsTopLeft />}
                    title="Всплывающие уведомления"
                    hint="Показывать в углу страницы Mediary"
                    checked={feed.inbox.preferences.popup !== false}
                    onChange={(on) => void feed.change("popup", on)}
                  />
                  <Toggle
                    icon={<Volume2 />}
                    title="Звук уведомлений"
                    hint="Короткий сигнал при новом событии"
                    checked={feed.inbox.preferences.sound !== false}
                    onChange={(on) => void feed.change("sound", on)}
                  />
                </>
              )}
              <PushSwitch />
              <p className="mt-4 text-[13px] leading-relaxed text-[var(--muted)]">
                Типы уведомлений, всплывающие сообщения и звук сохраняются в аккаунте. Push
                включается отдельно в каждом браузере.
              </p>
            </section>
          </>
        )}
      </div>
      <dialog className="reset-dialog" ref={reset} aria-labelledby="pref-reset-title">
        <form method="dialog">
          <button className="reset-close" aria-label="Закрыть">
            <X size={18} />
          </button>
          <h2 id="pref-reset-title">Сбросить настройки?</h2>
          <p>
            Оформление, меню и параметры просмотра вернутся к исходным значениям. Видео и подписки
            сохранятся.
          </p>
          <div>
            <button>Отмена</button>
            <button className="confirm-reset" onClick={() => change(defaults)}>
              Сбросить
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
