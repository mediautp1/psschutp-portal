// Class check-in QR codes (browser and server safe).
//
// The database creates and checks the signed payload "<session id>.<window>.<sig>"
// (see public.session_qr / public.check_in). The QR code itself holds a link to
// /attendance/scan?c=<payload>, so a phone's normal camera app also works: it
// opens the portal, which checks the member in.

const PAYLOAD =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.\d{1,12}\.[0-9a-f]{20}$/;

/** The link stored in the QR code. */
export function checkInUrl(origin: string, payload: string): string {
  return `${origin.replace(/\/$/, "")}/attendance/scan?c=${encodeURIComponent(payload)}`;
}

/**
 * Gets the payload from whatever the scanner read: our check-in link or a bare
 * payload. Returns null for anything else (e.g. a random QR code on a poster).
 */
export function extractPayload(scanned: string): string | null {
  const text = scanned.trim();
  if (PAYLOAD.test(text)) return text;
  try {
    const url = new URL(text);
    if (!url.pathname.endsWith("/attendance/scan")) return null;
    const c = url.searchParams.get("c");
    return c && PAYLOAD.test(c) ? c : null;
  } catch {
    return null;
  }
}

/** Whole seconds left before the code changes, for the countdown. */
export function secondsLeft(expiresAtMs: number, nowMs: number): number {
  return Math.max(0, Math.ceil((expiresAtMs - nowMs) / 1000));
}
