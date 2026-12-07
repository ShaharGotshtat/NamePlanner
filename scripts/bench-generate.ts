import { AsyncLocalStorage } from "node:async_hooks";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { Messages } from "@anthropic-ai/sdk/resources/messages";
import { checkerFor, modelCandidatesFor, pickDiverse, rankCandidates, roundSizeFor, type Candidate } from "../src/lib/engine/round";
import { pickWithModel } from "../src/lib/server/ai";
import { generateThenCheck, type GenerateStats } from "../src/lib/server/generate";
import type { NameEntry, ParsedProfile, Rating, RoundRequest, TextRequirement, Verdict } from "../src/lib/types";

/**
 * Compares the current pick (ranked candidates -> Sonnet chooses) with generate-then-check (Sonnet proposes
 * from the preferences alone -> code keeps names in our list that pass the Musts). Same preference sets,
 * same simulated votes, 3 rounds each. Needs ANTHROPIC_API_KEY; uses data/names.json, writes nothing to the DB.
 * npx tsx --env-file=.env.local scripts/bench-generate.ts [runs] [set ids comma-separated]
 */
const runs = Number(process.argv[2] ?? 3);
const only = process.argv[3]?.split(",");
const names: NameEntry[] = JSON.parse(readFileSync("data/names.json", "utf8"));
const PRICE = { input: 2, output: 10 }; // Sonnet USD per Mtok, as in llm.ts

// Token usage per method and round, collected from every API call made inside it.
type Usage = { input: number; output: number; calls: number };
const usageStore = new AsyncLocalStorage<Usage>();
const create = Messages.prototype.create;
Messages.prototype.create = async function (this: Messages, params: Parameters<typeof create>[0], options?: Parameters<typeof create>[1]) {
  const response = (await create.call(this, params, options)) as Awaited<ReturnType<Messages["create"]>> & { usage: { input_tokens: number; output_tokens: number } };
  const u = usageStore.getStore();
  if (u) {
    u.input += response.usage.input_tokens;
    u.output += response.usage.output_tokens;
    u.calls++;
  }
  return response;
} as typeof create;

const req = (label: string, kind: "want" | "avoid", facet: TextRequirement["facet"], values: string[], level: "must" | "want"): TextRequirement => ({
  id: `text-${label}`,
  label,
  kind,
  facet,
  values,
  level,
});
const profile = (summary: string, requirements: TextRequirement[]): ParsedProfile => ({ summary, requirements });

interface Scenario {
  id: string;
  title: string;
  base: Omit<RoundRequest, "ratings" | "shownIds">;
}
const empty = { dueDerived: null, surname: "", family: [], chips: {}, profile: null, namesWeLike: [], declined: [] };
const SCENARIOS: Scenario[] = [
  { id: "plain-girl", title: "Girl, no preferences", base: { ...empty, babySex: "girl" } },
  {
    id: "short-not-biblical",
    title: "Girl, short (want), not biblical (must)",
    base: {
      ...empty,
      babySex: "girl",
      profile: profile("הבנו: שם קצר, בלי שמות תנכיים", [req("שם קצר", "want", "length", ["short"], "want"), req("שמות תנכיים", "avoid", "meaningCategory", ["biblical"], "must")]),
    },
  },
  {
    id: "letters-nature",
    title: "Boy, starts with נ or ס (must), nature (want)",
    base: {
      ...empty,
      babySex: "boy",
      profile: profile("הבנו: שם שמתחיל בנ׳ או בס׳, ועדיף שקשור לטבע", [req("שם שמתחיל בנ או בס", "want", "starting", ["נ", "ס"], "must"), req("משמעות שקשורה לטבע", "want", "meaningCategory", ["nature"], "want")]),
    },
  },
  {
    id: "siblings-surname",
    title: "Boy, siblings נועה + איתי (fit must), surname כהן (flow want)",
    base: {
      ...empty,
      babySex: "boy",
      surname: "כהן",
      family: [
        { name: "נועה", relation: "sibling" },
        { name: "איתי", relation: "sibling" },
      ],
      chips: { fitsSiblings: "must", flowsWithSurname: "want" },
    },
  },
  {
    id: "unknown-very-rare",
    title: "Sex unknown, very rare (want), no unisex",
    base: { ...empty, babySex: "unknown", chips: { noUnisex: "must" }, profile: profile("הבנו: שם נדיר מאוד", [req("שמות נדירים מאוד", "want", "popularity", ["veryRare"], "want")]) },
  },
  {
    id: "not-top20-liked",
    title: "Girl, not top 20 (must), clear Hebrew meaning (want), likes אלה, יערה",
    base: { ...empty, babySex: "girl", chips: { notTop20: "must", clearMeaning: "want" }, namesWeLike: ["אלה", "יערה"] },
  },
  {
    id: "ends-el-traditional",
    title: "Boy, ends with אל (must), traditional (want)",
    base: {
      ...empty,
      babySex: "boy",
      profile: profile("הבנו: שם שמסתיים ב-אל, בסגנון מסורתי", [req("שם שמסתיים באל", "want", "ending", ["אל"], "must"), req("סגנון מסורתי", "want", "style", ["traditional"], "want")]),
    },
  },
];

