import { useEffect, useRef, useState, type ReactNode } from "react";
import type { VideoItem } from "./libraryTypes";

// Only the hovered card loads a clip. Previews never start a playback session.
export default function VideoPreview({
  video,
  className,
  children,
}: {
  video: VideoItem;
  className: string;
  children: ReactNode;
}) {
  const [hover, setHover] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  function stop() {
    clearTimeout(timer.current);
    setHover(false);
  }
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!hover) return;
    document.addEventListener("visibilitychange", stop);
    return () => document.removeEventListener("visibilitychange", stop);
  }, [hover]);
  return (
    <span
      className={className}
      onPointerEnter={(e) => {
        if (
          !video.source ||
          e.pointerType !== "mouse" ||
          matchMedia("(prefers-reduced-motion: reduce)").matches
        )
          return;
        timer.current = setTimeout(() => setHover(true), 420);
      }}
      onPointerLeave={stop}
      onPointerCancel={stop}
    >
      <img
        src={video.image}
        alt=""
        loading="lazy"
        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.035]"
      />
      {hover && (
        <video
          key={video.source}
          className="card-preview"
          src={video.source}
          muted
          autoPlay
          loop
          playsInline
          disablePictureInPicture
          aria-hidden="true"
          onPlaying={(e) => e.currentTarget.classList.add("is-playing")}
          onTimeUpdate={(e) => {
            if (e.currentTarget.currentTime > 6) e.currentTarget.currentTime = 0;
          }}
          onError={stop}
        />
      )}
      {children}
    </span>
  );
}
