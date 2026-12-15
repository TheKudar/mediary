import { useEffect, useRef, useState } from "react";
import { ChevronRight, LogOut, UserRound } from "lucide-react";

export default function ProfileMenu({
  name,
  avatar,
  openChannel,
  logout,
  closeNotices,
}: {
  name: string;
  avatar?: string;
  openChannel: () => void;
  logout: () => void;
  closeNotices: () => void;
}) {
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(e: Event) {
      if (!container.current?.contains(e.target as Node)) setOpen(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const picture = avatar ? (
    <img className="channel-mini" src={avatar} alt="" />
  ) : (
    name.slice(0, 1).toUpperCase()
  );
  return (
    <div ref={container} className="relative">
      <button
        ref={trigger}
        className="user-bubble"
        title="Меню профиля"
        aria-label="Меню профиля"
        aria-expanded={open}
        aria-controls={open ? "account-menu" : undefined}
        onClick={() => {
          closeNotices();
          setOpen(!open);
        }}
      >
        {picture}
      </button>
      {open && (
        <nav id="account-menu" aria-label="Профиль" className="profile-menu">
          <div>
            <span className="user-bubble">{picture}</span>
            <strong className="truncate">{name}</strong>
          </div>
          <button
            onClick={() => {
              setOpen(false);
              openChannel();
            }}
          >
            <UserRound size={17} />
            Мой канал
            <ChevronRight className="ml-auto" size={15} />
          </button>
          <button
            onClick={() => {
              setOpen(false);
              logout();
            }}
          >
            <LogOut size={17} />
            Выйти
          </button>
        </nav>
      )}
    </div>
  );
}
