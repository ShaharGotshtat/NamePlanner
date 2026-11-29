"use client";

import { useEffect, useRef, useState } from "react";
import { trackEvent } from "@/lib/client/analytics";
import { fetchOurPick } from "@/lib/client/api";
import { displayMeaning } from "@/lib/names/catalog";
import { roundRequest, summarySuggestions, unseenNames, useApp } from "@/lib/client/state";
import type { Suggestion } from "@/lib/types";
import { MascotSays, ThinkingMascotSays } from "../Mascot";
import { TagInput } from "../TagInput";
import { Button, ScreenTitle } from "../ui";
import { ExportList } from "./ExportList";
import { HEART_PATH, InfoIcon, NameSheet } from "./NameDetails";

export function Summary() {
  const { state, update } = useApp();
  // A pick liked on this search's no-match screen stays there; it joins the summary of the next searches.
  const pickNow = state.ourPick?.pass === state.pass ? state.ourPick.suggestion : null;
  const shown = summarySuggestions(state).filter((x) => x.name.id !== pickNow?.name.id);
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
          {!favorite && (
            <MascotSays mood="happy" size={40} className="mb-3 text-sm">
              טיפ: לחיצה על שם בוחרת אותו כבחירה הראשונה, ו-ⓘ פותחת את כל הפרטים.
            </MascotSays>
          )}
          <FavoritePicker
            liked={interesting}
            maybe={unsure}
            favorite={favorite}
            surname={state.surname.trim()}
            showSex={state.babySex === "unknown"}
            onPick={(id) => update({ favoriteId: id })}
          />
          <div className="mt-4 space-y-1.5 text-sm">
            <UnseenNames unseen={unseen} />
          </div>
          <ExportList liked={interesting} maybe={unsure} favorite={favorite} />
          <Button variant="secondary" className="mt-6 w-full" onClick={goAgain}>
            עוד סבב של שמות חדשים
          </Button>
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

/** The favourite is a choice on the board itself, so it can be changed at any time. */
function FavoritePicker({
  liked,
  maybe,
  favorite,
  surname,
  showSex,
  onPick,
}: {
  liked: Suggestion[];
  maybe: Suggestion[];
  favorite: Suggestion | null;
  surname: string;
  showSex: boolean;
  onPick: (id: number) => void;
}) {
  const grid = (list: Suggestion[], isMaybe: boolean) => (
    <div className="grid grid-cols-2 gap-2.5">
      {list.map((s) => (
        <FavoriteCard
          key={s.name.id}
          suggestion={s}
          isMaybe={isMaybe}
          on={s === favorite}
          surname={surname}
          showSex={showSex}
          onPick={() => onPick(s.name.id)}
        />
      ))}
    </div>
  );
  return (
    <fieldset className="space-y-2.5">
      <legend className="sr-only">הבחירה הראשונה</legend>
      {liked.length > 0 && grid(liked, false)}
      {maybe.length > 0 && liked.length > 0 && <p className="pt-2 text-sm font-medium text-lavender-dark">עוד שמות לשקול</p>}
      {maybe.length > 0 && grid(maybe, true)}
    </fieldset>
  );
}

/** The vote a name got, drawn like the round board's buttons: a filled heart, or a "?" ring. */
function VoteMark({ isMaybe }: { isMaybe: boolean }) {
  return isMaybe ? (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-lavender-dark bg-white font-display text-lg font-semibold text-lavender-dark">
      <span aria-hidden>?</span>
      <span className="sr-only">אולי</span>
    </span>
  ) : (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-rose-dark text-white">
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden fill="currentColor">
        <path d={HEART_PATH} />
      </svg>
      <span className="sr-only">מעניין</span>
    </span>
  );
}

const SEX_LABELS = { boy: "לבן", girl: "לבת", unisex: "יוניסקס" };

/** One name on the summary board, a card like the round's. Tapping it makes it the first choice; ⓘ opens its details. */
function FavoriteCard({
  suggestion: s,
  isMaybe,
  on,
  surname,
  showSex,
  onPick,
}: {
  suggestion: Suggestion;
  isMaybe: boolean;
  on: boolean;
  surname: string;
  showSex: boolean;
  onPick: () => void;
}) {
  const [infoOpen, setInfoOpen] = useState(false);
  const meaning = displayMeaning(s.name);
  return (
    <div className={`relative rounded-3xl bg-white shadow-sm ${on ? "ring-2 ring-rose-dark" : "ring-1 ring-line hover:ring-rose"}`}>
      <label className="flex min-h-40 cursor-pointer flex-col gap-1 p-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-lavender-dark">
        <input type="radio" name="favorite" checked={on} onChange={onPick} className="sr-only" />
        <span className="flex min-h-6 items-start">
          {showSex && <span className="rounded-full bg-cream px-2.5 py-0.5 text-xs">{SEX_LABELS[s.sex]}</span>}
        </span>
        <span className="font-display text-3xl leading-tight font-semibold">{s.name.niqqud}</span>
        {meaning && (
          <span className="truncate text-sm" title={meaning}>
            {meaning}
          </span>
        )}
        {on && surname && <span className="text-sm font-medium text-rose-deep">{`${s.name.niqqud} ${surname}`}</span>}
        <span className="mt-auto flex items-center gap-2 pt-1">
          <VoteMark isMaybe={isMaybe} />
          {on && (
            <span className="shrink-0 rounded-full bg-rose-dark px-2.5 py-1 text-xs font-medium whitespace-nowrap text-white">הבחירה הראשונה</span>
          )}
        </span>
      </label>
      <button
        type="button"
        aria-label={`כל הפרטים על ${s.name.nameHe}`}
        aria-haspopup="dialog"
        onClick={() => setInfoOpen(true)}
        className="absolute end-1 top-1 flex size-11 items-center justify-center rounded-full text-lavender-dark hover:bg-lavender-soft"
      >
        <InfoIcon />
      </button>
      {infoOpen && <NameSheet suggestion={s} showSex={showSex} onClose={() => setInfoOpen(false)} />}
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

  // Our pick is one more name for a search where every name shown got a No.
  useEffect(() => {
    if (unseen || pick || requested.current) return;
    requested.current = true;
    setLoading(true);
    fetchOurPick(roundRequest(state), state.token)
      .then(({ suggestion, token }) => update({ token, ourPick: { pass: state.pass, suggestion, dismissed: false } }))
      .catch(() => update({ ourPick: { pass: state.pass, suggestion: null, dismissed: false } }))
      .finally(() => setLoading(false));
  }, [unseen, pick, state, update]);

  // The title invites one more name while our pick is loading or waiting for a vote.
  const offering = !unseen && (loading || (!!pick?.suggestion && !pick.dismissed));

  const markInteresting = (s: Suggestion) => {
    trackEvent({ name: "our_pick", props: { action: "accepted" } });
    update((st) => ({ ratings: { ...st.ratings, [s.name.id]: { nameId: s.name.id, verdict: "interesting" } }, favoriteId: s.name.id }));
  };

  return (
    <>
      <ScreenTitle mood="hopeful">{offering ? "חבל שאף שם לא התאים, שננסה עוד אחד?" : "עוד לא מצאנו את השם המושלם, אפשר להמשיך לחפש!"}</ScreenTitle>
      {loading && <ThinkingMascotSays className="mt-6">עוד רגע נבחר שם...</ThinkingMascotSays>}
      {!unseen && pick?.suggestion && !pick.dismissed && (
        <OurPickCard
          suggestion={pick.suggestion}
          showSex={state.babySex === "unknown"}
          liked={state.ratings[pick.suggestion.name.id]?.verdict === "interesting"}
          onYes={() => markInteresting(pick.suggestion!)}
          onNo={() => {
            trackEvent({ name: "our_pick", props: { action: "dismissed" } });
            update({ ourPick: { ...pick, dismissed: true } });
          }}
        />
      )}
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
    </>
  );
}

/** Our pick as a round-board card: face down until tapped, then the name with the board's ✕ and heart buttons. A heart saves it and the card stays on this screen. */
function OurPickCard({
  suggestion: s,
  showSex,
  liked,
  onYes,
  onNo,
}: {
  suggestion: Suggestion;
  showSex: boolean;
  liked: boolean;
  onYes: () => void;
  onNo: () => void;
}) {
  const [infoOpen, setInfoOpen] = useState(false);
  const [flipped, setFlipped] = useState(liked);
  if (!flipped) {
    return (
      <button
        onClick={() => setFlipped(true)}
        aria-label="קלף הפוך. לחיצה הופכת אותו"
        className="mx-auto flex min-h-44 w-full max-w-60 items-center justify-center rounded-3xl border-[3px] border-white bg-[linear-gradient(90deg,var(--color-rose)_50%,var(--color-lavender)_50%)] shadow-md"
      >
        <span
          aria-hidden
          className="flex size-15 items-center justify-center rounded-full bg-white font-display text-3xl font-semibold text-rose-dark"
        >
          ?
        </span>
      </button>
    );
  }
  return (
    <section
      className={`animate-name-reveal flex flex-col gap-1 rounded-3xl bg-white p-4 shadow-sm ${liked ? "ring-2 ring-rose-dark" : "ring-1 ring-line"}`}
      aria-label={s.name.nameHe}
    >
      <div className="flex items-start justify-end gap-1">
        <button
          onClick={() => setInfoOpen(true)}
          aria-label={`כל הפרטים על ${s.name.nameHe}`}
          aria-haspopup="dialog"
          className="-m-2 flex size-11 shrink-0 items-center justify-center rounded-full text-lavender-dark hover:bg-lavender-soft"
        >
          <InfoIcon />
        </button>
      </div>
      <h2 className="font-display text-4xl leading-tight font-semibold">{s.name.niqqud}</h2>
      {s.reason && <p className="text-sm">{s.reason}</p>}
      {liked ? (
        <p className="mt-2 flex items-center gap-2 text-sm font-medium text-rose-deep" role="status">
          <VoteMark isMaybe={false} />
          שמרנו אותו ברשימה
        </p>
      ) : (
        <div className="mt-2 flex items-center justify-center gap-6">
          <button aria-label="לא תודה" onClick={onNo} className="flex min-h-12 min-w-12 items-center justify-center">
            <span className="flex size-12 items-center justify-center rounded-full border-2 border-ink bg-white text-ink">
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </span>
          </button>
          <button aria-label="מעניין!" onClick={onYes} className="flex min-h-12 min-w-12 items-center justify-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-rose-dark text-white">
              <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden fill="currentColor">
                <path d={HEART_PATH} />
              </svg>
            </span>
          </button>
        </div>
      )}
      {infoOpen && <NameSheet suggestion={s} showSex={showSex} onClose={() => setInfoOpen(false)} />}
    </section>
  );
}
