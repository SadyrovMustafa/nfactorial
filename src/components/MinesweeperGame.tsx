"use client";

import {
  type BoardState,
  type DifficultyId,
  compute3BV,
  createBoardFromMineGrid,
  createInitialBoard,
  forceRevealAllMinesLoss,
  formatDailyDateUtc,
  getPreset,
  revealCell,
  toggleFlag,
  countFlags,
  makeRngForGame,
} from "@/lib/minesweeper";
import { computeAverageFrontierRisk } from "@/lib/riskMeter";
import {
  applyReplayMove,
  computeSprintScore,
  snapshotMineGrid,
  type ReplayMove,
  type ReplayRecord,
} from "@/lib/replay";
import {
  buildReplayShareUrl,
  decodeReplayShareToken,
  encodeReplayShareToken,
  stripReplayFromAddressBar,
} from "@/lib/replayShare";
import {
  applyThemeClass,
  finalizeGameSession,
  loadPersisted,
  MAX_GAME_HISTORY,
  savePersisted,
  type AppLocale,
  type GameHistoryEntry,
  type PersistedState,
  type ThemeMode,
} from "@/lib/persistence";
import { DailyLeaderboard } from "@/components/DailyLeaderboard";
import { InsightsPanel } from "@/components/InsightsPanel";
import { OnboardingOverlay } from "@/components/OnboardingOverlay";
import { ReplayShareQr } from "@/components/ReplayShareQr";
import { SupabaseAuthBar } from "@/components/SupabaseAuthBar";
import { postGameHeuristicLine } from "@/lib/guessHeuristic";
import { difficultyLabel, firstOpenEaseFor, msg } from "@/lib/messages";
import { formatShareText } from "@/lib/shareText";
import { playClickSound, playWinSound } from "@/lib/sounds";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/** Survives Strict Mode remount so `?r=` is not decoded twice. */
let lastHandledReplayUrlToken: string | null = null;

const SPRINT_SECONDS = 120;

const digitWidth =
  "tabular-nums min-w-[2.5rem] text-right font-mono text-sm font-semibold";

const numberClass: Record<number, string> = {
  1: "text-blue-600 dark:text-blue-400",
  2: "text-emerald-700 dark:text-emerald-400",
  3: "text-red-600 dark:text-red-400",
  4: "text-indigo-800 dark:text-indigo-300",
  5: "text-amber-900 dark:text-amber-500",
  6: "text-cyan-800 dark:text-cyan-400",
  7: "text-zinc-900 dark:text-zinc-100",
  8: "text-zinc-500 dark:text-zinc-400",
};

function formatClock(sec: number): string {
  const s = Math.min(999, Math.max(0, sec));
  return String(s).padStart(3, "0");
}

function faceFor(board: BoardState, pressing: boolean): string {
  if (board.status === "won") return "😎";
  if (board.status === "lost") return "💥";
  if (pressing) return "😮";
  return "🙂";
}

