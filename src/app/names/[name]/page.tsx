import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DesignA, DesignB, DesignC } from "@/components/pages/NameDesigns";
import { findBySlug, similarNames } from "@/lib/names/pages";
import { getNames } from "@/lib/server/names";

type Props = { params: Promise<{ name: string }>; searchParams: Promise<{ design?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const entry = findBySlug(await getNames(), (await params).name);
  if (!entry) return {};
  return { title: `השם ${entry.nameHe}: משמעות, מקור ונתונים` };
}

export default async function NamePage({ params, searchParams }: Props) {
  const names = await getNames();
  const entry = findBySlug(names, (await params).name);
  if (!entry) notFound();
  const similar = similarNames(entry, names);
  const design = (await searchParams).design;
  const Design = design === "b" ? DesignB : design === "c" ? DesignC : DesignA;
  return <Design entry={entry} similar={similar} />;
}
