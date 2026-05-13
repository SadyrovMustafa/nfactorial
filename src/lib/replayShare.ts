import type { DifficultyId } from "@/lib/minesweeper";
import type { ReplayMove, ReplayMoveKind, ReplayRecord } from "@/lib/replay";

/** Max URL token length we try to produce (copy / share); above this use JSON file. */
export const REPLAY_SHARE_MAX_TOKEN_CHARS = 6500;

const DIFF_ORDER: DifficultyId[] = [
  "beginner",
  "intermediate",
  "expert",
  "daily",
];

const KIND_TO_NUM: Record<ReplayMoveKind, number> = {
  reveal: 0,
  flag: 1,
  unflag: 2,
};

const NUM_TO_KIND: ReplayMoveKind[] = ["reveal", "flag", "unflag"];

/** Compact JSON payload before compression: version, fields, packed mines, moves. */
type CompactReplayV1 = readonly [
  1,
  number,
  0 | 1,
  number,
  number,
  number,
  string,
  readonly (readonly [number, number, number, number])[],
  0 | 1,
  number,
  number | null,
];

function u8ToB64Url(bytes: Uint8Array): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function b64UrlToU8(s: string): Uint8Array | null {
  try {
    const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
    const b64 = (s.replace(/-/g, "+").replace(/_/g, "/") + pad).replace(
      /\s/g,
      "",
    );
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function packMines(mines: boolean[][], rows: number, cols: number): string {
  const total = rows * cols;
  const bytes = new Uint8Array(Math.ceil(total / 8));
  for (let k = 0; k < total; k++) {
    const r = (k / cols) | 0;
    const c = k % cols;
    if (!mines[r]?.[c]) continue;
    const bi = k >> 3;
    const bp = 7 - (k & 7);
    bytes[bi] |= 1 << bp;
  }
  return u8ToB64Url(bytes);
}

function unpackMines(
  b64: string,
  rows: number,
  cols: number,
): boolean[][] | null {
  const bytes = b64UrlToU8(b64);
  if (!bytes) return null;
  const total = rows * cols;
  const need = Math.ceil(total / 8);
  if (bytes.length < need) return null;
  const mines: boolean[][] = Array.from({ length: rows }, () =>
    Array(cols).fill(false),
  );
  for (let k = 0; k < total; k++) {
    const bi = k >> 3;
    const bp = 7 - (k & 7);
    const bit = (bytes[bi] >> bp) & 1;
    const r = (k / cols) | 0;
    const c = k % cols;
    mines[r][c] = Boolean(bit);
  }
  return mines;
}

function countMines(mines: boolean[][]): number {
  let n = 0;
  for (const row of mines) for (const c of row) if (c) n++;
  return n;
}

function isValidRecordShape(r: ReplayRecord): boolean {
  const maxCells = 40 * 40;
  const maxMoves = 12_000;
  if (r.rows < 4 || r.cols < 4 || r.rows * r.cols > maxCells) return false;
  if (r.moves.length > maxMoves) return false;
  if (!Array.isArray(r.mines) || r.mines.length !== r.rows) return false;
  for (const row of r.mines) {
    if (!Array.isArray(row) || row.length !== r.cols) return false;
  }
  if (countMines(r.mines) !== r.mineTotal) return false;
  for (const m of r.moves) {
    if (m.r < 0 || m.r >= r.rows || m.c < 0 || m.c >= r.cols) return false;
    if (!Number.isFinite(m.atMs) || m.atMs < 0 || m.atMs > 3_600_000)
      return false;
  }
  return true;
}

function compactFromRecord(r: ReplayRecord): CompactReplayV1 {
  const d = DIFF_ORDER.indexOf(r.difficulty);
  if (d < 0) throw new Error("bad difficulty");
  const mv = r.moves.map(
    (m) =>
      [m.atMs, m.r, m.c, KIND_TO_NUM[m.kind]] as readonly [
        number,
        number,
        number,
        number,
      ],
  );
  const mineB64 = packMines(r.mines, r.rows, r.cols);
  return [
    1,
    d,
    r.sprint ? 1 : 0,
    r.rows,
    r.cols,
    r.mineTotal,
    mineB64,
    mv,
    r.outcome === "won" ? 1 : 0,
    r.seconds,
    r.sprintScore ?? null,
  ] as const;
}

function recordFromCompact(c: unknown): ReplayRecord | null {
  if (!Array.isArray(c) || c.length < 10 || c[0] !== 1) return null;
  const d = c[1];
  const sp = c[2];
  const rows = c[3];
  const cols = c[4];
  const mineTotal = c[5];
  const mineB64 = c[6];
  const mvRaw = c[7];
  const oc = c[8];
  const sec = c[9];
  const ss = c.length > 10 ? c[10] : null;

  if (
    typeof d !== "number" ||
    d < 0 ||
    d >= DIFF_ORDER.length ||
    (sp !== 0 && sp !== 1) ||
    typeof rows !== "number" ||
    typeof cols !== "number" ||
    typeof mineTotal !== "number" ||
    typeof mineB64 !== "string" ||
    !Array.isArray(mvRaw) ||
    (oc !== 0 && oc !== 1) ||
    typeof sec !== "number"
  ) {
    return null;
  }

  const mines = unpackMines(mineB64, rows, cols);
  if (!mines) return null;
  if (countMines(mines) !== mineTotal) return null;

  const moves: ReplayMove[] = [];
  for (const row of mvRaw) {
    if (
      !Array.isArray(row) ||
      row.length !== 4 ||
      typeof row[0] !== "number" ||
      typeof row[1] !== "number" ||
      typeof row[2] !== "number" ||
      typeof row[3] !== "number"
    ) {
      return null;
    }
    const kn = row[3];
    if (kn < 0 || kn > 2) return null;
    moves.push({
      atMs: row[0],
      r: row[1],
      c: row[2],
      kind: NUM_TO_KIND[kn],
    });
  }

  const rec: ReplayRecord = {
    version: 1,
    savedAt: new Date().toISOString(),
    difficulty: DIFF_ORDER[d],
    sprint: sp === 1,
    rows,
    cols,
    mineTotal,
    mines,
    moves,
    outcome: oc === 1 ? "won" : "lost",
    seconds: sec,
  };
  if (typeof ss === "number" && Number.isFinite(ss)) {
    rec.sprintScore = ss;
  }
  if (!isValidRecordShape(rec)) return null;
  return rec;
}

async function gzipBytes(data: Uint8Array): Promise<Uint8Array> {
  const cs = new CompressionStream("gzip");
  const w = cs.writable.getWriter();
  await w.write(new Uint8Array(data));
  await w.close();
  const buf = await new Response(cs.readable).arrayBuffer();
  return new Uint8Array(buf);
}

async function gunzipBytes(data: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream("gzip");
  const w = ds.writable.getWriter();
  await w.write(new Uint8Array(data));
  await w.close();
  const buf = await new Response(ds.readable).arrayBuffer();
  return new Uint8Array(buf);
}

const te = new TextEncoder();
const td = new TextDecoder();

/**
 * Encodes replay for `?r=` / `#r=` fragment.
 * Prefix `g` = gzip(JSON), `u` = raw base64url(JSON) fallback.
 */
export async function encodeReplayShareToken(
  record: ReplayRecord,
): Promise<{ ok: true; token: string } | { ok: false; reason: "size" }> {
  if (!isValidRecordShape(record)) return { ok: false, reason: "size" };
  const json = JSON.stringify(compactFromRecord(record));
  const raw = te.encode(json);

  const uToken = `u${u8ToB64Url(raw)}`;
  let token = uToken;
  if (typeof CompressionStream !== "undefined") {
    const gz = await gzipBytes(raw);
    const gToken = `g${u8ToB64Url(gz)}`;
    if (gToken.length < uToken.length) token = gToken;
  }

  if (token.length > REPLAY_SHARE_MAX_TOKEN_CHARS) {
    return { ok: false, reason: "size" };
  }
  return { ok: true, token };
}

export async function decodeReplayShareToken(
  token: string,
): Promise<ReplayRecord | null> {
  const t = token.trim();
  if (!t.length || t.length > 800_000) return null;

  if (t[0] === "g") {
    const bytes = b64UrlToU8(t.slice(1));
    if (!bytes) return null;
    try {
      const dec = await gunzipBytes(bytes);
      const json = td.decode(dec);
      return recordFromCompact(JSON.parse(json));
    } catch {
      return null;
    }
  }

  if (t[0] === "u") {
    const bytes = b64UrlToU8(t.slice(1));
    if (!bytes) return null;
    try {
      const json = td.decode(bytes);
      return recordFromCompact(JSON.parse(json));
    } catch {
      return null;
    }
  }

  return null;
}

export function buildReplayShareUrl(token: string): string {
  if (typeof window === "undefined") return "";
  const path = window.location.pathname || "/";
  const enc = encodeURIComponent(token);
  return `${window.location.origin}${path}?r=${enc}`;
}

/** Remove `r` from query and `#r=` hash without full reload. */
export function stripReplayFromAddressBar(): void {
  if (typeof window === "undefined") return;
  const u = new URL(window.location.href);
  u.searchParams.delete("r");
  if (u.hash.startsWith("#r=")) u.hash = "";
  const next = `${u.pathname}${u.search}${u.hash}`;
  window.history.replaceState({}, "", next || "/");
}
