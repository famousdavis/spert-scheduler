// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * The projects this tab is leaving right now (v0.92.1, A-01; the other apps' "leaving" marker).
 *
 * A Leave takes the user's own access away, so the project's live listener (use-cloud-sync) may report
 * permission-denied while the Leave's transaction is still settling. Without this mark it would show
 * "A project was removed because you no longer have access." beside "You left “‹name›”.".
 *
 * ⚠️ The mark lives only while a Leave is in flight and its session goes on: `leaveSharedProject` sets it before the
 * write and clears it when the write settles, either way, and a session's end clears them all once its listeners have
 * stopped (`forgetLeaving`). On success the listener is stopped before the mark is
 * cleared (the bus's "left" event), so no denial can arrive later, and a genuine revocation afterwards
 * still shows its toast.
 */
const leaving = new Set<string>();

export function markLeaving(projectId: string): void {
  leaving.add(projectId);
}

export function clearLeaving(projectId: string): void {
  leaving.delete(projectId);
}

/** The account session ended and its listeners have stopped: no Leave is under way for the next one. */
export function forgetLeaving(): void {
  leaving.clear();
}

export function isLeaving(projectId: string): boolean {
  return leaving.has(projectId);
}
