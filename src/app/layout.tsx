import type { Metadata, Viewport } from "next";
import { APP_NAME, APP_NAME_EN, PRODUCTION_URL } from "@/lib/constants";
import "./globals.css";

const TITLE = `${APP_NAME} · ${APP_NAME_EN}`;
const DESCRIPTION = "בואו נמצא שמות לילדים העתידיים שלכם!";
/** Link previews need absolute URLs. Production is pinned to the canonical domain, since the
 * project has more than one production alias and Vercel's env var may pick either. */
const SITE_URL =
  process.env.VERCEL_ENV === "production"
    ? PRODUCTION_URL
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  manifest: "/manifest.webmanifest",
  // The image comes from opengraph-image.tsx.
  openGraph: { type: "website", siteName: APP_NAME_EN, title: TITLE, description: DESCRIPTION, locale: "he_IL", url: "/" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#FFF8F4", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600&family=Rubik:wght@400;500;700&display=swap"
        />
      </head>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
