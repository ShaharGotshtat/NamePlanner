import type { Metadata, Viewport } from "next";
import { APP_NAME_EN } from "@/lib/constants";
import { IS_PRODUCTION, SEO_DESCRIPTION, SEO_TITLE, SITE_URL } from "@/lib/site";
import "./globals.css";

/** Search Console's HTML-tag token. Set GOOGLE_SITE_VERIFICATION on Vercel, then redeploy. */
const GOOGLE_VERIFICATION = process.env.GOOGLE_SITE_VERIFICATION;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SEO_TITLE, template: `%s | ${APP_NAME_EN}` },
  description: SEO_DESCRIPTION,
  applicationName: APP_NAME_EN,
  manifest: "/manifest.webmanifest",
  robots: IS_PRODUCTION ? { index: true, follow: true } : { index: false, follow: false },
  ...(GOOGLE_VERIFICATION ? { verification: { google: GOOGLE_VERIFICATION } } : {}),
  // The image comes from opengraph-image.tsx.
  openGraph: {
    type: "website",
    siteName: APP_NAME_EN,
    title: SEO_TITLE,
    description: SEO_DESCRIPTION,
    locale: "he_IL",
    url: "/",
  },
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
