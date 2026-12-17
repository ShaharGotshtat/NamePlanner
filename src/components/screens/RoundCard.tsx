"use client";

import { useId, type ReactNode } from "react";
import type { Rating, Suggestion, Verdict } from "@/lib/types";

const HEART = "M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.6 1.2 5.2 3 1.6-1.8 3.1-3 5.2-3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z";

/** The round icon buttons from the swipe-deck design, without their text, smaller to fit two cards in a row. */
const VERDICTS: { id: Exclude<Verdict, "taken">; label: string; circle: string; idle: string; selected: string; icon: ReactNode }[] = [
  {
    id: "no",
    label: "לא",
    circle: "size-12 border-2 border-ink",
    idle: "bg-white text-ink",
    selected: "bg-ink text-white",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    ),
  },
  {
    id: "unsure",
    label: "אולי",
    circle: "size-10 border-2 border-lavender-dark font-display text-xl font-semibold",
    idle: "bg-white text-lavender-dark",
    selected: "bg-lavender-dark text-white",
    icon: <span aria-hidden>?</span>,
  },
  {
    id: "interesting",
    label: "מעניין!",
    circle: "size-12 border-2",
    idle: "border-rose bg-transparent",
    selected: "border-rose-dark bg-rose-dark text-white ring-2 ring-rose-dark ring-offset-2",
    icon: null,
  },
];

/** Unvoted: a pink-to-blue heart on a clear circle, so it doesn't look chosen. Voted: white on the filled circle. */
function Heart({ filled }: { filled: boolean }) {
  const id = useId();
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--color-rose-dark)" />
          <stop offset="1" stopColor="var(--color-lavender-dark)" />
        </linearGradient>
      </defs>
      <path d={HEART} fill={filled ? "currentColor" : `url(#${id})`} />
    </svg>
  );
}

const SEX_LABELS = { boy: "לבן", girl: "לבת", unisex: "יוניסקס" };

interface Props {
  suggestion: Suggestion;
  /** Its place on the board, from 1. */
  position: number;
  flipped: boolean;
  rating: Rating | undefined;
  showSex: boolean;
  onFlip: () => void;
  onInfo: () => void;
  onRate: (verdict: Exclude<Verdict, "taken">) => void;
  onUndoTaken: () => void;
}

/** One card on the round's board: face down until tapped, then the name with its vote buttons. */
export function RoundCard({ suggestion, position, flipped, rating, showSex, onFlip, onInfo, onRate, onUndoTaken }: Props) {
  const { name, sex, reason } = suggestion;

  if (!flipped) {
    return (
      <button
        onClick={onFlip}
        aria-label={`קלף הפוך ${position}. לחיצה הופכת אותו`}
        className="flex min-h-44 w-full items-center justify-center rounded-3xl border-[3px] border-white bg-[linear-gradient(90deg,var(--color-rose)_50%,var(--color-lavender)_50%)] shadow-md"
      >
        <span aria-hidden className="flex size-15 items-center justify-center rounded-full bg-white font-display text-3xl font-semibold text-rose-dark">
          ?
        </span>
      </button>
    );
  }

  if (rating?.verdict === "taken") {
    return (
      <div className="animate-name-reveal flex min-h-44 flex-col justify-center gap-1 rounded-3xl bg-white p-3 text-sm text-ink-soft ring-1 ring-line">
        <span>
          <b className="font-medium text-ink">{name.nameHe}</b> נוסף לשמות התפוסים במשפחה.
        </span>
        <button className="min-h-11 self-start text-sm font-medium text-lavender-dark underline" onClick={onUndoTaken}>
          ביטול
        </button>
      </div>
    );
  }

  return (
    <section className="animate-name-reveal flex min-h-44 flex-col gap-1 rounded-3xl bg-white p-3 shadow-sm ring-1 ring-line" aria-label={name.nameHe}>
      <div className="flex min-h-6 items-start justify-between gap-1">
        {showSex ? <span className="rounded-full bg-cream px-2.5 py-0.5 text-xs">{SEX_LABELS[sex]}</span> : <span />}
        <button
          onClick={onInfo}
          aria-label={`כל הפרטים על ${name.nameHe}`}
          aria-haspopup="dialog"
          className="-m-2 flex size-11 shrink-0 items-center justify-center rounded-full text-lavender-dark hover:bg-lavender-soft"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="12" cy="12" r="9.5" />
            <path d="M12 11v5.5" />
            <circle cx="12" cy="7.6" r="0.6" fill="currentColor" />
          </svg>
        </button>
      </div>
      <h2 className="font-display text-3xl font-semibold leading-tight">
        {/* The name opens the same details sheet as ⓘ, a bigger target. */}
        <button type="button" onClick={onInfo} aria-haspopup="dialog" className="-mx-1 rounded-lg px-1 text-start hover:text-lavender-dark">
          {name.niqqud}
        </button>
      </h2>
      {reason && (
        <p className="truncate text-sm" title={reason}>
          {reason}
        </p>
      )}
      <div className="mt-auto flex items-center justify-between pt-1" role="radiogroup" aria-label={`הדירוג של ${name.nameHe}`}>
        {VERDICTS.map((v) => {
          const checked = rating?.verdict === v.id;
          const faded = !!rating?.verdict && !checked;
          return (
            <button
              key={v.id}
              role="radio"
              aria-checked={checked}
              aria-label={v.label}
              onClick={() => onRate(v.id)}
              className={`flex min-h-12 min-w-12 items-center justify-center transition-opacity ${faded ? "opacity-45" : ""}`}
            >
              <span className={`flex items-center justify-center rounded-full ${v.circle} ${checked ? v.selected : v.idle}`}>{v.icon ?? <Heart filled={checked} />}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
