// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { FirestoreDriver } from "@infrastructure/firebase/firestore-driver";

/**
 * The running session's cloud sync, as the sign-outs see it (v0.93.0, ACCT26; design 1d §3.7 rows 4–6). The cloud
 * sync hook registers its driver (whose in-flight registry the flush awaits and the holds read) and how to stop its
 * listeners and sync NOW (row 6), before the in-memory reset; the hook's own teardown runs later, at the settle. One
 * slot: the hook is mounted once, in the frame.
 */

/** The part of the driver the session's steps use. */
export type SessionDriver = Pick<FirestoreDriver, "flush" | "unsettledForHold" | "dropRegistry">;

interface SyncHandle {
  driver: SessionDriver;
  /** Stops the listeners, the store's sends and any load still running for this session. Idempotent. */
  stop: () => void;
}

let handle: SyncHandle | null = null;

export function registerSessionSync(h: SyncHandle): void {
  handle = h;
}

/** The hook's teardown: lets go of the slot only when it still holds this driver's registration. */
export function releaseSessionSync(driver: SessionDriver): void {
  if (handle?.driver === driver) handle = null;
}

/** The running session's driver, or null (signed out, restoring, or no first load started). */
export function sessionDriver(): SessionDriver | null {
  return handle?.driver ?? null;
}

/** Row 6: stop listeners and sync now. The registration goes: nothing more is sent for this session. */
export function stopSessionSync(): void {
  const h = handle;
  handle = null;
  try {
    h?.stop();
  } catch (e) {
    console.error("[account] stopping the cloud sync failed:", e instanceof Error ? e.message : "unknown");
  }
}
