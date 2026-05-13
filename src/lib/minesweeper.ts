export type DifficultyId = "beginner" | "intermediate" | "expert" | "daily";

export interface DifficultyPreset {
  id: DifficultyId;
  label: string;
  rows: number;
  cols: number;
  mines: number;
}

export const DIFFICULTY_PRESETS: DifficultyPreset[] = [
  { id: "beginner", label: "Новичок", rows: 9, cols: 9, mines: 10 },
  { id: "intermediate", label: "Любитель", rows: 16, cols: 16, mines: 40 },
  { id: "expert", label: "Эксперт", rows: 16, cols: 30, mines: 99 },
  { id: "daily", label: "День", rows: 16, cols: 16, mines: 40 },
];

export function getPreset(id: DifficultyId): DifficultyPreset {
  const p = DIFFICULTY_PRESETS.find((x) => x.id === id);
  if (!p) return DIFFICULTY_PRESETS[0];
  return p;
}

/** Deterministic PRNG for daily board (same seed → same sequence). */
export function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function dailySeedUtc(): number {
  const d = new Date();
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  return y * 10_000 + m * 100 + day;
}

/** UTC calendar day for daily challenge copy / history. */
export function formatDailyDateUtc(d = new Date()): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Orthogonal neighbors (3BV openings use 4-way connectivity). */
function orthNeighbors(
  r: number,
  c: number,
  rows: number,
  cols: number,
): [number, number][] {
  const out: [number, number][] = [];
  const d = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ] as const;
  for (const [dr, dc] of d) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) out.push([nr, nc]);
  }
  return out;
}

/**
 * Classic 3BV (minimum left-clicks without chording): opening components
 * (orthogonal 0-regions) + each remaining numbered safe cell.
 */
export function compute3BV(cells: Cell[][], rows: number, cols: number): number {
  const visited = Array.from({ length: rows }, () => Array(cols).fill(false));
  let bv = 0;

  const floodOpening = (sr: number, sc: number) => {
    const st: [number, number][] = [[sr, sc]];
    while (st.length) {
      const [r0, c0] = st.pop()!;
      if (r0 < 0 || r0 >= rows || c0 < 0 || c0 >= cols) continue;
      if (visited[r0][c0]) continue;
      const ch = cells[r0][c0];
      if (ch.mine) continue;
      visited[r0][c0] = true;
      if (ch.adjacent === 0) {
        for (const [nr, nc] of orthNeighbors(r0, c0, rows, cols)) {
          if (!visited[nr][nc]) st.push([nr, nc]);
        }
      }
    }
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (cells[r][c].mine || visited[r][c]) continue;
      if (cells[r][c].adjacent === 0) {
        bv++;
        floodOpening(r, c);
      }
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (cells[r][c].mine || visited[r][c]) continue;
      bv++;
      visited[r][c] = true;
    }
  }

  return bv;
}

function shuffleInPlace<T>(arr: T[], rand: () => number): void {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

export interface Cell {
  mine: boolean;
  adjacent: number;
  revealed: boolean;
  flagged: boolean;
}

export type GameStatus = "idle" | "playing" | "won" | "lost";

export interface BoardState {
  rows: number;
  cols: number;
  mineTotal: number;
  cells: Cell[][];
  status: GameStatus;
  minesPlaced: boolean;
  revealedNonMines: number;
}

function key(r: number, c: number): string {
  return `${r},${c}`;
}

function neighbors(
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

function emptyBoard(rows: number, cols: number): Cell[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({
      mine: false,
      adjacent: 0,
      revealed: false,
      flagged: false,
    })),
  );
}

function excludeFirstClick(
  rows: number,
  cols: number,
  fr: number,
  fc: number,
): Set<string> {
  const ex = new Set<string>();
  for (const [nr, nc] of neighbors(fr, fc, rows, cols)) {
    ex.add(key(nr, nc));
  }
  ex.add(key(fr, fc));
  return ex;
}

function placeMinesAndNumbers(
  rows: number,
  cols: number,
  mineTotal: number,
  safe: Set<string>,
  rand: () => number,
): Cell[][] {
  const indices: number[] = [];
  for (let i = 0; i < rows * cols; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    if (!safe.has(key(r, c))) indices.push(i);
  }
  shuffleInPlace(indices, rand);
  const mineSet = new Set(indices.slice(0, mineTotal));

  const cells = emptyBoard(rows, cols);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      cells[r][c].mine = mineSet.has(i);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (cells[r][c].mine) continue;
      let n = 0;
      for (const [nr, nc] of neighbors(r, c, rows, cols)) {
        if (cells[nr][nc].mine) n++;
      }
      cells[r][c].adjacent = n;
    }
  }
  return cells;
}

