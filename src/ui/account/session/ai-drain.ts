// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * The Connect AI op drain, as the sign-outs see it (v0.93.0, ACCT26; design 1d §3.7 rows 2 and 5, ruling 31).
 * `useAiConnectivity` (mounted on a project's page) registers how to stop and restart its op listener; the session
 * layer stops it at row 2 of every sign-out, BEFORE the flush, so no AI op adds a write after the flush has been
 * awaited, and restarts it with `resubscribeOps(sessionId)` (from the stored cursor) when the person answers "Stay
 * signed in". One slot: the hook is mounted once.
 */

export interface AiDrainHandle {
  /** Unsubscribes the op listener (`opsUnsubRef`); returns the live session's id, or null when none runs. */
  stop: () => string | null;
  /** `resubscribeOps(sessionId)`: the op listener again, from the stored cursor. */
  restart: (sessionId: string) => void;
}

let handle: AiDrainHandle | null = null;

export function registerAiDrain(h: AiDrainHandle | null): void {
  handle = h;
}

/** Row 2: stops the op drain. Returns the session id to restart with, or null when no session's drain ran. */
export function stopAiOpDrain(): string | null {
  try {
    return handle?.stop() ?? null;
  } catch (e) {
    console.error("[account] stopping the Connect AI op drain failed:", e instanceof Error ? e.message : "unknown");
    return null;
  }
}

/** "Stay signed in": restarts the op drain stopped at row 2. */
export function restartAiOpDrain(sessionId: string | null): void {
  if (sessionId === null) return;
  try {
    handle?.restart(sessionId);
  } catch (e) {
    console.error("[account] restarting the Connect AI op drain failed:", e instanceof Error ? e.message : "unknown");
  }
}
