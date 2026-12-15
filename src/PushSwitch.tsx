import { useEffect, useState } from "react";
import { MonitorSmartphone } from "lucide-react";
import { notificationRequest } from "./useNotifications";

const supported =
  window.isSecureContext &&
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

export default function PushSwitch() {
  const [key, setKey] = useState("");
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!supported) return;
    let mounted = true;
    async function check() {
      try {
        const status = await notificationRequest("/push");
        const registration = await navigator.serviceWorker.getRegistration("/");
        const subscription = await registration?.pushManager.getSubscription();
        if (!mounted) return;
        setKey(status.publicKey);
        setActive(Boolean(status.enabled && subscription && Notification.permission === "granted"));
        if (!status.publicKey) setError("Сервис push ещё не готов. Попробуйте позже.");
      } catch {
        if (mounted) setError("Не удалось проверить подписку браузера.");
      }
    }
    void check();
    return () => {
      mounted = false;
    };
  }, []);
  async function toggle(enabled: boolean) {
    setBusy(true);
    setError("");
    try {
      if (!enabled) {
        await notificationRequest("/push", "DELETE");
        setActive(false);
        const worker = await navigator.serviceWorker.getRegistration("/");
        const sub = await worker?.pushManager.getSubscription();
        await sub?.unsubscribe();
        return;
      }
      if ((await Notification.requestPermission()) !== "granted") {
        setError("Разрешите уведомления для этого сайта в браузере.");
        return;
      }
      await navigator.serviceWorker.register("/notifications-sw.js");
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: key,
      });
      await notificationRequest("/push", "PUT", subscription.toJSON());
      setActive(true);
    } catch {
      setError(
        enabled
          ? "Браузер не подключился к push. Проверьте разрешение и доступ к сети."
          : "Не удалось отключить push. Повторите попытку.",
      );
    } finally {
      setBusy(false);
    }
  }
  const hint = !window.isSecureContext
    ? "Откройте сайт через HTTPS или localhost."
    : !supported
      ? "Этот браузер не поддерживает push."
      : busy
        ? "Обновляем подписку…"
        : Notification.permission === "denied"
          ? "Разрешите уведомления в настройках сайта в браузере."
          : "На этом устройстве, даже когда вкладка закрыта";
  return (
    <label className="pref-row toggle-row">
      <MonitorSmartphone />
      <span>
        <strong>Push-уведомления</strong>
        <small>{hint}</small>
        {error && <small role="alert">{error}</small>}
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-label="Push-уведомления"
        checked={active}
        disabled={busy || !key || !supported}
        onChange={(e) => void toggle(e.target.checked)}
      />
    </label>
  );
}
