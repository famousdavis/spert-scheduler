// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { signOut as firebaseSignOut } from "firebase/auth";
import type { Project } from "@domain/models/types";
import { auth, replaceFirestore } from "@infrastructure/firebase/firebase";
import { setStoreWriteTarget } from "@infrastructure/persistence/write-target";
import { clearSessionViewState } from "@infrastructure/persistence/session-view-state";
import { endAiSessionForSignOut } from "@app/ai-session-teardown";
import { forgetLeaving } from "@ui/hooks/leaving-projects";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { usePreferencesStore } from "@ui/hooks/use-preferences-store";
import { liveUid, removeHint, removePendingAcceptance, removePendingAcceptanceFor } from "@ui/account/core/boot";
import { fingerprint } from "@ui/account/core/content-form";
import { removeHold, writeHold } from "@ui/account/core/holds";
import { runEndStep } from "@ui/account/core/end-step";
import { withAccountLock } from "@ui/account/core/locks";
import { captureFor, capturedFor, endRows } from "./captured-rows";
import { endSession } from "./session-end";
import { forgetTouched } from "./touched";
import { removeStoredAcceptance } from "./terms";
import { stopSessionSync, type SessionDriver } from "./sync-handle";

/**
 * The account session's steps outside React (v0.93.0, ACCT26; design 1d §3.7, the four-path sign-out table, rows
 * 5–11; ACCOUNT-CONTRACT §8). Every sign-out kind and a change of person run the same code in the same order. Nothing
 * here changes this browser's own items or settings (I4): until row 9 every store write goes to the inert target, the
 * in-memory reset persists nothing, and it runs before Firebase is told (§8 step 5: Firebase calls the auth listener
 * with `null` BEFORE `signOut` resolves).
 */

// ── Row 5: holds (K8, I3, D12) ───────────────────────────────────────────────────────────────────────────────────

/**
 * What a hold takes now (1d §3.7 "Hold content"): for each project with an unsettled `save` or `create` (or a debounce
 * timer not yet fired), the STORE's current project for that id, every unsettled change applied; when the project has
 * left the store, the newest project the registry holds as written. A `forward` alone never prompts or holds.
 */
export function holdCandidates(driver: SessionDriver | null): Project[] {
  if (!driver) return [];
  const projects = useProjectStore.getState().projects;
  return driver.unsettledForHold().map((c) => projects.find((p) => p.id === c.projectId) ?? c.project);
}

export interface HoldOutcome {
  held: number;
  /** A hold storage refused: named with `UNSENT_LOST_ADDENDUM`. */
  lost: boolean;
  keys: string[];
}

/** Holds each project for `uid` (`kind: 'unsent'`, K5-stripped, a fresh key, read back). */
export async function holdUnsent(uid: string, projects: readonly Project[]): Promise<HoldOutcome> {
  const out: HoldOutcome = { held: 0, lost: false, keys: [] };
  for (const project of projects) {
    let key: string | null = null;
    try {
      const fp = await fingerprint(project);
      key = writeHold(localStorage, uid, { kind: "unsent", project, fp, at: Date.now() }, () => crypto.randomUUID());
    } catch (e) {
      console.error("[account] an unsent project could not be held:", e instanceof Error ? e.message : "unknown");
    }
    if (key) {
      out.held++;
      out.keys.push(key);
    } else {
      out.lost = true;
    }
  }
  return out;
}

/** Takes back the holds of one attempt (a "Keep" that storage refused in part: the question is asked again). */
export function removeHolds(keys: readonly string[]): void {
  for (const key of keys) removeHold(localStorage, key);
}

// ── Row 8: the in-memory reset ───────────────────────────────────────────────────────────────────────────────────

/**
 * The account's state in memory goes: projects (and their results), view state, the account's settings values. The
 * settings go to the account's waiting state (`pending`: per-device keys only, nothing applied or sent), never to
 * `signedOut`, so nothing of the reset can be written to `:local` before the settle re-reads it (I4).
 */