const VERDICTS: Verdict[] = ["no", "interesting", "unsure", "no", "no", "interesting"];

interface RoundLog {
  round: number;
  ms: number;
  usage: Usage;
  picks: string[];
  /** Picks the model chose (the rest came from the fallback ranking). */
  fromModel: number;
  /** Picks that pass every hard rule, checked again after the fact. */
  compliant: number;
  /** Latest CBS rank of each pick (1 = most common). */
  ranks: number[];
  gen?: GenerateStats;
}

const latestRank = (e: NameEntry) => e.stats.at(-1)?.rank ?? 9999;

async function runMethod(method: "current" | "generate", scenario: Scenario): Promise<RoundLog[]> {
  const ratings: Rating[] = [];
  const shownIds: number[] = [];
  const log: RoundLog[] = [];
  for (let round = 1; round <= 3; round++) {
    const r: RoundRequest = { ...scenario.base, ratings: [...ratings], shownIds: [...shownIds] };
    const ranked = rankCandidates(names, r);
    const size = roundSizeFor(names, r);
    const usage: Usage = { input: 0, output: 0, calls: 0 };
    const started = Date.now();
    let chosen: Candidate[] = [];
    let fromModel = 0;
    let gen: GenerateStats | undefined;
    await usageStore.run(usage, async () => {
      if (method === "current") {
        const reasons = await pickWithModel(ranked.slice(0, modelCandidatesFor(r)), r, names, size);
        chosen = ranked.filter((c) => reasons?.has(c.entry.id)).slice(0, size);
        fromModel = chosen.length;
        for (const c of pickDiverse(ranked, r.babySex, size)) if (chosen.length < size && !chosen.includes(c)) chosen.push(c);
      } else {
        const result = await generateThenCheck(r, names, size, ranked);
        chosen = result.chosen;
        fromModel = result.stats.fromModel;
        gen = result.stats;
      }
    });
    const ms = Date.now() - started;
    const check = checkerFor(names, r);
    const compliant = chosen.filter((c) => "candidate" in check(c.entry.nameHe)).length;
    log.push({ round, ms, usage, picks: chosen.map((c) => c.entry.nameHe), fromModel, compliant, ranks: chosen.map((c) => latestRank(c.entry)), gen });
    chosen.forEach((c, i) => {
      shownIds.push(c.entry.id);
      ratings.push({ nameId: c.entry.id, verdict: VERDICTS[i % VERDICTS.length] });
    });
  }
  return log;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN;
};
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const jaccard = (a: string[], b: string[]) => {
  const A = new Set(a);
  const B = new Set(b);
  const inter = [...A].filter((x) => B.has(x)).length;
  return inter / (A.size + B.size - inter || 1);
};

type Results = Record<string, Record<"current" | "generate", RoundLog[][]>>;
const results: Results = {};
const scenarios = SCENARIOS.filter((s) => !only || only.includes(s.id));

await Promise.all(
  scenarios.map(async (s) => {
    results[s.id] = { current: [], generate: [] };
    for (let run = 1; run <= runs; run++) {
      const [current, generate] = await Promise.all([runMethod("current", s), runMethod("generate", s)]);
      results[s.id].current.push(current);
      results[s.id].generate.push(generate);
      console.error(`${s.id} run ${run} done`);
    }
  }),
);

// Report
const lines: string[] = [`# Generate-then-check vs current pick`, ``, `${runs} runs x 3 rounds per set, ${names.length} names in data/names.json. ${new Date().toISOString()}`, ``];
const row = (cells: (string | number)[]) => `| ${cells.join(" | ")} |`;
const pct = (x: number) => `${Math.round(x * 100)}%`;
const totals = { current: [] as RoundLog[], generate: [] as RoundLog[] };

