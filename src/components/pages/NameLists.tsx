import Link from "next/link";
import { displayMeaning } from "@/lib/names/catalog";
import { namePath, NAME_LISTS, type NameList } from "@/lib/names/pages";
import type { NameEntry } from "@/lib/types";
import { Cta, Crumbs, DISCLAIMER, TopBar } from "./NamePage";

const fmt = (n: number) => n.toLocaleString("he-IL");

/** Links to every list page, with the current one marked. */
function ListChips({ current }: { current?: string }) {
  return (
    <nav aria-label="רשימות שמות" className="flex flex-wrap gap-2">
      {NAME_LISTS.map((l) => (
        <Link
          key={l.slug}
          href={`/lists/${l.slug}`}
          aria-current={l.slug === current ? "page" : undefined}
          className={`flex min-h-11 items-center rounded-full border-2 px-4 text-sm font-medium ${
            l.slug === current ? "border-lavender-dark bg-lavender-dark text-white" : "border-line bg-white hover:border-lavender-dark/50"
          }`}
        >
          {l.title}
        </Link>
      ))}
    </nav>
  );
}

/** One list page: names that fit it, most given first, each with its meaning and last year's count. */
export function ListPage({ list, names }: { list: NameList; names: NameEntry[] }) {
  const year = names[0]?.stats.at(-1)!.year;
  return (
    <div className="min-h-dvh">
      <TopBar />
      <main className="mx-auto flex max-w-md flex-col gap-4 px-4 pb-10">
        <Crumbs items={[{ href: "/names", label: "שמות לתינוקות" }, { label: list.title }]} />
        <header>
          <h1 className="font-display text-3xl font-semibold">{list.title}</h1>
          <p className="mt-2 text-ink-soft">
            {list.description} {fmt(names.length)} שמות, מהנפוץ ביותר ב-{year}.
          </p>
        </header>
        <ListChips current={list.slug} />
        <ol className="divide-y divide-line rounded-3xl bg-white px-5 shadow-sm ring-1 ring-line">
          {names.map((n) => {
            const latest = n.stats.at(-1)!;
            return (
              <li key={n.id}>
                <Link href={namePath(n)} className="flex min-h-14 items-center gap-3 py-2.5 hover:text-lavender-dark">
                  <span className="w-24 shrink-0 font-display text-lg font-semibold">{n.nameHe}</span>
                  <span className="flex-1 truncate text-sm text-ink-soft">{displayMeaning(n) ?? ""}</span>
                  <span className="shrink-0 text-xs text-ink-soft">{latest.count > 0 ? fmt(latest.count) : "פחות מ-5"}</span>
                </Link>
              </li>
            );
          })}
        </ol>
        <Cta lead={`${list.title}, ועוד הרבה`} />
        <p className="text-xs text-ink-soft">{DISCLAIMER}</p>
      </main>
    </div>
  );
}

/** Every name, grouped by first letter, with the lists on top. */
export function AllNamesPage({ names }: { names: NameEntry[] }) {
  const groups = new Map<string, NameEntry[]>();
  for (const n of [...names].sort((a, b) => a.nameHe.localeCompare(b.nameHe, "he"))) {
    const letter = n.nameHe[0];
    groups.set(letter, [...(groups.get(letter) ?? []), n]);
  }
  return (
    <div className="min-h-dvh">
      <TopBar />
      <main className="mx-auto flex max-w-md flex-col gap-4 px-4 pb-10">
        <header>
          <h1 className="font-display text-3xl font-semibold">שמות לתינוקות מא׳ עד ת׳</h1>
          <p className="mt-2 text-ink-soft">
            {fmt(names.length)} שמות לבנים ולבנות מתוך נתוני הלשכה המרכזית לסטטיסטיקה, כל אחד עם משמעות, מקור וכמה תינוקות קיבלו אותו בכל שנה.
          </p>
        </header>
        <ListChips />
        <nav aria-label="אותיות" className="flex flex-wrap gap-1">
          {[...groups.keys()].map((letter) => (
            <a key={letter} href={`#${letter}`} className="flex size-11 items-center justify-center rounded-xl bg-white font-medium ring-1 ring-line hover:ring-lavender-dark/50">
              {letter}
            </a>
          ))}
        </nav>
        {[...groups].map(([letter, group]) => (
          <section key={letter} id={letter} className="scroll-mt-4 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-line">
            <h2 className="font-display text-2xl font-semibold">{letter}</h2>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              {group.map((n) => (
                <li key={n.id}>
                  <Link href={namePath(n)} className="inline-flex min-h-11 items-center hover:text-lavender-dark hover:underline">
                    {n.nameHe}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <Cta lead="כל השמות במקום אחד" />
        <p className="text-xs text-ink-soft">{DISCLAIMER}</p>
      </main>
    </div>
  );
}
