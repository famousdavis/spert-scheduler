// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { collection, query, where, orderBy } from "firebase/firestore";
import { db } from "@infrastructure/firebase/firebase";
import { AI_LAST_SEQ_PREFIX, AI_SESSIONS_COL } from "@app/ai-connectivity-constants";
import { formatDateISO } from "@core/calendar/calendar";

/**
 * Pure module-level helpers for the AI connectivity hook. Extracted so the
 * localStorage seq cursor and consent-parse logic are unit-testable without
 * mounting the hook. Mirrors Story Map's `aiConnectivityUtils`.
 */

/** Read the last-applied op seq cursor for a session (NaN-guarded → 0). */
export function getLastSeq(sessionId: string): number {
  const n = parseInt(localStorage.getItem(AI_LAST_SEQ_PREFIX + sessionId) ?? "0", 10);
  return Number.isFinite(n) ? n : 0;
}

export function setLastSeq(sessionId: string, seq: number): void {
  localStorage.setItem(AI_LAST_SEQ_PREFIX + sessionId, String(seq));
}

export function clearLastSeq(sessionId: string): void {
  localStorage.removeItem(AI_LAST_SEQ_PREFIX + sessionId);
}

export interface AiConsent {
  version?: number;
  read?: boolean;
  write?: boolean;
}

/** Safe JSON parse for the AI consent localStorage value. */
export function safeParseConsent(raw: string | null): AiConsent | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AiConsent;
  } catch {
    return null;
  }
}

/** Build the ordered ops subscription query for seq > afterSeq. */
export function buildOpsQuery(sessionId: string, afterSeq: number) {
  return query(
    // `db` read now, the live binding (v0.93.0): a resubscribe after a sign-out's instance swap reads the new one.
    collection(db!, AI_SESSIONS_COL, sessionId, "ops"),
    where("seq", ">", afterSeq),
    orderBy("seq", "asc"),
  );
}

// ── AI-4: project binding (v0.79.8 security self-audit) ──────────────────────
// A session is bound to the project it was opened for (`openProductId`). Its
// queued edits are authored against that project's snapshot, so they must never
// drain into a different project. Two guards enforce this: one at RESUME (a
// stored session may only resume into its own project) and one at DRAIN (a live
// listener rejects a batch once the open project no longer matches).

/**
 * True when a stored session may safely RESUME for `currentProjectId` — i.e. the
 * session's recorded `openProductId` is exactly this project. A missing or
 * differing value means recreate instead, so queued edits authored for another
 * project are never resumed into this one (the documented AI-4 "on resume" path).
 */
export function storedSessionMatchesProject(
  storedOpenProductId: string | null | undefined,
  currentProjectId: string,
): boolean {
  return storedOpenProductId === currentProjectId;
}

/**
 * True when a drained op batch must be REJECTED because the open project no
 * longer matches the project the live session was bound to (same-mount
 * navigation under an active session — defence in depth behind the resume guard).
 */
export function opsTargetWrongProject(
  boundProjectId: string | null,
  currentProjectId: string,
): boolean {
  return boundProjectId !== null && boundProjectId !== currentProjectId;
}

// ── v0.91.0: ending the earlier project's session ─────────────────────────────
// Starting Connect AI in another project used to leave the earlier project's session, and its Read
// Mode snapshot, on the relay until 7 days after the AI's last request. Since v0.91.0 startSession
// ends it, unless another tab is still using it, and the panel says so in one line. This makes the
// AI Privacy Notice's "switching projects replaces the shared snapshot rather than adding to it"
// (§2.2) true for SPERT® Scheduler. Owner's decision D2, 2026-11-29 (Approval Kit v2.3.0 review).

/** The relay's `isBrowserConnected` window (landing functions/src/mcp/session.ts). */
export const BROWSER_CONNECTED_MS = 90_000;

/**
 * True when another tab is still using a stored session, so starting Connect AI here must not end it.
 * `lockHeld` is null where Web Locks are missing (or the query failed); then a heartbeat under 90 s old
 * counts (a live tab writes `browserConnectedAt` every 30 s). Mirrors SPERT Story Map's
 * `isSessionInUse` (B15 R-3) without its legacy case: a heartbeat does NOT count while Web Locks work,
 * because the commonest start is this same tab, seconds after leaving the earlier project's page,
 * whose last heartbeat is still fresh.
 */
export function isSessionInUse(lockHeld: boolean | null, browserConnectedAt: Date | null, now: Date): boolean {
  if (lockHeld !== null) return lockHeld;
  return !!browserConnectedAt && now.getTime() - browserConnectedAt.getTime() < BROWSER_CONNECTED_MS;
}

/** The AI sent the earlier session changes this browser has not applied (its seq is past the cursor). */
export function changesWaiting(docLastSeq: number, cursor: number): boolean {
  return docLastSeq > cursor;
}

/**
 * The one line the Connect AI panel shows when Connect AI started a new session and the browser's stored
 * session was for another project. SPERT Story Map's B15 R-4 sentences word for word, approved by the
 * owner for Scheduler on 2026-11-29. Null when the earlier project cannot be named (it was deleted, or
 * the session predates project binding). A session still open in another tab is not ended, so its
 * waiting changes may yet be applied there: only the ended case can say they were not.
 */
export function earlierSessionNotice(
  earlierName: string | undefined,
  openName: string,
  inUse: boolean,
  waiting: boolean,
): string | null {
  if (!earlierName) return null;
  if (inUse) {
    return `Your Connect AI session for “${earlierName}” is still open in another tab, so this is a new `
      + `session for “${openName}”. Give your AI the new code.`;
  }
  return `Your earlier Connect AI session was for “${earlierName}”, so this is a new session for `
    + `“${openName}”. Give your AI the new code and tell it you are now in “${openName}”.`
    + (waiting ? ` Changes your AI sent for “${earlierName}” were not applied.` : "");
}

/**
 * WI-150 release C (Review 34, R4): the LOCAL date (`YYYY-MM-DD`, in this browser's time zone) of an
 * op document's server `createdAt` — a Firestore Timestamp, or anything with `toDate()` — or
 * undefined when it has none (an op written before the field existed, or not yet resolved). A
 * progress date the op leaves out is taken from this day, not from the day the browser drains it.
 */
export function opCreatedOn(createdAt: unknown): string | undefined {
  const toDate = (createdAt as { toDate?: () => Date } | null | undefined)?.toDate;
  if (typeof toDate !== "function") return undefined;
  const d = toDate.call(createdAt);
  return d instanceof Date && !Number.isNaN(d.getTime()) ? formatDateISO(d) : undefined;
}
