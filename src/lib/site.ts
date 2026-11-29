import { PRODUCTION_URL } from "./constants";

/** True only on the production deploy. Previews and local runs stay out of search engines. */
export const IS_PRODUCTION = process.env.VERCEL_ENV === "production";

/** Absolute base URL. Production is pinned to the canonical domain, since the project has more
 * than one production alias and Vercel's env var may pick either. */
export const SITE_URL = IS_PRODUCTION
  ? PRODUCTION_URL
  : process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3000";

/** Search result title and snippet. Google shows about 60 and 155 characters. */
export const SEO_TITLE = "שמאץ׳ ShemMatch | בחירת שם לתינוק או לתינוקת";
export const SEO_DESCRIPTION =
  "מחפשים שם לתינוק? ספרו מה חשוב לכם וקבלו הצעות לשמות לתינוקות מתוך נתוני הלמ״ס, עם משמעות, מקור ופופולריות. חינם, בעברית, בכמה דקות.";
