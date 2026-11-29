"use client";

import { useEffect, useRef, useState } from "react";
import { trackEvent } from "@/lib/client/analytics";
import { fetchOurPick } from "@/lib/client/api";
import { displayMeaning } from "@/lib/names/catalog";
import { roundRequest, shownSuggestions, unseenNames, useApp } from "@/lib/client/state";
import type { Suggestion } from "@/lib/types";
import { ThinkingMascotSays } from "../Mascot";
import { TagInput } from "../TagInput";
import { Button, Card, ScreenTitle } from "../ui";
import { ExportList } from "./ExportList";
import { NameDetails } from "./NameDetails";

export function Summary() {
  const { state, update } = useApp();
  const shown = shownSuggestions(state);
  const verdictOf = (s: Suggestion) => state.ratings[s.name.id]?.verdict;

  const interesting = shown.filter((s) => verdictOf(s) === "interesting");
  const unsure = shown.filter((s) => verdictOf(s) === "unsure");
  // "Not sure" names are real candidates too: they sit on the same list and can be the first choice.
  const candidates = [...interesting, ...unsure];
  const favorite = candidates.find((s) => s.name.id === state.favoriteId) ?? (interesting.length === 1 ? interesting[0] : null);
  const unseen = unseenNames(state);

  const goAgain = () => {
    trackEvent({ name: "go_again", props: { pass: state.pass } });
    update((s) => ({ pass: s.pass + 1, step: "preferences", favoriteId: null }));
  };

  return (
    <div>
      {candidates.length > 0 ? (
        <>
          <ScreenTitle mood={favorite ? "cheer" : interesting.length ? "happy" : "idea"} subtitle="איזה הכי? אפשר לשנות בכל רגע.">
            {summaryTitle(interesting.length, unsure.length)}
          </ScreenTitle>
          <FavoritePicker
            liked={interesting}
            maybe={unsure}
            favorite={favorite}
            surname={state.surname.trim()}
            onPick={(id) => update({ favoriteId: id })}
          />
          <div className="mt-4 space-y-1.5 text-sm">
            <UnseenNames unseen={unseen} />
          </div>
          <ExportList liked={interesting} maybe={unsure} favorite={favorite} />
          <button className="mx-auto mt-2 block min-h-11 text-sm underline" onClick={goAgain}>
            עוד סבב של שמות חדשים
          </button>
        </>
      ) : (
        <>
          <NoMatch unseen={unseen} />
          <Button variant="secondary" className="mt-8 w-full" onClick={goAgain}>
            עוד סבב של שמות חדשים
          </Button>
        </>
      )}
    </div>
  );
}

const countNames = (n: number) => (n === 1 ? "שם אחד" : `${n} שמות`);

/** Liked names lead; "Not sure" names are counted as names still in the running, not as a miss. */
export function summaryTitle(liked: number, maybe: number): string {
  if (liked && maybe) return `${countNames(liked)} שאהבתם, ועוד ${maybe === 1 ? "אחד" : maybe} לשקול`;
  if (liked) return liked === 1 ? "שם אחד שאהבתם" : `${liked} שמות שאהבתם`;
  return maybe === 1 ? "יש שם אחד לשקול" : `יש ${maybe} שמות לשקול`;
}

/** The favourite is a choice on the list itself, so it can be changed at any time. */
function FavoritePicker({
  liked,
  maybe,
  favorite,
  surname,
  onPick,
}: {
  liked: Suggestion[];
  maybe: Suggestion[];
  favorite: Suggestion | null;
  surname: string;
  onPick: (id: number) => void;
}) {
  const option = (s: Suggestion, isMaybe: boolean) => (
    <FavoriteOption key={s.name.id} suggestion={s} isMaybe={isMaybe} on={s === favorite} surname={surname} onPick={() => onPick(s.name.id)} />
  );
  return (
    <fieldset className="space-y-2">
      <legend className="sr-only">הבחירה הראשונה</legend>
      {liked.map((s) => option(s, false))}
      {maybe.length > 0 && liked.length > 0 && <p className="pt-3 text-sm font-medium text-lavender-dark">עוד שמות לשקול</p>}
      {maybe.map((s) => option(s, true))}
    </fieldset>
  );
}

