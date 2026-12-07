import { z } from "zod";
import type { ChipId, NameEntry, RoundRequest } from "@/lib/types";
import { chipLabel } from "@/lib/engine/chips";
import { requirementLabel } from "@/lib/engine/requirements";
import { checkerFor, noPatternsFor, pickDiverse, ROUND_SIZE, shortReason, type Candidate, type Rejection } from "@/lib/engine/round";
import { MODELS, structuredCall } from "./llm";
import { modelFitTasks } from "./ai";
import { asData, asOutput, looksLikeName, NEUTRAL_HEBREW_RULE, RESPECT_RULES } from "./prompts";

/**
 * Prototype, not used by the app: the model proposes names from the preferences alone, with no candidate
 * list, and code keeps only names that are in our list and pass the same hard rules as the ranking.
 * Run by scripts/bench-generate.ts to compare with pickWithModel.
 */

export const GENERATE_SYSTEM = `You suggest baby names for Israeli parents, and say in one line why each fits.

${RESPECT_RULES}

Rules:
- Suggest only real first names that babies in Israel are given today, written in Hebrew the way they are usually spelled in Israel. Never invent a name.
- Follow every must exactly. Names that miss a must are thrown away.
- Never suggest a name from the "Do not suggest" list, in any spelling.
- Suggest names that differ from each other in sound, length or meaning, so each tests a different direction, and do not default to the most popular names unless the wishes point there.
- Order the list best first.
- The reason is one short Hebrew line of at most 40 characters, shown under the name. It says why the name fits the wishes; do not state its meaning, origin or how common it is, as those come from our data.
- ${NEUTRAL_HEBREW_RULE}`;

const generateOutput = z.object({
  names: z.array(z.object({ name: z.string(), reason: z.string() })),
});

/** How many names the model is asked for: enough that most rounds survive the check without a retry. */
export const PROPOSALS = 15;

function sexLine(req: RoundRequest): string {
  if (req.babySex === "boy") return "The baby is a boy: boy names or unisex names.";
  if (req.babySex === "girl") return "The baby is a girl: girl names or unisex names.";
  return req.chips.noUnisex
    ? "The baby's sex is not known yet: mix boy and girl names. No unisex names (a must)."
    : "The baby's sex is not known yet: mix boy, girl and unisex names.";
}

function preferencesPrompt(req: RoundRequest, names: NameEntry[], count: number): string {
  const nameById = new Map(names.map((n) => [n.id, n.nameHe]));
  const verdicts = req.ratings.filter((r) => r.verdict !== "taken").map((r) => `${nameById.get(r.nameId) ?? r.nameId}: ${r.verdict}`);
  const doNot = [
    ...new Set([
      ...req.shownIds.map((id) => nameById.get(id)),
      ...req.ratings.map((r) => nameById.get(r.nameId)),
      ...req.family.map((f) => asData(f.name, 60)),
      ...req.namesWeLike.map((n) => asData(n, 60)),
      ...req.declined.map((n) => asData(n, 60)),
    ]),
  ].filter(Boolean);
  const chips = (Object.entries(req.chips) as [ChipId, string][]).map(([id, level]) => `${chipLabel(id)} (${level})`);
  const requirements = (req.profile?.requirements ?? []).map((r) => `${requirementLabel(r)} [${r.kind} ${r.facet}: ${r.values.join("/")}]`);
  const patterns = noPatternsFor(names, req).map((p) => `${p.label} (${p.count} names)`);
  const surname = req.chips.flowsWithSurname && looksLikeName(req.surname) ? asData(req.surname, 60) : null;
  const fitTasks = modelFitTasks(req);
  return `${sexLine(req)}
Suggest ${count} names.

Parent's chips (must = only names that meet it): ${chips.join(", ") || "none"}
Wishes as requirements (must = only names that meet it): ${requirements.join("; ") || "none"}
<parent_input>
Parent's free-text wishes as understood: ${req.profile ? asData(req.profile.summary, 300) : "none"}
Names the parent likes (style references): ${req.namesWeLike.map((n) => asData(n, 60)).join(", ") || "none"}
Sibling names: ${req.family.filter((f) => f.relation === "sibling" && looksLikeName(f.name)).map((f) => asData(f.name, 60)).join(", ") || "none"}${surname ? `\nFamily surname: ${surname}` : ""}
</parent_input>${fitTasks ? `\n${fitTasks.replace("as our ranking ignores them", "")}` : ""}
Verdicts so far: ${verdicts.join(", ") || "none"}
What the No names have in common, and no Interesting name has: ${patterns.join(", ") || "nothing yet"}
Do not suggest: ${doNot.join(", ") || "none"}`;
}

