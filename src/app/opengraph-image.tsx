import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { APP_NAME_EN } from "@/lib/constants";

/** The link preview WhatsApp and other apps show for a shared app link: the sun logo and the app name. */
export const alt = APP_NAME_EN;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  const svg = await readFile(join(process.cwd(), "src/app/icon.svg"));
  const logo = `data:image/svg+xml;base64,${svg.toString("base64")}`;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 48,
          background: "#FFF8F4",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo} width={360} height={360} alt="" />
        <div style={{ display: "flex", fontSize: 128, fontWeight: 700, letterSpacing: -2 }}>
          <span style={{ color: "#e8807f" }}>Shem</span>
          <span style={{ color: "#7a92e2" }}>Match</span>
        </div>
      </div>
    ),
    size,
  );
}
