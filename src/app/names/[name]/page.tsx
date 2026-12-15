import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NamePage } from "@/components/pages/NamePage";
import { displayMeaning } from "@/lib/names/catalog";
import { findBySlug, namePath, similarNames } from "@/lib/names/pages";
import { getNames } from "@/lib/server/names";

type Props = { params: Promise<{ name: string }> };

// Built on the first visit, not at build time, so the build never needs the database.
// Rebuilt at most once a day, so a name fixed in the database shows up within a day.
export const revalidate = 86400;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const entry = findBySlug(await getNames(), (await params).name);
  if (!entry) return {};
  const meaning = displayMeaning(entry);
  const latest = entry.stats.at(-1)!;
  const description = [
    meaning ? `משמעות השם ${entry.nameHe}: ${meaning}.` : `השם ${entry.nameHe}.`,
    `מקור: ${entry.originHe ?? "לא ידוע"}.`,
    latest.count > 0 ? `ב-${latest.year} קיבלו אותו ${latest.count.toLocaleString("he-IL")} תינוקות.` : null,
    "שמות דומים ונתוני הלמ״ס לאורך השנים.",
  ]
    .filter(Boolean)
    .join(" ");
  return {
    title: `השם ${entry.nameHe}: משמעות, מקור ונתונים`,
    description,
    alternates: { canonical: namePath(entry) },
  };
}

export default async function Page({ params }: Props) {
  const names = await getNames();
  const entry = findBySlug(names, (await params).name);
  if (!entry) notFound();
  return <NamePage entry={entry} similar={similarNames(entry, names)} />;
}
