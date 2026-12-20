import { handler } from "@/lib/server/http";
import { newSession } from "@/lib/server/token";

/** A new session. The app never closes: once a model budget is spent, searches go on with the ranking rules. */
export const POST = handler(async () => ({
  body: {},
  session: newSession(),
}));
