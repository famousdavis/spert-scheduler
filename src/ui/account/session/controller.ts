// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { GoogleAuthProvider, OAuthProvider, signInWithPopup, signOut as firebaseSignOut } from "firebase/auth";
import type { User as FirebaseUser } from "firebase/auth";
import { auth } from "@infrastructure/firebase/firebase";
import { getStoreWriteTarget, setStoreWriteTarget } from "@infrastructure/persistence/write-target";
import { clearSessionViewState } from "@infrastructure/persistence/session-view-state";
import { bumpSimulationGeneration } from "@infrastructure/simulation/simulation-cancellation";
import { endAiSessionForSignOut } from "@app/ai-session-teardown";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { usePreferencesStore } from "@ui/hooks/use-preferences-store";
import { announce } from "@ui/hooks/use-announcer";
import { claimPendingInvitationsAndNotify } from "@ui/providers/claim-pending-invitations";
import { signedOutAnnouncement, type Provider } from "@ui/helpers/spert-account";
import { SCH_WORDS } from "@ui/account/words";
import { removeHint, removePendingAcceptance, writeFirstReport, writeHint } from "@ui/account/core/boot";
import type { SignInFailure } from "@ui/account/components/sign-in-error";
import type { UnsentChoice } from "@ui/account/components/types";
import { restartAiOpDrain, stopAiOpDrain } from "./ai-drain";
import { beginRows } from "./captured-rows";
import { clearInviteToken } from "./invite-token";
import { focusChip, goToCollection } from "./navigation";
import { clearSessionNotices, showElsewhereNotice, showTermsNotice } from "./notices";
import { SESSION_ENDED, currentSessionEnd, endSession, sessionGeneration, untilSessionEnds } from "./session-end";
import { patchSession, setRestoringForChange, setSessionStatus, useSessionStore, type SessionUser } from "./session-store";
import {
  blurAndCommit, holdCandidates, holdUnsent, removeHolds, runEndStepAfterSettle, runSharedSteps, showBrowserStores,
} from "./steps";
import { sessionDriver, type SessionDriver } from "./sync-handle";
import {
  errorCode, notePendingAcceptance, pendingCurrentFor, removeStoredAcceptance, termsCheck, writeOwedRecord,
  writeUserProfiles,
} from "./terms";
import { forgetTouched, touchedIds } from "./touched";

/**
 * The account session's controller (v0.93.0, ACCT26): ONE owner of signing in and out (ACCOUNT-CONTRACT §6, §8, §9;
 * design 1d §3.7; 1e §3.1). The account provider feeds it every auth report and exposes its actions; it runs outside
 * React so each step's order is the code's order, and so a test can drive it.
 *
 * - **Auth reports** run on ONE serial chain. At the first call of the callback, before the Terms check, auth's first
 *   report is written (1e ruling 40). The generation is taken AFTER a change of person and checked after every await
 *   (§9.1 C1).
 * - **The four sign-outs** run 1d §3.7's table. "By choice" and "Continue without signing in" run outside the chain (a
 *   restore's Terms read may hold it): the null event of their own `signOut`, which Firebase delivers BEFORE `signOut`
 *   resolves (§8 step 5), is ignored while their steps run (`ownSignOut`); they settle themselves. A null event this
 *   page did not start is §8.3's: during the by-choice flush it abandons "by choice" and runs §8.3 from row 5.
 * - "By choice" is recorded only just before `signOut` (row 10).
 */

type Reason = "choice" | "terms" | "elsewhere";

interface PendingSignOut {
  uid: string;
  driver: SessionDriver | null;
}

/** The last SETTLED person: null before the first settle, after every sign-out, and during a change of person. */
let lastSettled: FirebaseUser | null = null;
/** Why THIS page ended the session, recorded just before Firebase is told; cleared at the next signed-in settle. */
let reason: Reason | null = null;
/** A sign-out by choice (or "Continue without signing in") is running its shared steps: a null event is its echo. */
let ownSignOut = false;
/** "Continue without signing in" was chosen: a restore that completes afterwards is ended, not shown. */
let continuedWithout = false;
let popupOpen = false;
let popupConsumed = false;
let pendingInteractiveUid: string | null = null;
let chain: Promise<void> = Promise.resolve();
/** The Connect AI session whose op drain row 2 stopped, for "Stay signed in". */
let drainSession: string | null = null;
/** The sign-out by choice waiting on §8.1's question. */
let pending: PendingSignOut | null = null;
/** §8.1's bound on the flush: 5 s (kept for AHP v0.23.0; D15). */
let flushBoundMs = 5000;

const sessionUserOf = (u: FirebaseUser): SessionUser => ({
  uid: u.uid,
  email: u.email,
  displayName: u.displayName,
  photoURL: u.photoURL,
});

