import type { BoardState } from "@/lib/minesweeper";

function neighbors8(
  r: number,
  c: number,
  rows: number,
  cols: number,
): [number, number][] {
  const out: [number, number][] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) out.push([nr, nc]);
    }
  }
  return out;
}

/**
 * Heuristic «средний риск» открытия на границе: усреднение локальных
 * оценок P(мина) по подсказкам соседних открытых цифр.
 * Возвращает 0…1 или null, если границы ещё нет.
 */
export function computeAverageFrontierRisk(
  board: BoardState,
): number | null {
  if (!board.minesPlaced || board.status !== "playing") return null;

  const { rows, cols, cells } = board;
  const frontier: [number, number][] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = cells[r][c];
      if (cell.revealed || cell.flagged || cell.mine) continue;
      let touchesOpen = false;
      for (const [nr, nc] of neighbors8(r, c, rows, cols)) {
        if (cells[nr][nc].revealed && !cells[nr][nc].mine) {
          touchesOpen = true;
          break;
        }
      }
      if (touchesOpen) frontier.push([r, c]);
    }
  }

  if (frontier.length === 0) return null;

  let sum = 0;
  for (const [r, c] of frontier) {
    let acc = 0;
    let w = 0;
    for (const [nr, nc] of neighbors8(r, c, rows, cols)) {
      const hint = cells[nr][nc];
      if (!hint.revealed || hint.mine || hint.adjacent === 0) continue;

      const unknown: [number, number][] = [];
      let flags = 0;
      for (const [sr, sc] of neighbors8(nr, nc, rows, cols)) {
        const s = cells[sr][sc];
        if (s.revealed && s.mine) continue;
        if (s.flagged) flags++;
        else if (!s.revealed) unknown.push([sr, sc]);
      }
      const need = hint.adjacent - flags;
      if (need <= 0 || unknown.length === 0 || need > unknown.length) {
        continue;
      }
      const here = unknown.some(([x, y]) => x === r && y === c);
      if (!here) continue;
      acc += need / unknown.length;
      w++;
    }
    const p = w > 0 ? acc / w : 0.5;
    sum += Math.min(1, Math.max(0, p));
  }

  return sum / frontier.length;
}
