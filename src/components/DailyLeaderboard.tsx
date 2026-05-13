"use client";

import { getSupabaseBrowser, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  compareSecondsToMedian,
  todayStatsFromLeaderboard,
} from "@/lib/leaderboardStats";
import type { AppLocale } from "@/lib/persistence";
import { msg } from "@/lib/messages";
import { useCallback, useEffect, useMemo, useState } from "react";

const NICK_KEY = "nf-daily-lb-nick";

export type DailyLeaderboardProps = {
  playDateUtc: string;
  pendingWinSeconds: number | null;
  onConsumedPendingWin: () => void;
  locale: AppLocale;
};

type Row = { nickname: string; seconds: number; user_id?: string | null };

function normalizeNick(raw: string): string {
  return raw.trim().slice(0, 24);
}

function dedupeBest(
  rows: { nickname: string; seconds: number; user_id?: string | null }[],
): Row[] {
  const m = new Map<string, { nickname: string; seconds: number }>();
  for (const r of rows) {
    const n = normalizeNick(r.nickname);
    if (!n) continue;
    const key = r.user_id ? `uid:${r.user_id}` : `nick:${n}`;
    const prev = m.get(key);
    if (!prev || r.seconds < prev.seconds) {
      m.set(key, { nickname: n, seconds: r.seconds });
    }
  }
  return [...m.values()]
    .sort((a, b) => a.seconds - b.seconds)
    .slice(0, 50);
}

