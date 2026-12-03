import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@/lib/supabase/database.types";

// Runs before every page request (Next.js 16 "Proxy", formerly Middleware; D-010).
//
// 1. Refreshes the Supabase session cookie so members stay signed in.
// 2. Sends signed-out visitors to /sign-in.
//
// The pending / onboarding redirects need the member's profile, so they happen in
// lib/auth.ts (requireActiveMember) instead. This is only a fast first check;
// the database's Row-Level Security is what actually protects data.

// Pages anyone can open without signing in.
// /api/push/dispatch checks its own secret; /pwa-icon is the app icon.
const PUBLIC_PATHS = ["/sign-in", "/auth/callback", "/verify", "/api/push/dispatch", "/pwa-icon"];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Don't put code between createServerClient and getClaims(): it refreshes the
  // session, and skipping it can sign members out at random.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (!signedIn && !isPublic) return redirectTo("/sign-in", request, response);
  if (signedIn && pathname === "/sign-in") return redirectTo("/", request, response);

  return response;
}

// Redirect, keeping any refreshed session cookies.
function redirectTo(pathname: string, request: NextRequest, response: NextResponse) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  const redirect = NextResponse.redirect(url);
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

export const config = {
  matcher: [
    // Everything except Next.js internals, static files and images.
    "/((?!_next/static|_next/image|favicon.ico|logo.svg|sw.js|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|webmanifest|wasm)$).*)",
  ],
};
