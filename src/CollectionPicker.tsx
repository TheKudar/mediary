import { useEffect, useId, useRef } from "react";
import { Check, Clock3, Layers, ListPlus, PlaySquare, Plus, X } from "lucide-react";
import type { Group } from "./libraryTypes";

export default function CollectionPicker({
  videoId,
  groups,
  watchLater,
  onChoose,
}: {
  videoId: number;
  groups: Group[];
  watchLater?: Group;
  onChoose: (target: Group | "later" | "new") => void;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  // The browser handles light dismissal, keyboard focus and Escape.
  function position() {
    const panel = menu.current;
    const button = trigger.current;
    if (!panel || !button) return;
    const rect = button.getBoundingClientRect();
    const bar = parseFloat(getComputedStyle(button).getPropertyValue("--bar")) || 0;
    const above = rect.top - bar - 20;
    const below = window.innerHeight - rect.bottom - 20;
    const up = below < 320 && above > below;
    panel.style.top = up ? "auto" : rect.bottom + 8 + "px";
    panel.style.bottom = up ? window.innerHeight - rect.top + 8 + "px" : "auto";
    panel.style.maxHeight = Math.min(400, Math.max(160, up ? above : below)) + "px";
    panel.style.setProperty("--trigger-right", rect.right + "px");
  }
  useEffect(() => {
    function reposition() {
      if (menu.current?.matches(":popover-open")) position();
    }
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition);
    return () => {
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition);
    };
  }, []);

  function choose(target: Group | "later" | "new") {
    menu.current?.hidePopover();
    trigger.current?.focus({ preventScroll: true });
    onChoose(target);
  }

  function row(group?: Group, later = false) {
    const saved = group?.items.includes(videoId) ?? false;
    const name = group?.name ?? "Смотреть позже";
    const playlist = group?.kind === "playlists";
    const Icon = later ? Clock3 : playlist ? PlaySquare : Layers;
    const label = later ? "Только для вас" : playlist ? "Плейлист" : "Коллекция";
    return (
      <button
        key={group?.id ?? "later"}
        type="button"
        className="collection-row"
        title={saved ? "Уже добавлено в «" + name + "»" : name}
        disabled={saved}
        onClick={() => choose(group ?? "later")}
      >
        <span className="collection-icon">
          <Icon size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{name}</span>
          <span className="block text-xs text-[var(--muted)]">
            {label}
            {group && " · " + group.items.length + " видео"}
          </span>
        </span>
        {saved ? (
          <Check size={18} aria-label="Уже добавлено" />
        ) : (
          <Plus size={17} aria-hidden="true" />
        )}
      </button>
    );
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="watch-collection"
        aria-label="Добавить в подборку"
        title="Добавить в подборку"
        popoverTarget={id}
      >
        <ListPlus size={19} />
      </button>
      <div
        id={id}
        ref={menu}
        popover="auto"
        role="group"
        aria-labelledby={id + "-heading"}
        className="collection-picker"
        onBeforeToggle={(e) => {
          if (e.newState === "open") position();
        }}
      >
        <div className="flex items-center justify-between gap-2 py-2.5 pl-4 pr-2">
          <h2 id={id + "-heading"} className="text-[15px] font-bold tracking-tight">
            Добавить в подборку
          </h2>
          <button
            type="button"
            className="collection-close"
            aria-label="Закрыть"
            popoverTarget={id}
            popoverTargetAction="hide"
          >
            <X size={16} />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-2 pb-2">
          {row(watchLater, true)}
          {groups.map((group) => row(group))}
        </div>
        <div className="border-t border-[var(--border)] p-2.5">
          <button type="button" className="collection-create" onClick={() => choose("new")}>
            <Plus size={17} /> Создать подборку
          </button>
        </div>
      </div>
    </>
  );
}
