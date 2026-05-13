"use client";

import { PwaDailyReminder } from "@/components/PwaDailyReminder";
import {
  ACHIEVEMENT_DEFS,
  achievementDescription,
  achievementTitle,
  dailyWinStreakUtc,
} from "@/lib/achievements";
import { difficultyLabel, msg } from "@/lib/messages";
import type { DifficultyId } from "@/lib/minesweeper";
import {
  exportPersistedJson,
  importPersistedJson,
  savePersisted,
  type PersistedState,
} from "@/lib/persistence";
import {
  aggregateByDifficulty,
  recentGamesChrono,
} from "@/lib/progressStats";
import { useMemo, useRef } from "react";

const barColors: Record<DifficultyId, string> = {
  beginner: "bg-blue-500",
  intermediate: "bg-emerald-500",
  expert: "bg-amber-500",
  daily: "bg-violet-500",
};

function formatShortDate(iso: string, loc: "ru" | "en"): string {
  try {
    return new Date(iso).toLocaleDateString(loc === "en" ? "en-US" : "ru-RU", {
      day: "2-digit",
      month: "short",
    });
  } catch {
    return iso;
  }
}

export function InsightsPanel(props: {
  persisted: PersistedState;
  onPersisted: () => void;
}) {
  const { persisted, onPersisted } = props;
  const loc = persisted.locale === "en" ? "en" : "ru";
  const t = msg(loc);
  const fileRef = useRef<HTMLInputElement>(null);

  const byDiff = useMemo(
    () => aggregateByDifficulty(persisted.history),
    [persisted.history],
  );

  const spark = useMemo(
    () => recentGamesChrono(persisted.history, 20),
    [persisted.history],
  );

  const maxSec = useMemo(
    () => Math.max(1, ...spark.map((p) => p.seconds)),
    [spark],
  );

  const unlockedIds = useMemo(
    () => new Set(persisted.achievements.map((a) => a.id)),
    [persisted.achievements],
  );

  const streak = dailyWinStreakUtc(persisted.history);

  const globalWinRate =
    persisted.stats.gamesPlayed > 0
      ? Math.round(
          (persisted.stats.gamesWon / persisted.stats.gamesPlayed) * 1000,
        ) / 10
      : 0;

  const maxPlayed = Math.max(
    1,
    ...(["beginner", "intermediate", "expert", "daily"] as const).map(
      (id) => byDiff[id].played,
    ),
  );

  const patchReminder = (dailyReminder: boolean) => {
    savePersisted({
      settings: { ...persisted.settings, dailyReminder },
    });
    onPersisted();
  };

  const downloadBackup = () => {
    if (typeof window === "undefined") return;
    const blob = new Blob([exportPersistedJson()], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `probabilist-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onPickImport: React.ChangeEventHandler<HTMLInputElement> = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      const res = importPersistedJson(text);
      if (!res.ok) {
        window.alert(t.backupInvalid);
        return;
      }
      window.alert(t.backupSuccess);
      window.location.reload();
    };
    reader.onerror = () => window.alert(t.backupReadErr);
    reader.readAsText(f);
    e.target.value = "";
  };

  return (
    <section className="space-y-6 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950 sm:p-6">
      <div>
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
          {t.insightsTitle}
        </h2>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          {t.insightsHint}
        </p>
      </div>

      <div className="rounded-xl border border-zinc-200/90 bg-zinc-50/60 p-4 dark:border-zinc-700 dark:bg-zinc-900/40">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
          {t.backupSectionTitle}
        </h3>
        <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
          {t.backupHint}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={downloadBackup}
            className="rounded-lg bg-zinc-900 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {t.backupExport}
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
          >
            {t.backupImport}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={onPickImport}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-zinc-200/90 bg-zinc-50/60 p-4 dark:border-zinc-700 dark:bg-zinc-900/40">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            {t.insightsAll}
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
            {globalWinRate}%
          </p>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            {t.insightsWinRate} {persisted.stats.gamesWon} /{" "}
            {persisted.stats.gamesPlayed}
          </p>
          <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-500">
            {t.insightsStreak}{" "}
            <span className="font-semibold text-violet-600 dark:text-violet-400">
              {streak}
            </span>
          </p>
        </div>
        <PwaDailyReminder
          locale={loc}
          enabled={persisted.settings.dailyReminder}
          onEnabledChange={(next) => patchReminder(next)}
        />
      </div>

      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
          {t.insightsByMode}
        </h3>
        <div className="mt-3 space-y-3">
          {(["beginner", "intermediate", "expert", "daily"] as const).map(
            (id) => {
              const row = byDiff[id];
              return (
                <div key={id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-zinc-800 dark:text-zinc-200">
                      {difficultyLabel(id, loc)}
                    </span>
                    <span className="tabular-nums text-zinc-500 dark:text-zinc-400">
                      {row.winRate}% {t.insightsWinsPart} {row.played}{" "}
                      {t.insightsGames}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                    <div
                      className={`h-full rounded-full transition-all ${barColors[id]}`}
                      style={{
                        width: `${Math.min(100, (row.played / maxPlayed) * 100)}%`,
                      }}
                    />
                  </div>
                  <p className="text-[0.7rem] text-zinc-500 dark:text-zinc-500">
                    {t.insightsAvg3bv}{" "}
                    {row.avgThreeBVWins != null ? row.avgThreeBVWins : "—"} ·{" "}
                    {t.insightsAvgTime}{" "}
                    {row.avgSecondsWins != null ? `${row.avgSecondsWins}s` : "—"}
                  </p>
                </div>
              );
            },
          )}
        </div>
      </div>

      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
          {t.insightsTimeChart}
        </h3>
        {spark.length === 0 ? (
          <p className="mt-2 text-xs text-zinc-500">{t.insightsNoData}</p>
        ) : (
          <div className="mt-3 flex h-28 items-end gap-1">
            {spark.map((p, i) => {
              const h = Math.max(8, (p.seconds / maxSec) * 100);
              const won = p.outcome === "won";
              return (
                <div
                  key={i}
                  title={`${difficultyLabel(p.difficulty, loc)} · ${p.seconds}s · ${won ? t.outcomeWin : t.outcomeLoss}`}
                  className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1"
                >
                  <div
                    className={`w-full max-w-[14px] rounded-t-md ${
                      won
                        ? "bg-emerald-500/90 dark:bg-emerald-500/80"
                        : "bg-red-400/80 dark:bg-red-500/70"
                    }`}
                    style={{ height: `${h}%` }}
                  />
                </div>
              );
            })}
          </div>
        )}
        <p className="mt-1 text-[0.65rem] text-zinc-400 dark:text-zinc-500">
          {t.insightsChronoHint}
        </p>
      </div>

      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
          {t.insightsAchievements}
        </h3>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {ACHIEVEMENT_DEFS.map((def) => {
            const ok = unlockedIds.has(def.id);
            const saved = persisted.achievements.find((a) => a.id === def.id);
            return (
              <li
                key={def.id}
                className={`rounded-xl border px-3 py-2.5 text-xs ${
                  ok
                    ? "border-emerald-200/80 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/30"
                    : "border-zinc-200/80 bg-zinc-50/40 opacity-75 dark:border-zinc-700 dark:bg-zinc-900/30"
                }`}
              >
                <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {achievementTitle(def, loc)}
                </p>
                <p className="mt-0.5 text-zinc-600 dark:text-zinc-400">
                  {achievementDescription(def, loc)}
                </p>
                {ok && saved && (
                  <p className="mt-1 font-mono text-[0.65rem] text-zinc-500">
                    {formatShortDate(saved.unlockedAt, loc)}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
