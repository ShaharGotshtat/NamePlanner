import Link from "next/link";
import { displayMeaning, nameSex } from "@/lib/names/catalog";
import { HIDDEN_BELOW, historyLine, nameHistory } from "@/lib/names/history";
import { namePath, NAME_LISTS, SEX_TITLES } from "@/lib/names/pages";
import type { NameEntry, Origin } from "@/lib/types";
import { Logo, Mascot } from "../Mascot";
import { NameChart } from "./NameChart";

const ORIGIN_LABELS: Record<Origin, string> = {
  hebrew: "עברי",
  aramaic: "ארמי",
  arabic: "ערבי",
  greek: "יווני",
  latin: "לטיני",
  persian: "פרסי",
  yiddish: "יידי",
  english: "אנגלי",
  other: "אחר",
};
const fmt = (n: number) => n.toLocaleString("he-IL");

export interface NamePageProps {
  entry: NameEntry;
  similar: NameEntry[];
}

function facts(entry: NameEntry) {
  const h = nameHistory(entry);
  const sex = nameSex(entry);
  return {
    h,
    sex,
    meaning: displayMeaning(entry),
    origin: entry.originHe ?? ORIGIN_LABELS[entry.origin],
    bible: entry.biblicalRef ? `${entry.biblicalRefOf ? `השם ${entry.biblicalRefOf} ` : ""}מופיע בתנ״ך (${entry.biblicalRef})` : null,
    rankList: entry.sexRatio >= 0.5 ? "בבנים" : "בבנות",
    sexList: NAME_LISTS.find((l) => l.slug === (sex === "boy" ? "boys" : sex === "girl" ? "girls" : "unisex"))!,
  };
}

export const DISCLAIMER = "המשמעות והמקור נכתבו בעזרת בינה מלאכותית ונבדקו רק בחלקם, ולכן ייתכנו בהם טעויות. מספרי התינוקות מהלשכה המרכזית לסטטיסטיקה.";

export function TopBar() {
  return (
    <header className="mx-auto flex max-w-md items-center justify-between px-4 py-4">
      <Link href="/" aria-label="לאפליקציה" className="-m-1 rounded-xl p-1 hover:bg-white">
        <Logo />
      </Link>
      <Link href="/names" className="min-h-11 content-center text-sm font-medium text-lavender-dark hover:underline">
        כל השמות
      </Link>
    </header>
  );
}

/** Where the page sits: the all-names page, then any list, then this page. The last item is not a link. */
export function Crumbs({ items }: { items: { href?: string; label: string }[] }) {
  return (
    <nav aria-label="מיקום" className="text-xs text-ink-soft">
      {items.map((item, i) => (
        <span key={item.label}>
          {i > 0 && " › "}
          {item.href ? (
            <Link href={item.href} className="hover:underline">
              {item.label}
            </Link>
          ) : (
            item.label
          )}
        </span>
      ))}
    </nav>
  );
}

const CTA_POINTS = ["הצעות לפי מה שחשוב לכם: משמעות, מקור, אורך, כמה נפוץ", "מתוך נתוני הלמ״ס, עם הסבר לכל שם", "חינם, בלי הרשמה, בכמה דקות"];

/** The invite into the app, right under the name card. */
export function Cta({ lead }: { lead: string }) {
  return (
    <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-rose/40 via-cream to-lavender/40 p-5 ring-1 ring-line">
      <div className="flex items-center gap-3">
        <Mascot mood="cheer" size={72} />
        <div>
          <p className="text-sm font-medium text-rose-dark">{lead}</p>
          <h2 className="font-display text-2xl leading-tight font-semibold">בואו נמצא את השם שלכם</h2>
        </div>
      </div>
      <ul className="mt-4 space-y-1.5 text-sm">
        {CTA_POINTS.map((point) => (
          <li key={point} className="flex items-start gap-2">
            <span aria-hidden className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-white text-xs text-lavender-dark">
              ✓
            </span>
            {point}
          </li>
        ))}
      </ul>
      <Link
        href="/"
        className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-rose-dark px-5 text-lg font-medium text-white shadow-sm hover:bg-rose-deep"
      >
        בואו נתחיל <span aria-hidden>‹</span>
      </Link>
    </section>
  );
}

