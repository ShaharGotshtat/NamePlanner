"use client";

import { trackEvent } from "@/lib/client/analytics";
import { APP_NAME_EN } from "@/lib/constants";
import type { Suggestion } from "@/lib/types";

/** WhatsApp shows *text* in bold. */
const title = (emoji: string, text: string) => `${emoji} *${text}*`;

/**
 * The first choice leads, then the liked names, then the "Not sure" names, which are part of the list too.
 * Names only, without meanings. The app link sits on its own line so WhatsApp shows the app's preview card.
 */
export function buildMessage(liked: Suggestion[], maybe: Suggestion[], favorite: Suggestion | null, origin: string): string {
  const names = (list: Suggestion[]) => list.filter((s) => s !== favorite).map((s) => s.name.nameHe);
  /** One name goes on the title line; several go in a bulleted list under it. */
  const section = (heading: string, list: string[]) =>
    list.length === 1 ? [`${heading} ${list[0]}`] : [heading, ...list.map((n) => `• ${n}`)];
  const likedNames = names(liked);
  const maybeNames = names(maybe);
  const likedTitle = favorite
    ? likedNames.length === 1 ? "אהבתי גם את:" : "עוד שמות שאהבתי:"
    : likedNames.length === 1 ? "השם שאהבתי:" : "השמות שאהבתי:";
  const maybeTitle = favorite || likedNames.length ? "ואולי גם:" : maybeNames.length === 1 ? "השם שעדיין בסימן שאלה:" : "שמות שעדיין בסימן שאלה:";
  const sections: string[][] = [[`חיפשתי שמות לבייבי ב-${APP_NAME_EN}!`]];
  if (favorite) sections.push([`${title("⭐", "הבחירה הראשונה שלי:")} ${favorite.name.nameHe} 🥰`]);
  if (likedNames.length) sections.push(section(title("❤️", likedTitle), likedNames));
  if (maybeNames.length) sections.push(section(title("🤔", maybeTitle), maybeNames));
  sections.push(["מה דעתך?", origin]);
  return sections.map((lines) => lines.join("\n")).join("\n\n");
}

/** The WhatsApp logo, from Simple Icons (CC0). */
const WHATSAPP_PATH =
  "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z";

export function ExportList({ liked, maybe, favorite }: { liked: Suggestion[]; maybe: Suggestion[]; favorite: Suggestion | null }) {
  const message = () => buildMessage(liked, maybe, favorite, location.origin);

  return (
    <div className="mt-6 flex flex-col items-center">
      <a
        aria-label="שליחה בוואטסאפ"
        title="שליחה בוואטסאפ"
        className="flex size-16 items-center justify-center rounded-full bg-whatsapp text-white shadow-md hover:brightness-95"
        href={`https://wa.me/?text=${encodeURIComponent(message())}`}
        target="_blank"
        rel="noreferrer"
        onClick={() => trackEvent({ name: "share", props: { channel: "whatsapp" } })}
      >
        <svg width="32" height="32" viewBox="0 0 24 24" aria-hidden fill="currentColor">
          <path d={WHATSAPP_PATH} />
        </svg>
      </a>
    </div>
  );
}
