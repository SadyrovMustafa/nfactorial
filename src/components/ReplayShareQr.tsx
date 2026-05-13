"use client";

import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";

type Props = {
  url: string;
  hint: string;
  tooLongHint: string;
  ariaLabel: string;
};

/**
 * Renders a QR for the replay share URL (canvas). Fails gracefully if the URL
 * exceeds QR capacity (~3k+ chars depending on alphabet).
 */
export function ReplayShareQr({ url, hint, tooLongHint, ariaLabel }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [drawError, setDrawError] = useState(false);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el || !url) return;
    setDrawError(false);
    let cancelled = false;
    void QRCode.toCanvas(el, url, {
      width: 112,
      margin: 1,
      errorCorrectionLevel: "L",
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then(() => {
        if (cancelled) return;
      })
      .catch(() => {
        if (!cancelled) setDrawError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  if (drawError) {
    return (
      <div className="flex w-[112px] flex-col items-center justify-center rounded-lg border border-amber-200 bg-amber-50 px-2 py-3 text-center dark:border-amber-900/60 dark:bg-amber-950/40">
        <p className="text-[10px] leading-snug text-amber-900 dark:text-amber-100">
          {tooLongHint}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1 rounded-lg border border-zinc-200 bg-white p-2 shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
      <canvas
        ref={canvasRef}
        className="block rounded-md"
        width={112}
        height={112}
        role="img"
        aria-label={ariaLabel}
      />
      <p className="max-w-[120px] text-center text-[10px] leading-tight text-zinc-500 dark:text-zinc-400">
        {hint}
      </p>
    </div>
  );
}
