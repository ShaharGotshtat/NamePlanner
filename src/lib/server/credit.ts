import { log } from "./request-id";
import { getStore } from "./store";

/**
 * When the Anthropic account runs out of credit, every model call fails with a 400 that names the credit
 * balance (it happened on 2026-11-29). The first such failure is stored so /admin can say the models are off,
 * and the first successful call after it clears it.
 */
const KEY = "anthropic_credit_out_since";

export const isCreditError = (message: string) => /credit balance/i.test(message);

// Per server instance: a success clears the stored flag once, not on every call.
let clearedHere = false;

export async function markCreditOut(now = new Date()): Promise<void> {
  clearedHere = false;
  await getStore()
    .setSettingIfMissing(KEY, now.toISOString())
    .catch((error) => log.error("Recording the credit failure failed", error));
}

export async function markCreditOk(): Promise<void> {
  if (clearedHere) return;
  clearedHere = true;
  await getStore()
    .clearSetting(KEY)
    .catch((error) => log.error("Clearing the credit failure failed", error));
}

/** When the credit ran out, or null while calls go through. */
export async function creditOutSince(): Promise<Date | null> {
  const value = await getStore().getSetting(KEY);
  return value ? new Date(value) : null;
}