lines.push(row(["Set", "Method", "Median ms/round", "Tokens in/out per round", "USD per round", "From model", "Hard rules OK", "Round-1 overlap between runs", "Unique names (all rounds)", "Median CBS rank"]));
lines.push(row(Array(10).fill("---")));
for (const s of scenarios) {
  for (const method of ["current", "generate"] as const) {
    const allRuns = results[s.id][method];
    const rounds = allRuns.flat();
    totals[method].push(...rounds);
    const r1 = allRuns.map((r) => r[0].picks);
    const pairs: number[] = [];
    for (let i = 0; i < r1.length; i++) for (let j = i + 1; j < r1.length; j++) pairs.push(jaccard(r1[i], r1[j]));
    const allPicks = rounds.flatMap((r) => r.picks);
    const picks = rounds.reduce((a, r) => a + r.picks.length, 0);
    lines.push(
      row([
        s.id,
        method,
        median(rounds.map((r) => r.ms)),
        `${Math.round(mean(rounds.map((r) => r.usage.input)))}/${Math.round(mean(rounds.map((r) => r.usage.output)))}`,
        mean(rounds.map((r) => (r.usage.input * PRICE.input + r.usage.output * PRICE.output) / 1e6)).toFixed(4),
        pct(rounds.reduce((a, r) => a + r.fromModel, 0) / picks),
        pct(rounds.reduce((a, r) => a + r.compliant, 0) / picks),
        pct(mean(pairs)),
        `${new Set(allPicks).size}/${allPicks.length}`,
        median(rounds.flatMap((r) => r.ranks)),
      ]),
    );
  }
}

lines.push(``, `## Generate-then-check: what happened to the model's proposals`, ``);
lines.push(row(["Set", "Proposed", "Not in list", "Misses a must", "Wrong sex", "Already shown/blocked", "Duplicate", "Rounds needing a retry", "Rounds needing fallback"]));
lines.push(row(Array(9).fill("---")));
for (const s of scenarios) {
  const rounds = results[s.id].generate.flat();
  const g = rounds.map((r) => r.gen!);
  const sum = (f: (x: GenerateStats) => number) => g.reduce((a, x) => a + f(x), 0);
  const proposed = sum((x) => x.proposed);
  const share = (n: number) => `${n} (${pct(n / (proposed || 1))})`;
  lines.push(
    row([
      s.id,
      proposed,
      share(sum((x) => x.rejected["not in list"])),
      share(sum((x) => x.rejected["misses a must"])),
      share(sum((x) => x.rejected["wrong sex"])),
      share(sum((x) => x.rejected["already shown or blocked"])),
      share(sum((x) => x.rejected.duplicate)),
      `${g.filter((x) => x.calls > 1).length}/${g.length}`,
      `${g.filter((x) => x.fromFallback > 0).length}/${g.length}`,
    ]),
  );
}

lines.push(``, `## Totals`, ``);
for (const method of ["current", "generate"] as const) {
  const rounds = totals[method];
  lines.push(
    `- ${method}: median ${median(rounds.map((r) => r.ms))}ms/round (p90 ${[...rounds.map((r) => r.ms)].sort((a, b) => a - b)[Math.floor(rounds.length * 0.9)]}ms), ` +
      `$${mean(rounds.map((r) => (r.usage.input * PRICE.input + r.usage.output * PRICE.output) / 1e6)).toFixed(4)}/round, ` +
      `${mean(rounds.map((r) => r.usage.calls)).toFixed(2)} calls/round`,
  );
}

lines.push(``, `## Examples`, ``);
for (const s of scenarios) {
  lines.push(`### ${s.title}`);
  for (const method of ["current", "generate"] as const) {
    results[s.id][method].forEach((runLog, i) => lines.push(`- ${method} run ${i + 1}: ${runLog.map((r) => r.picks.join(" ")).join(" | ")}`));
  }
  const g = results[s.id].generate.flat().map((r) => r.gen!);
  const notInList = [...new Set(g.flatMap((x) => x.notInList))];
  const misses = [...new Set(g.flatMap((x) => x.mustMisses))];
  if (notInList.length) lines.push(`- not in list: ${notInList.join(", ")}`);
  if (misses.length) lines.push(`- missed a must: ${misses.slice(0, 15).join("; ")}`);
  lines.push(``);
}

mkdirSync("bench-results", { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
writeFileSync(`bench-results/generate-${stamp}.json`, JSON.stringify(results, null, 1));
writeFileSync(`bench-results/generate-${stamp}.md`, lines.join("\n"));
console.log(lines.join("\n"));
console.error(`Saved bench-results/generate-${stamp}.md`);
