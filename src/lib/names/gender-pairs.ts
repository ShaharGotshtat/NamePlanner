import { normalizeHebrew } from "./features";

/**
 * A man's name and the woman's name made from it. A sibling or parent with one of them rules out the
 * other, like the same name would (דניאל and דניאלה). Names that only look alike but are separate names
 * are left out on purpose: חן/חנה, דין/דינה, רן/רנה, מורי/מוריה, אל/אלה, נחל/נחלה, בר/ברית, ברק/ברקת.
 * Names ending in אל need no row: אל and אלה always pair (see genderCounterparts).
 */
const PAIRS: ReadonlyArray<readonly [man: string, woman: string]> = [
  ["אביב", "אביבה"],
  ["אבי", "אביה"],
  ["אור", "אורה"],
  ["אור", "אורית"],
  ["אורי", "אורית"],
  ["אושר", "אושרה"],
  ["אושר", "אושרת"],
  ["אושר", "אושרית"],
  ["אושרי", "אושרית"],
  ["אייל", "איילה"],
  ["אייל", "איילת"],
  ["אילן", "אילנה"],
  ["אילן", "אילנית"],
  ["אלון", "אלונה"],
  ["אלון", "אלונית"],
  ["אלכסנדר", "אלכסנדרה"],
  ["אמיל", "אמיליה"],
  ["אמיל", "אמילי"],
  ["אריאן", "אריאנה"],
  ["אריק", "אריקה"],
  ["גיל", "גילה"],
  ["גיל", "גילת"],
  ["גיל", "גילית"],
  ["גל", "גלית"],
  ["דורי", "דוריה"],
  ["דן", "דנה"],
  ["דן", "דנית"],
  ["זוהר", "זוהרה"],
  ["חגי", "חגית"],
  ["חי", "חיה"],
  ["טאי", "טאיה"],
  ["טוב", "טובה"],
  ["יאן", "יאנה"],
  ["יבגני", "יבגניה"],
  ["יהודה", "יהודית"],
  ["יוסף", "יוספה"],
  ["יונה", "יונית"],
  ["יוני", "יונית"],
  ["יונתן", "יונתנה"],
  ["ים", "ימית"],
  ["יער", "יערה"],
  ["יקיר", "יקירה"],
  ["לאור", "לאורה"],
  ["לביא", "לביאה"],
  ["ליאור", "ליאורה"],
  ["מאיר", "מאירה"],
  ["נועם", "נעמה"],
  ["ניק", "ניקה"],
  ["עדין", "עדינה"],
  ["עמית", "עמיתה"],
  ["צבי", "צביה"],
  ["צורי", "צוריה"],
  ["ציון", "ציונה"],
  ["רון", "רונה"],
  ["רון", "רונית"],
  ["רנן", "רננה"],
  ["רעי", "רעיה"],
  ["שי", "שייה"],
  ["שלו", "שלוה"],
  ["שלום", "שלומית"],
  ["שלומי", "שלומית"],
  ["שלמה", "שלומית"],
  ["תאי", "תאיה"],
  ["ויקטור", "ויקטוריה"],
];

const COUNTERPARTS = new Map<string, string[]>();
for (const [man, woman] of PAIRS) {
  const [m, w] = [normalizeHebrew(man), normalizeHebrew(woman)];
  COUNTERPARTS.set(m, [...(COUNTERPARTS.get(m) ?? []), w]);
  COUNTERPARTS.set(w, [...(COUNTERPARTS.get(w) ?? []), m]);
}

/** The other-sex forms of a name, normalized: דניאל → דניאלה, גבריאלה → גבריאל, נועם → נעמה. */
export function genderCounterparts(name: string): string[] {
  const key = normalizeHebrew(name);
  const out = [...(COUNTERPARTS.get(key) ?? [])];
  // Any longer name ending in אל: דניאל/דניאלה, נתנאל/נתנאלה, אריאל/אריאלה.
  if (key.length > 3 && key.endsWith("אל")) out.push(`${key}ה`);
  if (key.length > 4 && key.endsWith("אלה")) out.push(key.slice(0, -1));
  return out;
}
