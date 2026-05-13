import type { BoardState, Cell, DifficultyId } from "@/lib/minesweeper";
import { revealCell, toggleFlag } from "@/lib/minesweeper";

export type ReplayMoveKind = "reveal" | "flag" | "unflag";

export interface ReplayMove {
  /** Milliseconds from logical start (first mine placement). */
  atMs: number;
  r: number;
  c: number;
  kind: ReplayMoveKind;
}

export interface ReplayRecord {
  version: 1;
  savedAt: string;
  difficulty: DifficultyId;
  sprint: boolean;
  rows: number;
  cols: number;
  mineTotal: number;
  /** Full mine layout */
  mines: boolean[][];
  moves: ReplayMove[];
  outcome: "won" | "lost";
  seconds: number;
  sprintScore?: number;
}

export function snapshotMineGrid(cells: Cell[][]): boolean[][] {
  return cells.map((row) => row.map((c) => c.mine));
}

export function applyReplayMove(
  board: BoardState,
  move: ReplayMove,
  rng: () => number,
): BoardState {
  if (board.status === "won" || board.status === "lost") return board;
  const cell = board.cells[move.r]?.[move.c];
  if (!cell) return board;

  if (move.kind === "reveal") {
    if (cell.flagged || cell.revealed) return board;
    return revealCell(board, move.r, move.c, rng);
  }
  if (move.kind === "flag") {
    if (cell.revealed || cell.flagged) return board;
    return toggleFlag(board, move.r, move.c);
  }
  if (move.kind === "unflag") {
    if (cell.revealed || !cell.flagged) return board;
    return toggleFlag(board, move.r, move.c);
  }
  return board;
}

/** Очки спринта: эффективность × бонус за оставшееся время (2 мин). */
export function computeSprintScore(args: {
  won: boolean;
  seconds: number;
  threeBV: number;
  leftClicks: number;
}): number | null {
  if (!args.won || args.seconds > 120) return null;
  const eff = Math.min(1, args.threeBV / Math.max(1, args.leftClicks));
  const timeLeft = Math.max(0, 120 - args.seconds);
  const timeBonus = 0.45 + 0.55 * (timeLeft / 120);
  return Math.round(100 * eff * timeBonus);
}
