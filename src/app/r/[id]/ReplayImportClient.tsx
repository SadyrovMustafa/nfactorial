"use client";

import { msg } from "@/lib/messages";
import { loadPersisted } from "@/lib/persistence";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function ReplayImportClient({ id }: { id: string }) {
  const router = useRouter();
  const [label] = useState(() => {
    const loc = loadPersisted().locale === "en" ? "en" : "ru";
    return msg(loc).replayShortLoading;
  });

  useEffect(() => {
    let cancelled = false;

    void fetch(`/api/replay?id=${encodeURIComponent(id)}`)
      .then(async (r) => {
        if (r.status === 404) {
          throw new Error("not_found");
        }
        if (!r.ok) {
          const j = (await r.json().catch(() => null)) as { error?: string } | null;
          throw new Error(j?.error ?? "bad");
        }
        return r.json() as Promise<{ token?: string }>;
      })
      .then((data) => {
        if (cancelled) return;
        const loc = loadPersisted().locale === "en" ? "en" : "ru";
        const t = msg(loc);
        const token = data?.token;
        if (typeof token !== "string" || !token.trim()) {
          window.alert(t.replayShortNotFound);
          router.replace("/");
          return;
        }
        try {
          sessionStorage.setItem("nf-import-replay-token", token.trim());
        } catch {
          window.alert(t.replayShareErr);
          router.replace("/");
          return;
        }
        router.replace("/");
      })
      .catch(() => {
        if (cancelled) return;
        const loc = loadPersisted().locale === "en" ? "en" : "ru";
        window.alert(msg(loc).replayShortNotFound);
        router.replace("/");
      });

    return () => {
      cancelled = true;
    };
  }, [id, router]);

  return (
    <div className="mx-auto flex min-h-[40vh] max-w-md flex-col items-center justify-center px-4 py-16 text-center text-sm text-zinc-600 dark:text-zinc-400">
      <p className="text-zinc-800 dark:text-zinc-200">{label}</p>
    </div>
  );
}
