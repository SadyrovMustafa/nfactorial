"use client";

import { getSupabaseBrowser, isSupabaseConfigured } from "@/lib/supabase/client";
import { authErrorMessage, msg } from "@/lib/messages";
import type { AppLocale } from "@/lib/persistence";
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import { useCallback, useEffect, useState } from "react";

const fieldClass =
  "mt-1.5 w-full rounded-xl border border-zinc-200/90 bg-white px-3.5 py-2.5 text-sm text-zinc-900 shadow-sm outline-none transition placeholder:text-zinc-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/25 dark:border-zinc-600 dark:bg-zinc-950/80 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-indigo-400";

const cardShell =
  "w-full max-w-sm overflow-hidden rounded-2xl border border-zinc-200/90 bg-white/95 shadow-lg shadow-zinc-900/5 ring-1 ring-black/[0.03] backdrop-blur-sm dark:border-zinc-700/90 dark:bg-zinc-900/90 dark:shadow-black/40 dark:ring-white/[0.06]";

export function SupabaseAuthBar({ locale }: { locale: AppLocale }) {
  const t = msg(locale);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"login" | "register">("login");
  const [busy, setBusy] = useState(false);
  const [msgText, setMsgText] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const refreshUser = useCallback(async () => {
    const sb = getSupabaseBrowser();
    if (!sb) {
      setUser(null);
      setAuthLoading(false);
      return;
    }
    const { data } = await sb.auth.getUser();
    setUser(data.user ?? null);
    setAuthLoading(false);
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const q = new URLSearchParams(window.location.search);
    if (q.get("auth") === "error") {
      setErr(t.authErrUrl);
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, [t.authErrUrl]);

  useEffect(() => {
    const sb = getSupabaseBrowser();
    if (!sb) return;
    const {
      data: { subscription },
    } = sb.auth.onAuthStateChange(
      (_event: AuthChangeEvent, session: Session | null) => {
        setUser(session?.user ?? null);
        setAuthLoading(false);
        if (!session?.user) setMsgText(null);
      },
    );
    return () => subscription.unsubscribe();
  }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setMsgText(null);
    const sb = getSupabaseBrowser();
    if (!sb) {
      setErr(t.authErrCfg);
      return;
    }
    const em = email.trim();
    if (!em || password.length < 6) {
      setErr(t.authErrShort);
      return;
    }
    setBusy(true);
    try {
      if (mode === "register") {
        const origin =
          typeof window !== "undefined" ? window.location.origin : "";
        const { data, error } = await sb.auth.signUp({
          email: em,
          password,
          options: {
            emailRedirectTo: `${origin}/auth/callback`,
          },
        });
        if (error) throw error;
        if (data.session) {
          setMsgText(t.authOkReg);
          setPassword("");
        } else {
          setMsgText(t.authOkMail);
        }
      } else {
        const { error } = await sb.auth.signInWithPassword({
          email: em,
          password,
        });
        if (error) throw error;
        setMsgText(t.authOkIn);
        setPassword("");
      }
    } catch (e) {
      setErr(
        authErrorMessage(
          e instanceof Error ? e.message : t.authErrGeneric,
          locale,
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  const onLogout = async () => {
    setErr(null);
    setMsgText(null);
    const sb = getSupabaseBrowser();
    if (!sb) return;
    setBusy(true);
    try {
      const { error } = await sb.auth.signOut();
      if (error) throw error;
    } catch (e) {
      setErr(
        e instanceof Error
          ? authErrorMessage(e.message, locale)
          : t.authErrOut,
      );
    } finally {
      setBusy(false);
    }
  };

  if (!isSupabaseConfigured()) {
    return (
      <div
        className={`${cardShell} border-dashed px-4 py-3.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400`}
      >
        {t.authCfg}{" "}
        <code className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono text-[0.7rem] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
          NEXT_PUBLIC_SUPABASE_*
        </code>
      </div>
    );
  }

  if (authLoading) {
    return (
      <div className={`${cardShell} px-4 py-3.5`}>
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-zinc-200 dark:bg-zinc-700" />
          <div className="flex flex-1 flex-col gap-2">
            <div className="h-2.5 w-24 animate-pulse rounded-full bg-zinc-200 dark:bg-zinc-700" />
            <div className="h-2 w-full max-w-[10rem] animate-pulse rounded-full bg-zinc-100 dark:bg-zinc-800" />
          </div>
        </div>
        <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
          {t.authCheck}
        </p>
      </div>
    );
  }

  if (user) {
    const label =
      user.user_metadata?.full_name ??
      user.email ??
      user.id.slice(0, 8) + "…";
    const initial = (label[0] ?? "?").toUpperCase();
    return (
      <div className={`${cardShell} p-4`}>
        <div className="flex items-center gap-3">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white shadow-md shadow-indigo-900/30"
            aria-hidden
          >
            {initial}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[0.65rem] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {t.authAccount}
            </p>
            <p
              className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50"
              title={user.email ?? user.id}
            >
              {label}
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onLogout()}
            className="shrink-0 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
          >
            {t.authOut}
          </button>
        </div>
        {msgText && (
          <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
            {msgText}
          </p>
        )}
        {err && (
          <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-800 dark:bg-red-950/40 dark:text-red-200">
            {err}
          </p>
        )}
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => void onSubmit(e)}
      className={`${cardShell} flex flex-col gap-4 p-4 sm:p-5`}
    >
      <div>
        <p className="text-[0.65rem] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          {t.authWelcome}
        </p>
        <p className="mt-0.5 text-sm font-semibold text-zinc-900 dark:text-zinc-50">
          {t.authTitle}
        </p>
      </div>

      <div
        className="flex gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800/90"
        role="tablist"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "login"}
          onClick={() => {
            setMode("login");
            setErr(null);
            setMsgText(null);
          }}
          className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
            mode === "login"
              ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-zinc-50"
              : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
          }`}
        >
          {t.authTabIn}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "register"}
          onClick={() => {
            setMode("register");
            setErr(null);
            setMsgText(null);
          }}
          className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
            mode === "register"
              ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-zinc-50"
              : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
          }`}
        >
          {t.authTabReg}
        </button>
      </div>

      <div className="flex flex-col gap-3.5">
        <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300">
          {t.authEmail}
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t.authEmailPh}
            className={fieldClass}
          />
        </label>
        <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300">
          {t.authPass}
          <input
            type="password"
            autoComplete={
              mode === "register" ? "new-password" : "current-password"
            }
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t.authPassPh}
            className={fieldClass}
          />
        </label>
      </div>

      {msgText && (
        <p className="rounded-xl bg-emerald-50 px-3 py-2.5 text-xs font-medium leading-relaxed text-emerald-900 dark:bg-emerald-950/45 dark:text-emerald-100">
          {msgText}
        </p>
      )}
      {err && (
        <p className="rounded-xl bg-red-50 px-3 py-2.5 text-xs font-medium leading-relaxed text-red-900 dark:bg-red-950/40 dark:text-red-100">
          {err}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-900/25 transition hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50 dark:shadow-indigo-950/40"
      >
        {busy
          ? t.authBusy
          : mode === "register"
            ? t.authSubmitReg
            : t.authSubmitIn}
      </button>
    </form>
  );
}
