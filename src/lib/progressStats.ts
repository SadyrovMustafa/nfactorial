import type { DifficultyId } from "@/lib/minesweeper";
import type { GameHistoryEntry } from "@/lib/persistence";

const ORDER: DifficultyId[] = [
  "beginner",
  "intermediate",
  "expert",
  "daily",
];

export type DifficultyAgg = {
  played: number;
  won: number;
  winRate: number;
  avgThreeBVWins: number | null;
  avgSecondsWins: number | null;
};

export function aggregateByDifficulty(
  history: GameHistoryEntry[],
): Record<DifficultyId, DifficultyAgg> {
  const base = (): DifficultyAgg => ({
    played: 0,
    won: 0,
    winRate: 0,
    avgThreeBVWins: null,
    avgSecondsWins: null,
  });
  const out: Record<DifficultyId, DifficultyAgg> = {
    beginner: base(),
    intermediate: base(),
    expert: base(),
    daily: base(),
  };
  for (const h of history) {
    const b = out[h.difficulty];
    b.played++;
    if (h.outcome === "won") b.won++;
  }
  for (const id of ORDER) {
    const b = out[id];
    b.winRate = b.played > 0 ? Math.round((b.won / b.played) * 1000) / 10 : 0;
    const wins = history.filter(
      (h) => h.difficulty === id && h.outcome === "won",
    );
    if (wins.length > 0) {
      b.avgThreeBVWins =
        Math.round(
          (wins.reduce((s, h) => s + h.threeBV, 0) / wins.length) * 10,
        ) / 10;
      b.avgSecondsWins =
        Math.round(
          (wins.reduce((s, h) => s + h.seconds, 0) / wins.length) * 10,
        ) / 10;
    }
  }
  return out;
}

export type SparkPoint = {
  seconds: number;
  outcome: "won" | "lost";
  difficulty: DifficultyId;
};

/** От старых к новым (слева направо на графике). */
export function recentGamesChrono(
  history: GameHistoryEntry[],
  max = 20,
): SparkPoint[] {
  return [...history]
    .slice(0, max)
    .reverse()
    .map((h) => ({
      seconds: h.seconds,
      outcome: h.outcome,
      difficulty: h.difficulty,
    }));
}
