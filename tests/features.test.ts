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
  ])("%s has %i syllables", (name, expected) => {
    expect(countSyllables(name)).toBe(expected);
  });

  it.each([
    ["Anne", "אן", 1],
    ["Belle", "בל", 1],
    ["Michelle", "מישל", 2],
    ["Annabelle", "אנאבל", 3],
    ["Corinne", "קורין", 2],
    ["Nicole", "ניקול", 2],
    ["Mike", "מייק", 1],
    ["Rose", "רוז", 1],
    ["Eve", "איב", 1],
    ["Alice", "אליס", 2],
    ["Celine", "סלין", 2],
    ["Steve", "סטיב", 1],
    ["Shane", "שיין", 1],
    ["Moshe", "משה", 2],
    ["Rene", "רנה", 2],
    ["Pele", "פלא", 2],
    ["Alte", "אלטע", 2],
    ["Salome", "סלומה", 3],
    ["Roi", "רועי", 2],
    ["Roi", "רואי", 2],
    ["Elroi", "אלרואי", 3],
    ["Linoy", "לינוי", 2],
    ["Roy", "רוי", 1],
    ["Toiba", "טויבא", 2],
  ])("%s (%s) has %i syllables", (latin, nameHe, expected) => {
    expect(countSyllables(latin, nameHe)).toBe(expected);
  });
});
