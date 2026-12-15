"use client";

import { useEffect, useId, useRef, useState } from "react";
import { displayMeaning, popularity } from "@/lib/names/catalog";
import { COMMONNESS_LABELS } from "@/lib/names/commonness";
import { HIDDEN_BELOW, nameHistory } from "@/lib/names/history";
import type { Fit, Origin, Suggestion } from "@/lib/types";
import { useBabySex } from "@/lib/client/state";
import { PopularitySheet } from "./PopularitySheet";

/** Each fit has its own icon as well as its colour, so the state never relies on colour alone. */
const FIT_CHIPS: Record<Fit, { icon: string; label: string; className: string }> = {
  met: {
    icon: "✓",
    label: "מתקיים",
    className: "bg-lavender-soft text-lavender-dark",
  },
  partly: {
    icon: "~",
    label: "מתקיים חלקית",
    className: "border border-dashed border-ink-soft/60 bg-white text-ink-soft",
  },
  not_met: { icon: "✗", label: "לא מתקיים", className: "bg-ink/10 text-ink" },
};

const TREND_LABELS = {
  rising: "↗ בעלייה",
  falling: "↘ בירידה",
  steady: "יציב",
};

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

/**
 * Meaning, origin, how common, the graph, and how the name fits the requests, for the summary's sheet.
 * The round card keeps its own copy of this panel for now, so this PR does not collide with the board redesign (PR #102).
 */
export function NameDetails({ suggestion, className = "" }: { suggestion: Suggestion; className?: string }) {
  const { name, explanation } = suggestion;
  const [historyOpen, setHistoryOpen] = useState(false);
  const historyButton = useRef<HTMLButtonElement>(null);
  const { trend } = popularity(name);
  const babySex = useBabySex();
  const history = nameHistory(name, babySex);
  const meaning = displayMeaning(name);

  return (
    <>
      <div className={`space-y-3 rounded-2xl bg-cream px-4 py-3 text-sm ${className}`}>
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
                  <span aria-hidden className="text-ink-soft">
                    ·
                  </span>
                  <span>{TREND_LABELS[trend]}</span>
                </>
              ) : (
                <span>
                  פחות מ-{HIDDEN_BELOW} תינוקות ב-{history.latest.year}
                </span>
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
                <li
                  key={line.requirement}
                  title={line.detail}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${chip.className}`}
                >
                  <span aria-hidden>{chip.icon}</span>
                  <span className="sr-only">{chip.label}: </span>
                  {line.fit === "met" ? line.requirement : `${line.requirement}: ${line.detail}`}
                </li>
              );
            })}
          </ul>
        )}
      </div>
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
    </>
  );
}

const SEX_LABELS = { boy: "לבן", girl: "לבת", unisex: "יוניסקס" };

/** The heart of the round board's "מעניין!" button (PR #102). */
export const HEART_PATH = "M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.6 1.2 5.2 3 1.6-1.8 3.1-3 5.2-3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z";

/** The round board's info icon (PR #102): an outlined circle with an "i". */
export function InfoIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="9.5" />
      <path d="M12 11v5.5" />
      <circle cx="12" cy="7.6" r="0.6" fill="currentColor" />
    </svg>
  );
}

/** A bottom sheet with everything about one name, in the style of the round board's details sheet. Read only. */
export function NameSheet({ suggestion, showSex, onClose }: { suggestion: Suggestion; showSex: boolean; onClose: () => void }) {
  const { name, sex, reason } = suggestion;
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const showReason = !!reason && reason !== displayMeaning(name);

  useEffect(() => {
    panel.current?.querySelector<HTMLElement>("button")?.focus();
  }, []);

  useEffect(() => {
    // The graph sheet on top handles Escape for itself.
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && document.querySelectorAll('[role="dialog"]').length < 2 && onClose();
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [onClose]);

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
            <h2 id={titleId} className="font-display text-5xl leading-tight font-semibold">
              {name.niqqud}
            </h2>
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
        {showReason && <p className="mt-3 text-base">{reason}</p>}
        <NameDetails suggestion={suggestion} className="mt-3" />
      </div>
    </div>
  );
}
