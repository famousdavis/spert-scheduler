// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { create } from "zustand";
// The store module runs the boot phase at its load (it writes the hint from the old state): imported first, so the
// page's first status reads the hint the boot phase left.
import "@ui/hooks/use-project-store";
import { isFirebaseAvailable } from "@infrastructure/firebase/firebase";
import { setStoreWriteTarget } from "@infrastructure/persistence/write-target";
import { usePreferencesStore } from "@ui/hooks/use-preferences-store";
import { readHint } from "@ui/account/core/boot";
import type { Provider } from "@ui/helpers/spert-account";
import type { UnsentQuestion } from "@ui/account/components/types";

/**
 * The account session (v0.93.0, ACCT26; ACCOUNT-CONTRACT §4, §9.1; design 1d §3.7). Signing in means the account
 * (D1): there is no storage mode.
 *
 * - `restoring`: the hint says a session lives here; bounded at 8 s (`restoreTimedOut`). The store's write target is
 *   `signedIn` (nothing is written to this browser for anyone) and the account's settings are `pending`.
 * - `signedOut`: this browser's items (`local`).
 * - `signedIn`: SETTLED: auth reported AND the Terms check finished.
 *
 * No hint, or no Firebase in the build: `signedOut` at once; a late settle then runs §6.2's steps. The account
 * provider (its controller) is the only writer of the session fields; the surfaces read them.
 */

export type AccountStatus = "restoring" | "signedOut" | "signedIn";

/** The settled person, as the surfaces and the old `useAuth` shape need them. */
export interface SessionUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export interface SessionState {
  status: AccountStatus;
  /** The settled signed-in person; null while restoring and signed out. */
  user: SessionUser | null;
  /** §9.1: the restore has waited 8 s ("Couldn't check your sign-in."). */
  restoreTimedOut: boolean;
  /** Each "Try again" starts the 8 s again. */
  restoreAttempt: number;
  /** The provider whose popup is open in this page, or null. */
  signingIn: Provider | null;
  /** A sign-out by choice is running (the dialog shows "Signing out…"). */
  signingOut: boolean;
  /** §8.1's question, open, or null. */
  unsent: UnsentQuestion | null;
  /** §6.3 `spert/setup-failed`: the acceptance-record write failed after an interactive sign-in. */
  setupFailed: boolean;
  /** The Account dialog is open (the sign-out by choice closes it, §8.1). */
  dialogOpen: boolean;
  /** Interactive sign-ins that settled in this page (the upload offer's "after an interactive sign-in"). */
  interactiveSignIns: number;
  /**
   * The last signed-in settle (ACCOUNT-CONTRACT §7.2): whether it was interactive, and this browser's items touched in
   * this page while signed out, taken just before the settle forgets them. The account phase reads both once.
   */
  lastSettle: { interactive: boolean; touched: readonly string[] } | null;
}

/** The status a page starts in: restoring only with the hint and Firebase (§9.1); otherwise signed out. */
function initialStatus(): AccountStatus {
  if (!isFirebaseAvailable) return "signedOut";
  try {
    return typeof localStorage !== "undefined" && readHint(localStorage) ? "restoring" : "signedOut";
  } catch {
    return "signedOut";
  }
}

function initialState(status: AccountStatus): SessionState {
  return {
    status,
    user: null,
    restoreTimedOut: false,
    restoreAttempt: 0,
    signingIn: null,
    signingOut: false,
    unsent: null,
    setupFailed: false,
    dialogOpen: false,
    interactiveSignIns: 0,
    lastSettle: null,
  };
}

/** Restoring with the hint: nothing is written to this browser for anyone, and the account's settings wait. */
function enterRestoring(): void {
  setStoreWriteTarget("signedIn");
  usePreferencesStore.getState().beginAccountSettings();
}

const status0 = initialStatus();
export const useSessionStore = create<SessionState>(() => initialState(status0));
if (status0 === "restoring") enterRestoring();

export function setSessionStatus(status: AccountStatus, user: SessionUser | null): void {
  useSessionStore.setState({ status, user });
}

/** A change of person: the frame's loading state, as a restore shows it, until the second person settles. */
export function setRestoringForChange(): void {
  useSessionStore.setState({ status: "restoring", user: null, restoreTimedOut: false });
}

export function patchSession(patch: Partial<SessionState>): void {
  useSessionStore.setState(patch);
}

/** The settled signed-in uid, outside React. */
export function signedInUid(): string | null {
  const s = useSessionStore.getState();
  return s.status === "signedIn" ? (s.user?.uid ?? null) : null;
}

export function openAccountDialog(): void {
  useSessionStore.setState({ dialogOpen: true });
}

export function closeAccountDialog(): void {
  useSessionStore.setState({ dialogOpen: false });
}

/**
 * Tests only: a new page in `status` (default: as a load would start, from the hint). Restoring sets the write target
 * and the settings' wait, as a load does; otherwise the target is `local`.
 */
export function _resetSessionForTests(status: AccountStatus = initialStatus()): void {
  useSessionStore.setState(initialState(status));
  if (status === "restoring") enterRestoring();
  else setStoreWriteTarget("local");
}