function logFailure(what: string, e: unknown): void {
  console.error(`[account] ${what}:`, errorCode(e));
}

// ── Settling ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** Row 12 (signed out): `local`'s list and `:local` settings, read only when the page did not show them already. */
function settleSignedOut(): void {
  lastSettled = null;
  const showing = useSessionStore.getState().status === "signedOut" && getStoreWriteTarget() === "local";
  if (!showing) {
    setStoreWriteTarget("local");
    showBrowserStores();
  }
  setSessionStatus("signedOut", null);
  patchSession({ restoreTimedOut: false });
}

/**
 * §6.2, becoming signed in while this page shows this browser's items (an interactive sign-in, or a late settle with no
 * hint): an open item's draft commits to the BROWSER store (the target is still `local`), a Connect AI session bound to
 * a browser item ends, the collection screen, then the target becomes `signedIn` and the list empties until the
 * account's. A restore with the hint runs none of these and keeps the URL.
 */
async function becomeSignedInFromBrowser(): Promise<void> {
  await blurAndCommit();
  endAiSessionForSignOut().catch((e: unknown) => logFailure("ending the Connect AI session failed", e));
  goToCollection();
  setStoreWriteTarget("signedIn");
  bumpSimulationGeneration();
  useProjectStore.getState().clearAllData();
  clearSessionViewState();
  usePreferencesStore.getState().beginAccountSettings();
}

/** After settling, unawaited: the owed acceptance record and the two profile writes. */
function afterSignedInSettle(u: FirebaseUser): void {
  if (pendingCurrentFor(u.uid)) writeOwedRecord(u, () => patchSession({ setupFailed: true }));
  writeUserProfiles(u).catch((e: unknown) => logFailure("the profile write failed", e));
  void runEndStepAfterSettle(u.uid);
}

async function settleSignedIn(u: FirebaseUser, interactive: boolean, gen: number): Promise<void> {
  if (useSessionStore.getState().status === "signedOut") {
    await becomeSignedInFromBrowser();
    if (sessionGeneration() !== gen) return;
  }
  writeHint(localStorage);
  reason = null;
  lastSettled = u;
  // §7.2: what this page touched while signed out, kept for this settle's auto-open before it is forgotten.
  const touched = interactive ? [...touchedIds()] : [];
  forgetTouched();
  if (interactive) notePendingAcceptance(u.uid);
  beginRows(u.uid);
  // Fired before the settle (the answer reaches the invitation banner as a window event, WI-3).
  claimPendingInvitationsAndNotify(u);
  setSessionStatus("signedIn", sessionUserOf(u));
  const n = useSessionStore.getState().interactiveSignIns;
  patchSession({
    restoreTimedOut: false, interactiveSignIns: interactive ? n + 1 : n, lastSettle: { interactive, touched },
  });
  clearSessionNotices();
  afterSignedInSettle(u);
}

// ── The kinds of sign-out ────────────────────────────────────────────────────────────────────────────────────────

/**
 * Rows 1, 2 and 5 of the kinds with no question: the generation, the AI drain, then the holds. The session ends first,
 * so a sign-out by choice still flushing gives up at once (it is abandoned for this kind).
 */
async function rowsOneToFive(uid: string, driver: SessionDriver | null): Promise<{ held: boolean; lost: boolean }> {
  endSession();
  bumpSimulationGeneration();
  stopAiOpDrain();
  const out = await holdUnsent(uid, holdCandidates(driver));
  return { held: out.held > 0, lost: out.lost };
}

/** §8.3: a signed-in → null transition this page did not start. No flush: the session is gone. */
async function signedOutElsewhere(uid: string): Promise<void> {
  reason = "elsewhere";
  patchSession({ unsent: null, signingOut: false });
  pending = null;
  const driver = sessionDriver();
  const held = await rowsOneToFive(uid, driver);
  await runSharedSteps({ uid, driver, changeOfPerson: false, signOut: false });
  settleSignedOut();
  showElsewhereNotice(held);
  goToCollection();
  void runEndStepAfterSettle(null);
}

/** §8.2: the Terms changed, or the record is missing with no pending write for this uid. The invite token is kept. */
async function termsSignOut(u: FirebaseUser): Promise<void> {
  const driver = sessionDriver();
  const held = await rowsOneToFive(u.uid, driver);
  await runSharedSteps({
    uid: u.uid, driver, changeOfPerson: false, signOut: true, beforeSignOut: () => {
      reason = "terms";
    },
  });
  settleSignedOut();
  showTermsNotice({ lost: held.lost });
  goToCollection();
  void runEndStepAfterSettle(null);
}

