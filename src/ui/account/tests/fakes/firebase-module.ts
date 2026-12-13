// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { fakeAuth } from "./auth";
import { fakeFirestore, type FakeInstance } from "./firestore";

/**
 * A stand-in for `@infrastructure/firebase/firebase` (v0.93.0, ACCT26 WP4b) over the auth fake and the Firestore fake:
 * `auth` is the auth fake's instance; `db` is a LIVE getter (as the real module's `let` binding); `replaceFirestore`
 * ends the current fake instance and installs a fresh one synchronously, then awaits the old one's end — the real
 * module's order (`firebase.ts`, measured by WP2's A14). Every call is logged in the auth fake's `log`.
 *
 * Use: `vi.mock("@infrastructure/firebase/firebase", async () => (await import("./fakes/firebase-module")).firebaseModule)`.
 */

let db: FakeInstance | null = null;

export const firebaseModule = {
  get auth() {
    return fakeAuth.auth;
  },
  get db() {
    return db;
  },
  isFirebaseAvailable: true,
  requireDb(): FakeInstance {
    if (!db) throw new Error("Firestore not initialized");
    return db;
  },
  async replaceFirestore(): Promise<void> {
    fakeAuth.log.push("replaceFirestore");
    const old = db;
    db = fakeFirestore.module.initializeFirestore({}, {});
    if (old) await fakeFirestore.module.terminate(old);
  },
  getClaimPendingInvitations: () => null,
  getSendInvitationEmail: () => null,
  getRevokeInvite: () => null,
  getResendInvite: () => null,
  getTeardownAiSession: () => null,
  getGeneratePairingCode: () => null,
};

/** A new page: the fakes reset, a fresh Firestore instance. */
export function resetFirebaseModule(): void {
  fakeFirestore.reset();
  fakeAuth.reset();
  db = fakeFirestore.module.initializeFirestore({}, {});
}

/** The instance in use now. */
export function currentFakeDb(): FakeInstance | null {
  return db;
}
