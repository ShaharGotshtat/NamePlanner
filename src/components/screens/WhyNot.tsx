"use client";

import { useState } from "react";
import { personalNoReason } from "@/lib/constants";
import { inputClass } from "../ui";

/** One-tap reasons for a No. Each one is sent with the vote as its note. */
export const WHY_NOT_REASONS = ["פשוט לא אוהבים", "נפוץ מדי", "מיושן מדי"];

/** The same reasons for a whole round, offered above the round note. */
export const ROUND_REASONS = ["נפוצים מדי", "מיושנים מדי"];

const chip = "min-h-11 rounded-full border-2 px-4 text-sm font-medium transition-colors";

interface Props {
  nameHe: string;
  /** Free-text notes are off: only "taken in our family" is offered. */
  allowNotes: boolean;
  onTaken: () => void;
  onReason: (reason: string) => void;
  onClose: () => void;
}

/**
 * Asks why after a No, without blocking the board: it sits at the bottom of the screen and goes
 * away when another card is flipped or voted on. Answering is optional.
 */
export function WhyNot({ nameHe, allowNotes, onTaken, onReason, onClose }: Props) {
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState("");
  const save = () => (text.trim() ? onReason(text.trim()) : onClose());

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 flex justify-center px-2">
      <section
        aria-label={`למה לא ${nameHe}?`}
        className="animate-name-reveal w-full max-w-md rounded-t-3xl bg-white px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-6px_24px_rgba(58,53,96,0.18)] ring-1 ring-line"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-medium">
            למה לא {nameHe}? <span className="block text-sm font-normal text-ink-soft">(לא חובה, אבל נלמד מזה לסבב הבא!)</span>
          </h2>
          <button aria-label="סגירה" className="-me-2 flex size-11 items-center justify-center rounded-full hover:bg-cream" onClick={onClose}>
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
              <path d="M6 6 L18 18 M18 6 L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" fill="none" />
            </svg>
          </button>
        </div>
        {writing ? (
          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <input
              autoFocus
              className={`${inputClass} text-base sm:text-sm`}
              maxLength={200}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="למשל: דומה מדי לבת הדודה"
              aria-label={`למה לא ${nameHe}`}
            />
            <button type="submit" className="min-h-11 shrink-0 rounded-2xl bg-rose-dark px-4 font-medium text-white hover:bg-rose-deep">
              שמירה
            </button>
          </form>
        ) : (
          <div className="mt-2 flex flex-wrap gap-2">
            <button className={`${chip} border-line bg-white hover:border-lavender-dark/50`} onClick={onTaken}>
              תפוס אצלנו במשפחה
            </button>
            {allowNotes &&
              [...WHY_NOT_REASONS, personalNoReason(nameHe)].map((reason) => (
                <button key={reason} className={`${chip} border-line bg-white hover:border-lavender-dark/50`} onClick={() => onReason(reason)}>
                  {reason}
                </button>
              ))}
            {allowNotes && (
              <button className={`${chip} border-dashed border-lavender-dark/60 bg-white text-lavender-dark`} onClick={() => setWriting(true)}>
                סיבה אחרת…
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
