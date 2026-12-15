import { describe, expect, it } from "vitest";
import names from "../data/names.json";
import { findBySlug, NAME_LISTS, namePath, nameSlug, similarNames } from "@/lib/names/pages";
import { nameSex } from "@/lib/names/catalog";
import type { NameEntry } from "@/lib/types";

const all = names as NameEntry[];
const byName = (he: string) => all.find((n) => n.nameHe === he)!;

describe("name pages", () => {
  it("gives every name its own URL that leads back to it", () => {
    const slugs = new Set(all.map(nameSlug));
    expect(slugs.size).toBe(all.length);
    for (const n of all) {
      expect(findBySlug(all, encodeURIComponent(nameSlug(n)))?.id).toBe(n.id);
      expect(findBySlug(all, nameSlug(n))?.id).toBe(n.id);
    }
  });

  it("writes spaces as dashes", () => {
    expect(namePath(byName("בת שבע"))).toBe(`/names/${encodeURIComponent("בת-שבע")}`);
  });

  it("finds nothing for an unknown name", () => {
    expect(findBySlug(all, "לא-שם")).toBeUndefined();
    expect(findBySlug(all, "%")).toBeUndefined();
  });

  it("suggests similar names without the other sex", () => {
    const noam = byName("נועם");
    const similar = similarNames(noam, all);
    expect(similar).toHaveLength(6);
    expect(similar.map((n) => n.id)).not.toContain(noam.id);
    expect(similar.every((n) => nameSex(n) !== "girl")).toBe(true);
  });

  it("has a non-empty list for every list page", () => {
    for (const list of NAME_LISTS) expect(all.filter(list.includes).length, list.slug).toBeGreaterThan(10);
  });
});
