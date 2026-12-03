"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import QRCode from "qrcode";
import { Users, X } from "lucide-react";
import { getSessionQr } from "@/app/(app)/attendance/actions";
import { checkInUrl, secondsLeft } from "@/lib/qr";

// Full-screen rotating QR for the trainer's phone or a projector. The database
// issues a new signed code every 30 s; we fetch it when the old one expires, and
// every 5 s to update the "checked in" count.
export function QrDisplay({
  sessionId,
  title,
  venue,
}: {
  sessionId: string;
  title: string;
  venue: string;
}) {
  const t = useTranslations("Session");
  const te = useTranslations("Errors");
  const [svg, setSvg] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState(0);
  const [checkedIn, setCheckedIn] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const token = useRef<string | null>(null);

  // Fetch loop.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;

    async function tick() {
      const state = await getSessionQr(sessionId);
      if (stopped) return;
      if (!state.ok) {
        setError(state.error);
        return;
      }
      setError(null);
      setCheckedIn(state.checkedIn);
      setExpiresAt(Date.now() + state.expiresInMs);
      if (state.token !== token.current) {
        token.current = state.token;
        const url = checkInUrl(window.location.origin, state.token);
        setSvg(await QRCode.toString(url, { type: "svg", margin: 2, errorCorrectionLevel: "M" }));
      }
      // Next fetch: when this code expires, or in 5 s for the count, whichever is first.
      timer = setTimeout(tick, Math.min(5000, state.expiresInMs + 200));
    }

    tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [sessionId]);

  // Countdown display.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  // Keep the screen on while the QR is showing (where the browser supports it).
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const request = () =>
      navigator.wakeLock
        ?.request("screen")
        .then((l) => (lock = l))
        .catch(() => {});
    request();
    const onVisible = () => document.visibilityState === "visible" && request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      lock?.release().catch(() => {});
    };
  }, []);

  const left = secondsLeft(expiresAt, now);

  return (
    // White background in light and dark mode: QR scanners need dark-on-light.
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-white p-6 text-stone-900">
      <Link
        href={`/attendance/session/${sessionId}`}
        className="absolute top-4 right-4 flex size-11 items-center justify-center rounded-full hover:bg-stone-100"
        aria-label={t("closeQr")}
      >
        <X className="size-6" aria-hidden />
      </Link>

      <div className="text-center">
        <p className="text-xl font-semibold">{title}</p>
        <p className="text-sm text-stone-500">{venue}</p>
      </div>

      {error ? (
        <div className="flex max-w-sm flex-col items-center gap-4 text-center">
          <p className="text-base">{te(error)}</p>
          <Link href={`/attendance/session/${sessionId}`} className="text-primary underline">
            {t("back")}
          </Link>
        </div>
      ) : (
        <>
          <div
            className="aspect-square w-full max-w-[min(80vw,70vh)] [&>svg]:h-full [&>svg]:w-full"
            role="img"
            aria-label={t("qrAlt")}
            dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
          />
          <div className="flex flex-col items-center gap-2">
            <p className="text-base" aria-live="off">
              {t("refreshIn", { seconds: left })}
            </p>
            <div className="h-1.5 w-56 overflow-hidden rounded-full bg-stone-200">
              <div
                className="h-full bg-primary transition-[width] duration-200 motion-reduce:transition-none"
                style={{ width: `${(left / 30) * 100}%` }}
              />
            </div>
            <p className="mt-2 flex items-center gap-2 text-xl font-semibold" aria-live="polite">
              <Users className="size-6" aria-hidden />
              {t("checkedInCount", { count: checkedIn })}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
