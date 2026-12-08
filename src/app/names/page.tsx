import type { Metadata } from "next";
import { AllNamesPage } from "@/components/pages/NameLists";
import { getNames } from "@/lib/server/names";

// Rendered per visit, so the build never needs the database. Names are cached on the server for 10 minutes.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "שמות לתינוקות מא׳ עד ת׳",
  description: "כל השמות לבנים ולבנות מתוך נתוני הלמ״ס, עם משמעות, מקור וכמה תינוקות קיבלו כל שם בכל שנה.",
  alternates: { canonical: "/names" },
};

export default async function Page() {
  return <AllNamesPage names={await getNames()} />;
}