/** One name on the summary list. The "i" button opens the same details as the round card, without changing the choice. */
function FavoriteOption({
  suggestion: s,
  isMaybe,
  on,
  surname,
  onPick,
}: {
  suggestion: Suggestion;
  isMaybe: boolean;
  on: boolean;
  surname: string;
  onPick: () => void;
}) {
  const [infoOpen, setInfoOpen] = useState(false);
  return (
    <div className={`rounded-2xl border-2 bg-white ${on ? "border-rose-dark" : "border-line hover:border-rose"}`}>
      <div className="flex items-center gap-1 pe-2">
        <label className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2.5 ps-4">
          <input type="radio" name="favorite" checked={on} onChange={onPick} className="size-5 shrink-0 accent-rose-dark" />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="font-display text-2xl leading-tight font-semibold">{s.name.niqqud}</span>
            {displayMeaning(s.name) && <span className="text-sm text-ink-soft">{displayMeaning(s.name)}</span>}
            {on && surname && <span className="text-sm font-medium text-rose-deep">{`${s.name.niqqud} ${surname}`}</span>}
          </span>
          {on ? (
            <span className="shrink-0 rounded-full bg-rose-dark px-2.5 py-1 text-xs font-medium text-white">הבחירה הראשונה</span>
          ) : (
            isMaybe && <span className="shrink-0 rounded-full bg-lavender-dark/10 px-2.5 py-1 text-xs font-medium text-lavender-dark">אולי</span>
          )}
        </label>
        <button
          type="button"
          aria-expanded={infoOpen}
          aria-label={`מידע על ${s.name.nameHe}`}
          onClick={() => setInfoOpen(!infoOpen)}
          className="flex size-11 shrink-0 items-center justify-center"
        >
          <span
            aria-hidden
            className={`flex size-7 items-center justify-center rounded-full border-2 font-serif text-sm font-bold italic ${infoOpen ? "border-lavender-dark bg-lavender-dark text-white" : "border-lavender-dark text-lavender-dark"}`}
          >
            i
          </span>
        </button>
      </div>
      {infoOpen && (
        <div className="px-3 pb-3">
          {s.reason && s.reason !== displayMeaning(s.name) && <p className="mb-2 px-1 text-sm">{s.reason}</p>}
          <NameDetails suggestion={s} />
        </div>
      )}
    </div>
  );
}

/** Names of a round left early from "לסיכום". Showing them reopens the round where it stopped. */
function UnseenNames({ unseen }: { unseen: ReturnType<typeof unseenNames> }) {
  const { update } = useApp();
  if (!unseen) return null;
  const count = unseen.names.length === 1 ? "שם אחד" : `${unseen.names.length} שמות`;
  return (
    <p>
      <b className="font-semibold">עוד לא ראיתם:</b> {count} מסבב {unseen.round} ·{" "}
      <button className="min-h-9 text-lavender-dark underline" onClick={() => update({ step: "rounds" })}>
        להציג
      </button>
    </p>
  );
}

function NoMatch({ unseen }: { unseen: ReturnType<typeof unseenNames> }) {
  const { state, update } = useApp();
  const [loading, setLoading] = useState(false);
  const requested = useRef(false);
  const pick = state.ourPick?.pass === state.pass ? state.ourPick : null;

  useEffect(() => {
    if (pick || requested.current) return;
    requested.current = true;
    setLoading(true);
    fetchOurPick(roundRequest(state), state.token)
      .then(({ suggestion, token }) => update({ token, ourPick: { pass: state.pass, suggestion, dismissed: false } }))
      .catch(() => update({ ourPick: { pass: state.pass, suggestion: null, dismissed: false } }))
      .finally(() => setLoading(false));
  }, [pick, state, update]);

  const markInteresting = (s: Suggestion) => {
    trackEvent({ name: "our_pick", props: { action: "accepted" } });
    update((st) => ({ ratings: { ...st.ratings, [s.name.id]: { nameId: s.name.id, verdict: "interesting" } }, favoriteId: s.name.id }));
  };

  return (
    <>
      <ScreenTitle mood="hopeful">עוד לא מצאנו את השם המושלם, אפשר להמשיך לחפש!</ScreenTitle>
      <div className="space-y-1.5 text-sm">
        <UnseenNames unseen={unseen} />
      </div>

      <div className="mt-6">
        <p className="mb-2 font-medium">שמות אהובים, גם אם הם תפוסים</p>
        <TagInput
          label="שם אהוב"
          values={state.namesWeLike}
          onChange={(namesWeLike) => update({ namesWeLike })}
          placeholder="למשל: שם של ילד של חברים"
        />
        <p className="mt-1 text-xs text-ink-soft">בסבב הבא נחפש שמות בסגנון שלהם.</p>
      </div>

      {loading && <ThinkingMascotSays className="mt-6">עוד רגע נבחר שם...</ThinkingMascotSays>}
      {pick?.suggestion && !pick.dismissed && (
        <Card className="mt-6">
          <p className="text-xs font-medium text-lavender-dark">
            {state.ratings[pick.suggestion.name.id]?.verdict === "unsure" ? "הבחירה שלנו, מתוך השמות שסימנתם \"אולי\"" : "הבחירה שלנו, מתוך השמות שעוד לא סימנתם"}
          </p>
          <h2 className="mt-1 font-display text-3xl font-semibold">{pick.suggestion.name.niqqud}</h2>
          <p className="mt-2 text-sm">{pick.suggestion.reason}</p>
          <div className="mt-4 flex gap-2">
            <Button onClick={() => markInteresting(pick.suggestion!)}>מעניין</Button>
            <Button variant="secondary" onClick={() => {
              trackEvent({ name: "our_pick", props: { action: "dismissed" } });
              update({ ourPick: { ...pick, dismissed: true } });
            }}>
              לא תודה
            </Button>
          </div>
        </Card>
      )}
    </>
  );
}
