import { difficultyLabel, msg } from "@/lib/messages";
import { formatDailyDateUtc, type DifficultyId } from "@/lib/minesweeper";
import type { AppLocale } from "@/lib/persistence";

export type ShareArgs = {
  difficulty: DifficultyId;
  outcome: "won" | "lost";
  seconds: number;
  threeBV: number;
  firstOpenCells: number;
  totalSafe: number;
  leftClicks: number;
  dailyDateUtc?: string;
  sprint?: boolean;
  sprintScore?: number | null;
};

export function formatShareText(locale: AppLocale, args: ShareArgs): string {
  const label = difficultyLabel(args.difficulty, locale);
  const outcome =
    args.outcome === "won" ? msg(locale).outcomeWin : msg(locale).outcomeLoss;
  const fr =
    args.totalSafe > 0
      ? Math.round((args.firstOpenCells / args.totalSafe) * 1000) / 10
      : 0;
  const effRaw =
    args.leftClicks > 0 ? (args.threeBV / args.leftClicks) * 100 : 0;
  const eff = Math.min(100, Math.round(effRaw * 10) / 10);
  const dailyLine =
    args.difficulty === "daily"
      ? `\n${locale === "en" ? "Daily (UTC)" : "День (UTC)"}: ${args.dailyDateUtc ?? formatDailyDateUtc()}`
      : "";
  const sprintLine =
    args.sprint &&
    `${msg(locale).sprint200}${args.sprintScore != null ? ` · ${locale === "en" ? "pts" : "очки"}: ${args.sprintScore}` : ""}`;
  const header =
    locale === "en" ? "Probabilist — Minesweeper" : "Probabilist — сапёр";
  const modePrefix = locale === "en" ? "Mode" : "Режим";
  const outPrefix = locale === "en" ? "Outcome" : "Исход";
  const timeWord = locale === "en" ? "Time" : "Время";
  const sec = locale === "en" ? "s" : "с";
  const line3 =
    locale === "en"
      ? `3BV: ${args.threeBV} · From 1st click: ${fr}% safe cells · Efficiency: ${eff}% (3BV / opens)`
      : `3BV: ${args.threeBV} · С 1-го клика: ${fr}% безопасных клеток · Эффективность: ${eff}% (3BV / открытия)`;
  return [
    header,
    `${modePrefix}: ${label}${dailyLine}`,
    sprintLine,
    `${outPrefix}: ${outcome} · ${timeWord}: ${args.seconds} ${sec}`,
    line3,
  ]
    .filter(Boolean)
    .join("\n");
}
