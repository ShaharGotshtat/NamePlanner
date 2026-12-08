import type { Metadata } from "next";
import { App } from "@/components/App";
import { HomeIntro } from "@/components/pages/HomeIntro";
import { APP_NAME, APP_NAME_EN } from "@/lib/constants";
import { SEO_DESCRIPTION, SITE_URL } from "@/lib/site";

// Both production aliases serve this page; the canonical tells Google which one to index.
export const metadata: Metadata = { alternates: { canonical: "/" } };

/** Structured data, so search engines read the page as a free Hebrew web app. */
const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: APP_NAME_EN,
  alternateName: APP_NAME,
  url: `${SITE_URL}/`,
  description: SEO_DESCRIPTION,
  inLanguage: "he",
  applicationCategory: "LifestyleApplication",
  operatingSystem: "Any",
  offers: { "@type": "Offer", price: "0", priceCurrency: "ILS" },
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
      <App />
      <HomeIntro />
    </>
  );
}
