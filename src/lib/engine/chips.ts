import type { ChipId } from "@/lib/types";

export interface ChipDefinition {
  id: ChipId;
  label: string;
  /** An opt-out: always a hard rule, so it has no Want/Must level and adds no line to the card. */
  filter?: boolean;
  /**
   * Judged by the round model, not by code: the chip, the sibling names and the surname go to the model,
   * which picks names that fit. It does not filter, score or add a line to the card.
   */
  byModel?: boolean;
}

export const CHIPS: ChipDefinition[] = [
  { id: "englishFriendly", label: "קל באנגלית" },
  { id: "oneSpelling", label: "כתיב אחד ברור" },
  { id: "clearMeaning", label: "משמעות עברית ברורה" },
  { id: "notTop20", label: "לא בטופ 20 בשנתיים האחרונות" },
  { id: "fitsSiblings", label: "מתאים לשמות האחים והאחיות", byModel: true },
  { id: "flowsWithSurname", label: "זורם עם שם המשפחה", byModel: true },
  { id: "dueDateLink", label: "קשור לחג, לעונה או למזל" },
  { id: "midLength", label: "לא קצר או ארוך מדיי" },
  { id: "noUnisex", label: "ללא שמות יוניסקס", filter: true },
];

export const chipLabel = (id: ChipId) => CHIPS.find((c) => c.id === id)?.label ?? id;

export const isFilterChip = (id: ChipId) => !!CHIPS.find((c) => c.id === id)?.filter;

export const isModelChip = (id: ChipId) => !!CHIPS.find((c) => c.id === id)?.byModel;

export const CHIP_IDS = CHIPS.map((c) => c.id) as [ChipId, ...ChipId[]];
