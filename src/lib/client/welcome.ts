import type { BabySex } from "@/lib/types";

/** The start button needs only the baby's sex. No budget closes it: once a model budget is spent, rounds use the ranking rules. */
export const canStart = (babySex: BabySex | null): boolean => babySex !== null;
