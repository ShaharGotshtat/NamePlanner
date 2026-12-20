import { cleanReason } from "@/lib/analytics/clean-reason";
import { eventRequestSchema, type EventRequest } from "@/lib/analytics/events";
import { getNames } from "@/lib/server/names";
import { normalizeHebrew } from "@/lib/names/features";
import type { NameEntry } from "@/lib/types";
import { handler, readBody } from "@/lib/server/http";
import { log } from "@/lib/server/request-id";
import { getStore } from "@/lib/server/store";

/**
 * Records one anonymous usage event. No session is needed, so a page closing mid-flow can still send it.
 * A storage failure is only logged: analytics must not turn into error reports.
 */
/**
 * Names that are also everyday words (טוב, דור, גיל, שלי) or 2 letters long (לי) are left in the text: taking them
 * out would break most reasons. The cost: a person named like a word (טל, עדי) stays in the text.
 */
const isOnlyAName = (n: NameEntry) => !n.tags.hebrewWord && normalizeHebrew(n.nameHe).length >= 3;

/** A typed reason on a No is saved without any name from the catalog except the rejected one (see clean-reason). */
async function cleaned(request: EventRequest): Promise<EventRequest> {
  const { event } = request;
  if (event.name !== "no_vote" || event.props.reasonKind !== "typed" || !event.props.reason) return request;
  const names = await getNames();
  const rejected = names.find((n) => n.id === event.props.nameId);
  const keep = [event.props.nameHe, ...(rejected ? [rejected.nameHe, ...(rejected.variants ?? [])] : [])];
  const redact = names.filter(isOnlyAName).flatMap((n) => [n.nameHe, ...(n.variants ?? [])]);
  const reason = cleanReason(event.props.reason, redact, keep) || null;
  return { ...request, event: { ...event, props: { ...event.props, reason } } };
}

export const POST = handler(async (request) => {
  const event = await cleaned(await readBody(request, eventRequestSchema));
  await getStore()
    .addEvent(event)
    .catch((error) => log.error("Recording an event failed", error));
  return { body: { ok: true } };
});
