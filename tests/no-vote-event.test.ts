import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/events/route";
import { getStore } from "@/lib/server/store";
import { byName } from "./fixtures";

const DAY = "00000000-0000-4000-8000-0000000000da";
const RUN = "00000000-0000-4000-8000-0000000000ab";

const send = (props: Record<string, unknown>) =>
  POST(new Request("http://localhost/api/events", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ daily: DAY, run: RUN, event: { name: "no_vote", props } }) }));

describe("the events endpoint", () => {
  it("saves a typed No reason without other names from the catalog, keeping the rejected one", async () => {
    const rejected = byName("מאיה");
    const res = await send({ pass: 1, round: 1, nameId: rejected.id, nameHe: "מאיה", reasonKind: "typed", reason: "מאיה דומה מדי לאסתר שלנו, 0541234567" });
    expect(res.status).toBe(200);
    const saved = (await getStore().listEvents(null)).filter((e) => e.name === "no_vote").at(-1)!;
    expect(saved.props.reason).toBe("מאיה דומה מדי [שם] שלנו, [מספר]");
    expect(saved.props.nameHe).toBe("מאיה");
  });

  it("leaves a one-tap reason as it is", async () => {
    await send({ pass: 1, round: 1, nameId: byName("אסתר").id, nameHe: "אסתר", reasonKind: "chip", reason: "מיושן מדי" });
    const saved = (await getStore().listEvents(null)).filter((e) => e.name === "no_vote").at(-1)!;
    expect(saved.props.reason).toBe("מיושן מדי");
  });
});