export function resetInMemory(): void {
  useProjectStore.getState().clearAllData();
  clearSessionViewState();
  usePreferencesStore.getState().beginAccountSettings();
}

/** Settled signed out (row 12): the stores read this browser's own list and `:local` settings again. */
export function showBrowserStores(): void {
  usePreferencesStore.getState().clearInMemory();
  usePreferencesStore.getState().loadPreferences();
  useProjectStore.getState().loadProjects();
}

// ── Rows 6–11 ────────────────────────────────────────────────────────────────────────────────────────────────────

export interface SharedStepOptions {
  /** The account whose session ends. */
  uid: string;
  driver: SessionDriver | null;
  /** Row 7: the hint, the stored acceptance and the pending acceptance (every sign-out); a change of person removes
   *  only the pending acceptance, and only when its uid is the first person's (ruling 22). */
  changeOfPerson: boolean;
  /** Row 11: call Firebase `signOut` (by choice, Terms). */
  signOut: boolean;
  /** Row 10: record the reason, just before `signOut`. */
  beforeSignOut?: () => void;
}

/**
 * Row 6: listeners and sync stop, and with them the marks of the Leaves under way; the Connect AI session ends; the
 * registry is forgotten; a fresh Firestore, without waiting for the old one's end.
 */
async function endTheInstance(driver: SessionDriver | null): Promise<void> {
  stopSessionSync();
  forgetLeaving();
  await endAiSessionForSignOut();
  driver?.dropRegistry();
  replaceFirestore();
}

/** Row 7: capture L's rows; the removals. */
function captureAndRemove(uid: string, changeOfPerson: boolean): void {
  if (uid === liveUid(localStorage)) captureFor(uid);
  endRows();
  if (changeOfPerson) {
    removePendingAcceptanceFor(localStorage, uid);
    return;
  }
  removeHint(localStorage);
  removeStoredAcceptance();
  removePendingAcceptance(localStorage);
}

/**
 * Rows 6–11 of every kind (row 5's holds are the caller's, written before this runs). The session ends first (a step
 * of the ended session waiting on the network gives up; C1). The write target becomes `local` only after the reset,
 * and never at a change of person.
 */
export async function runSharedSteps(opts: SharedStepOptions): Promise<void> {
  endSession();
  forgetTouched();
  await endTheInstance(opts.driver);
  captureAndRemove(opts.uid, opts.changeOfPerson);
  resetInMemory();
  if (!opts.changeOfPerson) setStoreWriteTarget("local");
  if (!opts.signOut || !auth) return;
  opts.beforeSignOut?.();
  try {
    await firebaseSignOut(auth);
  } catch (e) {
    console.error("[account] sign-out failed:", e instanceof Error ? e.message : "unknown");
  }
}

// ── Row 13 and §9.3: the end step ────────────────────────────────────────────────────────────────────────────────

/**
 * After a settle whose user is not L (1e §3.3b; ruling 21): the end step of the live cache, with `captured` when this
 * page had L's session. Never inside a sign-out's own steps. Not awaited by the settle; its lock is `ifAvailable`.
 */
export function runEndStepAfterSettle(settledUid: string | null): Promise<void> {
  const L = liveUid(localStorage);
  if (L === null || L === settledUid) return Promise.resolve();
  return runEndStep({ storage: localStorage, liveUid: L, captured: capturedFor(L), lock: withAccountLock }).then(
    () => undefined,
    (e: unknown) => {
      console.error("[account] the end step failed:", e instanceof Error ? e.message : "unknown");
    },
  );
}

// ── Row 3 ────────────────────────────────────────────────────────────────────────────────────────────────────────

const nextTask = (): Promise<void> => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** A focused field's draft commits on blur (§8.1): blur it, then let its update land. */
export async function blurAndCommit(): Promise<void> {
  if (typeof document !== "undefined") {
    const active = document.activeElement;
    if (active instanceof HTMLElement) active.blur();
  }
  await nextTask();
}
