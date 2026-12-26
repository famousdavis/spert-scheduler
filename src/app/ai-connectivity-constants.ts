// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * Constants for the AI Connectivity feature (mirrors SPERT Story Map's
 * `aiConstants.ts`, with Scheduler-namespaced localStorage keys so the two apps
 * never collide when served from the same origin).
 */

/**
 * The version of the consent words (`ui/components/ConnectAI/consent-words.ts`). A stored consent of
 * another version is asked again. 2 since v0.84.0 (WI-150 release C, owner, R650 ruling 9): Write
 * Mode also records progress, and Read Mode is required for it. 3 since v0.94.2 (owner, the December
 * 2026 legal edition): the window now says "By pressing Connect, you agree to the Terms of Service.",
 * so everyone who consented before is asked once more, with that sentence in front of them.
 */
export const AI_CONSENT_VERSION = 3;

/** Suite-wide AI privacy notice (shared across SPERT apps). */
export const AI_PRIVACY_URL = "https://spertsuite.com/ai-privacy";

/** The Help Center page on adding SPERT Suite to an AI assistant: linked from About and from the Connect AI panel. */
export const CONNECT_AI_SETUP_URL = "https://spertsuite.com/help/connect-ai";

// localStorage keys — Scheduler-namespaced.
export const AI_SESSION_ID_KEY = "spert_scheduler_ai_session_id";
/** `{id, seconds, nanoseconds}`: the session this browser created (`ai-session-record.ts`). */
export const AI_SESSION_CREATED_KEY = "spert_scheduler_ai_session_created";
export const AI_CONSENT_KEY = "spert_scheduler_ai_consent";
export const AI_LAST_SEQ_PREFIX = "spert_scheduler_ai_last_seq:";

/**
 * Shared, cross-app anonymous AI session collection. Sessions from every SPERT
 * Suite app live here and are differentiated by the `appId` field (§2.3); the
 * shared MCP server filters on it.
 */
export const AI_SESSIONS_COL = "anonymous_sessions";

/** This app's identifier, written to the shared session doc (§2.3). */
export const SCHEDULER_APP_ID = "scheduler";

/**
 * When sign-out cannot reach the server to end the Connect AI session (e.g.
 * offline), the session id is parked here so the teardown can be retried on the
 * next load / when the browser is back online, and so the user can be told the
 * AI may still have access until then. Holds one session id string, whatever the
 * number of sessions still to be ended: it shows the banner, and every id has its
 * own `AI_OPEN_PREFIX` key. Scheduler-namespaced, like the keys above.
 */
export const AI_TEARDOWN_PENDING_KEY = "spert_scheduler_ai_teardown_pending";

/**
 * The silent list: a JSON array of the ids of sessions Connect AI will not carry on with and that are still to be ended
 * on the server (`discardAiSession` in `ai-session-teardown.ts`). Session ids only, never anything about a person. It
 * shows the user nothing, and it outlives a sign-out: `clearAiConnectivityKeys` leaves it alone.
 */
export const AI_END_LIST_KEY = "spert_scheduler_ai_end_pending";

/**
 * One key for each Connect AI session of this browser that is not known to have ended: this prefix + the session id, its
 * value `starting`, `open` or `ending` (`ai-open-sessions.ts`). Signing out in any tab ends every session named here.
 * `clearAiConnectivityKeys` leaves these keys alone: each goes when the server has confirmed the end.
 */
export const AI_OPEN_PREFIX = "spert_scheduler_ai_open:";

/**
 * AI-2 (v0.79.x audit): remove every Connect-AI localStorage key — the session id, the stored
 * consent, the record of the session this browser created, and every per-session op cursor
 * (`AI_LAST_SEQ_PREFIX` + sessionId) — but not what names a session still to be ended: the silent list
 * (`AI_END_LIST_KEY`) and the per-session keys (`AI_OPEN_PREFIX`). Called on sign-out
 * and on a change of user so the next person on a shared browser cannot inherit the previous user's
 * AI session or skip the consent window. These keys are NOT namespaced (an AI session can exist even
 * in local mode — creation needs no sign-in), so they are cleared regardless of the active namespace.
 * Wrapped in try/catch because localStorage can throw in private/blocked contexts. Does not touch the
 * server session doc: `ai-session-teardown.ts` ends that. `clearsCursorOf` narrows the cursors removed, for the one
 * caller that ends a single session and leaves the other tabs' running.
 */
export function clearAiConnectivityKeys(clearsCursorOf: (sessionId: string) => boolean = () => true): void {
  try {
    localStorage.removeItem(AI_SESSION_ID_KEY);
    localStorage.removeItem(AI_CONSENT_KEY);
    localStorage.removeItem(AI_SESSION_CREATED_KEY);
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(AI_LAST_SEQ_PREFIX) && clearsCursorOf(key.slice(AI_LAST_SEQ_PREFIX.length))) {
        localStorage.removeItem(key);
      }
    }
  } catch {
    // localStorage unavailable (private mode / blocked) — nothing to clear.
  }
}
