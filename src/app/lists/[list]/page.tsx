import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ListPage } from "@/components/pages/NameLists";
import { byLatestCount, listBySlug } from "@/lib/names/pages";
import { getNames } from "@/lib/server/names";

type Props = { params: Promise<{ list: string }> };

// Built on the first visit, not at build time, so the build never needs the database.
// Rebuilt at most once a day, so a name fixed in the database shows up within a day.
export const revalidate = 86400;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const list = listBySlug((await params).list);
  if (!list) return {};
  return { title: list.title, description: list.description, alternates: { canonical: `/lists/${list.slug}` } };
}

export default async function Page({ params }: Props) {
  const list = listBySlug((await params).list);
  if (!list) notFound();
  const names = (await getNames()).filter(list.includes).sort(byLatestCount);
  return <ListPage list={list} names={names} />;
}
