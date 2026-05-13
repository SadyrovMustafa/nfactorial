import { formatDailyDateUtc } from "@/lib/minesweeper";
import type {
  AchievementUnlock,
  AppLocale,
  GameHistoryEntry,
  PersistedState,
} from "@/lib/persistence";

export type Bilingual = { ru: string; en: string };

export type AchievementDef = {
  id: string;
  title: Bilingual;
  description: Bilingual;
  unlocked: (state: PersistedState) => boolean;
  /** Первая дата в истории, подтверждающая достижение (ISO). */
  evidenceAt: (history: GameHistoryEntry[]) => string | null;
};

export function achievementTitle(def: AchievementDef, loc: AppLocale): string {
  return def.title[loc];
}

export function achievementDescription(
  def: AchievementDef,
  loc: AppLocale,
): string {
  return def.description[loc];
}

function hasWin(
  history: GameHistoryEntry[],
  difficulty: GameHistoryEntry["difficulty"],
): boolean {
  return history.some((h) => h.difficulty === difficulty && h.outcome === "won");
}

/** Подряд UTC‑дней с победой в режиме «День». */
export function dailyWinStreakUtc(history: GameHistoryEntry[]): number {
  const dates = new Set(
    history
      .filter(
        (h) =>
          h.difficulty === "daily" &&
          h.outcome === "won" &&
          h.dailyDateUtc != null &&
          h.dailyDateUtc.length > 0,
      )
      .map((h) => h.dailyDateUtc!),
  );
  if (dates.size === 0) return 0;
  const d = new Date();
  let streak = 0;
  for (let i = 0; i < 400; i++) {
    const key = formatDailyDateUtc(d);
    if (dates.has(key)) {
      streak++;
    } else if (streak > 0) {
      break;
    }
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return streak;
}

function firstMatchAt(
  history: GameHistoryEntry[],
  pred: (h: GameHistoryEntry) => boolean,
): string | null {
  for (let i = history.length - 1; i >= 0; i--) {
    if (pred(history[i])) return history[i].at;
  }
  return null;
}

export const ACHIEVEMENT_DEFS: AchievementDef[] = [
  {
    id: "first_win",
    title: { ru: "Первая победа", en: "First win" },
    description: {
      ru: "Однажды поле сдалось.",
      en: "The board finally gave in.",
    },
    unlocked: (s) => s.stats.gamesWon >= 1,
    evidenceAt: (h) => firstMatchAt(h, (x) => x.outcome === "won"),
  },
  {
    id: "games_10",
    title: { ru: "10 партий", en: "10 games" },
    description: {
      ru: "Сыграно не меньше 10 завершённых игр.",
      en: "At least 10 finished games.",
    },
    unlocked: (s) => s.stats.gamesPlayed >= 10,
    evidenceAt: () => null,
  },
  {
    id: "games_50",
    title: { ru: "50 партий", en: "50 games" },
    description: {
      ru: "Много практики под неопределённостью.",
      en: "Plenty of practice under uncertainty.",
    },
    unlocked: (s) => s.stats.gamesPlayed >= 50,
    evidenceAt: () => null,
  },
  {
    id: "expert_first_win",
    title: { ru: "Эксперт повержен", en: "Expert cleared" },
    description: {
      ru: "Первая победа на уровне «Эксперт».",
      en: "First win on Expert.",
    },
    unlocked: (s) => hasWin(s.history, "expert"),
    evidenceAt: (h) =>
      firstMatchAt(h, (x) => x.difficulty === "expert" && x.outcome === "won"),
  },
  {
    id: "intermediate_first_win",
    title: { ru: "Любитель освоен", en: "Intermediate cleared" },
    description: {
      ru: "Первая победа на «Любитель».",
      en: "First win on Intermediate.",
    },
    unlocked: (s) => hasWin(s.history, "intermediate"),
    evidenceAt: (h) =>
      firstMatchAt(
        h,
        (x) => x.difficulty === "intermediate" && x.outcome === "won",
      ),
  },
  {
    id: "daily_first_win",
    title: { ru: "День взят", en: "Daily cleared" },
    description: {
      ru: "Первая победа в режиме «День».",
      en: "First win in Daily mode.",
    },
    unlocked: (s) => hasWin(s.history, "daily"),
    evidenceAt: (h) =>
      firstMatchAt(h, (x) => x.difficulty === "daily" && x.outcome === "won"),
  },
  {
    id: "daily_streak_3",
    title: { ru: "Три дня подряд", en: "Three-day streak" },
    description: {
      ru: "Победы в «Дне» три UTC‑дня подряд.",
      en: "Daily wins on three consecutive UTC days.",
    },
    unlocked: (s) => dailyWinStreakUtc(s.history) >= 3,
    evidenceAt: (h) =>
      dailyWinStreakUtc(h) >= 3
        ? firstMatchAt(h, (x) => x.difficulty === "daily" && x.outcome === "won")
        : null,
  },
  {
    id: "daily_streak_7",
    title: { ru: "Неделя «Дня»", en: "A week of Daily" },
    description: {
      ru: "Семь UTC‑дней подряд с победой в «День».",
      en: "Seven consecutive UTC days with a Daily win.",
    },
    unlocked: (s) => dailyWinStreakUtc(s.history) >= 7,
    evidenceAt: (h) =>
      dailyWinStreakUtc(h) >= 7
        ? firstMatchAt(h, (x) => x.difficulty === "daily" && x.outcome === "won")
        : null,
  },
  {
    id: "daily_streak_14",
    title: { ru: "Две недели", en: "Two weeks" },
    description: {
      ru: "14 UTC‑дней подряд с победой в «День».",
      en: "14 consecutive UTC days with a Daily win.",
    },
    unlocked: (s) => dailyWinStreakUtc(s.history) >= 14,
    evidenceAt: (h) =>
      dailyWinStreakUtc(h) >= 14
        ? firstMatchAt(h, (x) => x.difficulty === "daily" && x.outcome === "won")
        : null,
  },
  {
    id: "sprint_win",
    title: { ru: "Спринтер", en: "Sprinter" },
    description: {
      ru: "Победа в режиме «Спринт 2:00».",
      en: "Win in Sprint 2:00 mode.",
    },
    unlocked: (s) =>
      s.history.some((h) => h.sprint && h.outcome === "won"),
    evidenceAt: (h) =>
      firstMatchAt(h, (x) => Boolean(x.sprint) && x.outcome === "won"),
  },
  {
    id: "efficiency_tight_win",
    title: { ru: "Без лишних открытий", en: "No extra opens" },
    description: {
      ru: "Победа, где число открытий совпало с 3BV (в истории).",
      en: "A win where openings equaled 3BV (in history).",
    },
    unlocked: (s) =>
      s.history.some(
        (h) =>
          h.outcome === "won" &&
          h.leftClicks > 0 &&
          h.leftClicks === h.threeBV,
      ),
    evidenceAt: (h) =>
      firstMatchAt(
        h,
        (x) =>
          x.outcome === "won" &&
          x.leftClicks > 0 &&
          x.leftClicks === x.threeBV,
      ),
  },
];

const defById = new Map(ACHIEVEMENT_DEFS.map((d) => [d.id, d]));

export function achievementMeta(id: string): AchievementDef | undefined {
  return defById.get(id);
}

/** Дополняет сохранённые достижения по правилам (ретроактивно по истории). */
export function synchronizeAchievements(state: PersistedState): AchievementUnlock[] {
  const byId = new Map(state.achievements.map((a) => [a.id, a]));
  const now = new Date().toISOString();
  for (const def of ACHIEVEMENT_DEFS) {
    if (!def.unlocked(state)) continue;
    if (byId.has(def.id)) continue;
    const at = def.evidenceAt(state.history) ?? now;
    byId.set(def.id, { id: def.id, unlockedAt: at });
  }
  return [...byId.values()].sort((a, b) =>
    a.unlockedAt.localeCompare(b.unlockedAt),
  );
}
