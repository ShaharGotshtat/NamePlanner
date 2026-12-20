import { beforeEach, describe, expect, it, vi } from "vitest";

const sendOwnerEmail = vi.fn<(subject: string, body: string) => Promise<void>>(async () => {});
vi.mock("@/lib/server/email", () => ({ sendOwnerEmail }));

const { budgetLeft, budgetMonth, monthSpend, recordSpend } = await import("@/lib/server/spend");
const { memoryStore } = await import("@/lib/server/store/memory");

const holder = globalThis as { nameplannerStore?: unknown };

describe("monthly model budgets", () => {
  beforeEach(() => {
    holder.nameplannerStore = memoryStore();
    sendOwnerEmail.mockClear();
    delete process.env.SONNET_MONTHLY_BUDGET_USD;
    delete process.env.HAIKU_MONTHLY_BUDGET_USD;
  });

  it("defaults to $50 for Sonnet and $3 for Haiku", async () => {
    expect((await monthSpend()).map((m) => [m.model, m.budget])).toEqual([
      ["sonnet", 50],
      ["haiku", 3],
    ]);
  });

  it("closes only the model whose budget is spent", async () => {
    await recordSpend("haiku", 3);
    expect(await budgetLeft("haiku")).toBe(false);
    expect(await budgetLeft("sonnet")).toBe(true);
  });

  it("emails once at 90% and once when the budget is spent", async () => {
    await recordSpend("sonnet", 44);
    expect(sendOwnerEmail).not.toHaveBeenCalled();
    await recordSpend("sonnet", 1);
    await recordSpend("sonnet", 1);
    expect(sendOwnerEmail).toHaveBeenCalledTimes(1);
    expect(sendOwnerEmail.mock.calls[0][0]).toContain("90%");
    await recordSpend("sonnet", 4);
    await recordSpend("sonnet", 1);
    expect(sendOwnerEmail).toHaveBeenCalledTimes(2);
    expect(sendOwnerEmail.mock.calls[1][0]).toContain("נגמר");
  });

  it("sends only the spent email when one call passes both levels", async () => {
    await recordSpend("haiku", 3.5);
    expect(sendOwnerEmail).toHaveBeenCalledTimes(1);
    expect(sendOwnerEmail.mock.calls[0][0]).toContain("נגמר");
  });

  it("reads the budget from the env var", async () => {
    process.env.SONNET_MONTHLY_BUDGET_USD = "10";
    await recordSpend("sonnet", 10);
    expect(await budgetLeft("sonnet")).toBe(false);
  });

  it("starts a new month on the 1st, Israel time", () => {
    expect(budgetMonth(new Date("2026-12-31T22:30:00Z"))).toBe("2027-01");
    expect(budgetMonth(new Date("2026-12-31T21:30:00Z"))).toBe("2026-12");
  });
});
