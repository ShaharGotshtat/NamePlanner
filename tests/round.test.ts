import { describe, expect, it } from "vitest";
import { chooseOurPick, pickDiverse, rankCandidates, ROUND_SIZE, roundPlanFor } from "@/lib/engine/round";
import { featuresOf, nameSex } from "@/lib/names/catalog";
import { findNoPatterns } from "@/lib/engine/no-patterns";
import { checkText } from "@/lib/engine/requirements";
import { commonness, COMMONNESS_LABELS, MEDIAN_RANK, VERY_RARE_RANK } from "@/lib/names/commonness";
import { normalizeHebrew } from "@/lib/names/features";
import { byName, names, request } from "./fixtures";

describe("rankCandidates", () => {
  it("ranks only the game names, and looks up family names in the full list", () => {
    const without = (nameHe: string) => names.filter((n) => n.nameHe !== nameHe);
    const ids = (game: typeof names, req = request({ babySex: "girl" })) => rankCandidates(game, req, names).map((c) => c.entry.nameHe);
    expect(ids(names)).toContain("תמר");
    expect(ids(without("תמר"))).not.toContain("תמר");
    expect(roundPlanFor([byName("תמר")], request({ babySex: "girl" }), names)).toEqual({ size: 1, rounds: 1 });
    // Family names are looked up in the full list, also when they are out of the game.
    const sibling = request({ babySex: "girl", family: [{ name: "דוד", relation: "sibling" }] });
    expect(ids(without("דוד"), sibling)).toEqual(ids(names, sibling));
  });

  it("never suggests a close family name, a shown name, or a name of the wrong sex", () => {
    const req = request({
      babySex: "boy",
      family: [{ name: "דוד", relation: "grandparent" }],
      shownIds: [byName("יוסף").id],
    });
    const ids = rankCandidates(names, req).map((c) => c.entry.nameHe);
    expect(ids).not.toContain("דוד");
    expect(ids).not.toContain("יוסף");
    expect(ids).not.toContain("תמר");
  });

  it("never suggests a name declined in an earlier search, even under a new id", () => {
    const ids = rankCandidates(names, request({ babySex: "girl", declined: ["תמר"] })).map((c) => c.entry.nameHe);
    expect(ids).not.toContain("תמר");
  });

  it("includes unisex names by default and drops them when the parent opts out", () => {
    const sexes = (chips = {}) => rankCandidates(names, request({ babySex: "boy", chips })).map((c) => nameSex(c.entry));
    expect(sexes()).toContain("unisex");
    expect(sexes({ noUnisex: "must" })).not.toContain("unisex");
  });

  it("adds no explanation line for the unisex opt-out", () => {
    const [top] = rankCandidates(names, request({ chips: { noUnisex: "must" } }));
    expect(top.evaluation.lines).toEqual([]);
  });

  it("drops every name that misses a Must chip", () => {
    const ranked = rankCandidates(names, request({ chips: { notTop20: "must", englishFriendly: "must" } }));
    expect(ranked.length).toBeGreaterThan(0);
    for (const c of ranked) {
      expect(c.entry.tags.englishFriendly).toBe(true);
      expect(c.entry.stats.slice(-2).every((s) => s.rank > 20)).toBe(true);
    }
  });

  it("keeps only names of two or three syllables for a Must length chip", () => {
    const ranked = rankCandidates(names, request({ chips: { midLength: "must" } }));
    expect(ranked.length).toBeGreaterThan(0);
    for (const c of ranked) expect([2, 3]).toContain(featuresOf(c.entry).syllables);
  });

  it("explains each requirement with met, partly or not met", () => {
    const [top] = rankCandidates(names, request({ chips: { englishFriendly: "want", clearMeaning: "want" } }));
    expect(top.evaluation.lines.map((l) => l.requirement)).toEqual(["קל באנגלית", "משמעות עברית ברורה"]);
  });

  it("checks free-text requirements against the name data", () => {
    const profile = {
      summary: "הבנו: משמעות שקשורה לטבע",
      requirements: [{ id: "t1", label: "משמעות מהטבע", kind: "want" as const, facet: "meaningCategory" as const, values: ["nature"] }],
    };
    const ranked = rankCandidates(names, request({ profile }));
    expect(ranked.every((c) => c.entry.tags.meaningCategories.includes("nature"))).toBe(true);
  });

  it("pushes names like a No down and names like an Interesting up", () => {
    const base = rankCandidates(names, request()).map((c) => c.entry.nameHe);
    const liked = byName("אלה");
    const after = rankCandidates(names, request({ ratings: [{ nameId: liked.id, verdict: "interesting" }], shownIds: [liked.id] }));
    const top = after[0];
    expect(top.likedMatch).toBe("אלה");
    expect(base.indexOf(top.entry.nameHe)).toBeGreaterThan(0);
  });
});

