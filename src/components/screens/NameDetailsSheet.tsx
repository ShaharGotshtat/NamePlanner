"use client";

import { useEffect, useId, useRef, useState } from "react";
import { displayMeaning, popularity } from "@/lib/names/catalog";
import { COMMONNESS_LABELS } from "@/lib/names/commonness";
import { HIDDEN_BELOW, nameHistory } from "@/lib/names/history";
import type { Fit, Origin, Rating, Suggestion } from "@/lib/types";
import { useBabySex } from "@/lib/client/state";
import { useFeedback } from "../Feedback";
import { inputClass } from "../ui";
import { PopularitySheet } from "./PopularitySheet";

/** Each fit has its own icon as well as its colour, so the state never relies on colour alone. */
const FIT_CHIPS: Record<Fit, { icon: string; label: string; className: string }> = {
  met: { icon: "✓", label: "מתקיים", className: "bg-lavender-soft text-lavender-dark" },
  partly: { icon: "~", label: "מתקיים חלקית", className: "border border-dashed border-ink-soft/60 bg-white text-ink-soft" },
  not_met: { icon: "✗", label: "לא מתקיים", className: "bg-ink/10 text-ink" },
};

const SEX_LABELS = { boy: "לבן", girl: "לבת", unisex: "יוניסקס" };
const TREND_LABELS = { rising: "↗ בעלייה", falling: "↘ בירידה", steady: "יציב" };

const ORIGIN_LABELS: Record<Origin, string> = {
  hebrew: "עברי",
  aramaic: "ארמי",
  arabic: "ערבי",
  greek: "יווני",
  latin: "לטיני",
  persian: "פרסי",
  yiddish: "יידי",
  english: "אנגלי",
  other: "אחר",
};

interface Props {
  suggestion: Suggestion;
  rating: Rating | undefined;
  showSex: boolean;
  allowNotes: boolean;
  onNote: (note: string) => void;
  onTaken: () => void;
  onClose: () => void;
}

