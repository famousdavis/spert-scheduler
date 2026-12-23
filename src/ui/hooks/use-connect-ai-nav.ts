// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useLayoutEffect } from "react";
import { create } from "zustand";

/** What the open project's page tells the navigation row about Connect AI. */
export interface ConnectAiNavSession {
  sessionActive: boolean;
  aiConnected: boolean;
  /** The page's own handler: the panel while a session is live, else a start or the consent window. */
  press: () => void;
}

interface ConnectAiNavStore {
  /** Null while no project is open: Connect AI is then unavailable. */
  session: ConnectAiNavSession | null;
}

/**
 * Connect AI's state, from the project page to the navigation row (v0.94.0). The session lives in `ProjectPage`, whose
 * open scenario and work calendar it needs, and the row is in `Layout`, outside every route, so the page says here what
 * the row shows. In memory only; a session starts and ends exactly as it did when the button was on the page.
 */
export const useConnectAiNavStore = create<ConnectAiNavStore>(() => ({ session: null }));

/**
 * Tell the row about this page's session while its project is here, and take it back when the project is missing or
 * the page goes. A layout effect, so the row changes in the same paint as the page.
 */
export function useShareConnectAi(
  projectOpen: boolean,
  { sessionActive, aiConnected }: Pick<ConnectAiNavSession, "sessionActive" | "aiConnected">,
  press: () => void,
): void {
  useLayoutEffect(() => {
    useConnectAiNavStore.setState({ session: projectOpen ? { sessionActive, aiConnected, press } : null });
  }, [projectOpen, sessionActive, aiConnected, press]);
  useLayoutEffect(() => () => useConnectAiNavStore.setState({ session: null }), []);
}

let navButton: HTMLButtonElement | null = null;

/** The row's button registers itself here, as its `ref`. */
export function registerConnectAiButton(button: HTMLButtonElement | null): void {
  navButton = button;
}

/**
 * Put focus on Connect AI in the row: where it goes when the panel closes. Does nothing once no project is open (the
 * page went with its panel open), so a new screen's focus is left alone.
 */
export function focusConnectAiButton(): void {
  if (useConnectAiNavStore.getState().session) navButton?.focus();
}
