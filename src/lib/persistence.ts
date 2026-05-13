"use client";

import { synchronizeAchievements } from "@/lib/achievements";
import type { DifficultyId } from "@/lib/minesweeper";
import type { ReplayRecord } from "@/lib/replay";

const STORAGE_KEY = "nfactorial-minesweeper-v1";

export const MAX_GAME_HISTORY = 25;

export const BACKUP_SCHEMA_VERSION = 1;

export type ThemeMode = "light" | "dark" | "system";

export type AppLocale = "ru" | "en";

export interface PersistedStats {
  gamesPlayed: number;
  gamesWon: number;
  /** best time in seconds per difficulty */
  bestSeconds: Partial<Record<DifficultyId, number>>;
}

export interface GameHistoryEntry {
  id: string;
  at: string;
  difficulty: DifficultyId;
  outcome: "won" | "lost";
  seconds: number;
  /** Present when difficulty === "daily" */
  dailyDateUtc?: string;
  threeBV: number;
  firstOpenCells: number;
  totalSafe: number;
  leftClicks: number;
  sprint?: boolean;
  sprintScore?: number | null;
}

export interface GameSettings {
  animations: boolean;
  soundClick: boolean;
  soundWin: boolean;
  /** Короткая анимация конфетти при победе (выкл. по умолчанию). */
  winConfetti: boolean;
  /** Напоминание о «Дне» через PWA (Periodic Background Sync + уведомление). */
  dailyReminder: boolean;
}

export type AchievementUnlock = {
  id: string;
  unlockedAt: string;
};

export interface PersistedState {
  theme: ThemeMode;
  /** Язык интерфейса. */
  locale: AppLocale;
  stats: PersistedStats;
  lastDifficulty: DifficultyId;
  history: GameHistoryEntry[];
  settings: GameSettings;
  lastReplay: ReplayRecord | null;
  /** Показ приветствия один раз; для старых сохранений считается пройденным, если уже играли */
  onboardingDone: boolean;
  /** Разблокированные достижения (ид + время). */
  achievements: AchievementUnlock[];
}

const defaultStats: PersistedStats = {
  gamesPlayed: 0,
  gamesWon: 0,
  bestSeconds: {},
};

const defaultSettings: GameSettings = {
  animations: true,
  soundClick: true,
  soundWin: true,
  winConfetti: false,
  dailyReminder: false,
};

const defaultState: PersistedState = {
  theme: "system",
  locale: "ru",
  stats: defaultStats,
  lastDifficulty: "beginner",
  history: [],
  settings: defaultSettings,
  lastReplay: null,
  onboardingDone: false,
  achievements: [],
};

function isThemeMode(v: unknown): v is ThemeMode {
  return v === "light" || v === "dark" || v === "system";
}

function isLocale(v: unknown): v is AppLocale {
  return v === "en" || v === "ru";
}

function isDifficultyId(v: unknown): v is DifficultyId {
  return (
    v === "beginner" ||
    v === "intermediate" ||
    v === "expert" ||
    v === "daily"
  );
}

/** Нормализует частичное состояние из localStorage или импорта. */
export function normalizePersisted(parsed: Partial<PersistedState>): PersistedState {
  const settings: GameSettings = {
    animations: parsed.settings?.animations ?? defaultSettings.animations,
    soundClick: parsed.settings?.soundClick ?? defaultSettings.soundClick,
    soundWin: parsed.settings?.soundWin ?? defaultSettings.soundWin,
    winConfetti:
      parsed.settings?.winConfetti === true
        ? true
        : defaultSettings.winConfetti,
    dailyReminder:
      parsed.settings?.dailyReminder ?? defaultSettings.dailyReminder,
  };
  const history = Array.isArray(parsed.history)
    ? (parsed.history as GameHistoryEntry[]).slice(0, MAX_GAME_HISTORY)
    : [];
  const lr = parsed.lastReplay as ReplayRecord | null | undefined;
  const lastReplay =
    lr &&
    typeof lr === "object" &&
    lr.version === 1 &&
    Array.isArray(lr.moves) &&
    Array.isArray(lr.mines)
      ? lr
      : null;
  const playedBefore = (parsed.stats?.gamesPlayed ?? 0) > 0;
  const onboardingDone =
    parsed.onboardingDone === true || playedBefore;
  const achievements = Array.isArray(parsed.achievements)
    ? (parsed.achievements as AchievementUnlock[]).filter(
        (a) =>
          typeof a?.id === "string" &&
          typeof a?.unlockedAt === "string" &&
          a.id.length > 0,
      )
    : [];
  return {
    theme: isThemeMode(parsed.theme) ? parsed.theme : defaultState.theme,
    locale: isLocale(parsed.locale) ? parsed.locale : defaultState.locale,
    stats: {
      gamesPlayed: Math.max(0, Number(parsed.stats?.gamesPlayed) || 0),
      gamesWon: Math.max(0, Number(parsed.stats?.gamesWon) || 0),
      bestSeconds: {
        ...defaultStats.bestSeconds,
        ...(parsed.stats?.bestSeconds && typeof parsed.stats.bestSeconds === "object"
          ? parsed.stats.bestSeconds
          : {}),
      },
    },
    lastDifficulty: isDifficultyId(parsed.lastDifficulty)
      ? parsed.lastDifficulty
      : "beginner",
    history,
    settings,
    lastReplay,
    onboardingDone,
    achievements,
  };
}