export function createInitialBoard(preset: DifficultyPreset): BoardState {
  const { rows, cols, mines } = preset;
  const cells = emptyBoard(rows, cols);
  return {
    rows,
    cols,
    mineTotal: mines,
    cells,
    status: "idle",
    minesPlaced: false,
    revealedNonMines: 0,
  };
}

function cloneBoard(cells: Cell[][]): Cell[][] {
  return cells.map((row) => row.map((cell) => ({ ...cell })));
}

export function revealCell(
  board: BoardState,
  r: number,
  c: number,
  rand: () => number,
): BoardState {
  if (board.status === "won" || board.status === "lost") return board;
  const cell = board.cells[r]?.[c];
  if (!cell || cell.flagged || cell.revealed) return board;

  const next: BoardState = { ...board, cells: cloneBoard(board.cells) };

  if (!next.minesPlaced) {
    const safe = excludeFirstClick(next.rows, next.cols, r, c);
    next.cells = placeMinesAndNumbers(
      next.rows,
      next.cols,
      next.mineTotal,
      safe,
      rand,
    );
    next.minesPlaced = true;
    next.status = "playing";
  }

  const target = next.cells[r][c];
  if (target.mine) {
    target.revealed = true;
    for (let i = 0; i < next.rows; i++) {
      for (let j = 0; j < next.cols; j++) {
        if (next.cells[i][j].mine) next.cells[i][j].revealed = true;
      }
    }
    next.status = "lost";
    return next;
  }

  const stack: [number, number][] = [[r, c]];
  let revealedDelta = 0;

  while (stack.length) {
    const [cr, cc] = stack.pop()!;
    const cur = next.cells[cr][cc];
    if (cur.revealed || cur.flagged) continue;
    if (cur.mine) continue;
    cur.revealed = true;
    revealedDelta++;
    if (cur.adjacent === 0) {
      for (const [nr, nc] of neighbors(cr, cc, next.rows, next.cols)) {
        if (!next.cells[nr][nc].revealed && !next.cells[nr][nc].flagged) {
          stack.push([nr, nc]);
        }
      }
    }
  }

  next.revealedNonMines = board.revealedNonMines + revealedDelta;
  const totalSafe = next.rows * next.cols - next.mineTotal;
  if (next.revealedNonMines >= totalSafe) {
    next.status = "won";
    for (let i = 0; i < next.rows; i++) {
      for (let j = 0; j < next.cols; j++) {
        if (next.cells[i][j].mine) next.cells[i][j].flagged = true;
      }
    }
  }
  return next;
}

export function toggleFlag(board: BoardState, r: number, c: number): BoardState {
  if (board.status === "won" || board.status === "lost") return board;
  const cell = board.cells[r]?.[c];
  if (!cell || cell.revealed) return board;
  const cells = cloneBoard(board.cells);
  cells[r][c] = { ...cells[r][c], flagged: !cells[r][c].flagged };
  return { ...board, cells };
}

export function countFlags(board: BoardState): number {
  let n = 0;
  for (let i = 0; i < board.rows; i++) {
    for (let j = 0; j < board.cols; j++) {
      if (board.cells[i][j].flagged) n++;
    }
  }
  return n;
}

/** Rebuild a playable board from a mine layout (all cells covered). */
export function createBoardFromMineGrid(
  rows: number,
  cols: number,
  mineTotal: number,
  mines: boolean[][],
): BoardState {
  const cells = emptyBoard(rows, cols);
  let mineCount = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const m = Boolean(mines[r]?.[c]);
      cells[r][c].mine = m;
      if (m) mineCount++;
    }
  }
  if (mineCount !== mineTotal) {
    console.warn("createBoardFromMineGrid: mine count mismatch", mineCount, mineTotal);
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (cells[r][c].mine) continue;
      let n = 0;
      for (const [nr, nc] of neighbors(r, c, rows, cols)) {
        if (cells[nr][nc].mine) n++;
      }
      cells[r][c].adjacent = n;
    }
  }
  return {
    rows,
    cols,
    mineTotal,
    cells,
    status: "playing",
    minesPlaced: true,
    revealedNonMines: 0,
  };
}

/** Instant loss: reveal all mines (e.g. sprint timeout). */
export function forceRevealAllMinesLoss(board: BoardState): BoardState {
  if (board.status !== "playing") return board;
  const cells = cloneBoard(board.cells);
  for (let r = 0; r < board.rows; r++) {
    for (let c = 0; c < board.cols; c++) {
      if (cells[r][c].mine) cells[r][c].revealed = true;
    }
  }
  return { ...board, cells, status: "lost" };
}

export function makeRngForGame(
  difficultyId: DifficultyId,
  dailyExtra = 0,
): () => number {
  if (difficultyId === "daily") {
    const base = dailySeedUtc();
    return mulberry32(base * 1_000_003 + dailyExtra);
  }
  return Math.random;
}
