import Link from "next/link";
import { displayMeaning, nameSex, popularity } from "@/lib/names/catalog";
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
const TREND = { rising: "בעלייה", falling: "בירידה", steady: "יציב" };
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
    trend: TREND[popularity(entry).trend],
    rankList: entry.sexRatio >= 0.5 ? "בבנים" : "בבנות",
    sexList: NAME_LISTS.find((l) => l.slug === (sex === "boy" ? "boys" : sex === "girl" ? "girls" : "unisex"))!,
  };
}

const DISCLAIMER = "המשמעות והמקור נכתבו בעזרת בינה מלאכותית ונבדקו רק בחלקם, ולכן ייתכנו בהם טעויות. מספרי התינוקות מהלשכה המרכזית לסטטיסטיקה.";

function TopBar({ wide }: { wide?: boolean }) {
  return (
    <header className={`mx-auto flex items-center justify-between px-4 py-4 ${wide ? "max-w-5xl" : "max-w-md"}`}>
      <Link href="/" aria-label="לאפליקציה" className="-m-1 rounded-xl p-1 hover:bg-white">
        <Logo />
      </Link>
      <Link href="/names" className="min-h-11 content-center text-sm font-medium text-lavender-dark hover:underline">
        כל השמות
      </Link>
    </header>
  );
}

function Crumbs({ entry, list }: { entry: NameEntry; list: { slug: string; title: string } }) {
  return (
    <nav aria-label="מיקום" className="text-xs text-ink-soft">
      <Link href="/names" className="hover:underline">
        שמות לתינוקות
      </Link>
      {" › "}
      <Link href={`/lists/${list.slug}`} className="hover:underline">
        {list.title}
      </Link>
      {" › "}
      <span>{entry.nameHe}</span>
    </nav>
  );
}

