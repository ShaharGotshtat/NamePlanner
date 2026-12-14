import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { NameEntry, TextRequirement } from "@/lib/types";
import { checkText } from "@/lib/engine/requirements";

const names: NameEntry[] = JSON.parse(readFileSync("data/names.json", "utf8"));
const entry = (nameHe: string) => names.find((n) => n.nameHe === nameHe)!;
const wish = (value: "short" | "long"): TextRequirement => ({ id: "t", label: value, kind: "want", facet: "length", values: [value] });
const fits = (value: "short" | "long", nameHe: string) => checkText(wish(value), entry(nameHe)).fit === "met";

describe("length wishes count syllables, not letters", () => {
  it.each(["אור", "דוד", "נועם", "אורי", "שירה", "שמואל", "ליאור"])("%s is short", (name) => {
    expect(fits("short", name)).toBe(true);
  });

  it.each(["מרים", "נעמי", "אריאל", "יהונתן"])("%s is long, not short", (name) => {
    expect(fits("long", name)).toBe(true);
    expect(fits("short", name)).toBe(false);
  });

  it.each(["שמואל", "ליאור", "נועם"])("%s is not long, however many letters", (name) => {
    expect(fits("long", name)).toBe(false);
  });
});
