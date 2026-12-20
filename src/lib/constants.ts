export const APP_NAME = "שמאץ׳";
/** The wordmark with niqqud, split where its two colors meet ("שמ" | "אץ׳"), like Shem | Match. */
export const APP_NAME_PARTS = ["שֵׁמֶ", "אץ׳"] as const;
export const APP_NAME_EN = "ShemMatch";
/** The canonical public address. The old name-planner-beta.vercel.app stays as an alias. */
export const PRODUCTION_URL = "https://shem-match.vercel.app";
export const APP_VERSION = "0.1.0";
export const TERMS_VERSION = "1";
export const ROUNDS_PER_PASS = 3;

/**
 * The "why not?" reason that says the parent knows someone with this name. It is about that person, not
 * the name's style: it is not read as a wish and does not count toward what the No names have in common.
 */
/** One-tap reasons for a No. Each one is sent with the vote as its note. */
export const WHY_NOT_REASONS = ["פשוט לא אוהבים", "נפוץ מדי", "מיושן מדי"];

/** The same reasons for a whole round, offered above the round note. */
export const ROUND_REASONS = ["נפוצים מדי", "מיושנים מדי"];

export const personalNoReason = (nameHe: string) => `יש ${nameHe} שאני שונא.ת`;
