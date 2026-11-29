import { createContext } from "react";

/** Goes back one screen, for a screen that shows its own back button. Null when there is nowhere to go. */
export const BackContext = createContext<(() => void) | null>(null);