function formatHistoryDate(iso: string, loc: AppLocale): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString(loc === "en" ? "en-US" : "ru-RU", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function MinesweeperGame() {
  const [persisted, setPersisted] = useState<PersistedState | null>(null);
  const [difficulty, setDifficulty] = useState<DifficultyId>("beginner");
  const rngRef = useRef<() => number>(Math.random);
  const [board, setBoard] = useState<BoardState>(() =>
    createInitialBoard(getPreset("beginner")),
  );
  const [seconds, setSeconds] = useState(0);
  const [pressing, setPressing] = useState(false);
  const [flagMode, setFlagMode] = useState(false);
  const endedRef = useRef(false);
  const gameStartedAtRef = useRef<number | null>(null);
  const leftClicksRef = useRef(0);
  const threeBVRef = useRef(0);
  const firstOpenRef = useRef(0);
  const dailyDateRef = useRef<string | null>(null);
  const settingsRef = useRef(persisted?.settings);
  const [copyState, setCopyState] = useState<"idle" | "ok" | "err">("idle");
  const [sprintMode, setSprintMode] = useState(false);
  const movesRef = useRef<ReplayMove[]>([]);
  const mineGridSnapshotRef = useRef<boolean[][] | null>(null);
  const gameEpochMsRef = useRef<number | null>(null);
  const sprintTimeoutFiredRef = useRef(false);
  const [replayOpen, setReplayOpen] = useState(false);
  const [replayBoard, setReplayBoard] = useState<BoardState | null>(null);
  const [replayAuto, setReplayAuto] = useState(false);
  const replayIdxRef = useRef(0);
  const [replayUiStep, setReplayUiStep] = useState(0);
  const replayBoardRef = useRef<BoardState | null>(null);
  const [dailyBoardUtc, setDailyBoardUtc] = useState<string | null>(null);
  const [pendingDailyWinSeconds, setPendingDailyWinSeconds] = useState<
    number | null
  >(null);
  const [sharedReplay, setSharedReplay] = useState<ReplayRecord | null>(null);
  const [replayShareFlash, setReplayShareFlash] = useState<string | null>(
    null,
  );
  const [replayShareUrl, setReplayShareUrl] = useState<string | null>(null);
  const [replayShareToken, setReplayShareToken] = useState<string | null>(
    null,
  );

  const locale: AppLocale = persisted?.locale === "en" ? "en" : "ru";
  const m = msg(locale);

  const activeReplay = useMemo(() => {
    if (sharedReplay?.moves?.length) return sharedReplay;
    const local = persisted?.lastReplay;
    if (local?.moves?.length) return local;
    return null;
  }, [sharedReplay, persisted?.lastReplay]);

  useEffect(() => {
    let cancelled = false;
    const lr = activeReplay;
    if (!lr?.moves?.length) {
      setReplayShareUrl(null);
      setReplayShareToken(null);
      return;
    }
    void encodeReplayShareToken(lr).then((res) => {
      if (cancelled) return;
      if (!res.ok) {
        setReplayShareUrl(null);
        setReplayShareToken(null);
        return;
      }
      setReplayShareToken(res.token);
      setReplayShareUrl(buildReplayShareUrl(res.token));
    });
    return () => {
      cancelled = true;
    };
  }, [activeReplay]);

  useEffect(() => {
    settingsRef.current = persisted?.settings;
  }, [persisted?.settings]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    let raw = params.get("r");
    if (!raw && window.location.hash.startsWith("#r=")) {
      raw = decodeURIComponent(window.location.hash.slice(3));
    }
    if (!raw?.trim()) {
      try {
        const stored = sessionStorage.getItem("nf-import-replay-token");
        if (stored?.trim()) {
          raw = stored.trim();
          sessionStorage.removeItem("nf-import-replay-token");
        }
      } catch {
        /* ignore */
      }
    }
    const sig = raw?.trim();
    if (!sig) return;
    if (lastHandledReplayUrlToken === sig) {
      stripReplayFromAddressBar();
      return;
    }
    lastHandledReplayUrlToken = sig;
    const loc = loadPersisted().locale === "en" ? "en" : "ru";
    void decodeReplayShareToken(sig).then((rec) => {
      stripReplayFromAddressBar();
      if (!rec) {
        lastHandledReplayUrlToken = null;
        window.alert(msg(loc).replayShareBad);
        return;
      }
      setSharedReplay(rec);
      replayIdxRef.current = 0;
      setReplayUiStep(0);
      const initial = createBoardFromMineGrid(
        rec.rows,
        rec.cols,
        rec.mineTotal,
        rec.mines,
      );
      replayBoardRef.current = initial;
      setReplayBoard(initial);
      setReplayOpen(true);
      setReplayAuto(false);
    });
  }, []);

  useEffect(() => {
    const p = loadPersisted();
    setPersisted(p);
    settingsRef.current = p.settings;
    setDifficulty(p.lastDifficulty);
    applyThemeClass(p.theme);
    rngRef.current = makeRngForGame(p.lastDifficulty);
    setBoard(createInitialBoard(getPreset(p.lastDifficulty)));
    dailyDateRef.current =
      p.lastDifficulty === "daily" ? formatDailyDateUtc() : null;
    if (p.lastDifficulty === "daily") {
      setDailyBoardUtc(formatDailyDateUtc());
    }
  }, []);

  useEffect(() => {
    if (persisted?.theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyThemeClass("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [persisted?.theme]);

  const resetSessionRefs = useCallback(() => {
    gameStartedAtRef.current = null;
    leftClicksRef.current = 0;
    threeBVRef.current = 0;
    firstOpenRef.current = 0;
    endedRef.current = false;
    movesRef.current = [];
    mineGridSnapshotRef.current = null;
    gameEpochMsRef.current = null;
    sprintTimeoutFiredRef.current = false;
  }, []);

  const setDifficultyAndPersist = useCallback((id: DifficultyId) => {
    setSharedReplay(null);
    setDifficulty(id);
    rngRef.current = makeRngForGame(id);
    resetSessionRefs();
    setBoard(createInitialBoard(getPreset(id)));
    setSeconds(0);
    setPendingDailyWinSeconds(null);
    savePersisted({ lastDifficulty: id });
    dailyDateRef.current = id === "daily" ? formatDailyDateUtc() : null;
    if (id === "daily") setDailyBoardUtc(formatDailyDateUtc());
    else setDailyBoardUtc(null);
  }, [resetSessionRefs]);

  const newGame = useCallback(() => {
    setSharedReplay(null);
    rngRef.current = makeRngForGame(difficulty);
    resetSessionRefs();
    setBoard(createInitialBoard(getPreset(difficulty)));
    setSeconds(0);
    dailyDateRef.current =
      difficulty === "daily" ? formatDailyDateUtc() : null;
    if (difficulty === "daily") setDailyBoardUtc(formatDailyDateUtc());
    setPendingDailyWinSeconds(null);
  }, [difficulty, resetSessionRefs]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (persisted && !persisted.onboardingDone) return;
      const el = e.target as HTMLElement | null;
      if (
        el?.closest("input, textarea, select, [contenteditable=true]")
      ) {
        return;
      }
      const k = e.key.toLowerCase();
      if (k === "r") {
        e.preventDefault();
        newGame();
      } else if (k === "f") {
        e.preventDefault();
        setFlagMode((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [newGame, persisted]);

  useEffect(() => {
    if (!board.minesPlaced) {
      gameStartedAtRef.current = null;
      setSeconds(0);
      return;
    }
    if (gameStartedAtRef.current === null) {
      gameStartedAtRef.current = Date.now();
    }
    if (board.status === "won" || board.status === "lost") {
      const elapsed = Math.min(
        999,
        Math.floor((Date.now() - gameStartedAtRef.current) / 1000),
      );
      setSeconds(elapsed);
      return;
    }
    const id = window.setInterval(() => {
      const start = gameStartedAtRef.current;
      if (start === null) return;
      setSeconds(Math.min(999, Math.floor((Date.now() - start) / 1000)));
    }, 250);
    return () => window.clearInterval(id);
  }, [board.minesPlaced, board.status]);

  useEffect(() => {
    if (!sprintMode || !board.minesPlaced || board.status !== "playing") return;
    if (seconds < SPRINT_SECONDS) return;
    if (sprintTimeoutFiredRef.current) return;
    sprintTimeoutFiredRef.current = true;
    setBoard((b) => forceRevealAllMinesLoss(b));
  }, [sprintMode, board.minesPlaced, board.status, seconds]);

  const boardRef = useRef(board);
  boardRef.current = board;

  useEffect(() => {
    const b = boardRef.current;
    if (b.status !== "won" && b.status !== "lost") return;
    if (endedRef.current) return;
    if (gameStartedAtRef.current === null) return;
    endedRef.current = true;
    const won = b.status === "won";
    const elapsed = Math.min(
      999,
      Math.floor((Date.now() - gameStartedAtRef.current) / 1000),
    );
    const totalSafe = b.rows * b.cols - b.mineTotal;
    const threeBV =
      threeBVRef.current || compute3BV(b.cells, b.rows, b.cols);
    const lc = Math.max(1, leftClicksRef.current);
    const sprintScore = computeSprintScore({
      won,
      seconds: elapsed,
      threeBV,
      leftClicks: lc,
    });
    const replay =
      mineGridSnapshotRef.current !== null
        ? {
            version: 1 as const,
            savedAt: new Date().toISOString(),
            difficulty,
            sprint: sprintMode,
            rows: b.rows,
            cols: b.cols,
            mineTotal: b.mineTotal,
            mines: mineGridSnapshotRef.current.map((row) => [...row]),
            moves: movesRef.current.map((m) => ({ ...m })),
            outcome: won ? ("won" as const) : ("lost" as const),
            seconds: elapsed,
            ...(sprintMode && won && sprintScore != null
              ? { sprintScore }
              : {}),
          }
        : null;
    const meta = {
      threeBV,
      firstOpenCells: firstOpenRef.current,
      totalSafe,
      leftClicks: lc,
      dailyDateUtc:
        difficulty === "daily"
          ? (dailyDateRef.current ?? formatDailyDateUtc())
          : undefined,
      sprint: sprintMode,
      sprintScore,
      replay,
    };
    const next = finalizeGameSession(won, difficulty, elapsed, meta);
    setSharedReplay(null);
    setPersisted(next);
    if (won && difficulty === "daily") {
      setPendingDailyWinSeconds(elapsed);
    }
    if (won && settingsRef.current?.soundWin) {
      try {
        playWinSound();
      } catch {
        /* ignore */
      }
    }
    if (won && settingsRef.current?.winConfetti && typeof window !== "undefined") {
      void import("canvas-confetti").then((mod) => {
        const fire = mod.default;
        fire({
          particleCount: 130,
          spread: 72,
          startVelocity: 26,
          ticks: 220,
          scalar: 0.95,
          origin: { y: 0.58 },
          colors: ["#34d399", "#818cf8", "#fbbf24", "#f472b6"],
        });
      });
    }
  }, [board.status, difficulty, sprintMode]);

  const minesLeft = board.mineTotal - countFlags(board);

  const cycleTheme = () => {
    const order: ThemeMode[] = ["system", "light", "dark"];
    const cur = persisted?.theme ?? "system";
    const i = order.indexOf(cur);
    const next = order[(i + 1) % order.length];
    savePersisted({ theme: next });
    applyThemeClass(next);
    setPersisted(loadPersisted());
  };

  const themeLabel =
    persisted?.theme === "dark"
      ? m.themeDark
      : persisted?.theme === "light"
        ? m.themeLight
        : m.themeSystem;

  const animationsOn = persisted?.settings.animations ?? true;

  const onReveal = (r: number, c: number) => {
    if (flagMode) {
      setBoard((b) => {
        const cell = b.cells[r]?.[c];
        if (!cell || cell.revealed || !b.minesPlaced) {
          return toggleFlag(b, r, c);
        }
        const wasFlag = cell.flagged;
        if (gameEpochMsRef.current !== null) {
          movesRef.current.push({
            atMs: Date.now() - gameEpochMsRef.current,
            r,
            c,
            kind: wasFlag ? "unflag" : "flag",
          });
        }
        return toggleFlag(b, r, c);
      });
      return;
    }
    setBoard((b) => {
      const cell = b.cells[r]?.[c];
      const willOpen = cell && !cell.flagged && !cell.revealed;
      if (willOpen) {
        leftClicksRef.current += 1;
        if (settingsRef.current?.soundClick) {
          try {
            playClickSound();
          } catch {
            /* ignore */
          }
        }
      }
      const next = revealCell(b, r, c, rngRef.current);
      if (!b.minesPlaced && next.minesPlaced) {
        gameEpochMsRef.current = Date.now();
        mineGridSnapshotRef.current = snapshotMineGrid(next.cells);
        threeBVRef.current = compute3BV(next.cells, next.rows, next.cols);
        firstOpenRef.current = next.revealedNonMines;
      }
      if (willOpen && next.minesPlaced && gameEpochMsRef.current !== null) {
        movesRef.current.push({
          atMs: Date.now() - gameEpochMsRef.current,
          r,
          c,
          kind: "reveal",
        });
      }
      return next;
    });
  };

  const onFlag = (r: number, c: number) => {
    setBoard((b) => {
      const cell = b.cells[r]?.[c];
      if (!cell || cell.revealed) return b;
      if (!b.minesPlaced) return toggleFlag(b, r, c);
      const wasFlag = cell.flagged;
      if (gameEpochMsRef.current !== null) {
        movesRef.current.push({
          atMs: Date.now() - gameEpochMsRef.current,
          r,
          c,
          kind: wasFlag ? "unflag" : "flag",
        });
      }
      return toggleFlag(b, r, c);
    });
  };

  const cellSize =
    board.cols > 24
      ? "h-7 w-7 min-h-7 min-w-7 text-xs"
      : "h-8 w-8 min-h-8 min-w-8 sm:h-9 sm:w-9 text-sm";

  const bestLine = useMemo(() => {
    if (!persisted) return null;
    const b = persisted.stats.bestSeconds;
    const fmt = (id: DifficultyId) => {
      const v = b[id];
      if (v === undefined) return "—";
      return `${v}s`;
    };
    const loc = persisted.locale === "en" ? "en" : "ru";
    return `${m.bestLinePrefix} ${difficultyLabel("beginner", loc)} ${fmt("beginner")} · ${difficultyLabel("intermediate", loc)} ${fmt("intermediate")} · ${difficultyLabel("expert", loc)} ${fmt("expert")} · ${difficultyLabel("daily", loc)} ${fmt("daily")}`;
  }, [persisted, m]);

  const totalSafe = board.rows * board.cols - board.mineTotal;
  const firstRatio =
    board.minesPlaced && totalSafe > 0 ? firstOpenRef.current / totalSafe : 0;
  const liveThreeBV = board.minesPlaced
    ? threeBVRef.current ||
      compute3BV(board.cells, board.rows, board.cols)
    : null;
  const liveEff =
    liveThreeBV !== null && leftClicksRef.current > 0
      ? Math.min(
          100,
          Math.round(
            ((liveThreeBV / leftClicksRef.current) * 100 + Number.EPSILON) * 10,
          ) / 10,
        )
      : null;

  const frontierRisk = useMemo(
    () => computeAverageFrontierRisk(board),
    [board],
  );

  const sprintRemain =
    sprintMode && board.minesPlaced && board.status === "playing"
      ? Math.max(0, SPRINT_SECONDS - seconds)
      : null;

  replayBoardRef.current = replayBoard;

  const openReplayPanel = useCallback(() => {
    const lr = activeReplay;
    if (!lr?.moves?.length) return;
    replayIdxRef.current = 0;
    setReplayUiStep(0);
    const initial = createBoardFromMineGrid(
      lr.rows,
      lr.cols,
      lr.mineTotal,
      lr.mines,
    );
    replayBoardRef.current = initial;
    setReplayBoard(initial);
    setReplayOpen(true);
    setReplayAuto(false);
  }, [activeReplay]);

  const stepReplay = useCallback(() => {
    const lr = activeReplay;
    const cur = replayBoardRef.current;
    if (!lr || !cur) return;
    if (cur.status === "won" || cur.status === "lost") return;
    if (replayIdxRef.current >= lr.moves.length) return;
    const mv = lr.moves[replayIdxRef.current];
    const nb = applyReplayMove(cur, mv, Math.random);
    replayIdxRef.current += 1;
    replayBoardRef.current = nb;
    setReplayBoard(nb);
    setReplayUiStep(replayIdxRef.current);
  }, [activeReplay]);

  const resetReplayPanel = useCallback(() => {
    const lr = activeReplay;
    if (!lr) return;
    replayIdxRef.current = 0;
    const initial = createBoardFromMineGrid(
      lr.rows,
      lr.cols,
      lr.mineTotal,
      lr.mines,
    );
    replayBoardRef.current = initial;
    setReplayBoard(initial);
    setReplayUiStep(0);
  }, [activeReplay]);

  const exportReplayJson = useCallback(() => {
    const lr = activeReplay;
    if (!lr || typeof window === "undefined") return;
    const blob = new Blob([JSON.stringify(lr, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `probabilist-replay-${lr.savedAt.slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [activeReplay]);

  const copyReplayShareLink = useCallback(async () => {
    if (typeof window === "undefined") return;
    const t = msg(locale);
    if (replayShareUrl) {
      try {
        await navigator.clipboard.writeText(replayShareUrl);
        setReplayShareFlash(t.replayShareCopied);
        window.setTimeout(() => setReplayShareFlash(null), 2800);
      } catch {
        window.alert(t.replayShareErr);
      }
      return;
    }
    const lr = activeReplay;
    if (!lr) return;
    const res = await encodeReplayShareToken(lr);
    if (!res.ok) {
      window.alert(t.replayShareTooLong);
      return;
    }
    const url = buildReplayShareUrl(res.token);
    try {
      await navigator.clipboard.writeText(url);
      setReplayShareFlash(t.replayShareCopied);
      window.setTimeout(() => setReplayShareFlash(null), 2800);
    } catch {
      window.alert(t.replayShareErr);
    }
  }, [activeReplay, replayShareUrl, locale]);

  const copyShortReplayShare = useCallback(async () => {
    if (typeof window === "undefined") return;
    const t = msg(locale);
    let token = replayShareToken;
    if (!token && activeReplay) {
      const enc = await encodeReplayShareToken(activeReplay);
      if (!enc.ok) {
        window.alert(t.replayShareTooLong);
        return;
      }
      token = enc.token;
    }
    if (!token) return;

    const fetchRes = await fetch("/api/replay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    if (fetchRes.status === 501) {
      window.alert(t.replayShortNeedKey);
      return;
    }
    if (!fetchRes.ok) {
      const j = (await fetchRes.json().catch(() => null)) as {
        error?: string;
      } | null;
      window.alert(j?.error ?? t.replayShortErr);
      return;
    }
    const j = (await fetchRes.json()) as { id?: string };
    if (!j?.id) {
      window.alert(t.replayShortErr);
      return;
    }
    const short = `${window.location.origin}/r/${j.id}`;
    try {
      await navigator.clipboard.writeText(short);
      setReplayShareFlash(t.replayShortCopied);
      window.setTimeout(() => setReplayShareFlash(null), 2800);
    } catch {
      window.alert(t.replayShareErr);
    }
  }, [activeReplay, replayShareToken, locale]);

  useEffect(() => {
    if (!replayAuto || !replayOpen || !activeReplay) return;
    const lr = activeReplay;
    const id = window.setInterval(() => {
      const cur = replayBoardRef.current;
      if (!cur) return;
      if (cur.status === "won" || cur.status === "lost") {
        setReplayAuto(false);
        return;
      }
      if (replayIdxRef.current >= lr.moves.length) {
        setReplayAuto(false);
        return;
      }
      const mv = lr.moves[replayIdxRef.current];
      const nb = applyReplayMove(cur, mv, Math.random);
      replayIdxRef.current += 1;
      replayBoardRef.current = nb;
      setReplayBoard(nb);
      setReplayUiStep(replayIdxRef.current);
    }, 320);
    return () => window.clearInterval(id);
  }, [replayAuto, replayOpen, activeReplay]);

  const copyResult = useCallback(async () => {
    if (board.status !== "won" && board.status !== "lost") return;
    const threeBV =
      threeBVRef.current || compute3BV(board.cells, board.rows, board.cols);
    const sprintScore = computeSprintScore({
      won: board.status === "won",
      seconds,
      threeBV,
      leftClicks: Math.max(1, leftClicksRef.current),
    });
    const text = formatShareText(locale, {
      difficulty,
      outcome: board.status === "won" ? "won" : "lost",
      seconds,
      threeBV,
      firstOpenCells: firstOpenRef.current,
      totalSafe,
      leftClicks: Math.max(1, leftClicksRef.current),
      dailyDateUtc:
        difficulty === "daily"
          ? (dailyDateRef.current ?? formatDailyDateUtc())
          : undefined,
      sprint: sprintMode,
      sprintScore,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopyState("ok");
      window.setTimeout(() => setCopyState("idle"), 2000);
    } catch {
      setCopyState("err");
      window.setTimeout(() => setCopyState("idle"), 2500);
    }
  }, [board, difficulty, seconds, totalSafe, sprintMode, locale]);

  const winSprintLabel = useMemo(() => {
    if (board.status !== "won" || !sprintMode) return "";
    const tb =
      threeBVRef.current || compute3BV(board.cells, board.rows, board.cols);
    const sc = computeSprintScore({
      won: true,
      seconds,
      threeBV: tb,
      leftClicks: Math.max(1, leftClicksRef.current),
    });
    return sc != null ? `${m.sprintInline}${sc}` : "";
  }, [board, sprintMode, seconds, m]);

  const postGameHeuristicText = useMemo(() => {
    if (board.status !== "won" && board.status !== "lost") return null;
    if (!board.minesPlaced) return null;
    const tb =
      threeBVRef.current || compute3BV(board.cells, board.rows, board.cols);
    return postGameHeuristicLine(
      {
        won: board.status === "won",
        leftClicks: Math.max(1, leftClicksRef.current),
        threeBV: tb,
        revealedNonMines: board.revealedNonMines,
        totalSafe: board.rows * board.cols - board.mineTotal,
      },
      locale,
    );
  }, [board, locale]);

  const toggleSprintAndReset = useCallback(() => {
    setSprintMode((s) => !s);
    rngRef.current = makeRngForGame(difficulty);
    resetSessionRefs();
    setBoard(createInitialBoard(getPreset(difficulty)));
    setSeconds(0);
    dailyDateRef.current =
      difficulty === "daily" ? formatDailyDateUtc() : null;
    if (difficulty === "daily") setDailyBoardUtc(formatDailyDateUtc());
    setPendingDailyWinSeconds(null);
  }, [difficulty, resetSessionRefs]);

  const toggleSetting = (
    key: "animations" | "soundClick" | "soundWin" | "winConfetti",
  ) => {
    const cur = loadPersisted();
    const nextVal = !cur.settings[key];
    savePersisted({
      settings: { ...cur.settings, [key]: nextVal },
    });
    setPersisted(loadPersisted());
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6">
      {persisted && !persisted.onboardingDone && (
        <OnboardingOverlay
          locale={locale}
          onStart={() => {
            savePersisted({ onboardingDone: true });
            setPersisted(loadPersisted());
          }}
        />
      )}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            nFactorial · Probabilist
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-3xl">
            {m.title}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
            {m.subtitle}
          </p>
        </div>
        <div className="flex w-full max-w-md flex-col items-stretch gap-3 sm:max-w-none sm:items-end">
          <SupabaseAuthBar locale={locale} />
          <div className="flex flex-wrap items-center justify-end gap-2">
            <div className="flex rounded-lg border border-zinc-200 bg-white p-0.5 dark:border-zinc-700 dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => {
                  savePersisted({ locale: "ru" });
                  setPersisted(loadPersisted());
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                  locale === "ru"
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                    : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                }`}
              >
                {m.langRu}
              </button>
              <button
                type="button"
                onClick={() => {
                  savePersisted({ locale: "en" });
                  setPersisted(loadPersisted());
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                  locale === "en"
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                    : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                }`}
              >
                {m.langEn}
              </button>
            </div>
            <button
              type="button"
              onClick={cycleTheme}
              className="self-start rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 shadow-sm hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 sm:self-end"
            >
              {m.theme}: {themeLabel}
            </button>
          </div>
        </div>
      </header>

      <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/80 p-4 shadow-sm backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-950/60 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["beginner"],
                ["intermediate"],
                ["expert"],
                ["daily"],
              ] as const
            ).map(([id]) => (
              <button
                key={id}
                type="button"
                onClick={() => setDifficultyAndPersist(id)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                  difficulty === id
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                    : "bg-white text-zinc-700 ring-1 ring-zinc-200 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-200 dark:ring-zinc-700 dark:hover:bg-zinc-800"
                }`}
              >
                {difficultyLabel(id, locale)}
              </button>
            ))}
            <button
              type="button"
              onClick={toggleSprintAndReset}
              className={`rounded-full px-4 py-2 text-sm font-semibold ring-1 transition ${
                sprintMode
                  ? "bg-orange-600 text-white ring-orange-700 hover:bg-orange-500"
                  : "bg-white text-zinc-700 ring-zinc-200 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-200 dark:ring-zinc-700"
              }`}
            >
              {m.sprint200} {sprintMode ? "✓" : ""}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              className={`${digitWidth} rounded-lg bg-zinc-200 px-2 py-1 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100`}
            >
              {minesLeft}
            </div>
            <button
              type="button"
              aria-label={m.newGameAria}
              onClick={newGame}
              className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-400 text-2xl shadow-inner ring-2 ring-amber-500/30 hover:bg-amber-300 dark:ring-amber-400/20"
            >
              {faceFor(board, pressing)}
            </button>
            <div
              className={`${digitWidth} rounded-lg bg-zinc-200 px-2 py-1 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100`}
            >
              {formatClock(seconds)}
            </div>
            {sprintMode && board.minesPlaced && (
              <div
                className={`rounded-lg px-2 py-1 font-mono text-sm font-bold tabular-nums ${
                  sprintRemain !== null && sprintRemain <= 20
                    ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200"
                    : "bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-100"
                }`}
              >
                ⏱{" "}
                {sprintRemain === null
                  ? "—"
                  : `${String(Math.floor(sprintRemain / 60)).padStart(2, "0")}:${String(sprintRemain % 60).padStart(2, "0")}`}
              </div>
            )}
          </div>
        </div>

        <div className="mt-2 space-y-1 text-xs text-zinc-500 dark:text-zinc-400">
          {sprintMode && (
            <p>
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                {m.sprintLabel}
              </span>{" "}
              {m.sprintNote}
            </p>
          )}
          <p className="hidden sm:block">
            <span className="font-medium text-zinc-700 dark:text-zinc-300">
              {m.keysDesktop}
            </span>{" "}
            <kbd className="rounded border border-zinc-300 bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-800 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-200">
              R
            </kbd>{" "}
            {m.keysNewGame}{" "}
            <kbd className="rounded border border-zinc-300 bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-800 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-200">
              F
            </kbd>{" "}
            {m.keysFlag}
          </p>
        </div>

        {board.minesPlaced && liveThreeBV !== null && (
          <div className="mt-4 rounded-xl border border-zinc-200 bg-white/90 p-3 text-sm text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900/80 dark:text-zinc-200">
            <p className="font-semibold text-zinc-900 dark:text-zinc-50">
              {m.session3bvTitle}
            </p>
            <p className="mt-1 text-zinc-600 dark:text-zinc-400">
              <span className="font-mono">3BV</span> = {liveThreeBV}{" "}
              {m.session3bvLine1}{" "}
              <span className="font-semibold">
                {Math.round(firstRatio * 1000) / 10}%
              </span>{" "}
              {m.session3bvSafe}
              {liveEff !== null && (
                <>
                  {" "}
                  {m.sessionEff}{" "}
                  <span className="font-semibold">{liveEff}%</span>{" "}
                  {m.sessionEffRatio}
                </>
              )}
            </p>
            <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-500">
              {firstOpenEaseFor(firstRatio, m)}
            </p>
            {frontierRisk !== null && board.status === "playing" && (
              <div className="mt-3 border-t border-zinc-200 pt-3 dark:border-zinc-700">
                <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {m.riskTitle}
                </p>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  {m.riskHint}
                </p>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700">
                  <div
                    className="h-full rounded-full bg-amber-500 transition-[width] duration-300 dark:bg-amber-400"
                    style={{ width: `${Math.round(frontierRisk * 100)}%` }}
                  />
                </div>
                <p className="mt-1 font-mono text-xs text-zinc-600 dark:text-zinc-300">
                  ~{Math.round(frontierRisk * 100)}% {m.riskApprox}
                </p>
              </div>
            )}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-start gap-4">
          <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setFlagMode((v) => !v)}
            className={`rounded-lg px-3 py-2 text-sm font-semibold ring-1 transition ${
              flagMode
                ? "bg-rose-600 text-white ring-rose-700"
                : "bg-white text-zinc-700 ring-zinc-200 hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-200 dark:ring-zinc-700"
            }`}
          >
            {flagMode ? m.flagModeOn : m.flagModeOff}
          </button>
          {(board.status === "won" || board.status === "lost") && (
            <button
              type="button"
              onClick={() => void copyResult()}
              className="rounded-lg bg-zinc-900 px-3 py-2 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {copyState === "ok"
                ? m.copyOk
                : copyState === "err"
                  ? m.copyErr
                  : m.copy}
            </button>
          )}
          {activeReplay && activeReplay.moves.length > 0 && (
            <>
              <button
                type="button"
                onClick={openReplayPanel}
                className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                {m.replayShow}
              </button>
              <button
                type="button"
                onClick={exportReplayJson}
                className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
              >
                {m.replayExport}
              </button>
              <button
                type="button"
                onClick={() => void copyReplayShareLink()}
                className="rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-900 hover:bg-indigo-100 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-100 dark:hover:bg-indigo-900/80"
              >
                {m.replayShareLink}
              </button>
              <button
                type="button"
                onClick={() => void copyShortReplayShare()}
                className="rounded-lg border border-violet-300 bg-violet-50 px-3 py-2 text-sm font-semibold text-violet-900 hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-950/50 dark:text-violet-100 dark:hover:bg-violet-900/70"
              >
                {m.replayShortLink}
              </button>
            </>
          )}
          {replayShareFlash && (
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              {replayShareFlash}
            </span>
          )}
          {board.status === "won" && (
            <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
              {m.win}
              {winSprintLabel}
            </span>
          )}
          {board.status === "lost" && (
            <span className="text-sm font-semibold text-red-600 dark:text-red-400">
              {m.lose}
            </span>
          )}
          </div>
          {replayShareUrl && activeReplay && activeReplay.moves.length > 0 && (
            <ReplayShareQr
              url={replayShareUrl}
              hint={m.replayQrHint}
              tooLongHint={m.replayQrTooLong}
              ariaLabel={m.replayQrAria}
            />
          )}
        </div>

        {postGameHeuristicText && (
          <div className="mt-3 rounded-xl border border-zinc-200 bg-white/85 px-4 py-3 text-xs leading-relaxed text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900/75 dark:text-zinc-300">
            <p className="font-semibold text-zinc-900 dark:text-zinc-100">
              {m.postGameTitle}
            </p>
            <p className="mt-1.5">{postGameHeuristicText}</p>
          </div>
        )}

        {!activeReplay?.moves?.length && (
            <div className="mt-3 rounded-xl border border-dashed border-zinc-300 bg-zinc-100/60 px-4 py-3 text-left text-xs text-zinc-600 dark:border-zinc-600 dark:bg-zinc-900/40 dark:text-zinc-400">
              <p className="font-semibold text-zinc-800 dark:text-zinc-200">
                {m.replayUnavailableTitle}
              </p>
              <p className="mt-1.5 leading-relaxed">
                {m.replayUnavailableBody}
              </p>
            </div>
          )}

        <div className="mt-6 overflow-x-auto pb-1">
          <div
            className="inline-grid gap-0.5 rounded-lg bg-zinc-300 p-1.5 dark:bg-zinc-800"
            style={{
              gridTemplateColumns: `repeat(${board.cols}, minmax(0, 1fr))`,
            }}
            onMouseLeave={() => setPressing(false)}
          >
            {board.cells.map((row, r) =>
              row.map((cell, c) => (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  disabled={board.status === "lost" || board.status === "won"}
                  className={`mine-cell relative flex select-none items-center justify-center rounded-sm font-bold ${cellSize} border border-zinc-400/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] dark:border-zinc-700 ${
                    animationsOn ? "transition-transform duration-75 active:translate-y-px" : ""
                  } ${
                    cell.revealed
                      ? cell.mine
                        ? "bg-red-500 text-white dark:bg-red-600"
                        : "bg-zinc-100 text-zinc-900 dark:bg-zinc-900/90 dark:text-zinc-100"
                      : "bg-gradient-to-b from-zinc-100 to-zinc-300 text-zinc-800 dark:from-zinc-700 dark:to-zinc-800 dark:text-zinc-100"
                  } `}
                  onMouseDown={() => {
                    if (!cell.revealed && board.status === "playing")
                      setPressing(true);
                    if (!cell.revealed && board.status === "idle")
                      setPressing(true);
                  }}
                  onMouseUp={() => setPressing(false)}
                  onClick={() => onReveal(r, c)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    onFlag(r, c);
                  }}
                >
                  {cell.flagged && !cell.revealed && (
                    <span className="text-base leading-none">🚩</span>
                  )}
                  {cell.revealed && cell.mine && (
                    <span className="text-sm">💣</span>
                  )}
                  {cell.revealed && !cell.mine && cell.adjacent > 0 && (
                    <span className={numberClass[cell.adjacent] ?? ""}>
                      {cell.adjacent}
                    </span>
                  )}
                </button>
              )),
            )}
          </div>
        </div>
      </div>

      {replayOpen && replayBoard && (
        <section className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 dark:border-indigo-900 dark:bg-indigo-950/40 sm:p-6">
          {sharedReplay && activeReplay === sharedReplay && (
            <p className="mb-3 rounded-lg border border-indigo-300/80 bg-white/70 px-3 py-2 text-xs text-indigo-900 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-100">
              {m.replayViewingShared}
            </p>
          )}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-indigo-950 dark:text-indigo-100">
                {m.replayPanelTitle}
              </h2>
              <p className="mt-1 text-xs text-indigo-900/80 dark:text-indigo-200/80">
                {m.replayMove} {replayUiStep} /{" "}
                {activeReplay?.moves.length ?? 0}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={stepReplay}
                className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                {m.replayStep}
              </button>
              <button
                type="button"
                onClick={() => setReplayAuto((a) => !a)}
                className={`rounded-lg px-3 py-2 text-sm font-semibold ${
                  replayAuto
                    ? "bg-amber-500 text-white hover:bg-amber-400"
                    : "bg-white text-indigo-900 ring-1 ring-indigo-300 dark:bg-zinc-900 dark:text-indigo-100 dark:ring-indigo-800"
                }`}
              >
                {replayAuto ? m.replayPause : m.replayAuto}
              </button>
              <button
                type="button"
                onClick={resetReplayPanel}
                className="rounded-lg border border-indigo-300 bg-white px-3 py-2 text-sm font-semibold text-indigo-900 dark:border-indigo-700 dark:bg-zinc-900 dark:text-indigo-100"
              >
                {m.replayReset}
              </button>
              <button
                type="button"
                onClick={() => {
                  setReplayOpen(false);
                  setReplayAuto(false);
                }}
                className="rounded-lg px-3 py-2 text-sm font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400"
              >
                {m.replayClose}
              </button>
            </div>
          </div>
          <div className="mt-4 overflow-x-auto pb-1">
            <div
              className="inline-grid gap-0.5 rounded-lg bg-indigo-200/80 p-1.5 dark:bg-indigo-950"
              style={{
                gridTemplateColumns: `repeat(${replayBoard.cols}, minmax(0, 1fr))`,
              }}
            >
              {replayBoard.cells.map((row, r) =>
                row.map((cell, c) => (
                  <div
                    key={`rp-${r}-${c}`}
                    className={`flex items-center justify-center rounded-sm font-bold ${cellSize} border border-indigo-300/50 dark:border-indigo-800 ${
                      cell.revealed
                        ? cell.mine
                          ? "bg-red-500 text-white"
                          : "bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                        : "bg-gradient-to-b from-indigo-100 to-indigo-200 text-indigo-950 dark:from-indigo-900 dark:to-indigo-950 dark:text-indigo-100"
                    }`}
                  >
                    {cell.flagged && !cell.revealed && (
                      <span className="text-base leading-none">🚩</span>
                    )}
                    {cell.revealed && cell.mine && (
                      <span className="text-sm">💣</span>
                    )}
                    {cell.revealed && !cell.mine && cell.adjacent > 0 && (
                      <span className={numberClass[cell.adjacent] ?? ""}>
                        {cell.adjacent}
                      </span>
                    )}
                  </div>
                )),
              )}
            </div>
          </div>
        </section>
      )}

      {persisted && (
        <>
          <section className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950 sm:p-6">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
              {m.settings}
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => toggleSetting("animations")}
                className={`rounded-lg px-3 py-2 text-sm font-medium ring-1 ${
                  persisted.settings.animations
                    ? "bg-emerald-50 text-emerald-900 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-100 dark:ring-emerald-800"
                    : "bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-zinc-900 dark:text-zinc-400 dark:ring-zinc-700"
                }`}
              >
                {m.settingsAnim}{" "}
                {persisted.settings.animations ? m.onOffOn : m.onOffOff}
              </button>
              <button
                type="button"
                onClick={() => toggleSetting("soundClick")}
                className={`rounded-lg px-3 py-2 text-sm font-medium ring-1 ${
                  persisted.settings.soundClick
                    ? "bg-emerald-50 text-emerald-900 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-100 dark:ring-emerald-800"
                    : "bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-zinc-900 dark:text-zinc-400 dark:ring-zinc-700"
                }`}
              >
                {m.settingsClick}{" "}
                {persisted.settings.soundClick ? m.onOffOn : m.onOffOff}
              </button>
              <button
                type="button"
                onClick={() => toggleSetting("soundWin")}
                className={`rounded-lg px-3 py-2 text-sm font-medium ring-1 ${
                  persisted.settings.soundWin
                    ? "bg-emerald-50 text-emerald-900 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-100 dark:ring-emerald-800"
                    : "bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-zinc-900 dark:text-zinc-400 dark:ring-zinc-700"
                }`}
              >
                {m.settingsWin}{" "}
                {persisted.settings.soundWin ? m.onOffOn : m.onOffOff}
              </button>
              <button
                type="button"
                onClick={() => toggleSetting("winConfetti")}
                className={`rounded-lg px-3 py-2 text-sm font-medium ring-1 ${
                  persisted.settings.winConfetti
                    ? "bg-emerald-50 text-emerald-900 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-100 dark:ring-emerald-800"
                    : "bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-zinc-900 dark:text-zinc-400 dark:ring-zinc-700"
                }`}
              >
                {m.settingsConfetti}{" "}
                {persisted.settings.winConfetti ? m.onOffOn : m.onOffOff}
              </button>
            </div>
          </section>

          <section className="grid gap-4 rounded-2xl border border-zinc-200 bg-white p-4 text-sm dark:border-zinc-800 dark:bg-zinc-950 sm:grid-cols-2 sm:p-6">
            <div>
              <h2 className="font-semibold text-zinc-900 dark:text-zinc-50">
                {m.statsTitle}
              </h2>
              <p className="mt-2 text-zinc-600 dark:text-zinc-400">
                {m.statsPlayed} {persisted.stats.gamesPlayed} · {m.statsWon}{" "}
                {persisted.stats.gamesWon}
              </p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-500">
                {bestLine}
              </p>
            </div>
            <div>
              <h2 className="font-semibold text-zinc-900 dark:text-zinc-50">
                {m.howTitle}
              </h2>
              <ul className="mt-2 list-inside list-disc space-y-1 text-zinc-600 dark:text-zinc-400">
                <li>{m.howLmb}</li>
                <li>{m.howRmb}</li>
                <li>{m.howFirst}</li>
                <li>{m.howDaily}</li>
              </ul>
            </div>
          </section>

          <InsightsPanel
            persisted={persisted}
            onPersisted={() => setPersisted(loadPersisted())}
          />

          <section className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950 sm:p-6">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
              {m.historyTitle} {MAX_GAME_HISTORY})
            </h2>
            {persisted.history.length === 0 ? (
              <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
                {m.historyEmpty}
              </p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                      <th className="py-2 pr-2 font-medium">{m.thWhen}</th>
                      <th className="py-2 pr-2 font-medium">{m.thMode}</th>
                      <th className="py-2 pr-2 font-medium">{m.thOutcome}</th>
                      <th className="py-2 pr-2 font-medium">{m.thTime}</th>
                      <th className="py-2 pr-2 font-medium">{m.th3bv}</th>
                      <th className="py-2 pr-2 font-medium">{m.thFirst}</th>
                      <th className="py-2 pr-2 font-medium">{m.thSprint}</th>
                      <th className="py-2 pr-2 font-medium">{m.thScore}</th>
                      <th className="py-2 font-medium">{m.thDailyUtc}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {persisted.history.map((h: GameHistoryEntry) => {
                      const pct =
                        h.totalSafe > 0
                          ? Math.round((h.firstOpenCells / h.totalSafe) * 1000) /
                            10
                          : 0;
                      return (
                        <tr
                          key={h.id}
                          className="border-b border-zinc-100 dark:border-zinc-900"
                        >
                          <td className="py-2 pr-2 text-zinc-700 dark:text-zinc-300">
                            {formatHistoryDate(h.at, locale)}
                          </td>
                          <td className="py-2 pr-2 text-zinc-800 dark:text-zinc-200">
                            {difficultyLabel(h.difficulty, locale)}
                          </td>
                          <td className="py-2 pr-2">
                            {h.outcome === "won" ? (
                              <span className="text-emerald-600 dark:text-emerald-400">
                                {m.outcomeWin}
                              </span>
                            ) : (
                              <span className="text-red-600 dark:text-red-400">
                                {m.outcomeLoss}
                              </span>
                            )}
                          </td>
                          <td className="py-2 pr-2 font-mono tabular-nums">
                            {h.seconds}s
                          </td>
                          <td className="py-2 pr-2 font-mono tabular-nums">
                            {h.threeBV}
                          </td>
                          <td className="py-2 pr-2 font-mono tabular-nums">
                            {pct}%
                          </td>
                          <td className="py-2 pr-2 text-zinc-600 dark:text-zinc-400">
                            {h.sprint ? m.sprintYes : m.dash}
                          </td>
                          <td className="py-2 pr-2 font-mono tabular-nums text-zinc-600 dark:text-zinc-400">
                            {h.sprintScore != null ? h.sprintScore : m.dash}
                          </td>
                          <td className="py-2 text-zinc-500 dark:text-zinc-500">
                            {h.dailyDateUtc ?? m.dash}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {difficulty === "daily" && dailyBoardUtc && (
            <DailyLeaderboard
              playDateUtc={dailyBoardUtc}
              pendingWinSeconds={pendingDailyWinSeconds}
              onConsumedPendingWin={() => setPendingDailyWinSeconds(null)}
              locale={locale}
            />
          )}
        </>
      )}
    </div>
  );
}
