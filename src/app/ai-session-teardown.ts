// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { doc, deleteDoc } from "firebase/firestore";
import { db, getTeardownAiSession } from "@infrastructure/firebase/firebase";
import {
  AI_END_LIST_KEY,
  AI_LAST_SEQ_PREFIX,
  AI_SESSIONS_COL,
  AI_TEARDOWN_PENDING_KEY,
  clearAiConnectivityKeys,
} from "@app/ai-connectivity-constants";
import { dropAiSessionRecord } from "@app/ai-session-record";
import {
  dropSession,
  markSessionEnding,
  noteStoredSession,
  openSessionIds,
  openSessionState,
  type OpenSessionState,
} from "@app/ai-open-sessions";

/**
 * End Connect AI sessions OUTSIDE React (mirrors SPERT Story Map's `aiSessionTeardown.ts`).
 *
 * `use-ai-connectivity` is mounted only on the project page, and a sign-out is driven from the account session
 * (`src/ui/account/session/`: `steps.ts` for every sign-out and change of person, `controller.ts` for a sign-in while
 * this browser's own projects are on screen, `refused-url.ts`), where the hook is not available. So the teardown lives
 * here as plain module functions that read localStorage.
 *
 * Signing out ends EVERY session this browser has, whichever tab holds it: each has a key of its own
 * (`ai-open-sessions.ts`). The local part (forget the stored session, its record, the consent and the cursors: AI-2
 * shared-browser protection) runs whether or not a server call succeeds. The intent to end a session is stored before
 * its call, and its key stays until the server has confirmed the end; until then it is tried again at every load and
 * whenever the browser is back online. (The key of a session that went live also goes when the server answers that the
 * session is not there.)
 *
 * Connect AI relay sessions are anonymous and browser-scoped; they do not need a
 * signed-in account. Sign-out is one trigger that should end a session — it does
 * not touch sign-in, cloud sync, or cloud-project access.
 */

/** Bound the server call so a flaky network cannot hang sign-out. */
const TEARDOWN_TIMEOUT_MS = 10_000;

export interface AiSignOutTeardownResult {
  /** True when a server teardown was tried, and waited for. */
  attempted: boolean;
  /**
   * True when every session waited for has ended as far as this browser can tell:
   * either there was nothing to end, or each server call succeeded. False means
   * a relay session may still be live until its 7-day TTL: it is tried again.
   */
  serverOk: boolean;
}

/**
 * Same-tab signal that the pending marker changed. AiTeardownBanner is mounted
 * once, app-wide, so it cannot learn of a set/clear from a `storage` event
 * (those fire only in OTHER tabs). This custom event lets it re-read.
 */
export const AI_TEARDOWN_CHANGED_EVENT = "spert:scheduler-ai-teardown-changed";

function notifyTeardownChanged(): void {
  try {
    window.dispatchEvent(new CustomEvent(AI_TEARDOWN_CHANGED_EVENT));
  } catch {
    // no window (non-DOM env)
  }
}

/** The parked marker: the id of a session a sign-out could not end, or null. The banner shows while there is one. */
export function getPendingAiTeardownSessionId(): string | null {
  try {
    return localStorage.getItem(AI_TEARDOWN_PENDING_KEY);
  } catch {
    return null;
  }
}

function setPendingAiTeardown(sessionId: string): void {
  try {
    localStorage.setItem(AI_TEARDOWN_PENDING_KEY, sessionId);
  } catch {
    // no localStorage
  }
  notifyTeardownChanged();
}

export function clearPendingAiTeardown(): void {
  let had = false;
  try {
    had = localStorage.getItem(AI_TEARDOWN_PENDING_KEY) !== null;
    localStorage.removeItem(AI_TEARDOWN_PENDING_KEY);
  } catch {
    // no localStorage
  }
  if (had) notifyTeardownChanged();
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = setTimeout(() => reject(new Error("teardown-timeout")), ms);
    p.then(
      (v) => {
        clearTimeout(id);
        resolve(v);
      },
      (e) => {
        clearTimeout(id);
        reject(e);
      }
    );
  });
}

/**
 * Ask for the Read-mode snapshot's delete. Never throws and never rejects, and nobody waits for it: a Cloud Function
 * call that succeeds removes the snapshot too, and the answer may not come while another write of this Firestore
 * instance is out.
 */
async function askSnapshotDelete(sessionId: string): Promise<void> {
  try {
    // `db` read here, at the moment of use (the live binding; never a copy held across an await).
    if (db) await deleteDoc(doc(db, AI_SESSIONS_COL, sessionId, "snapshot", "current"));
  } catch {
    // non-fatal
  }
}

