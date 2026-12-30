// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import type { User as FirebaseUser } from "firebase/auth";
import { db, requireDb } from "@infrastructure/firebase/firebase";
import { sanitizeForFirestore } from "@infrastructure/firebase/firestore-sanitize";
import { APP_ID, LS_TOS_ACCEPTED_VERSION, PRIVACY_POLICY_VERSION, TOS_VERSION } from "@app/legal-constants";
import { denormalizeLastFirst } from "@ui/helpers/auth-name";
import {
  pendingAcceptanceFor, readPendingAcceptance, removePendingAcceptance, removePendingAcceptanceFor,
  writePendingAcceptance,
} from "@ui/account/core/boot";
import { sessionGeneration } from "./session-end";

/**
 * The Terms check, the acceptance record and the profile writes (v0.93.0, ACCT26; ACCOUNT-CONTRACT §6.1, §6.3, §8.2,
 * §9.1; design 1b §3.7 "Sign-in", K6, O8).
 *
 * - **The stored acceptance** (`spert_tos_accepted_version`) is the browser's: written when the person agrees, BEFORE
 *   the popup; removed after a closed or failed popup (D22), at every sign-out but a change of person, and at a load
 *   that settles signed out (§9.3).
 * - **The pending acceptance** (`spert-scheduler:acct:pending-acceptance`, K6) is `{ uid, version }`: the record this
 *   browser still owes `users/{uid}`. An interactive sign-in writes it at its settle; a written record removes it; a
 *   failed write keeps it, and it is retried after the next settle, unawaited. The boot's `'*'` (a left v0.92
 *   write-pending flag) is consumed at the first settle: verified once by reading (`ensureRecord`), never a pass.
 * - **The check** passes with no read on a current stored acceptance or a current pending acceptance for this uid;
 *   otherwise it reads `users/{uid}`. It never awaits a write. A read that fails lets the person through (O8), unless
 *   the session ended meanwhile (C1: the caller checks the generation after the await).
 */

export type TermsPass = "local" | "pending" | "read";
export type TermsResult = TermsPass | "not-current";

export function storedAcceptanceCurrent(): boolean {
  try {
    return localStorage.getItem(LS_TOS_ACCEPTED_VERSION) === TOS_VERSION;
  } catch {
    return false;
  }
}

/** The person agreed (the Terms dialog's accept, before the popup). */
export function storeAcceptance(): void {
  try {
    localStorage.setItem(LS_TOS_ACCEPTED_VERSION, TOS_VERSION);
  } catch {
    // storage refused: the next sign-in asks again
  }
}

export function removeStoredAcceptance(): void {
  try {
    localStorage.removeItem(LS_TOS_ACCEPTED_VERSION);
  } catch {
    // nothing to remove
  }
}

/** A pending acceptance of the CURRENT version owed for exactly this uid (K6). */
export function pendingCurrentFor(uid: string): boolean {
  return pendingAcceptanceFor(localStorage, uid)?.version === TOS_VERSION;
}

/** An interactive sign-in owes the record: `{ uid, version }`. */
export function notePendingAcceptance(uid: string): void {
  writePendingAcceptance(localStorage, uid, TOS_VERSION);
}

const providerOf = (u: FirebaseUser): string => u.providerData?.[0]?.providerId ?? "unknown";

type RecordRead = "current" | "not-current";

/** `users/{uid}`'s acceptance, read now. Throws when unreadable. */
async function readRecord(uid: string): Promise<RecordRead> {
  const snap = await getDoc(doc(requireDb(), "users", uid));
  return snap.exists() && snap.data()?.tosVersion === TOS_VERSION ? "current" : "not-current";
}

/**
 * The acceptance record, read before written (unchanged since v0.42.0): a missing document gets the full record with
 * `appId`; an outdated one a merge without `appId`; a current one nothing. Throws on any failure.
 */
export async function writeAcceptanceRecord(u: FirebaseUser): Promise<void> {
  const ref = doc(requireDb(), "users", u.uid);
  const snap = await getDoc(ref);
  const base = {
    acceptedAt: serverTimestamp(),
    tosVersion: TOS_VERSION,
    privacyPolicyVersion: PRIVACY_POLICY_VERSION,
    authProvider: providerOf(u),
  };
  if (!snap.exists()) {
    await setDoc(ref, { ...base, appId: APP_ID });
  } else if (snap.data()?.tosVersion !== TOS_VERSION) {
    await setDoc(ref, base, { merge: true });
  }
}

/**
 * After settling, unawaited (§6.3): the record this browser owes for `u`. Written: the pending acceptance goes.
 * Failed: it stays (retried after the next settle) and `onFailed` shows `spert/setup-failed`; the person stays signed
 * in. A `permission-denied` here can only be a code fault, so a failure is logged as an error. Answered after the
 * session that asked has ended, it changes nothing and logs nothing: that session's end removed what it owed.
 */
export function writeOwedRecord(u: FirebaseUser, onFailed: () => void): void {
  const session = sessionGeneration();
  writeAcceptanceRecord(u).then(
    () => {
      if (sessionGeneration() === session) removePendingAcceptanceFor(localStorage, u.uid);
    },
    (e: unknown) => {
      if (sessionGeneration() !== session) return;
      console.error("[account] the Terms acceptance record was not written:", errorCode(e));
      onFailed();
    },
  );
}

/** The boot's `'*'`: consumed at the first settle; with a current stored acceptance, the record is verified once. */
function consumeStarRecord(u: FirebaseUser): void {
  if (readPendingAcceptance(localStorage)?.uid !== "*") return;
  removePendingAcceptance(localStorage);
  if (!storedAcceptanceCurrent()) return;
  writeAcceptanceRecord(u).catch((e: unknown) => {
    console.error("[account] the Terms acceptance record was not verified:", errorCode(e));
  });
}

/**
 * The Terms check (§9.1). `gen` is the session generation the caller took; a read answered after the session ended
 * stores nothing (C1).
 */
export async function termsCheck(u: FirebaseUser, gen: number): Promise<TermsResult> {
  consumeStarRecord(u);
  if (storedAcceptanceCurrent()) return "local";
  if (pendingCurrentFor(u.uid)) return "pending";
  let read: RecordRead;
  try {
    read = await readRecord(u.uid);
  } catch (e) {
    console.error("[account] the Terms check could not read the record:", errorCode(e));
    return "read"; // O8: let through, checked again next load
  }
  if (read === "not-current") return "not-current";
  if (sessionGeneration() === gen) storeAcceptance();
  return "read";
}

/**
 * The two profile documents (unchanged since v0.88: `spertscheduler_profiles/{uid}` and `spertsuite_profiles/{uid}`),
 * after settling, never awaited (§6.3 "Profile writes"). A failure is logged only.
 */
export async function writeUserProfiles(u: FirebaseUser): Promise<void> {
  if (!db) return;
  const payload = sanitizeForFirestore({
    displayName: denormalizeLastFirst(u.displayName ?? ""),
    email: (u.email ?? "").toLowerCase().trim(),
    photoURL: u.photoURL ?? null,
  });
  await setDoc(doc(db, "spertscheduler_profiles", u.uid), { ...payload, updatedAt: serverTimestamp() }, { merge: true });
  if (!db) return;
  await setDoc(doc(db, "spertsuite_profiles", u.uid), { ...payload, updatedAt: serverTimestamp() }, { merge: true });
}

export function errorCode(e: unknown): string {
  const c = (e as { code?: unknown } | null)?.code;
  return typeof c === "string" ? c : "unknown";
}
