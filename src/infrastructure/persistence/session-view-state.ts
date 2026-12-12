// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * View state while signed in (v0.93.0, ACCT26; design 1c §3.2, ruling 14; W-S1 memory only): the last-open scenario
 * and the collapsed sections of each project, held in memory for the session and never written to this browser. Signed
 * out, the two view-state modules use their `:local` keys as before; signed in (`writesAreInert()`), they use these maps.
 *
 * `clearSessionViewState` empties both and starts a new session; the account layer calls it at every sign-out reset and
 * at a change of person, so one person's view state is never shown to the next. `viewStateSession()` names the session
 * a toggle belongs to (`use-section-collapse.ts` tags its last toggle with it): `"local"` signed out, a new token for
 * each signed-in session.
 */

import { writesAreInert } from "./write-target";

const lastScenarios = new Map<string, string>();
const collapsedSections = new Map<string, string[]>();
let generation = 0;

/** The last-open scenario of each project, this session. */
export function sessionLastScenarios(): Map<string, string> {
  return lastScenarios;
}

/** The collapsed sections of each project, this session. */
export function sessionCollapsedSections(): Map<string, string[]> {
  return collapsedSections;
}

/** Empties the session's view state and starts a new session. Touches no browser key. */
export function clearSessionViewState(): void {
  lastScenarios.clear();
  collapsedSections.clear();
  generation += 1;
}

/** The view-state session now: `"local"` signed out; signed in, a token that changes at every reset. */
export function viewStateSession(): string {
  return writesAreInert() ? `session:${generation}` : "local";
}
