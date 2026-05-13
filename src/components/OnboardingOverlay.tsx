"use client";

import { msg } from "@/lib/messages";
import type { AppLocale } from "@/lib/persistence";

type Props = {
  locale: AppLocale;
  onStart: () => void;
};

export function OnboardingOverlay({ locale, onStart }: Props) {
  const t = msg(locale);
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/85 p-6 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 shadow-2xl dark:border-zinc-700 dark:bg-zinc-900">
        <p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
          Probabilist
        </p>
        <h1
          id="onboarding-title"
          className="mt-2 text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50"
        >
          {t.obWelcome}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          {t.obIntro}
        </p>
        <ul className="mt-5 space-y-3 text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
          <li className="flex gap-3">
            <span
              className="mt-0.5 shrink-0 font-mono text-amber-600 dark:text-amber-400"
              aria-hidden
            >
              1.
            </span>
            <span>{t.ob1}</span>
          </li>
          <li className="flex gap-3">
            <span
              className="mt-0.5 shrink-0 font-mono text-amber-600 dark:text-amber-400"
              aria-hidden
            >
              2.
            </span>
            <span>{t.ob2}</span>
          </li>
          <li className="flex gap-3">
            <span
              className="mt-0.5 shrink-0 font-mono text-amber-600 dark:text-amber-400"
              aria-hidden
            >
              3.
            </span>
            <span>{t.ob3}</span>
          </li>
        </ul>
        <button
          type="button"
          onClick={onStart}
          className="mt-8 w-full rounded-xl bg-zinc-900 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:bg-zinc-800 dark:bg-amber-500 dark:text-zinc-950 dark:hover:bg-amber-400"
        >
          {t.obStart}
        </button>
      </div>
    </div>
  );
}
