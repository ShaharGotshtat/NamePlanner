export type BabySex = "boy" | "girl" | "unknown";
export type NameSex = "boy" | "girl" | "unisex";

export type MeaningCategory =
  | "nature"
  | "light"
  | "strength"
  | "joy"
  | "faith"
  | "love"
  | "beauty"
  | "peace"
  | "wisdom"
  | "gift"
  | "royalty"
  | "life"
  /** The meaning is about family: a father, a mother, a son, a generation or an inheritance (ליאב, לידור, נחלה). */
  | "family"
  /** The meaning is about the people of Israel, Zion or the nation (עמי, ישראל, ציון). */
  | "nation"
  /** The name is known as the name of a biblical figure. A word that only appears in the Tanakh does not count. */
  | "biblical"
  /**
   * The name describes its bearer (תמיר, יפה, בלה, אהובה) or is a character trait or feeling word
   * (תום, עוז, שמחה). A possessive form (רוני: "my joy") or another abstract noun (שלום, הדר) does not count.
   */
  | "trait";

export type Origin = "hebrew" | "aramaic" | "arabic" | "greek" | "latin" | "persian" | "yiddish" | "english" | "other";
export type Style = "traditional" | "classic" | "modern";

/**
 * How a name feels, 1 to 5 on each axis. Era is computed from CBS data; reach and religious are
 * scored once offline by a model (data/name-style.tsv) and checked by a person.
 * Only used to compare names with each other: never shown to parents and never used to filter.
 */
export interface StyleAxes {
  /** From the share-weighted average birth year: 1 before 1975, 2 1975-1989, 3 the 1990s, 4 the 2000s, 5 from 2010 (src/lib/names/era.ts). */
  era: number;
  /** 1 very hard to say abroad, 3 sayable but awkward, 5 an international name with the same sound. */
  reach: number;
  /** Who mostly gives the name today: 1 mainly Haredi families, 3 every community, 5 mainly secular families. */
  religious: number;
}

export interface YearStat {
  year: number;
  /** Boys and girls together. */
  count: number;
  rank: number;
  /** Boys among `count`. Missing in rows saved before it was added. */
  boys?: number;
  /**
   * Place in the boys' and the girls' CBS lists, each counting only babies of that sex. Missing when no
   * baby of that sex got the name that year, and in rows saved before they were added. `rank` is the
   * place in the list of the name's main sex.
   */
  boyRank?: number;
  girlRank?: number;
}

export interface NameEntry {
  id: number;
  nameHe: string;
  niqqud: string;
  translit: string[];
  /** Share of babies given the name who were boys, 0 to 1 (CBS). */
  sexRatio: number;
  meaningHe: string;
  origin: Origin;
  /** The full origin as shown on the card, for example "תנ״ך; טבע (צמח)". */
  originHe?: string;
  biblicalRef: string | null;
  /** The original name the verse is about, when the verse came from it and not from this form (סמואל: שמואל). */
  biblicalRefOf?: string;
  /** Other Hebrew spellings parents use. */
  variants?: string[];
  /** The name this is a form of: a nickname, or a Yiddish or foreign form (דני is a form of דניאל). */
  formOf?: string[];
  tags: {
    meaningCategories: MeaningCategory[];
    hebrewWord: boolean;
    style: Style;
    englishFriendly: boolean;
    singleSpelling: boolean;
    /** Hebrew months, holidays, seasons or zodiac signs the name is tied to. */
    links: string[];
  };
  stats: YearStat[];
  /** False for a name kept in the list (search, name pages, lookups) but not proposed in the game. Missing means in the game. */
  nameInGame?: boolean;
  /** Missing until the scores are loaded; comparisons then fall back to the coarse style tag. */
  styleAxes?: StyleAxes;
  /** Place among boys and among girls by births in the last few CBS years together. Missing in rows saved before it was added. */
  recentRanks?: RecentRanks;
}

/**
 * A name's place in the boys' and the girls' lists, counting births from `from` to `to` together,
 * which is steadier than one year and less often hidden by the CBS (counts under 5). A sex is missing
 * when CBS recorded no baby of that sex with the name in those years.
 */
export interface RecentRanks {
  from: number;
  to: number;
  boy?: number;
  girl?: number;
}

export type Relation = "sibling" | "cousin" | "parent" | "grandparent" | "other";

export interface FamilyName {
  name: string;
  relation: Relation;
}

export type ChipId =
  | "noUnisex"
  | "englishFriendly"
  | "oneSpelling"
  | "clearMeaning"
  | "notTop20"
  | "fitsSiblings"
  | "flowsWithSurname"
  | "dueDateLink"
  | "midLength";

export type ChipLevel = "want" | "must";
export type ChipSelection = Partial<Record<ChipId, ChipLevel>>;

/** Values worked out on the device from the due date. The date itself never leaves the device. */
export interface DueDerived {
  hebrewMonth: string;
  holiday: string | null;
  zodiac: string;
  season: string;
  /** Link codes for the holidays and months within two weeks of the date, its season and its sign. */
  links?: string[];
}

/** "sex" takes only the value "unisex" with kind "avoid": a typed "no unisex names" works like the ללא שמות יוניסקס chip. */
export type Facet = "meaningCategory" | "origin" | "style" | "length" | "starting" | "ending" | "popularity" | "sex";

/** One free-text wish, parsed into something the ranking can check against the name data. */
export interface TextRequirement {
  id: string;
  label: string;
  kind: "want" | "avoid";
  facet: Facet;
  values: string[];
  /** "must" when the wording is strict ("only", "רק"): names that miss it are dropped. Missing means "want". */
  level?: "must" | "want";
  /** The names whose vote notes this requirement came from. Missing when it came from the free text. */
  fromNotes?: string[];
}

export interface ParsedProfile {
  summary: string;
  requirements: TextRequirement[];
  /** One line on how the notes on voted names were understood, shown on the rounds after them. */
  notesSummary?: string;
  /** Keys of the vote notes this profile read, so the next check keeps their reading. */
  notesRead?: string[];
  /** Key of the wishes, liked names and family this profile read, so a check that only adds notes keeps that reading. */
  wishesRead?: string;
  /** Server signature: a profile the client changed or made up is ignored. */
  sig?: string;
}

export type Verdict = "no" | "unsure" | "interesting" | "taken";

/** A note the parent wrote on a name, sent with the vote so both are read together. */
export interface NameNote {
  nameId: number;
  verdict: Exclude<Verdict, "taken">;
  note: string;
}

export interface Rating {
  nameId: number;
  verdict: Verdict;
  note?: string;
  /** A No for a person the parent knows by this name ("יש X שאני שונא.ת"), not for the name's style. */
  personal?: boolean;
}

export type Fit = "met" | "partly" | "not_met";

export interface ExplanationLine {
  requirement: string;
  fit: Fit;
  detail: string;
}

export interface Suggestion {
  name: NameEntry;
  sex: NameSex;
  reason: string;
  explanation: ExplanationLine[];
}

export interface RoundRequest {
  babySex: BabySex;
  dueDerived: DueDerived | null;
  surname: string;
  family: FamilyName[];
  chips: ChipSelection;
  profile: ParsedProfile | null;
  namesWeLike: string[];
  declined: string[];
  ratings: Rating[];
  shownIds: number[];
}
