import type { MetadataRoute } from "next";
import { NAME_LISTS, namePath } from "@/lib/names/pages";
import { getNames } from "@/lib/server/names";
import { SITE_URL } from "@/lib/site";

// Rendered per request, so the build never needs the database.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const names = await getNames();
  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/names`, changeFrequency: "weekly", priority: 0.8 },
    ...NAME_LISTS.map((l) => ({ url: `${SITE_URL}/lists/${l.slug}`, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...names.map((n) => ({ url: `${SITE_URL}${namePath(n)}`, changeFrequency: "monthly" as const, priority: 0.6 })),
    { url: `${SITE_URL}/terms`, changeFrequency: "yearly", priority: 0.2 },
  ];
}
