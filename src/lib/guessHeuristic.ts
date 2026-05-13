import type { AppLocale } from "@/lib/persistence";

export function postGameHeuristicLine(
  args: {
    won: boolean;
    leftClicks: number;
    threeBV: number;
    revealedNonMines: number;
    totalSafe: number;
  },
  locale: AppLocale = "ru",
): string {
  const lc = Math.max(1, args.leftClicks);
  const three = Math.max(1, args.threeBV);
  const tight = Math.min(100, Math.round((three / lc) * 100));
  const cov =
    args.totalSafe > 0
      ? Math.min(
          100,
          Math.round((args.revealedNonMines / args.totalSafe) * 100),
        )
      : 0;
  const extra = Math.max(0, lc - args.threeBV);
  if (locale === "en") {
    const extraBit =
      extra > 0 ? ` Extra opens vs 3BV: ${extra}.` : "";
    if (args.won) {
      return `Rough post-game note: ${cov}% of safe cells cleared; 3BV / your opens ≈ ${tight}% — higher usually means fewer “guessy” clicks. Heuristic only, not a full move review.${extraBit}`;
    }
    return `Rough post-game note: ${cov}% of safe cells opened; ratio to 3BV ≈ ${tight}%. On a loss, some clicks go into risk — a guide, not a player rating.${extraBit}`;
  }
  const extraBit =
    extra > 0 ? ` Лишних открытий относительно 3BV: ${extra}.` : "";

  if (args.won) {
    return `После партии (грубо): закрыто ${cov}% безопасного поля; отношение «3BV / ваши открытия» ≈ ${tight}% — чем выше, тем меньше похоже на лишние «угадайческие» клики. Это эвристика, не разбор каждого хода.${extraBit}`;
  }
  return `После партии (грубо): открыто ${cov}% безопасных клеток; отношение к 3BV ≈ ${tight}%. При поражении часть кликов уходит в риск — ориентир, не оценка игрока.${extraBit}`;
}
