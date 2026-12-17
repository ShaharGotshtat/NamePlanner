import { chooseOurPick, longReason, toSuggestion } from "@/lib/engine/round";
import { ourPickReason } from "@/lib/server/ai";
import { handler, readBody, readSession } from "@/lib/server/http";
import { getGameNames, getNames } from "@/lib/server/names";
import { roundRequestSchema } from "@/lib/server/schemas";
import { canCallModel, verifiedProfile } from "@/lib/server/token";

export const POST = handler(async (request) => {
  const session = readSession(request);
  const body = await readBody(request, roundRequestSchema);
  const req = { ...body, profile: verifiedProfile(body.profile) };
  const pick = chooseOurPick(await getGameNames(), req, await getNames());
  if (!pick) return { body: { suggestion: null }, session };

  let reason: string | null = null;
  if (canCallModel(session)) {
    session.calls++;
    reason = await ourPickReason(pick, req.babySex);
  }
  return { body: { suggestion: toSuggestion(pick, reason ?? longReason(pick)) }, session };
});
