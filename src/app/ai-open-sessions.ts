// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { AI_OPEN_PREFIX, AI_SESSION_ID_KEY } from "@app/ai-connectivity-constants";

/**
 * Every Connect AI session of this browser that is not known to have ended, one localStorage key each
 * (`AI_OPEN_PREFIX` + id), so that signing out in any tab can end the sessions of all of them. A key names a session to
 * be ENDED; it is never a reason to carry on with one (that is `ai-session-record.ts`). One key each, never one list:
 * two tabs then never rewrite each other's entry.
 *
 * - `starting`: written before the session is created, or for a stored id this build has not seen live. Its document may
 *   still be on its way to the server, so neither a missing document nor a confirmed end removes the key.
 * - `open`: it went live in a tab on this build.
 * - `ending`: it is to be ended. Written before the call that ends it, so a page closed at any point after this still
 *   ends it at the next load (`retryPendingAiTeardown`).
 */
export type OpenSessionState = "starting" | "open" | "ending";

const keyOf = (sessionId: string) => AI_OPEN_PREFIX + sessionId;

/** The session's state, or null when it has no key. A value this build does not know counts as `starting`. */
export function openSessionState(sessionId: string): OpenSessionState | null {
  try {
    const value = localStorage.getItem(keyOf(sessionId));
    if (value === null) return null;
    return value === "open" || value === "ending" ? value : "starting";
  } catch {
    return null;
  }
}

/** Every session that has a key, whatever its state. */
export function openSessionIds(): string[] {
  try {
    return Object.keys(localStorage)
      .filter((key) => key.startsWith(AI_OPEN_PREFIX))
      .map((key) => key.slice(AI_OPEN_PREFIX.length));
  } catch {
    return [];
  }
}

/** Write the state and read it back. False when the browser did not store it. */
function write(sessionId: string, state: OpenSessionState): boolean {
  try {
    localStorage.setItem(keyOf(sessionId), state);
  } catch {
    // storage refused: the read below says so
  }
  return openSessionState(sessionId) === state;
}

/** Give the session a key if it has none; one it has is left as it is. False when it still has none. */
export function noteSession(sessionId: string): boolean {
  return openSessionState(sessionId) !== null || write(sessionId, "starting");
}

/** Note whatever id the browser stores at this moment. Call it before that id is replaced or removed. */
export function noteStoredSession(): string | null {
  let sessionId: string | null = null;
  try {
    sessionId = localStorage.getItem(AI_SESSION_ID_KEY);
  } catch {
    // no localStorage
  }
  if (sessionId) noteSession(sessionId);
  return sessionId;
}

/** The session is live in this tab. False when it is not to go live: it was ended meanwhile, in any tab. */
export function markSessionLive(sessionId: string): boolean {
  const state = openSessionState(sessionId);
  if (state === null || state === "ending") return false;
  if (state === "starting") write(sessionId, "open");
  return true;
}

/** Store the intent to end the session, before any call. False when the browser did not store it. */
export function markSessionEnding(sessionId: string): boolean {
  return write(sessionId, "ending");
}

/** The server confirmed the end: the key goes. */
export function dropSession(sessionId: string): void {
  try {
    localStorage.removeItem(keyOf(sessionId));
  } catch {
    // no localStorage
  }
}

/** The SERVER answered that the session's document is not there. Only an `open` session has then ended. */
export function dropMissingSession(sessionId: string): void {
  if (openSessionState(sessionId) === "open") dropSession(sessionId);
}
