import { normalizeHebrew } from "@/lib/names/features";

/**
 * Takes personal details out of a reason typed on a No before it is saved (Shahar, 2026-12-20): people's names,
 * emails, links and phone or other numbers. The device removes the family's names and surname, which only it
 * knows; the server removes every name in the catalog, so "מזכיר לי את דנה מהעבודה" keeps its sense without
 * the name. The rejected name itself stays: the reason is about it.
 */
export const NAME_MARK = "[שם]";

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/g;
const URL = /\b(?:https?:\/\/|www\.)\S+/gi;
/** Phone numbers, ids and any other run of 3 or more digits, with spaces or dashes inside. */
const NUMBER = /\d[\d\s-]{1,}\d/g;
/** Letters a Hebrew word can carry in front of a name: ולדנה, שדנה, מדנה. */
const PREFIX = /^[ובלמשכה]/;
const WORD = /[\u0590-\u05FF׳'"״]+/g;

const key = (word: string) => normalizeHebrew(word).replace(/[׳'"״]/g, "");

export function cleanReason(text: string, redact: Iterable<string>, keep: Iterable<string> = []): string {
  const kept = new Set([...keep].map(key));
  const names = new Set([...redact].map(key).filter((n) => n.length >= 2 && !kept.has(n)));
  const isName = (word: string) => {
    const k = key(word);
    if (kept.has(k)) return false;
    if (names.has(k)) return true;
    // A prefix letter only counts in front of a name of 3 letters or more, so "לא" or "בר" stay as they are.
    const rest = k.replace(PREFIX, "");
    return rest !== k && rest.length >= 3 && names.has(rest);
  };
  return text
    .replace(EMAIL, "[מייל]")
    .replace(URL, "[קישור]")
    .replace(NUMBER, "[מספר]")
    .replace(WORD, (word) => (isName(word) ? NAME_MARK : word))
    .trim();
}
