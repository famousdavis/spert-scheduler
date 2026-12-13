// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * When an account session ends (v0.93.0, ACCT26; ACCOUNT-CONTRACT §9.1 C1; Forecaster's `sessionEnd.ts`). Every
 * sign-out kind and a change of person call `endSession()` at the start of their shared steps.
 *
 * - The sign-in handler takes `sessionGeneration()` AFTER the change-of-person step and checks it after every await:
 *   a session that ended meanwhile never settles (no acceptance stored, no hint written, no settle).
 * - A sign-out by choice takes the generation before its flush: if a sign-out this page did not start ran meanwhile
 *   (§8.3), the generation moved, and "by choice" is abandoned.
 *
 * Page memory only.
 */

let generation = 0;
let resolveEnded: () => void = () => {};
let ended: Promise<void> = new Promise<void>((r) => {
  resolveEnded = r;
});

/** Rises by one at every session end. */
export function sessionGeneration(): number {
  return generation;
}

/** The current session's end: resolves when `endSession()` next runs. */
export function currentSessionEnd(): Promise<void> {
  return ended;
}

/** The session ends: everything racing it gives up, and the next session gets a new signal. */
export function endSession(): void {
  generation++;
  const done = resolveEnded;
  ended = new Promise<void>((r) => {
    resolveEnded = r;
  });
  done();
}

/** What `untilSessionEnds` resolves with when the session ended first. */
export const SESSION_ENDED: unique symbol = Symbol("session-ended");

/** `p`'s value, or `SESSION_ENDED` if `end` resolves first. A later rejection of `p` is handled here. */
export function untilSessionEnds<T>(p: Promise<T>, end: Promise<void>): Promise<T | typeof SESSION_ENDED> {
  p.catch(() => {});
  return Promise.race<T | typeof SESSION_ENDED>([p, end.then((): typeof SESSION_ENDED => SESSION_ENDED)]);
}
