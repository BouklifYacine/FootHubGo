import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "FootHubGo : l'appli gratuite des clubs de foot amateur";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Default share image of every page (generated once at build time). Brand colors of `public/icons/icon.svg`. */
export default async function OpenGraphImage() {
  const icon = await readFile(join(process.cwd(), "public/icons/icon.svg"));
  const iconSrc = `data:image/svg+xml;base64,${icon.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          background: "linear-gradient(135deg, #0f3d27 0%, #1f8e5a 100%)",
          color: "#ffffff",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "32px" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- rendered by next/og, not the browser */}
          <img src={iconSrc} width={140} height={140} alt="" />
          <div style={{ fontSize: 96, fontWeight: 700, letterSpacing: "-0.03em" }}>FootHubGo</div>
        </div>
        <div style={{ marginTop: 48, fontSize: 52, fontWeight: 600, lineHeight: 1.2, maxWidth: 1000 }}>
          L&apos;appli gratuite des clubs de foot amateur
        </div>
        <div style={{ marginTop: 24, fontSize: 32, opacity: 0.85 }}>
          Agenda · Convocations · Jour de match · Chat du club
        </div>
      </div>
    ),
    size,
  );
}
