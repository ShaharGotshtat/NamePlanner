import { describe, expect, it } from "vitest";
import { countSyllables } from "@/lib/names/features";

describe("countSyllables", () => {
  it.each([
    ["Ariel", 3],
    ["Avigail", 3],
    ["Itai", 2],
    ["Itay", 2],
    ["Maya", 2],
    ["Guy", 1],
    ["Yehonatan", 4],
    ["Yair", 2],
    ["Meir", 2],
    ["Meira", 3],
    ["Chaim", 2],
    ["Efraim", 3],
    ["Eitan", 2],
    ["Meital", 2],
    ["Meiron", 2],
    ["Anne", 1],
    ["Belle", 1],
    ["Michelle", 2],
    ["Annabelle", 3],
    ["Corinne", 2],
    ["Moshe", 2],
    ["Alte", 2],
  ])("%s has %i syllables", (name, expected) => {
    expect(countSyllables(name)).toBe(expected);
  });
});