export function DailyLeaderboard({
  playDateUtc,
  pendingWinSeconds,
  onConsumedPendingWin,
  locale,
}: DailyLeaderboardProps) {
  const t = msg(locale);
  const [nick, setNick] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [msgText, setMsgText] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setNick(window.localStorage.getItem(NICK_KEY) ?? "");
  }, []);

  useEffect(() => {
    const sb = getSupabaseBrowser();
    if (!sb) return;
    const syncNickFromSession = async () => {
      const { data } = await sb.auth.getSession();
      const session = data.session;
      const email = session?.user?.email;
      if (!email) return;
      const part = normalizeNick(email.split("@")[0] ?? "");
      if (part.length < 2) return;
      setNick((prev) => {
        if (normalizeNick(prev).length >= 2) return prev;
        if (typeof window !== "undefined") {
          window.localStorage.setItem(NICK_KEY, part);
        }
        return part;
      });
    };
    void syncNickFromSession();
    const {
      data: { subscription },
    } = sb.auth.onAuthStateChange(() => {
      void syncNickFromSession();
    });
    return () => subscription.unsubscribe();
  }, []);

  const persistNick = (v: string) => {
    const n = normalizeNick(v);
    setNick(n);
    if (typeof window !== "undefined") {
      if (n) window.localStorage.setItem(NICK_KEY, n);
      else window.localStorage.removeItem(NICK_KEY);
    }
  };

  const loadRows = useCallback(async () => {
    setErr(null);
    const sb = getSupabaseBrowser();
    if (!sb) {
      setRows([]);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await sb
        .from("daily_leaderboard")
        .select("nickname, seconds, user_id")
        .eq("play_date", playDateUtc)
        .order("seconds", { ascending: true })
        .limit(400);
      if (error) throw error;
      setRows(dedupeBest(data ?? []));
    } catch (e) {
      setErr(e instanceof Error ? e.message : t.lbErrLoad);
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [playDateUtc, t.lbErrLoad]);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  const todayStats = useMemo(() => todayStatsFromLeaderboard(rows), [rows]);

  const pendingVsMedian = useMemo(() => {
    if (pendingWinSeconds == null || todayStats.median == null) return null;
    return compareSecondsToMedian(pendingWinSeconds, todayStats.median);
  }, [pendingWinSeconds, todayStats.median]);

  const submitScore = async (seconds: number) => {
    setMsgText(null);
    setErr(null);
    const sb = getSupabaseBrowser();
    if (!sb) {
      setErr(t.lbErrCfg);
      return;
    }
    const {
      data: { session },
    } = await sb.auth.getSession();
    if (!session?.user?.id) {
      setErr(t.lbNeedLogin);
      return;
    }
    const n = normalizeNick(nick);
    if (n.length < 2) {
      setErr(t.lbErrNick);
      return;
    }
    if (seconds <= 0 || seconds >= 7200) {
      setErr(t.lbErrTime);
      return;
    }
    setLoading(true);
    try {
      const { error } = await sb.from("daily_leaderboard").insert({
        play_date: playDateUtc,
        nickname: n,
        seconds: Math.round(seconds),
        user_id: session.user.id,
      });
      if (error) throw error;
      setMsgText(t.lbOk);
      onConsumedPendingWin();
      await loadRows();
    } catch (e) {
      setErr(e instanceof Error ? e.message : t.lbErrWrite);
    } finally {
      setLoading(false);
    }
  };

  if (!isSupabaseConfigured()) {
    return (
      <section className="rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 p-4 text-sm text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900/40 dark:text-zinc-400 sm:p-6">
        <h2 className="font-semibold text-zinc-900 dark:text-zinc-100">
          {t.lbCfgTitle}
        </h2>
        <p className="mt-2 leading-relaxed">{t.lbCfgBody}</p>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            {t.lbTitle} {playDateUtc})
          </h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {t.lbHint}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadRows()}
          disabled={loading}
          className="shrink-0 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
        >
          {t.lbRefresh}
        </button>
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex flex-1 flex-col gap-1 text-xs font-medium text-zinc-700 dark:text-zinc-300">
          {t.lbNick}
          <input
            value={nick}
            onChange={(e) => persistNick(e.target.value)}
            maxLength={24}
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none ring-zinc-400 focus:ring-2 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100"
            placeholder={t.lbNickPh}
            autoComplete="off"
          />
        </label>
        {pendingWinSeconds != null && (
          <button
            type="button"
            disabled={loading}
            onClick={() => void submitScore(pendingWinSeconds)}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {t.lbSubmit} ({pendingWinSeconds}s)
          </button>
        )}
      </div>

      {msgText && (
        <p className="mt-2 text-sm text-emerald-600 dark:text-emerald-400">
          {msgText}
        </p>
      )}
      {err && (
        <p className="mt-2 text-sm text-red-600 dark:text-red-400">{err}</p>
      )}

      {rows.length > 0 && (
        <div className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50/90 px-3 py-2.5 text-xs leading-relaxed text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900/50 dark:text-zinc-300">
          <p className="font-semibold text-zinc-800 dark:text-zinc-100">
            {t.lbStatsTitle}
          </p>
          <p className="mt-1 font-mono tabular-nums">
            {t.lbBestShort}: {todayStats.best ?? "—"}s · {t.lbMedianShort}:{" "}
            {todayStats.median ?? "—"}s · {t.lbTop3Short}:{" "}
            {todayStats.top3Avg ?? "—"}s
          </p>
          {pendingWinSeconds != null &&
            todayStats.median != null &&
            pendingVsMedian && (
              <p className="mt-1.5 text-emerald-800 dark:text-emerald-200/90">
                {(() => {
                  let detail = "";
                  if (pendingVsMedian.kind === "equal") {
                    detail = t.lbVsMedianEqual;
                  } else if (pendingVsMedian.kind === "faster") {
                    detail = t.lbVsMedianFaster.replace(
                      "{d}",
                      String(pendingVsMedian.diff),
                    );
                  } else {
                    detail = t.lbVsMedianSlower.replace(
                      "{d}",
                      String(pendingVsMedian.diff),
                    );
                  }
                  return t.lbPendingVsMedian
                    .replace("{sec}", String(pendingWinSeconds))
                    .replace("{detail}", detail);
                })()}
              </p>
            )}
        </div>
      )}

      <div className="mt-4 overflow-x-auto">
        {loading && rows.length === 0 ? (
          <p className="text-sm text-zinc-500">{t.lbLoading}</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">{t.lbEmpty}</p>
        ) : (
          <table className="w-full min-w-[280px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                <th className="py-2 pr-4 font-medium">{t.lbRank}</th>
                <th className="py-2 pr-4 font-medium">{t.lbName}</th>
                <th className="py-2 font-medium">{t.lbSeconds}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr
                  key={`${r.nickname}-${i}`}
                  className="border-b border-zinc-100 dark:border-zinc-900"
                >
                  <td className="py-2 pr-4 font-mono text-zinc-500">{i + 1}</td>
                  <td className="py-2 pr-4 text-zinc-800 dark:text-zinc-200">
                    {r.nickname}
                  </td>
                  <td className="py-2 font-mono tabular-nums text-zinc-800 dark:text-zinc-200">
                    {r.seconds}s
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
