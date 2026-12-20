import { APP_NAME_EN } from "@/lib/constants";
import { sendOwnerEmail } from "./email";
import { log } from "./request-id";
import { getStore } from "./store";

/** Each model family has its own monthly budget (Shahar, 2026-12-20). */
export type BudgetModel = "sonnet" | "haiku";

export const BUDGET_MODELS: BudgetModel[] = ["sonnet", "haiku"];

const DEFAULT_MONTHLY_BUDGET_USD: Record<BudgetModel, number> = { sonnet: 50, haiku: 3 };
const ENV_KEY: Record<BudgetModel, string> = { sonnet: "SONNET_MONTHLY_BUDGET_USD", haiku: "HAIKU_MONTHLY_BUDGET_USD" };
/** Owner emails at 90% of a budget and when it is spent (Shahar, 2026-12-20). */
const ALERT_LEVELS = [100, 90];

const israelDate = (now: Date) => now.toLocaleDateString("en-CA", { timeZone: "Asia/Jerusalem" });

/** The dashboard's spend day, Israel time. */
export const budgetDay = (now = new Date()) => israelDate(now);

/** The budget month (YYYY-MM) resets on the 1st, Israel time. */
export const budgetMonth = (now = new Date()) => israelDate(now).slice(0, 7);

/** A value in app_settings wins over the env var, so the budget can change without a deploy. */
export async function monthlyBudget(model: BudgetModel): Promise<number> {
  const stored = await getStore().getSetting(`${model}_monthly_budget_usd`);
  const value = Number(stored ?? process.env[ENV_KEY[model]] ?? DEFAULT_MONTHLY_BUDGET_USD[model]);
  return Number.isFinite(value) ? value : DEFAULT_MONTHLY_BUDGET_USD[model];
}

export async function budgetLeft(model: BudgetModel): Promise<boolean> {
  const [spent, budget] = await Promise.all([getStore().getModelSpend(budgetMonth(), model), monthlyBudget(model)]);
  return spent < budget;
}

export async function recordSpend(model: BudgetModel, usd: number): Promise<void> {
  const store = getStore();
  const month = budgetMonth();
  const [total, budget] = await Promise.all([store.addModelSpend(month, model, usd), monthlyBudget(model), store.addSpend(budgetDay(), usd)]);
  // Highest level first: a call that jumps past both sends only the "spent" email.
  const level = ALERT_LEVELS.find((l) => total >= (budget * l) / 100);
  if (level && (await store.claimModelSpendAlert(month, model, level))) {
    const fallback = model === "sonnet" ? "הסבבים נבחרים רק לפי הדירוג, בלי הסברים מהמודל" : "טקסט חופשי והערות על שמות לא נקראים";
    const [subject, body] =
      level === 100
        ? [`${APP_NAME_EN}: תקציב ${model} החודשי נגמר`, `נוצלו ${total.toFixed(2)}$ מתוך ${budget}$ של ${model} החודש (${month}). עד ה-1 בחודש ${fallback}.`]
        : [`${APP_NAME_EN}: 90% מתקציב ${model} החודשי נוצל`, `נוצלו ${total.toFixed(2)}$ מתוך ${budget}$ של ${model} החודש (${month}). כשהתקציב ייגמר, ${fallback} עד ה-1 בחודש.`];
    await sendOwnerEmail(subject, body).catch((error) => log.error("Budget alert failed", error));
  }
}

/** This month's spend and budget per model, for the dashboard. */
export async function monthSpend(): Promise<{ model: BudgetModel; spent: number; budget: number }[]> {
  const month = budgetMonth();
  return Promise.all(
    BUDGET_MODELS.map(async (model) => {
      const [spent, budget] = await Promise.all([getStore().getModelSpend(month, model), monthlyBudget(model)]);
      return { model, spent, budget };
    }),
  );
}
