import { describe, expect, it } from "vitest";
import { chooseOurPick, pickDiverse, rankCandidates, ROUND_SIZE, roundPlanFor } from "@/lib/engine/round";
import { featuresOf, nameSex } from "@/lib/names/catalog";
import { findNoPatterns, type Vote } from "@/lib/engine/no-patterns";
import type { NameEntry, RoundRequest } from "@/lib/types";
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

  // Names with a set era, built from one girl's name so nothing else differs.
  const base = girls.find((n) => n.styleAxes && featuresOf(n).syllables === 2)!;
  let nextId = 9000;
  const withEra = (era: number) => ({ ...base, id: nextId++, styleAxes: { ...base.styleAxes!, era } });
  const vote = (entry: NameEntry, verdict: Vote["verdict"]): Vote => ({ entry, verdict });
  const old = () => withEra(1);
  const mid = () => withEra(3);

  it("finds a trait the parent turns down while keeping names without it", () => {
    const votes = [vote(old(), "no"), vote(old(), "no"), vote(old(), "no"), vote(mid(), "interesting"), vote(mid(), "unsure"), vote(mid(), "no")];
    expect(findNoPatterns(votes)).toEqual([{ trait: "era", value: "old", label: "שם מיושן", count: 3 }]);
  });

  it("learns nothing from a round where every name got a No", () => {
    const votes = [old(), old(), old(), mid(), mid(), mid()].map((e) => vote(e, "no"));
    expect(findNoPatterns(votes)).toEqual([]);
  });

  it("needs two kept names without the trait, three Nos with it, and a clear gap", () => {
    const oneKept = [vote(old(), "no"), vote(old(), "no"), vote(old(), "no"), vote(mid(), "interesting"), vote(mid(), "no")];
    expect(findNoPatterns(oneKept)).toEqual([]);
    const twoNos = [vote(old(), "no"), vote(old(), "no"), vote(mid(), "interesting"), vote(mid(), "unsure")];
    expect(findNoPatterns(twoNos)).toEqual([]);
    // Old names 3 of 4 No (75%), the others 3 of 5 No (60%): too small a gap to be a taste.
    const noGap = [vote(old(), "no"), vote(old(), "no"), vote(old(), "no"), vote(old(), "unsure"), ...[1, 2, 3].map(() => vote(mid(), "no")), vote(mid(), "interesting"), vote(mid(), "unsure")];
    expect(findNoPatterns(noGap)).toEqual([]);
  });

  it("pushes names with the trait down by 1, once", () => {
    // A No moves scores only through patterns, so the run with two old Nos (no pattern) is the baseline.
    const shown = [old(), old(), old(), mid(), mid()];
    const target = withEra(2);
    const pool = [...names, ...shown, target];
    const kept = [{ nameId: shown[3].id, verdict: "interesting" as const }, { nameId: shown[4].id, verdict: "unsure" as const }];
    const req = request({ babySex: "girl", shownIds: shown.map((n) => n.id) });
    const scoreWith = (oldNos: number) =>
      rankCandidates(pool, { ...req, ratings: [...shown.slice(0, oldNos).map((n) => ({ nameId: n.id, verdict: "no" as const })), ...kept] }).find((c) => c.entry.id === target.id)!.score;
    expect(scoreWith(3)).toBeCloseTo(scoreWith(2) - 1);
  });

  it("leaves a No for someone they know (personal) out", () => {
    const shown = [old(), old(), old(), mid(), mid()];
    const target = withEra(2);
    const pool = [...names, ...shown, target];
    const kept = [{ nameId: shown[3].id, verdict: "interesting" as const }, { nameId: shown[4].id, verdict: "unsure" as const }];
    const req = request({ babySex: "girl", shownIds: shown.map((n) => n.id) });
    const nos = (personalFirst: boolean) => shown.slice(0, 3).map((n, i) => ({ nameId: n.id, verdict: "no" as const, ...(personalFirst && i === 0 ? { personal: true } : {}) }));
    const score = (ratings: RoundRequest["ratings"]) => rankCandidates(pool, { ...req, ratings }).find((c) => c.entry.id === target.id)!.score;
    expect(score([...nos(true), ...kept])).toBeCloseTo(score([...nos(false).slice(1), ...kept]));
  });

  it("never counts Hebrew origin, 2 syllables or popularity", () => {
    const hebrewTwoSyllable = girls.filter((n) => n.origin === "hebrew" && featuresOf(n).syllables === 2 && (n.styleAxes?.era ?? 3) === 3);
    const votes = [...hebrewTwoSyllable.slice(0, 5).map((e) => vote(e, "no")), vote(withEra(3), "interesting"), vote(withEra(3), "unsure")];
    expect(findNoPatterns(votes)).toEqual([]);
  });

  describe("foreign names", () => {
    // Like לורן, אנסטסיה, מילנה, ליז: four origins, so no single origin reaches three of four.
    const foreign = (["latin", "greek", "other", "english"] as const).map((origin, i) => ({
      ...base,
      id: 9500 + i,
      origin,
      tags: { ...base.tags, hebrewWord: false },
    }));
    const hebrew = girls.filter((n) => n.origin === "hebrew");
    const nos = (list: NameEntry[]) => list.map((e) => vote(e, "no"));

    it("count as one trait from four No votes, whatever the other votes", () => {
      expect(findNoPatterns(nos(foreign.slice(0, 3))).some((p) => p.trait === "source")).toBe(false);
      const patterns = findNoPatterns(nos([...foreign, ...hebrew.slice(0, 6)]));
      expect(patterns.find((p) => p.trait === "source")).toMatchObject({ value: "foreign", label: "שם לועזי", count: 4 });
    });

    it("stop counting once a foreign name is marked Interesting", () => {
      const votes = [...nos(foreign), vote({ ...foreign[0], id: 9600 }, "interesting")];
      expect(findNoPatterns(votes).some((p) => p.trait === "source")).toBe(false);
    });

    it("are pushed below every Hebrew name after four No votes", () => {
      const pool = [...names, ...foreign, { ...foreign[0], id: 9700, nameHe: "לונה" }];
      const ratings = foreign.map((n) => ({ nameId: n.id, verdict: "no" as const }));
      const ranked = rankCandidates(pool, request({ babySex: "girl", ratings, shownIds: foreign.map((n) => n.id) }));
      const at = (id: number) => ranked.findIndex((c) => c.entry.id === id);
      const lastHebrew = Math.max(...ranked.filter((c) => c.entry.origin === "hebrew").map((c) => at(c.entry.id)));
      expect(at(9700)).toBeGreaterThan(lastHebrew);
    });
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
