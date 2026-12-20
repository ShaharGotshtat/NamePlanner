import { describe, expect, it } from "vitest";
import { initialState, restartPatch } from "@/lib/client/state";
import { canStart } from "@/lib/client/welcome";

describe("canStart", () => {
  it("is enabled for a restored sex", () => {
    const restored = { ...initialState, babySex: "girl" as const, dueDate: "2027-03-15", step: "summary" as const };
    const s = { ...restored, ...restartPatch(restored) };
    expect(s.babySex).toBe("girl");
    expect(canStart(s.babySex)).toBe(true);
  });

  it("is disabled until a sex is chosen", () => {
    expect(canStart(null)).toBe(false);
    expect(canStart("unknown")).toBe(true);
  });
});