describe("pickDiverse", () => {
  it("includes a boy, a girl and a unisex name when the sex is not known", () => {
    const picked = pickDiverse(rankCandidates(names, request({ babySex: "unknown" })), "unknown");
    const sexes = picked.map((c) => nameSex(c.entry));
    expect(picked).toHaveLength(ROUND_SIZE);
    expect(new Set(sexes)).toEqual(new Set(["boy", "girl", "unisex"]));
  });

  it("leaves out unisex names when the parent opts out", () => {
    const picked = pickDiverse(rankCandidates(names, request({ babySex: "unknown", chips: { noUnisex: "must" } })), "unknown");
    expect(picked).toHaveLength(ROUND_SIZE);
    expect(picked.map((c) => nameSex(c.entry))).not.toContain("unisex");
    expect(picked.map((c) => nameSex(c.entry))).toEqual(expect.arrayContaining(["boy", "girl"]));
  });

  it("returns a full round of different names", () => {
    const picked = pickDiverse(rankCandidates(names, request()), "girl");
    expect(new Set(picked.map((c) => c.entry.id)).size).toBe(ROUND_SIZE);
  });
});

describe("chooseOurPick", () => {
  it("picks a name that was never shown, the top of the next candidate pool", () => {
    const shown = ["תמר", "נועה", "שירה"].map(byName);
    const req = request({ shownIds: shown.map((n) => n.id), ratings: shown.map((n) => ({ nameId: n.id, verdict: "no" as const })) });
    const pick = chooseOurPick(names, req);
    expect(pick).not.toBeNull();
    expect(shown.map((n) => n.id)).not.toContain(pick!.entry.id);
    expect(pick!.entry.id).toBe(rankCandidates(names, req)[0].entry.id);
  });

  it("returns null when no name is left to suggest", () => {
    const all = names.map((n) => n.id);
    expect(chooseOurPick(names, request({ shownIds: all }))).toBeNull();
  });
});

describe("No votes", () => {
  const girls = names.filter((n) => nameSex(n) === "girl");

  it("a No without a reason does not move other names", () => {
    const no = byName("תמר");
    const base = rankCandidates(names, request({ shownIds: [no.id] })).map((c) => c.entry.nameHe);
    const after = rankCandidates(names, request({ shownIds: [no.id], ratings: [{ nameId: no.id, verdict: "no" }] }));
    expect(after.map((c) => c.entry.nameHe)).toEqual(base);
  });

  it("a No with a note does not move other names by itself either", () => {
    const no = byName("תמר");
    const base = rankCandidates(names, request({ shownIds: [no.id] })).map((c) => c.score);
    const after = rankCandidates(
      names,
      request({ shownIds: [no.id], ratings: [{ nameId: no.id, verdict: "no", note: "לא אוהבים את הצליל" }] }),
    );
    expect(after.map((c) => c.score)).toEqual(base);
  });

  it("needs three of four No names to share a trait", () => {
    const endsInHe = girls.filter((n) => normalizeHebrew(n.nameHe).endsWith("ה"));
    const other = girls.filter((n) => !normalizeHebrew(n.nameHe).endsWith("ה"));
    const has = (list: typeof girls) => findNoPatterns(list, []).some((p) => p.trait === "ending" && p.value === "ה");
    expect(has([...endsInHe.slice(0, 3), other[0]])).toBe(true);
    expect(has([...endsInHe.slice(0, 2), ...other.slice(0, 2)])).toBe(false);
  });

  it("finds a trait shared by three No names and pushes it down", () => {
    const sameEnding = girls.filter((n) => normalizeHebrew(n.nameHe).endsWith("ה")).slice(0, 3);
    expect(sameEnding).toHaveLength(3);
    const ratings = sameEnding.map((n) => ({ nameId: n.id, verdict: "no" as const }));
    const patterns = findNoPatterns(sameEnding, []);
    expect(patterns.some((p) => p.trait === "ending" && p.value === "ה")).toBe(true);

    const req = request({ shownIds: sameEnding.map((n) => n.id) });
    const before = new Map(rankCandidates(names, req).map((c) => [c.entry.id, c.score]));
    for (const c of rankCandidates(names, { ...req, ratings })) {
      if (normalizeHebrew(c.entry.nameHe).endsWith("ה")) expect(c.score).toBeLessThan(before.get(c.entry.id)!);
    }
  });

  it("leaves a No for someone they know (personal) out of the shared traits", () => {
    const sameEnding = girls.filter((n) => normalizeHebrew(n.nameHe).endsWith("ה")).slice(0, 3);
    const ratings = sameEnding.map((n, i) => ({ nameId: n.id, verdict: "no" as const, ...(i === 0 ? { personal: true } : {}) }));
    const req = request({ shownIds: sameEnding.map((n) => n.id) });
    const before = new Map(rankCandidates(names, req).map((c) => [c.entry.id, c.score]));
    for (const c of rankCandidates(names, { ...req, ratings })) expect(c.score).toBe(before.get(c.entry.id));
  });

  it("ignores a trait that a name marked Interesting also has", () => {
    const sameEnding = girls.filter((n) => normalizeHebrew(n.nameHe).endsWith("ה")).slice(0, 4);
    const patterns = findNoPatterns(sameEnding.slice(0, 3), [sameEnding[3]]);
    expect(patterns.some((p) => p.trait === "ending" && p.value === "ה")).toBe(false);
  });

  describe("foreign names", () => {
    const base = girls[0];
    // Like לורן, אנסטסיה, מילנה, ליז: four origins, so no single origin reaches three of four.
    const foreign = (["latin", "greek", "other", "english"] as const).map((origin, i) => ({
      ...base,
      id: 9000 + i,
      origin,
      tags: { ...base.tags, hebrewWord: false },
    }));
    const hebrew = girls.filter((n) => n.origin === "hebrew");

    it("count as one trait from four No votes, whatever the other votes", () => {
      expect(findNoPatterns(foreign.slice(0, 3), []).some((p) => p.trait === "source")).toBe(false);
      const patterns = findNoPatterns([...foreign, ...hebrew.slice(0, 6)], []);
      expect(patterns.find((p) => p.trait === "source")).toMatchObject({ value: "foreign", label: "שם לועזי", count: 4 });
    });

    it("stop counting once a foreign name is marked Interesting", () => {
      expect(findNoPatterns(foreign.slice(0, 4), [{ ...foreign[0], id: 9100 }]).some((p) => p.trait === "source")).toBe(false);
    });

    it("never make Hebrew names a pattern", () => {
      const patterns = findNoPatterns(hebrew.slice(0, 6), []);
      expect(patterns.some((p) => p.trait === "origin" || p.trait === "source")).toBe(false);
    });

    it("are pushed below every Hebrew name after four No votes", () => {
      const pool = [...names, ...foreign, { ...foreign[0], id: 9200, nameHe: "לונה" }];
      const ratings = foreign.map((n) => ({ nameId: n.id, verdict: "no" as const }));
      const ranked = rankCandidates(pool, request({ babySex: "girl", ratings, shownIds: foreign.map((n) => n.id) }));
      const at = (id: number) => ranked.findIndex((c) => c.entry.id === id);
      const lastHebrew = Math.max(...ranked.filter((c) => c.entry.origin === "hebrew").map((c) => at(c.entry.id)));
      expect(at(9200)).toBeGreaterThan(lastHebrew);
    });
  });

  it("never makes 2 syllables or a common name a pattern", () => {
    const twoSyllableCommon = girls.filter((n) => featuresOf(n).syllables === 2 && commonness(n, "girl") === "common").slice(0, 4);
    expect(twoSyllableCommon.length).toBeGreaterThanOrEqual(3);
    const patterns = findNoPatterns(twoSyllableCommon, [], "girl");
    expect(patterns.some((p) => p.trait === "syllables" && p.value === "2")).toBe(false);
    expect(patterns.some((p) => p.trait === "popularity" && p.value === "common")).toBe(false);
  });

  it("needs at least three No votes", () => {
    expect(findNoPatterns(girls.slice(0, 2), [])).toEqual([]);
  });
});