/** A bottom sheet with everything about one name of the round. The details start open. */
export function NameDetailsSheet({ suggestion, rating, showSex, allowNotes, onNote, onTaken, onClose }: Props) {
  const openFeedback = useFeedback();
  const [whyOpen, setWhyOpen] = useState(true);
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [noteOpen, setNoteOpen] = useState(!!rating?.note);
  const { name, sex, reason, explanation } = suggestion;
  const [historyOpen, setHistoryOpen] = useState(false);
  const historyButton = useRef<HTMLButtonElement>(null);
  const { trend } = popularity(name);
  const babySex = useBabySex();
  const history = nameHistory(name, babySex);
  const meaning = displayMeaning(name);

  useEffect(() => {
    panel.current?.querySelector<HTMLElement>("button")?.focus();
  }, []);

  useEffect(() => {
    // The graph sheet on top handles Escape for itself.
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !historyOpen && onClose();
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [onClose, historyOpen]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 sm:items-center" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id={titleId} className="font-display text-5xl font-semibold leading-tight">{name.niqqud}</h2>
            <p className="text-sm text-ink-soft" dir="ltr">
              {name.translit.join(" / ")}
            </p>
            {!!name.variants?.length && <p className="text-xs text-ink-soft">נכתב גם: {name.variants.join(", ")}</p>}
          </div>
          <div className="flex items-center gap-2">
            {showSex && <span className="rounded-full bg-cream px-3 py-1 text-xs">{SEX_LABELS[sex]}</span>}
            <button aria-label="סגירה" className="flex size-11 items-center justify-center rounded-full hover:bg-cream" onClick={onClose}>
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
                <path d="M6 6 L18 18 M18 6 L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" fill="none" />
              </svg>
            </button>
          </div>
        </div>

        {reason && <p className="mt-3 truncate text-base" title={reason}>{reason}</p>}

        <button className="mt-1 flex min-h-11 items-center gap-1 text-sm font-medium text-lavender-dark" aria-expanded={whyOpen} onClick={() => setWhyOpen(!whyOpen)}>
          {whyOpen ? "הסתרה" : "למה השם הזה?"}
          <span aria-hidden className={`text-xs transition-transform ${whyOpen ? "rotate-180" : ""}`}>▾</span>
        </button>
        {whyOpen && (
          <div className="space-y-3 rounded-2xl bg-cream px-4 py-3 text-sm">
            <dl className="space-y-1.5">
              {meaning && (
                <div>
                  <dt className="inline font-medium">משמעות: </dt>
                  <dd className="inline">{meaning}</dd>
                </div>
              )}
              <div>
                <dt className="inline font-medium">מקור: </dt>
                <dd className="inline">
                  {name.originHe ?? ORIGIN_LABELS[name.origin]}
                  {name.biblicalRef && ` · ${name.biblicalRefOf ? `השם ${name.biblicalRefOf} ` : ""}מופיע בתנ״ך (${name.biblicalRef})`}
                </dd>
              </div>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                <dt className="font-medium">כמה נפוץ:</dt>
                <dd className="flex flex-wrap items-center gap-x-1.5">
                  <span className="rounded-full bg-lavender-dark px-2.5 py-0.5 text-xs font-semibold text-white">{COMMONNESS_LABELS[history.level]}</span>
                  {history.counted ? (
                    <>
                      <span>{history.ranked ? `מקום ${history.rank} בשנים האחרונות` : "נדיר מאוד"}</span>
                      <span aria-hidden className="text-ink-soft">·</span>
                      <span>{TREND_LABELS[trend]}</span>
                    </>
                  ) : (
                    <span>פחות מ-{HIDDEN_BELOW} תינוקות ב-{history.latest.year}</span>
                  )}
                </dd>
              </div>
            </dl>
            <button
              ref={historyButton}
              aria-haspopup="dialog"
              className="flex min-h-11 items-center gap-2 rounded-xl bg-white px-3 text-sm font-medium text-lavender-dark ring-1 ring-line hover:ring-lavender-dark/50"
              onClick={() => setHistoryOpen(true)}
            >
              גרף ונתונים
              <span aria-hidden>‹</span>
            </button>
            {explanation.length > 0 && (
              <ul className="flex flex-wrap gap-1.5" aria-label="מול הבקשות">
                {explanation.map((line) => {
                  const chip = FIT_CHIPS[line.fit];
                  return (
                    <li key={line.requirement} title={line.detail} className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${chip.className}`}>
                      <span aria-hidden>{chip.icon}</span>
                      <span className="sr-only">{chip.label}: </span>
                      {line.fit === "met" ? line.requirement : `${line.requirement}: ${line.detail}`}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {allowNotes && noteOpen && (
          <input
            className={`${inputClass} mt-2 text-base sm:text-sm`}
            maxLength={200}
            value={rating?.note ?? ""}
            placeholder="למשל: דומה מדי לבת הדודה"
            aria-label={`הערה על ${name.nameHe}`}
            onChange={(e) => onNote(e.target.value)}
          />
        )}

        {historyOpen && (
          <PopularitySheet
            entry={name}
            babySex={babySex}
            onClose={() => {
              setHistoryOpen(false);
              historyButton.current?.focus();
            }}
          />
        )}

        <div className="mt-2 flex flex-wrap gap-x-4 text-xs text-ink-soft">
          {allowNotes && !noteOpen && (
            <button className="min-h-9 underline" onClick={() => setNoteOpen(true)}>
              הוספת הערה
            </button>
          )}
          <button className="min-h-9 underline" onClick={onTaken}>
            תפוס אצלנו במשפחה
          </button>
          <button className="min-h-9 underline" onClick={() => openFeedback({ type: "error", nameId: name.id, nameHe: name.nameHe })}>
            דיווח על ההצעה
          </button>
        </div>
      </div>
    </div>
  );
}