/**
 * The authoritative server-side revocation: ask for the Read-mode snapshot's delete, and
 * at once call the `teardownAiSession` Cloud Function (which deletes the ops, snapshot
 * and session doc) and wait for it. Returns true only when the Cloud Function succeeded — after
 * that every MCP tool rejects the assistant's token with `session_not_found`.
 *
 * @param {string} sessionId The anonymous session id to tear down.
 * @param {string} cause What is ending it, for the failure log (sign-out unless stated).
 * @return {Promise<boolean>} True on a confirmed server teardown.
 */
async function runServerTeardown(sessionId: string, cause: string = "Sign-out"): Promise<boolean> {
  const callable = getTeardownAiSession();
  if (!db || !callable) return false;
  // Offline: fail fast and deterministically; the caller parks the marker so it
  // is retried on the next load / when back online.
  if (typeof navigator !== "undefined" && navigator.onLine === false) return false;
  try {
    void askSnapshotDelete(sessionId);
    // Bounded: navigator.onLine can be true when the server is out of reach (captive portal, dropped VPN, proxy).
    // Left unbounded, the call would hang sign-out.
    await withTimeout(callable({ sessionId }), TEARDOWN_TIMEOUT_MS);
    return true;
  } catch (err) {
    console.error(
      "[AI] " + cause + " could not reach the server to end the AI session; it may " +
        "stay live until it TTL-expires in 7 days unless retried:",
      err
    );
    return false;
  }
}

/** The server confirmed this session's end. The marker, if it names it, goes on to another one still to be ended. */
function settleMarker(sessionId: string): void {
  if (getPendingAiTeardownSessionId() !== sessionId) return;
  const listed = readEndList();
  const next = openSessionIds().find((id) => id !== sessionId && openSessionState(id) === "ending" && !listed.includes(id));
  if (next) setPendingAiTeardown(next);
  else clearPendingAiTeardown();
}

/**
 * End one session whose intent to end is stored. `was` is its state before that: a session that was still `starting`
 * may be created after this end, so its key stays, as `ending`, and the next load ends it once more.
 */
async function endMarkedSession(sessionId: string, was: OpenSessionState | null, cause?: string): Promise<boolean> {
  const ok = await runServerTeardown(sessionId, cause);
  if (ok) {
    if (was !== "starting") dropSession(sessionId);
    settleMarker(sessionId);
  }
  return ok;
}

/**
 * v0.91.0: end the EARLIER project's session when Connect AI starts in another project (owner's decision
 * D2, 2026-11-29). Nothing is parked for the sign-out banner (its words are about signing out): a failure is
 * logged, and the session's own key, `ending`, has it tried again at the next load, when the browser is back
 * online and at a sign-out. The caller replaces the stored id.
 *
 * @param {string} sessionId The earlier session's id.
 * @return {Promise<boolean>} True on a confirmed server teardown.
 */
export async function endEarlierAiSession(sessionId: string): Promise<boolean> {
  const was = openSessionState(sessionId);
  markSessionEnding(sessionId);
  return endMarkedSession(sessionId, was, "Starting Connect AI in another project");
}

