"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { setScreen, watchPage } from "@/lib/client/journey";
import { backPatch, homePatch } from "@/lib/client/navigation";
import { hasSavedData } from "@/lib/client/options";
import { AppProvider, useApp, type Step } from "@/lib/client/state";
import { useAnalytics } from "@/lib/client/use-analytics";
import { FeedbackProvider, useFeedback } from "./Feedback";
import { Logo } from "./Mascot";
import { OptionsButton } from "./Options";
import { Copyright } from "./ui";
import { Family } from "./screens/Family";
import { Preferences } from "./screens/Preferences";
import { Rounds } from "./screens/Rounds";
import { Summary } from "./screens/Summary";
import { Welcome } from "./screens/Welcome";

const SCREENS: Record<Step, () => React.JSX.Element> = {
  welcome: Welcome,
  family: Family,
  preferences: Preferences,
  rounds: Rounds,
  summary: Summary,
};

export function App() {
  return (
    <AppProvider>
      <FeedbackProvider>
        <Shell />
      </FeedbackProvider>
    </AppProvider>
  );
}

function Shell() {
  const { state, update } = useApp();
  const openFeedback = useFeedback();
  const Screen = SCREENS[state.step];
  const canGoBack = backPatch(state) !== null;

  // Each screen change gets a browser history entry, so the phone's back gesture moves back
  // through the flow instead of leaving the app.
  const fromHistory = useRef(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(watchPage, []);
  useAnalytics(state);
  useEffect(() => setScreen(state.step), [state.step]);
  // Lets CSS show the server-rendered home intro on the welcome screen only.
  useEffect(() => {
    document.documentElement.dataset.step = state.step;
  }, [state.step]);

  // A new screen or round opens at the top, with focus on its heading for screen readers.
  const view = `${state.step}:${state.rounds.length}`;
  const firstView = useRef(true);
  useEffect(() => {
    if (firstView.current) {
      firstView.current = false;
      return;
    }
    scrollTo({ top: 0 });
    const heading = document.querySelector<HTMLElement>("main h1");
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }, [view]);

  useEffect(() => {
    if (fromHistory.current) {
      fromHistory.current = false;
      return;
    }
    // depth counts this app's own entries, so the back button never pops a page from another site.
    const depth: number | undefined = history.state?.nameplannerDepth;
    if (depth === undefined) history.replaceState({ nameplannerDepth: 0 }, "");
    else history.pushState({ nameplannerDepth: depth + 1 }, "");
  }, [state.step]);

  useEffect(() => {
    const onPop = () => {
      const patch = backPatch(stateRef.current);
      if (!patch) return;
      fromHistory.current = true;
      update(patch);
    };
    addEventListener("popstate", onPop);
    return () => removeEventListener("popstate", onPop);
  }, [update]);

  const goBack = () => {
    if (history.state?.nameplannerDepth > 0) history.back();
    else {
      const patch = backPatch(state);
      if (patch) update(patch);
    }
  };

  // The logo leads home with everything kept; the welcome screen then offers to continue.
  const goHome = () => {
    const patch = homePatch(state);
    if (patch) update(patch);
  };

  // On the rounds screen the back link sits in the options menu, to leave room for the cards.
  const onRounds = state.step === "rounds";

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4">
      {/* The welcome screen shows the name as its own title, so it has no header. */}
      {state.step !== "welcome" ? (
        <header className="flex items-center justify-between py-4">
          <button aria-label="למסך הבית" className="-m-1 min-h-11 rounded-xl p-1 hover:bg-white" onClick={goHome}>
            <Logo />
          </button>
          <OptionsButton onBack={onRounds && canGoBack ? goBack : undefined} />
        </header>
      ) : (
        hasSavedData(state) && (
          <div className="flex justify-end pt-4">
            <OptionsButton />
          </div>
        )
      )}
      {/* On the welcome screen, the way back after the logo is the continue button. */}
      {canGoBack && !onRounds && state.step !== "welcome" && (
        <button className="-ms-2 mb-2 flex min-h-11 items-center gap-1 self-start rounded-xl px-2 text-sm font-medium text-ink-soft hover:bg-white" onClick={goBack}>
          <span aria-hidden>→</span> חזרה
        </button>
      )}
      <main className="flex-1 pb-8">
        <Screen />
      </main>
      <footer className="border-t border-line py-4 text-sm text-ink-soft">
        <nav className="flex justify-center gap-4">
          <Link href="/terms" className="min-h-11 content-center hover:underline">
            תנאי שימוש
          </Link>
          <button className="min-h-11 hover:underline" onClick={() => openFeedback()}>
            שליחת משוב
          </button>
        </nav>
        <Copyright />
      </footer>
    </div>
  );
}
