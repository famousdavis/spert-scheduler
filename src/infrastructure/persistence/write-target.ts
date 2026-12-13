// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * Where this page's stores write (v0.93.0, ACCT26; design 1c §3.2). Two targets, set only by the account layer:
 *
 * - **`local`** (the default): signed out, or restoring without a hint. Projects go to this browser's signed-out
 *   storage (`spert:project:local:*`), and view state (the last-open scenario, collapsed sections) to its `:local` keys.
 * - **`signedIn`**: signed in, or restoring with a hint. Nothing is written to this browser for the person: project
 *   writes go to an inert repository, reads return nothing, simulation results live in memory only (W-S1), and view
 *   state lives in an in-memory map for the session (ruling 14).
 *
 * It becomes `local` again only after the in-memory reset of a sign-out, so a write that lands between the auth event
 * and that reset (a blur commit, a late simulation result) still goes to the inert target. At a change of person it
 * stays `signedIn` throughout. It replaces v0.42.6's `setStorageNamespace`: nothing is written under a uid again.
 */

export type StoreWriteTarget = "local" | "signedIn";

let target: StoreWriteTarget = "local";

/** The account layer's switch. Nothing else calls it. */
export function setStoreWriteTarget(next: StoreWriteTarget): void {
  target = next;
}

export function getStoreWriteTarget(): StoreWriteTarget {
  return target;
}

/** True while nothing may be written to this browser for the person (`signedIn`). */
export function writesAreInert(): boolean {
  return target === "signedIn";
}
