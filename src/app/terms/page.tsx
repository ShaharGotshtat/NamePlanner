import Link from "next/link";
import { Copyright } from "@/components/ui";
import { TERMS_VERSION } from "@/lib/constants";

export const metadata = {
  title: "תנאי שימוש",
  description: "תנאי השימוש ומדיניות הפרטיות של ShemMatch, אפליקציה לבחירת שם לתינוק.",
  alternates: { canonical: "/terms" },
};

/** Draft wording. A lawyer licensed in Israel reviews it before launch. */
export default function TermsPage() {
  return (
    <main className="mx-auto max-w-md px-4 py-8 leading-relaxed">
      <h1 className="font-display text-2xl font-semibold">תנאי שימוש והבהרה</h1>
      <p className="mt-1 text-sm text-ink-soft">גרסה {TERMS_VERSION}</p>
      <ul className="mt-6 list-disc space-y-3 ps-5">
        <li>השמות וההסברים מבוססים על בינה מלאכותית ועל נתוני הלמ״ס, ועלולים להיות שגויים. הם אינם ייעוץ מכל סוג, וכדאי לבדוק שם לפני רישומו.</li>
        <li>השירות ניתן כפי שהוא, והשימוש בו באחריות אישית בלבד.</li>
      </ul>
      <h2 className="mt-8 font-display text-xl font-semibold">פרטיות</h2>
      <ul className="mt-3 list-disc space-y-3 ps-5">
        <li>מה שמוזן נשמר בדפדפן בלבד. טקסט חופשי נשלח לספק הבינה המלאכותית, ולכן אין לכתוב בו פרטים רגישים.</li>
        <li>לשרת נשלחים נתוני שימוש אנונימיים, כולל שמות שנפסלו וסיבת הפסילה (טקסט שהוקלד נשמר אחרי הסרת פרטים אישיים). פרטי משפחה ותאריכים לא נשלחים.</li>
        <li>דיווחי תקלות נשלחים בלי תאריך הלידה ושמות המשפחה. משוב נמחק אחרי שהצוות קורא אותו.</li>
        <li>אין עוגיות ואין כלי מעקב של צד שלישי.</li>
      </ul>
      <Link href="/" className="mt-8 inline-block font-medium text-rose-dark underline">
        חזרה לאפליקציה
      </Link>
      <footer className="mt-8 border-t border-line pt-4 text-ink-soft">
        <Copyright />
      </footer>
    </main>
  );
}
