"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Scanner, setZXingModuleOverrides } from "@yudiel/react-qr-scanner";
import { CircleAlert, CircleCheck, Clock, Loader2, RotateCcw } from "lucide-react";
import { checkIn, type CheckInResult } from "@/app/(app)/attendance/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { extractPayload } from "@/lib/qr";
import { cn } from "@/lib/utils";

// Load the QR decoder from our own site (public/zxing/, copied on install) instead
// of a public CDN. Only used on phones without a built-in barcode reader.
setZXingModuleOverrides({
  locateFile: (file: string, prefix: string) =>
    file.endsWith(".wasm") ? "/zxing/zxing_reader.wasm" : prefix + file,
});

// Camera scanner for class check-in. One scan → one server call; the database
// checks the code, the time window and gives the points.
export function CheckInScanner({ initialPayload }: { initialPayload: string | null }) {
  const t = useTranslations("Attendance");
  const te = useTranslations("Errors");
  const ts = useTranslations("AttendanceStatus");
  const [result, setResult] = useState<CheckInResult | null>(null);
  const [cameraError, setCameraError] = useState(false);
  const [pending, start] = useTransition();
  const busy = useRef(false);

  const submit = useCallback((payload: string) => {
    if (busy.current) return;
    busy.current = true;
    start(async () => {
      setResult(await checkIn(payload));
      busy.current = false;
    });
  }, []);

  // Opened from the phone camera's link: check in immediately.
  const autoSubmitted = useRef(false);
  useEffect(() => {
    if (initialPayload && !autoSubmitted.current) {
      autoSubmitted.current = true;
      submit(initialPayload);
    }
  }, [initialPayload, submit]);

  const onScan = (text: string) => {
    const payload = extractPayload(text);
    if (!payload) {
      setResult({ ok: false, error: "qr_invalid" });
      return;
    }
    submit(payload);
  };

  if (pending) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-12">
          <Loader2 className="size-10 animate-spin text-primary" aria-hidden />
          <p>{t("checking")}</p>
        </CardContent>
      </Card>
    );
  }

  if (result) {
    const good = result.ok;
    const late = result.ok && result.status === "late";
    const Icon = !good ? CircleAlert : late ? Clock : CircleCheck;
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-4 py-10 text-center" role="status">
          <Icon
            className={cn(
              "size-16",
              !good ? "text-destructive" : late ? "text-warning" : "text-success",
            )}
            aria-hidden
          />
          {result.ok ? (
            <>
              <h2 className="text-xl font-semibold">
                {result.already ? t("already") : late ? t("checkedInLate") : t("checkedIn")}
              </h2>
              <p className="text-sm text-muted-foreground">
                {t("yourStatus", { status: ts(result.status) })}
              </p>
            </>
          ) : (
            <>
              <h2 className="text-xl font-semibold">{t("failed")}</h2>
              <p className="text-base">{te(result.error)}</p>
            </>
          )}
          <div className="flex w-full flex-col gap-2">
            {!result.ok ? (
              <Button onClick={() => setResult(null)}>
                <RotateCcw aria-hidden />
                {t("tryAgain")}
              </Button>
            ) : null}
            <Button asChild variant={result.ok ? "default" : "outline"}>
              <Link href="/attendance">{t("backToAttendance")}</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="aspect-square w-full overflow-hidden rounded-xl border bg-black">
        {cameraError ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-white">
            <CircleAlert className="size-10" aria-hidden />
            <p>{t("cameraError")}</p>
          </div>
        ) : (
          <Scanner
            onScan={(codes) => codes[0]?.rawValue && onScan(codes[0].rawValue)}
            onError={() => setCameraError(true)}
            formats={["qr_code"]}
            constraints={{ facingMode: "environment" }}
            sound={false}
            components={{ finder: true }}
          />
        )}
      </div>
      <p className="text-center text-sm text-muted-foreground">{t("pointCamera")}</p>
    </div>
  );
}