/** The silent list's ids; empty when there is none or it cannot be read. */
function readEndList(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(AI_END_LIST_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function writeEndList(ids: string[]): void {
  try {
    if (ids.length > 0) localStorage.setItem(AI_END_LIST_KEY, JSON.stringify(ids));
    else localStorage.removeItem(AI_END_LIST_KEY);
  } catch {
    // no localStorage
  }
}

/**
 * End one session without anyone waiting for it, by the Cloud Function alone: it deletes the snapshot itself, and at a
 * sign-out the Firestore instance is replaced, so a Firestore call here could wait for ever. The id leaves the list, and
 * its key goes, only when the call succeeded; otherwise the next retry tries again. Never rejects, and an answer touches
 * nothing but what names this session as one to be ended, because it may arrive after the sign-out it was started in.
 */
async function endUnawaited(sessionId: string): Promise<void> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  try {
    const callable = getTeardownAiSession();
    if (!callable) return;
    // A retry can run while a different person is signed in from the one whose browser session listed the id. That is
    // allowed because `teardownAiSession` never reads who is calling: the session id is all it uses. If the function
    // ever starts to look at the caller, this call must be reconsidered.
    await withTimeout(callable({ sessionId }), TEARDOWN_TIMEOUT_MS);
    // Read again: other ids may have been added or ended while the call was out.
    writeEndList(readEndList().filter((id) => id !== sessionId));
    dropSession(sessionId);
    settleMarker(sessionId);
  } catch (err) {
    console.warn("[AI] A Connect AI session is still to be ended; it will be tried again:", err);
  }
}

/** Try every listed session once. Started, never awaited: nothing waits for it and nothing depends on it. */
function retryEndList(): void {
  for (const sessionId of readEndList()) void endUnawaited(sessionId);
}

/**
 * Give up a session Connect AI will not carry on with: put it on the silent list, forget its record and its op cursor,
 * and start its end. Returns at once and shows the user nothing. Listed first, so a page closed at any point after this
 * still ends it at the next load.
 *
 * @param {string} sessionId The session's id.
 */
export function discardAiSession(sessionId: string): void {
  const listed = readEndList();
  if (!listed.includes(sessionId)) writeEndList([...listed, sessionId]);
  if (openSessionState(sessionId) !== null) markSessionEnding(sessionId);
  dropAiSessionRecord(sessionId);
  try {
    localStorage.removeItem(AI_LAST_SEQ_PREFIX + sessionId);
  } catch {
    // no localStorage
  }
  void endUnawaited(sessionId);
}

/**
 * The marker of an older version's tab is all that names its session: give that session its key, so that nothing that
 * replaces the marker loses it. Returns the parked id, or null.
 */
function noteParkedSession(): string | null {
  const parked = getPendingAiTeardownSessionId();
  if (parked && openSessionState(parked) === null) markSessionEnding(parked);
  return parked;
}

/** End these sessions, all at once, so that however many there are the wait is bounded by one call's limit. */
async function endSessions(sessionIds: string[], forget: () => void): Promise<AiSignOutTeardownResult> {
  noteParkedSession(); // an end that fails below puts its own id in the marker
  const listed = readEndList();
  const sessions = [...new Set(sessionIds)]
    .filter((id) => !listed.includes(id))
    .map((id) => ({ id, was: openSessionState(id), stored: markSessionEnding(id) }));

  // Local teardown ALWAYS (the shared-browser protection), whether or not a server call succeeds, and only after every
  // id has its key: a page closed at any point from here loses none.
  forget();
  retryEndList();

  // One already being ended (another tab's sign-out, or an end that failed) is tried again, and not waited for.
  for (const { id, was } of sessions) if (was === "ending") void endUnawaited(id);
  const waited = sessions.filter(({ was }) => was !== "ending");

  // Nothing to end, or no Firebase (so no relay session could have been created). Any parked marker is left ALONE: this
  // same function running again after a failed end must not erase the warning that end just set.
  if (waited.length === 0 || !db || !getTeardownAiSession()) return { attempted: false, serverOk: true };

  const ended = await Promise.all(waited.map(({ id, was }) => endMarkedSession(id, was)));
  // A key that is gone was dropped by another tab, whose own call ended the session: nothing to warn about.
  const failed = waited.filter(({ id, stored }, i) => !ended[i] && !(stored && openSessionState(id) === null));
  if (failed.length > 0) setPendingAiTeardown(failed[0]!.id);
  return { attempted: true, serverOk: failed.length === 0 };
}

/**
 * Signing out: end every Connect AI session of this browser, whichever tab holds it, and clear the local session keys
 * (AI-2). A session that could not be ended keeps its key and is tried again; the marker is parked so the UI can tell
 * the user, and the result reports `serverOk: false`.
 *
 * It also starts a retry of the silent list (every sign-in and sign-out comes through here), without waiting for it. An
 * id that is on that list is left to the list: it is never parked, and the result does not speak of it.
 *
 * @return {Promise<AiSignOutTeardownResult>} What happened.
 */
export async function endAiSessionForSignOut(): Promise<AiSignOutTeardownResult> {
  const stored = noteStoredSession();
  return endSessions(stored ? [stored, ...openSessionIds()] : openSessionIds(), clearAiConnectivityKeys);
}

/**
 * End only the session this page could carry on with, the one whose id is stored, and forget it and the consent. Nobody
 * is signing out: the other recorded sessions stay as they are, and stay recorded; the stored one ends even if another
 * tab has it live.
 *
 * @return {Promise<AiSignOutTeardownResult>} What happened.
 */
export async function endStoredAiSession(): Promise<AiSignOutTeardownResult> {
  const stored = noteStoredSession();
  return endSessions(stored ? [stored] : [], () => clearAiConnectivityKeys((id) => id === stored));
}

/**
 * At a load, or when the browser is back online: end every session still to be ended, and start a retry of the silent
 * list. The result speaks of the parked marker only.
 *
 * @return {Promise<boolean>} True when no marker is left.
 */
export async function retryPendingAiTeardown(): Promise<boolean> {
  retryEndList();
  const listed = readEndList();
  const parked = noteParkedSession();
  const ids = new Set(openSessionIds().filter((id) => openSessionState(id) === "ending" && !listed.includes(id)));
  if (parked) ids.add(parked);
  if (ids.size === 0) return true;
  if (!db || !getTeardownAiSession()) return parked === null;
  await Promise.all([...ids].map((id) => endMarkedSession(id, "ending", "A later try")));
  return getPendingAiTeardownSessionId() === null;
}