/**
 * §6.2, a change of person (A → B with no null): A's unsettled writes held for A, then the shared steps (no hint, no
 * acceptance, A's pending acceptance only if its uid is A; the target stays `signedIn`), A's invite token dropped, the
 * collection screen with the frame's loading state until B's first load. No notice.
 */
async function changeOfPerson(prevUid: string): Promise<void> {
  patchSession({ unsent: null, signingOut: false });
  pending = null;
  const driver = sessionDriver();
  await rowsOneToFive(prevUid, driver);
  clearInviteToken();
  await runSharedSteps({ uid: prevUid, driver, changeOfPerson: true, signOut: false });
  lastSettled = null;
  setRestoringForChange();
  goToCollection();
}

/** §9.3: a load that settles signed out removes what a session that ended while the page was closed left behind. */
function cleanUpSignedOutLoad(): void {
  removeHint(localStorage);
  removeStoredAcceptance();
  removePendingAcceptance(localStorage);
}

async function onNullEvent(): Promise<void> {
  // §8 step 5: the null of this page's own sign-out by choice while its steps run. That flow settles itself.
  if (ownSignOut) return;
  continuedWithout = false;
  const prev = lastSettled;
  if (prev && reason === null) return signedOutElsewhere(prev.uid);
  if (!prev && reason === null && !popupOpen) cleanUpSignedOutLoad();
  settleSignedOut();
  if (!prev && reason === null) void runEndStepAfterSettle(null);
}

async function handleAuth(u: FirebaseUser | null, interactive: boolean): Promise<void> {
  if (!u) return onNullEvent();
  if (continuedWithout && !interactive) {
    // "Continue without signing in" (§9.1): a restore that completes afterwards is ended, not shown.
    if (auth) await firebaseSignOut(auth).catch((e: unknown) => logFailure("sign-out failed", e));
    return;
  }
  continuedWithout = false;
  const prev = lastSettled;
  if (prev?.uid === u.uid && useSessionStore.getState().status === "signedIn") return;
  if (prev && prev.uid !== u.uid) await changeOfPerson(prev.uid);
  // C1: taken AFTER the change of person, whose shared steps end the previous session.
  const gen = sessionGeneration();
  const terms = await termsCheck(u, gen);
  if (sessionGeneration() !== gen) return;
  if (terms === "not-current") return termsSignOut(u);
  await settleSignedIn(u, interactive, gen);
}

/**
 * The auth listener's callback. Auth's first report is written here, at the first call, before the Terms check
 * (ruling 40), in the same module instance as the boot phase's call.
 */
export function onAuthReport(u: FirebaseUser | null): Promise<void> {
  writeFirstReport(localStorage, u?.uid ?? null);
  const interactive = u !== null && (popupOpen || pendingInteractiveUid === u.uid);
  if (u && popupOpen) popupConsumed = true;
  pendingInteractiveUid = null;
  chain = chain
    .then(() => handleAuth(u, interactive))
    .catch((e: unknown) => logFailure("auth handling failed", e));
  return chain;
}

// ── Sign-in (§6.2) ───────────────────────────────────────────────────────────────────────────────────────────────

function providerFor(provider: Provider): GoogleAuthProvider | OAuthProvider {
  const p = provider === "google" ? new GoogleAuthProvider() : new OAuthProvider("microsoft.com");
  p.setCustomParameters({ prompt: "select_account" });
  return p;
}

/**
 * The popup (the Terms gate is the caller's, `useSignIn`). Both providers ask `prompt: 'select_account'`. D22: a
 * popup that closes or fails forgets the stored acceptance, so the next sign-in shows the Terms again. Returns the
 * failure for §6.3's words, or null.
 */
export async function popupSignIn(provider: Provider): Promise<SignInFailure | null> {
  if (!auth) return null;
  patchSession({ signingIn: provider, setupFailed: false });
  popupOpen = true;
  popupConsumed = false;
  try {
    const cred = await signInWithPopup(auth, providerFor(provider));
    if (!popupConsumed) pendingInteractiveUid = cred.user.uid;
    return null;
  } catch (e) {
    removeStoredAcceptance();
    const code = errorCode(e);
    console.info(`[account] sign-in failed: ${code} (${provider})`);
    return { code, provider };
  } finally {
    popupOpen = false;
    patchSession({ signingIn: null });
  }
}

// ── Sign-out by choice (§8.1) ────────────────────────────────────────────────────────────────────────────────────

/** Asks §8.1's question again after a "Keep" storage refused in part (its holds taken back). */
function askAgainLost(): void {
  patchSession({ unsent: { canKeep: false, lost: true }, signingOut: false });
}