function Tile({ value, label, accent }: { value: string; label: string; accent?: boolean }) {
  return (
    <div className="flex flex-col-reverse rounded-2xl bg-cream p-2.5 text-center">
      <dt className="text-xs text-ink-soft">{label}</dt>
      <dd className={`font-display text-xl font-semibold ${accent ? "text-rose-dark" : ""}`}>{value}</dd>
    </div>
  );
}

function Tiles({ entry }: { entry: NameEntry }) {
  const { h, rankList } = facts(entry);
  return (
    <dl className="grid grid-cols-3 gap-2">
      <Tile value={h.counted ? fmt(h.latest.count) : `פחות מ-${HIDDEN_BELOW}`} label={`תינוקות ב-${h.latest.year}`} />
      <Tile value={h.counted ? String(h.latest.rank) : "—"} label={h.counted ? `מקום ${rankList}` : "לא ברשימה"} />
      <Tile value={String(h.peak.year)} label="שנת השיא" accent />
    </dl>
  );
}

function SimilarChips({ names }: { names: NameEntry[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {names.map((n) => (
        <li key={n.id}>
          <Link href={namePath(n)} className="flex min-h-11 items-center rounded-full border-2 border-line bg-white px-4 font-medium hover:border-lavender-dark/50">
            {n.nameHe}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** One public page per name, in the app's own look: a narrow column of cards, like the name sheet in the app. */
export function NamePage({ entry, similar }: NamePageProps) {
  const f = facts(entry);
  return (
    <div className="min-h-dvh">
      <TopBar />
      <main className="mx-auto flex max-w-md flex-col gap-4 px-4 pb-10">
        <Crumbs items={[{ href: "/names", label: "שמות לתינוקות" }, { href: `/lists/${f.sexList.slug}`, label: f.sexList.title }, { label: entry.nameHe }]} />
        <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-line">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h1 className="font-display text-5xl leading-tight font-semibold">{entry.niqqud}</h1>
              <p className="text-sm text-ink-soft" dir="ltr">
                {entry.translit.join(" / ")}
              </p>
            </div>
            <span className="rounded-full bg-cream px-3 py-1 text-xs">{SEX_TITLES[f.sex]}</span>
          </div>
          <dl className="mt-4 space-y-1.5 rounded-2xl bg-cream px-4 py-3 text-sm">
            {f.meaning && (
              <div>
                <dt className="inline font-medium">משמעות: </dt>
                <dd className="inline">{f.meaning}</dd>
              </div>
            )}
            <div>
              <dt className="inline font-medium">מקור: </dt>
              <dd className="inline">
                {f.origin}
                {f.bible && ` · ${f.bible}`}
              </dd>
            </div>
            {!!entry.variants?.length && (
              <div>
                <dt className="inline font-medium">נכתב גם: </dt>
                <dd className="inline">{entry.variants.join(", ")}</dd>
              </div>
            )}
          </dl>
        </section>
        <Cta lead={`${entry.nameHe} זה רק ההתחלה`} />
        <section className="flex flex-col gap-3 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-line">
          <h2 className="font-display text-xl font-semibold">כמה תינוקות קיבלו את השם</h2>
          <Tiles entry={entry} />
          <NameChart entry={entry} />
          <div className="flex items-center gap-2 rounded-2xl bg-cream px-3 py-2">
            <Mascot mood="happy" size={36} />
            <p className="text-sm">{historyLine(entry, f.h)}</p>
          </div>
        </section>
        <section className="flex flex-col gap-3 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-line">
          <h2 className="font-display text-xl font-semibold">שמות דומים</h2>
          <SimilarChips names={similar} />
        </section>
        <p className="text-xs text-ink-soft">{DISCLAIMER}</p>
      </main>
    </div>
  );
}