describe("popularity", () => {
  it("does not favour common names unless asked", () => {
    const ranked = rankCandidates(names, request());
    expect(new Set(ranked.map((c) => c.score)).size).toBe(1);
  });

  it("splits common and rare at the median rank, and very rare at 150", () => {
    const req = { id: "t1", label: "שם לא נפוץ", kind: "want" as const, facet: "popularity" as const, values: ["rare"] };
    const girl = byName("תמר");
    const atRank = (rank: number) => ({ ...girl, stats: [...girl.stats.slice(0, -1), { ...girl.stats.at(-1)!, rank }] });
    expect(checkText(req, atRank(MEDIAN_RANK.girl + 1)).fit).toBe("met");
    expect(checkText(req, atRank(MEDIAN_RANK.girl)).fit).toBe("not_met");
    expect(checkText({ ...req, values: ["common"] }, atRank(MEDIAN_RANK.girl)).fit).toBe("met");
    expect(checkText({ ...req, values: ["veryRare"] }, atRank(VERY_RARE_RANK)).fit).toBe("not_met");
    expect(checkText({ ...req, values: ["veryRare"] }, atRank(VERY_RARE_RANK + 1)).fit).toBe("met");
  });

  it("\"no common names\" removes exactly the names labeled common", () => {
    const boy = byName("נבו") ?? names.find((n) => n.sexRatio > 0.9)!;
    const atRank = (rank: number) => ({ ...boy, sexRatio: 1, stats: [...boy.stats.slice(0, -1), { ...boy.stats.at(-1)!, rank }] });
    const noCommon = { id: "t2", label: "שמות נפוצים", kind: "avoid" as const, facet: "popularity" as const, values: ["common"] };
    for (const rank of [1, MEDIAN_RANK.boy, MEDIAN_RANK.boy + 1, 47, VERY_RARE_RANK, VERY_RARE_RANK + 1, 900]) {
      const entry = atRank(rank);
      const labeledCommon = COMMONNESS_LABELS[commonness(entry)] === "נפוץ";
      expect(checkText(noCommon, entry).fit).toBe(labeledCommon ? "not_met" : "met");
    }
    expect(commonness(atRank(47))).toBe("rare");
  });

});
