"use client";

import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Bell, BellOff, Download, Loader2, Share } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { removePushSubscription, savePushSubscription } from "@/lib/push-actions";

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void> };
type State = "loading" | "unsupported" | "needs-install" | "denied" | "off" | "on";

function urlBase64ToUint8Array(base64: string) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4))
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

// Profile card: turn announcement notifications on/off for this device, and help
// members install the portal on their home screen.
export function NotificationsCard() {
  const t = useTranslations("Pwa");
  const [state, setState] = useState<State>("loading");
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  // Opened from the home-screen icon? (Server render assumes yes: no install hint.)
  const standalone = useSyncExternalStore(
    () => () => {},
    isStandalone,
    () => true,
  );
  const [pending, start] = useTransition();

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);

    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        // iPhone: push works only once the portal is added to the home screen.
        setState(isIos() && !isStandalone() ? "needs-install" : "unsupported");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js", {
        scope: "/",
        updateViaCache: "none",
      });
      if (Notification.permission === "denied") return setState("denied");
      setState((await reg.pushManager.getSubscription()) ? "on" : "off");
    })().catch(() => setState("unsupported"));

    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const turnOn = () =>
    start(async () => {
      try {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setState(permission === "denied" ? "denied" : "off");
          return;
        }
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
        });
        const result = await savePushSubscription(sub.toJSON());
        if (!result.ok) throw new Error(result.error);
        setState("on");
        toast.success(t("turnedOn"));
      } catch {
        toast.error(t("failed"));
      }
    });

  const turnOff = () =>
    start(async () => {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setState("off");
      toast.success(t("turnedOff"));
    });

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {state === "loading" ? (
          <Loader2 className="size-5 animate-spin text-muted-foreground" aria-hidden />
        ) : null}
        {state === "on" || state === "off" ? (
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm">{state === "on" ? t("onBody") : t("offBody")}</p>
            <Button
              variant={state === "on" ? "outline" : "default"}
              onClick={state === "on" ? turnOff : turnOn}
              disabled={pending}
            >
              {pending ? (
                <Loader2 className="animate-spin" aria-hidden />
              ) : state === "on" ? (
                <BellOff aria-hidden />
              ) : (
                <Bell aria-hidden />
              )}
              {state === "on" ? t("turnOff") : t("turnOn")}
            </Button>
          </div>
        ) : null}
        {state === "denied" ? <p className="text-sm text-muted-foreground">{t("denied")}</p> : null}
        {state === "unsupported" ? (
          <p className="text-sm text-muted-foreground">{t("unsupported")}</p>
        ) : null}
        {state === "needs-install" ? (
          <p className="text-sm text-muted-foreground">{t("iosNeedsInstall")}</p>
        ) : null}

        {!standalone ? (
          installEvent ? (
            <Button
              variant="outline"
              onClick={() => installEvent.prompt().then(() => setInstallEvent(null))}
            >
              <Download aria-hidden />
              {t("install")}
            </Button>
          ) : (
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <Share className="mt-0.5 size-4 shrink-0" aria-hidden />
              {t("installHint")}
            </p>
          )
        ) : null}
      </CardContent>
    </Card>
  );
}
