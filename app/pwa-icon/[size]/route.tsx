import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";

// App icons for the home screen and notifications, drawn from public/logo.svg,
// so replacing the logo also updates the icons.
//   /pwa-icon/192             normal icon
//   /pwa-icon/512?maskable=1  icon with a safe margin for Android's shape masks
const SIZES = new Set([96, 192, 512]);

export async function GET(request: NextRequest, { params }: RouteContext<"/pwa-icon/[size]">) {
  const size = Number((await params).size);
  if (!SIZES.has(size)) return new Response("Not found", { status: 404 });
  const maskable = request.nextUrl.searchParams.get("maskable") === "1";

  const svg = await (await fetch(new URL("/logo.svg", request.url))).text();
  const logo = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  const inner = Math.round(size * (maskable ? 0.7 : 0.9));

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: maskable ? "#7A1F2B" : "#FAFAF9",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logo} width={inner} height={inner} alt="" />
    </div>,
    {
      width: size,
      height: size,
      headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800" },
    },
  );
}
