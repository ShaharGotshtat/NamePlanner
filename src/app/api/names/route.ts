import { HttpError, handler } from "@/lib/server/http";
import { getNames } from "@/lib/server/names";
import { searchNames } from "@/lib/names/search";

const MAX_QUERY = 40;

/** Name search for the search box: names that start with ?q=, with or without niqqud. */
export const GET = handler(async (request) => {
  const q = new URL(request.url).searchParams.get("q") ?? "";
  if (q.length > MAX_QUERY) throw new HttpError(400, "Query too long");
  return { body: { matches: searchNames(await getNames(), q) } };
});
