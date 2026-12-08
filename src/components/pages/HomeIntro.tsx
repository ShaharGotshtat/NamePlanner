import Link from "next/link";
import { NAME_LISTS } from "@/lib/names/pages";

/**
 * A short text about the app with links to the name pages, rendered on the server so search engines
 * read it in the page's HTML (the app itself renders only in the browser). Shown only on the welcome
 * screen: globals.css hides it until the app marks the page with data-step="welcome".
 */
export function HomeIntro() {
  return (
    <section aria-labelledby="home-intro-title" className="home-intro mx-auto max-w-md px-4 pb-8 text-sm text-ink-soft">
      <h2 id="home-intro-title" className="font-display text-lg font-semibold text-ink">
        בחירת שם לתינוק או לתינוקת
      </h2>
      <p className="mt-2 leading-relaxed">
        שמאץ׳ עוזר להורים לבחור שם: מספרים מה חשוב לכם, ומקבלים הצעות לשמות לתינוקות מתוך נתוני הלשכה המרכזית לסטטיסטיקה, עם משמעות, מקור וכמה
        תינוקות קיבלו כל שם. חינם, בעברית, בלי הרשמה.
      </p>
      <nav aria-label="רשימות שמות" className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
        <Link href="/names" className="inline-flex min-h-11 items-center font-medium text-lavender-dark hover:underline">
          כל השמות מא׳ עד ת׳
        </Link>
        {NAME_LISTS.map((l) => (
          <Link key={l.slug} href={`/lists/${l.slug}`} className="inline-flex min-h-11 items-center font-medium text-lavender-dark hover:underline">
            {l.title}
          </Link>
        ))}
      </nav>
    </section>
  );
}