/** After the flush (or the question): hold if asked, clear the token, the shared steps, the announcement. */
async function completeSignOut(target: PendingSignOut, keep: boolean, keepInvite: boolean): Promise<void> {
  patchSession({ signingOut: true, unsent: null });
  ownSignOut = true;
  try {
    if (keep) {
      const out = await holdUnsent(target.uid, holdCandidates(target.driver));
      if (out.lost) {
        removeHolds(out.keys);
        askAgainLost();
        return;
      }
    }
    if (!keepInvite) clearInviteToken();
    await runSharedSteps({
      uid: target.uid, driver: target.driver, changeOfPerson: false, signOut: true, beforeSignOut: () => {
        reason = "choice";
      },
    });
    settleSignedOut();
  } finally {
    ownSignOut = false;
  }
  pending = null;
  drainSession = null;
  patchSession({ signingOut: false, dialogOpen: false });
  announce(signedOutAnnouncement(SCH_WORDS));
  goToCollection();
  setTimeout(focusChip, 0);
  void runEndStepAfterSettle(null);
}

/**
 * §8.1 rows 1–5: the generation, the AI op drain, the blur, the bounded flush; anything unsettled opens the question.
 * Returns `'unsent'` when it asks. Nothing is recorded during the flush: a null event then is §8.3's.
 */
export async function signOutByChoice(): Promise<"done" | "unsent"> {
  const s = useSessionStore.getState();
  const uid = s.user?.uid;
  if (s.status !== "signedIn" || !uid || s.signingOut || s.unsent) return "done";
  const gen = sessionGeneration();
  const end = currentSessionEnd();
  patchSession({ signingOut: true });
  const driver = sessionDriver();
  bumpSimulationGeneration();
  drainSession = stopAiOpDrain();
  await blurAndCommit();
  const flushed = driver ? await untilSessionEnds(driver.flush(flushBoundMs), end) : null;
  if (flushed === SESSION_ENDED || sessionGeneration() !== gen) return "done";
  const target: PendingSignOut = { uid, driver };
  if (holdCandidates(driver).length > 0) {
    pending = target;
    patchSession({ unsent: { canKeep: true, lost: false }, signingOut: false });
    return "unsent";
  }
  await completeSignOut(target, false, false);
  return "done";
}

/** §8.1's answer. "Stay signed in" restarts the drain row 2 stopped and stops here (ruling 31). */
export async function resolveUnsent(choice: UnsentChoice): Promise<void> {
  const target = pending;
  if (choice === "stay" || target === null) {
    pending = null;
    restartAiOpDrain(drainSession);
    drainSession = null;
    patchSession({ unsent: null, signingOut: false });
    return;
  }
  await completeSignOut(target, choice === "keep", false);
}

/**
 * §9.1 "Continue without signing in": a sign-out by choice that keeps the invite token. It awaits
 * `auth.authStateReady()`, then reads `auth.currentUser`; auth's first report is written from that answer if the
 * callback has not reported yet (ruling 40).
 */
export async function continueWithoutSigningIn(): Promise<void> {
  continuedWithout = true;
  patchSession({ signingOut: true });
  let u: FirebaseUser | null = null;
  try {
    if (auth) {
      await auth.authStateReady();
      u = auth.currentUser;
    }
  } catch (e) {
    logFailure("auth could not answer", e);
  }
  writeFirstReport(localStorage, u?.uid ?? null);
  if (u) return completeSignOut({ uid: u.uid, driver: sessionDriver() }, false, true);
  reason = "choice";
  cleanUpSignedOutLoad();
  settleSignedOut();
  patchSession({ signingOut: false });
  announce(signedOutAnnouncement(SCH_WORDS));
}

/** §9.1 "Try again": the 8 s wait starts again. */
export function retryRestore(): void {
  const s = useSessionStore.getState();
  patchSession({ restoreTimedOut: false, restoreAttempt: s.restoreAttempt + 1 });
}

/** Tests only: a shorter flush bound, so a write that never settles costs a test less than 5 s. */
export function _setFlushBoundForTests(ms: number): void {
  flushBoundMs = ms;
}

/** Tests only: a new page's controller. */
export function _resetControllerForTests(): void {
  flushBoundMs = 5000;
  lastSettled = null;
  reason = null;
  ownSignOut = false;
  continuedWithout = false;
  popupOpen = false;
  popupConsumed = false;
  pendingInteractiveUid = null;
  chain = Promise.resolve();
  drainSession = null;
  pending = null;
}

/** No Firebase in the build: auth's first report is "nobody" (§4: the chip shows Signed out at once). */
export function settleWithoutFirebase(): void {
  if (useSessionStore.getState().status !== "signedOut") settleSignedOut();
}