function readRaw(): PersistedState {
  if (typeof window === "undefined") return defaultState;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return normalizePersisted(parsed);
  } catch {
    return defaultState;
  }
}

export function loadPersisted(): PersistedState {
  const base = readRaw();
  if (typeof window === "undefined") return base;
  const synced = synchronizeAchievements(base);
  const norm = (a: AchievementUnlock[]) =>
    [...a]
      .map((x) => ({ id: x.id, unlockedAt: x.unlockedAt }))
      .sort((p, q) => p.id.localeCompare(q.id));
  if (JSON.stringify(norm(synced)) !== JSON.stringify(norm(base.achievements))) {
    savePersisted({ achievements: synced });
    return { ...base, achievements: synced };
  }
  return base;
}

export function savePersisted(partial: Partial<PersistedState>): void {
  if (typeof window === "undefined") return;
  const cur = readRaw();
  const next: PersistedState = {
    theme: partial.theme ?? cur.theme,
    locale: partial.locale ?? cur.locale,
    stats: partial.stats
      ? {
          gamesPlayed: partial.stats.gamesPlayed ?? cur.stats.gamesPlayed,
          gamesWon: partial.stats.gamesWon ?? cur.stats.gamesWon,
          bestSeconds: {
            ...cur.stats.bestSeconds,
            ...partial.stats.bestSeconds,
          },
        }
      : cur.stats,
    lastDifficulty: partial.lastDifficulty ?? cur.lastDifficulty,
    history: partial.history ?? cur.history,
    settings: partial.settings
      ? { ...cur.settings, ...partial.settings }
      : cur.settings,
    lastReplay: partial.lastReplay !== undefined ? partial.lastReplay : cur.lastReplay,
    onboardingDone:
      partial.onboardingDone !== undefined
        ? partial.onboardingDone
        : cur.onboardingDone,
    achievements: partial.achievements ?? cur.achievements,
  };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

export function exportPersistedJson(): string {
  const state = loadPersisted();
  return JSON.stringify(
    {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      state,
    },
    null,
    2,
  );
}

export function importPersistedJson(
  text: string,
): { ok: true } | { ok: false; error: string } {
  if (typeof window === "undefined") {
    return { ok: false, error: "No window" };
  }
  try {
    const root = JSON.parse(text) as unknown;
    if (!root || typeof root !== "object") {
      return { ok: false, error: "invalid_root" };
    }
    const o = root as Record<string, unknown>;
    let rawState: unknown = o.state;
    if (rawState == null && o.theme != null) {
      rawState = o;
    }
    if (!rawState || typeof rawState !== "object") {
      return { ok: false, error: "missing_state" };
    }
    const normalized = normalizePersisted(rawState as Partial<PersistedState>);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return { ok: true };
  } catch {
    return { ok: false, error: "parse" };
  }
}

export interface GameSessionMeta {
  threeBV: number;
  firstOpenCells: number;
  totalSafe: number;
  leftClicks: number;
  dailyDateUtc?: string;
  sprint: boolean;
  sprintScore?: number | null;
  replay: ReplayRecord | null;
}

/** Updates aggregate stats, best times, and prepends one history row (capped). */
export function finalizeGameSession(
  won: boolean,
  difficulty: DifficultyId,
  seconds: number,
  meta: GameSessionMeta,
): PersistedState {
  const cur = readRaw();
  const stats: PersistedStats = {
    gamesPlayed: cur.stats.gamesPlayed + 1,
    gamesWon: cur.stats.gamesWon + (won ? 1 : 0),
    bestSeconds: { ...cur.stats.bestSeconds },
  };
  if (won && !meta.sprint) {
    const prev = stats.bestSeconds[difficulty];
    if (prev === undefined || seconds < prev) {
      stats.bestSeconds[difficulty] = seconds;
    }
  }

  const entry: GameHistoryEntry = {
    id:
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    at: new Date().toISOString(),
    difficulty,
    outcome: won ? "won" : "lost",
    seconds,
    dailyDateUtc: difficulty === "daily" ? meta.dailyDateUtc : undefined,
    threeBV: meta.threeBV,
    firstOpenCells: meta.firstOpenCells,
    totalSafe: meta.totalSafe,
    leftClicks: meta.leftClicks,
    sprint: meta.sprint || undefined,
    sprintScore: meta.sprint ? meta.sprintScore ?? null : undefined,
  };

  const history = [entry, ...cur.history].slice(0, MAX_GAME_HISTORY);

  const draft: PersistedState = {
    ...cur,
    stats,
    history,
    lastReplay: meta.replay,
  };
  const achievements = synchronizeAchievements(draft);
  savePersisted({ stats, history, lastReplay: meta.replay, achievements });
  return loadPersisted();
}

export function applyThemeClass(theme: ThemeMode): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.remove("dark");
  if (theme === "dark") root.classList.add("dark");
  else if (theme === "light") return;
  else if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
    root.classList.add("dark");
  }
}
