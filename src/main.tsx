import { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import Analytics from "./analytics/Analytics";
import type { ServerState } from "./libraryTypes";
import "./index.css";

function Platform() {
  const [state, setState] = useState<ServerState | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/state", {signal: controller.signal})
      .then(async response => {
        if (!response.ok) throw Error();
        setState(await response.json());
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [attempt]);
  if (state) return <App state={state} />;
  if (failed) return <main role="alert">Не удалось загрузить платформу. <button onClick={() => {
    setFailed(false);
    setAttempt(value => value + 1);
  }}>Повторить</button></main>;
  return <main role="status">Загружаем видеотеку…</main>;
}

function Root() {
  const standalone = location.pathname.endsWith("Mediary-Studio.html");
  const [studio, setStudio] = useState(standalone || location.hash === "#studio");
  useEffect(() => {
    const change = () => setStudio(standalone || location.hash === "#studio");
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, [standalone]);
  if (studio) return <Analytics back={() => {
    if (standalone) location.assign("./Mediary-preview.html");
    else location.hash = "";
  }} />;
  return <Platform />;
}
ReactDOM.createRoot(document.getElementById("root")!).render(<Root />);
