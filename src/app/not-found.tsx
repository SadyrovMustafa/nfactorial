import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-full flex-1 flex-col items-center justify-center gap-6 bg-gradient-to-b from-zinc-100 to-zinc-200 px-6 py-16 text-center dark:from-zinc-950 dark:to-zinc-900">
      <p className="text-6xl font-black tabular-nums text-zinc-300 dark:text-zinc-700">
        404
      </p>
      <div className="max-w-md space-y-2">
        <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
          Страница не найдена
        </h1>
        <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          Такого адреса нет. Вернитесь на главную — там сапёр Probabilist.
        </p>
      </div>
      <Link
        href="/"
        className="rounded-xl bg-zinc-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-amber-500 dark:text-zinc-950 dark:hover:bg-amber-400"
      >
        На главную
      </Link>
    </div>
  );
}
