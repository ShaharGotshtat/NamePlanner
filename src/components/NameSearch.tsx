"use client";

import { useEffect, useId, useRef, useState } from "react";
import { searchNames } from "@/lib/client/api";
import { nameSex } from "@/lib/names/catalog";
import { normalizeHebrew } from "@/lib/names/features";
import type { NameMatch } from "@/lib/names/search";
import type { NameEntry, Suggestion } from "@/lib/types";
import { NameSheet } from "./screens/NameDetails";
import { inputClass } from "./ui";

const SEX_LABELS = { boy: "לבן", girl: "לבת", unisex: "יוניסקס" };
const DEBOUNCE_MS = 120;

function SearchIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5 20 20" />
    </svg>
  );
}

const toSuggestion = (entry: NameEntry): Suggestion => ({ name: entry, sex: nameSex(entry), reason: "", explanation: [] });

/**
 * A field that looks like a search box. Tapping it opens the search on its own screen, so on a phone the
 * suggestions sit right under the field and the keyboard never covers them. A picked name opens its details sheet.
 */
export function NameSearch({ className = "" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<NameEntry | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  const close = () => {
    setOpen(false);
    setQuery("");
    trigger.current?.focus();
  };

  return (
    <div className={className}>
      <button
        ref={trigger}
        aria-haspopup="dialog"
        className={`${inputClass} flex items-center gap-2 text-start text-ink-soft hover:border-lavender-dark/50`}
        onClick={() => setOpen(true)}
      >
        <SearchIcon />
        <span>מחפשים שם מסוים?</span>
      </button>
      {/* While a name's sheet is open the search steps aside, and it comes back with the same text when the sheet closes. */}
      {open && !picked && <SearchPanel query={query} onQuery={setQuery} onPick={setPicked} onClose={close} />}
      {picked && <NameSheet suggestion={toSuggestion(picked)} showSex onClose={() => setPicked(null)} />}
    </div>
  );
}

function SearchPanel({
  query,
  onQuery,
  onPick,
  onClose,
}: {
  query: string;
  onQuery: (q: string) => void;
  onPick: (entry: NameEntry) => void;
  onClose: () => void;
}) {
  const [matches, setMatches] = useState<NameMatch[]>([]);
  const [searchedFor, setSearchedFor] = useState("");
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const listId = useId();
  const q = query.trim();

  useEffect(() => {
    input.current?.focus();
  }, []);

  useEffect(() => {
    if (!q) {
      setMatches([]);
      setSearchedFor("");
      return;
    }
    // Earlier suggestions stay on screen until the new ones arrive, so the list does not flicker while typing.
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchNames(q, controller.signal)
        .then((found) => {
          setMatches(found);
          setSearchedFor(q);
          setFailed(false);
          setActive(0);
        })
        .catch((error) => error?.name !== "AbortError" && setFailed(true));
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q]);

  const shown = q ? matches : [];
  const prefixLength = normalizeHebrew(q).length;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown" && shown.length) {
      e.preventDefault();
      setActive((a) => (a + 1) % shown.length);
    } else if (e.key === "ArrowUp" && shown.length) {
      e.preventDefault();
      setActive((a) => (a - 1 + shown.length) % shown.length);
    } else if (e.key === "Enter" && shown[active]) {
      e.preventDefault();
      onPick(shown[active].entry);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-cream sm:items-start sm:bg-ink/40 sm:pt-16" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-dvh w-full max-w-md flex-col bg-cream px-4 pt-4 sm:max-h-[80dvh] sm:rounded-3xl sm:p-5"
      >
        <h2 id={titleId} className="sr-only">
          חיפוש שם
        </h2>
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-ink-soft">
              <SearchIcon />
            </span>
            <input
              ref={input}
              type="search"
              role="combobox"
              aria-label="חיפוש שם"
              aria-expanded={shown.length > 0}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={shown[active] ? `${listId}-${active}` : undefined}
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              maxLength={40}
              dir="auto"
              placeholder="הקלידו את תחילת השם"
              className={`${inputClass} ps-10 text-base`}
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              onKeyDown={onKeyDown}
            />
          </div>
          <button className="min-h-11 shrink-0 rounded-xl px-2 text-sm font-medium text-lavender-dark hover:bg-white" onClick={onClose}>
            ביטול
          </button>
        </div>

        <div className="mt-2 flex-1 overflow-y-auto pb-[max(1rem,env(safe-area-inset-bottom))]">
          <ul id={listId} role="listbox" aria-label="שמות שמתחילים כך" className="space-y-1">
            {shown.map(({ entry, matchedAs }, i) => (
              <li
                key={entry.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                className={`flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-2xl px-3 py-2 ${i === active ? "bg-white ring-1 ring-lavender-dark/40" : "hover:bg-white"}`}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => onPick(entry)}
              >
                <span className="min-w-0">
                  <span className="block font-display text-xl leading-tight">
                    {matchedAs ? (
                      entry.nameHe
                    ) : (
                      <>
                        <span className="font-semibold">{entry.nameHe.slice(0, prefixLength)}</span>
                        {entry.nameHe.slice(prefixLength)}
                      </>
                    )}
                  </span>
                  <span className="block truncate text-xs text-ink-soft">
                    {matchedAs ? `נכתב גם ${matchedAs}` : <span dir="ltr">{entry.translit[0]}</span>}
                  </span>
                </span>
                <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-xs ring-1 ring-line">{SEX_LABELS[nameSex(entry)]}</span>
              </li>
            ))}
          </ul>
          <p className="px-3 pt-3 text-sm text-ink-soft" role="status">
            {failed
              ? "החיפוש לא הצליח. נסו שוב בעוד רגע."
              : !q
                ? "אפשר לכתוב בעברית, עם ניקוד או בלי, או באנגלית."
                : searchedFor === q && !matches.length
                  ? `לא מצאנו ברשימה שלנו שם שמתחיל ב-${q}. אולי הוא נכתב אחרת?`
                  : ""}
          </p>
        </div>
      </div>
    </div>
  );
}