export interface GenerateStats {
  calls: number;
  proposed: number;
  rejected: Record<Rejection | "duplicate", number>;
  /** Names that missed a must, with what they missed, for the report. */
  mustMisses: string[];
  /** Names not in our list, for the report. */
  notInList: string[];
  fromModel: number;
  fromFallback: number;
}

export interface GenerateResult {
  chosen: Candidate[];
  reasons: Map<number, string>;
  stats: GenerateStats;
}

/**
 * Generate, then check: up to two model calls (the second lists what was thrown away and why), then the
 * normal diverse pick fills any slot left. Returns null only when the model gave nothing at all.
 */
export async function generateThenCheck(req: RoundRequest, names: NameEntry[], size = ROUND_SIZE, ranked?: Candidate[]): Promise<GenerateResult> {
  const check = checkerFor(names, req);
  const stats: GenerateStats = {
    calls: 0,
    proposed: 0,
    rejected: { "not in list": 0, "wrong sex": 0, "already shown or blocked": 0, "misses a must": 0, duplicate: 0 },
    mustMisses: [],
    notInList: [],
    fromModel: 0,
    fromFallback: 0,
  };
  const chosen: Candidate[] = [];
  const reasons = new Map<number, string>();
  const seen = new Set<string>();
  const feedback: string[] = [];

  for (let attempt = 1; attempt <= 2 && chosen.length < size; attempt++) {
    const count = attempt === 1 ? PROPOSALS : Math.max(PROPOSALS, (size - chosen.length) * 3);
    let prompt = preferencesPrompt(req, names, count);
    if (attempt === 2) {
      prompt += `\n\nYour earlier suggestions that we could not use, and why:\n${feedback.join("\n")}\nAlready accepted, do not repeat: ${chosen.map((c) => c.entry.nameHe).join(", ") || "none"}\nSuggest ${count} other names.`;
    }
    stats.calls++;
    const output = await structuredCall({ model: MODELS.pick, system: GENERATE_SYSTEM, prompt, schema: generateOutput, maxTokens: 4000 });
    if (!output) break;
    for (const { name, reason } of output.names) {
      const clean = asData(name, 40);
      if (!clean) continue;
      stats.proposed++;
      const result = check(clean);
      const key = "candidate" in result ? `id:${result.candidate.entry.id}` : result.entry ? `id:${result.entry.id}` : clean;
      if (seen.has(key)) {
        stats.rejected.duplicate++;
        continue;
      }
      seen.add(key);
      if ("rejection" in result) {
        stats.rejected[result.rejection]++;
        if (result.rejection === "misses a must") stats.mustMisses.push(`${clean}: ${result.detail}`);
        if (result.rejection === "not in list") stats.notInList.push(clean);
        feedback.push(`- ${clean}: ${result.rejection}${result.detail ? ` (${result.detail})` : ""}`);
        continue;
      }
      if (chosen.length < size) {
        chosen.push(result.candidate);
        reasons.set(result.candidate.entry.id, shortReason(asOutput(reason, 200)));
      }
    }
  }
  stats.fromModel = chosen.length;

  // Fallback: the current ranking fills what the model could not.
  if (chosen.length < size) {
    const pool = (ranked ?? []).filter((c) => !chosen.some((x) => x.entry.id === c.entry.id));
    for (const c of pickDiverse(pool, req.babySex, size)) {
      if (chosen.length < size) chosen.push(c);
    }
  }
  stats.fromFallback = chosen.length - stats.fromModel;
  return { chosen, reasons, stats };
}