function Cta({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-line ${className}`}>
      <Mascot mood="cheer" size={56} />
      <div className="flex-1">
        <p className="font-medium">עוד שמות כאלה, לפי הטעם שלכם</p>
        <p className="text-sm text-ink-soft">שמאץ׳ מציע שמות לפי מה שחשוב לכם, בכמה דקות.</p>
      </div>
      <Link href="/" className="flex min-h-11 items-center rounded-2xl bg-rose-dark px-4 font-medium text-white hover:bg-rose-deep">
        בואו נתחיל
      </Link>
    </div>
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

/** A: the app's own look. One narrow column of cards, like the name sheet in the app. */
export function DesignA({ entry, similar }: NamePageProps) {
  const f = facts(entry);
  return (
    <div className="min-h-dvh">
      <TopBar />
      <main className="mx-auto flex max-w-md flex-col gap-4 px-4 pb-10">
        <Crumbs entry={entry} list={f.sexList} />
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
        <Cta />
        <p className="text-xs text-ink-soft">{DISCLAIMER}</p>
      </main>
    </div>
  );
}

/** B: an article. Full sentences first, for readers and for search, with a facts box beside them on desktop. */
export function DesignB({ entry, similar }: NamePageProps) {
  const f = facts(entry);
  const intro = [
    f.meaning ? `משמעות השם ${entry.nameHe}: ${f.meaning}.` : null,
    `מקור השם: ${f.origin}${f.bible ? `, ו${f.bible}` : ""}.`,
    f.h.counted ? `ב-${f.h.latest.year} קיבלו את השם ${fmt(f.h.latest.count)} תינוקות, והוא במקום ${f.h.latest.rank} ${f.rankList}.` : null,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div className="min-h-dvh bg-white">
      <TopBar wide />
      <main className="mx-auto max-w-5xl px-4 pb-12">
        <Crumbs entry={entry} list={f.sexList} />
        <h1 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">
          השם {entry.nameHe}: משמעות, מקור ונתונים
        </h1>
        <div className="mt-6 grid gap-8 md:grid-cols-[1fr_18rem]">
          <article className="flex flex-col gap-6 leading-relaxed">
            <p className="text-lg">{intro}</p>
            <section>
              <h2 className="font-display text-xl font-semibold">כמה נפוץ השם {entry.nameHe}</h2>
              <p className="mt-2">{historyLine(entry, f.h)} שנת השיא שלו הייתה {f.h.peak.year}.</p>
              <div className="mt-3 max-w-xl">
                <NameChart entry={entry} />
              </div>
            </section>
            <section>
              <h2 className="font-display text-xl font-semibold">שמות דומים ל{entry.nameHe}</h2>
              <ul className="mt-2 divide-y divide-line">
                {similar.map((n) => (
                  <li key={n.id}>
                    <Link href={namePath(n)} className="flex min-h-11 items-baseline gap-3 py-2 hover:bg-cream">
                      <span className="w-20 shrink-0 font-medium text-lavender-dark">{n.nameHe}</span>
                      <span className="text-sm text-ink-soft">{displayMeaning(n) ?? ""}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
            <p className="text-xs text-ink-soft">{DISCLAIMER}</p>
          </article>
          <aside className="flex flex-col gap-4 md:order-none">
            <dl className="divide-y divide-line rounded-2xl bg-cream px-4 text-sm">
              <Row label="בניקוד" value={entry.niqqud} />
              <Row label="באנגלית" value={entry.translit.join(" / ")} ltr />
              <Row label="מין" value={SEX_TITLES[f.sex]} />
              <Row label="מקור" value={f.origin} />
              {f.h.counted && <Row label={`תינוקות ב-${f.h.latest.year}`} value={fmt(f.h.latest.count)} />}
              {f.h.counted && <Row label="מקום" value={`${f.h.latest.rank} ${f.rankList}`} />}
              <Row label="מגמה" value={f.trend} />
              {!!entry.variants?.length && <Row label="נכתב גם" value={entry.variants.join(", ")} />}
            </dl>
            <div className="flex flex-col items-center gap-2 rounded-2xl bg-lavender-soft p-4 text-center">
              <Mascot mood="cheer" size={64} />
              <p className="font-medium">הצעות לשמות שמתאימים לכם</p>
              <Link href="/" className="flex min-h-11 items-center rounded-2xl bg-rose-dark px-5 font-medium text-white hover:bg-rose-deep">
                בואו נמצא שם
              </Link>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

function Row({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) {
  return (
    <div className="flex justify-between gap-3 py-2.5">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="text-end font-medium" dir={ltr ? "ltr" : undefined}>
        {value}
      </dd>
    </div>
  );
}

/** C: a hero. The name big on a coloured band with the sun's line, the app invite high up, then cards in a grid. */
export function DesignC({ entry, similar }: NamePageProps) {
  const f = facts(entry);
  return (
    <div className="min-h-dvh">
      <div className="bg-gradient-to-b from-lavender-soft to-cream">
        <TopBar wide />
        <section className="mx-auto flex max-w-5xl flex-col items-center gap-3 px-4 pt-4 pb-10 text-center">
          <Crumbs entry={entry} list={f.sexList} />
          <h1 className="font-display text-6xl font-semibold sm:text-7xl">{entry.niqqud}</h1>
          <p className="text-ink-soft" dir="ltr">
            {entry.translit.join(" / ")}
          </p>
          <div className="flex flex-wrap justify-center gap-2 text-sm">
            <span className="rounded-full bg-white px-3 py-1">{SEX_TITLES[f.sex]}</span>
            <span className="rounded-full bg-white px-3 py-1">מקור: {f.origin}</span>
            <span className="rounded-full bg-white px-3 py-1">{f.trend}</span>
          </div>
          {f.meaning && <p className="max-w-lg text-xl">{f.meaning}</p>}
          <div className="mt-2 flex items-center gap-2 rounded-2xl bg-white/80 px-3 py-2 text-start">
            <Mascot mood="happy" size={40} />
            <p className="text-sm">{historyLine(entry, f.h)}</p>
          </div>
        </section>
      </div>
      <main className="mx-auto grid max-w-5xl gap-4 px-4 pb-12 md:grid-cols-2">
        <Cta className="md:col-span-2" />
        <section className="flex flex-col gap-3 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-line">
          <h2 className="font-display text-xl font-semibold">במספרים</h2>
          <Tiles entry={entry} />
          <NameChart entry={entry} />
        </section>
        <section className="flex flex-col gap-3 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-line">
          <h2 className="font-display text-xl font-semibold">שמות דומים</h2>
          <ul className="grid grid-cols-2 gap-2">
            {similar.map((n) => (
              <li key={n.id}>
                <Link href={namePath(n)} className="flex h-full flex-col rounded-2xl bg-cream p-3 hover:ring-2 hover:ring-lavender-dark/40">
                  <span className="font-display text-xl font-semibold">{n.nameHe}</span>
                  <span className="line-clamp-2 text-xs text-ink-soft">{displayMeaning(n) ?? SEX_TITLES[nameSex(n)]}</span>
                </Link>
              </li>
            ))}
          </ul>
          {f.bible && <p className="text-sm text-ink-soft">{f.bible}.</p>}
        </section>
        <p className="text-xs text-ink-soft md:col-span-2">{DISCLAIMER}</p>
      </main>
    </div>
  );
}
