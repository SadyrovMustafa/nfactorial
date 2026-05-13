"use client";

import { msg } from "@/lib/messages";
import type { AppLocale } from "@/lib/persistence";
import { useState } from "react";

const TAG = "probabilist-daily";

type PeriodicSyncManagerLike = {
  register: (tag: string, options: { minInterval: number }) => Promise<void>;
  unregister: (tag: string) => Promise<void>;
};

function getPeriodicSync(
  reg: ServiceWorkerRegistration,
): PeriodicSyncManagerLike | null {
  const ps = (reg as ServiceWorkerRegistration & { periodicSync?: unknown })
    .periodicSync;
  if (
    ps &&
    typeof (ps as PeriodicSyncManagerLike).register === "function" &&
    typeof (ps as PeriodicSyncManagerLike).unregister === "function"
  ) {
    return ps as PeriodicSyncManagerLike;
  }
  return null;
}

export function PwaDailyReminder(props: {
  locale: AppLocale;
  enabled: boolean;
  onEnabledChange: (next: boolean) => void;
}) {
  const { locale, enabled, onEnabledChange } = props;
  const t = msg(locale);
  const [msgText, setMsgText] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const disableRemote = async () => {
    if (!("serviceWorker" in navigator)) return;
    const reg = await navigator.serviceWorker.getRegistration();
    const ps = reg ? getPeriodicSync(reg) : null;
    if (ps) {
      try {
        await ps.unregister(TAG);
      } catch {
        /* ignore */
      }
    }
  };

  const turnOn = async () => {
    setErr(null);
    setMsgText(null);
    if (!("serviceWorker" in navigator)) {
      setErr(t.pwaNoSw);
      return;
    }
    if (!("Notification" in window)) {
      setErr(t.pwaNoNotif);
      return;
    }
    setPending(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setErr(t.pwaDenied);
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js", {
        scope: "/",
      });
      await reg.update();
      const ready = await navigator.serviceWorker.ready;
      const ps = getPeriodicSync(ready);
      if (!ps) {
        setErr(t.pwaNoPeriodic);
        return;
      }
      await ps.register(TAG, { minInterval: 24 * 60 * 60 * 1000 });
      onEnabledChange(true);
      setMsgText(t.pwaScheduled);
    } catch (e) {
      setErr(
        e instanceof Error ? e.message : t.pwaErrOn,
      );
    } finally {
      setPending(false);
    }
  };

  const turnOff = async () => {
    setErr(null);
    setMsgText(null);
    setPending(true);
    try {
      await disableRemote();
      onEnabledChange(false);
      setMsgText(t.pwaOffMsg);
    } catch (e) {
      setErr(e instanceof Error ? e.message : t.pwaErrOff);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="rounded-xl border border-zinc-200/90 bg-zinc-50/80 p-4 dark:border-zinc-700 dark:bg-zinc-900/50">
      <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
        {t.pwaTitle}
      </h3>
      <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
        {t.pwaBody}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!enabled ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => void turnOn()}
            className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {pending ? "…" : t.pwaEnable}
          </button>
        ) : (
          <button
            type="button"
            disabled={pending}
            onClick={() => void turnOff()}
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
          >
            {pending ? "…" : t.pwaDisable}
          </button>
        )}
      </div>
      {msgText && (
        <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-300">
          {msgText}
        </p>
      )}
      {err && (
        <p className="mt-2 text-xs text-red-600 dark:text-red-400">{err}</p>
      )}
    </div>
  );
}
