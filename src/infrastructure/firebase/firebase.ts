// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { initializeApp, getApps } from "firebase/app";
import { initializeFirestore, memoryLocalCache, terminate } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getFunctions, httpsCallable } from "firebase/functions";
import type { FirebaseApp } from "firebase/app";
import type { Firestore } from "firebase/firestore";
import type { Auth } from "firebase/auth";
import type { HttpsCallable } from "firebase/functions";
import type {
  ClaimPendingInvitationsResult,
  ResendInviteInput,
  ResendInviteResult,
  RevokeInviteInput,
  RevokeInviteResult,
  SendInvitationEmailInput,
  SendInvitationEmailResult,
} from "./invitation-types";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

/**
 * Firebase is only initialized when config is present.
 * When env vars are missing, the app operates in local-only mode.
 */
const isFirebaseConfigured = Boolean(firebaseConfig.apiKey);

let app: FirebaseApp | null = null;
if (isFirebaseConfigured) {
  app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0]!;
}

// memoryLocalCache avoids stale security rule decisions that persist in IndexedDB
// and cause "Missing or insufficient permissions" errors after rules change.
/**
 * The CURRENT Firestore instance (v0.93.0, ACCT26; ACCOUNT-CONTRACT §8 step 2). A `let` exported as an ES live
 * binding: every importer reads the instance in use at the moment it reads `db`, and `replaceFirestore` swaps it.
 *
 * ⚠️ Never copy it into a variable or a parameter held across an `await` or kept in a module or a ref: after a
 * sign-out the copy is an ENDED instance, whose calls throw `failed-precondition` and whose writes never settle.
 * Read `db` (or call `requireDb()`) at each call. `firebase.live-binding.test.ts` scans the callers for a capture.
 */
export let db: Firestore | null = app
  ? initializeFirestore(app, { localCache: memoryLocalCache() })
  : null;

/** The current instance, read now; throws when Firebase is not configured. */
export function requireDb(): Firestore {
  if (!db) throw new Error("Firestore not initialized");
  return db;
}

/**
 * End the current Firestore instance and install a fresh one (ACCOUNT-CONTRACT §8 step 2, P2; 1d §3.7 row 6).
 *
 * Why: the web SDK keeps a signed-out person's unsent writes in the instance and would SEND them if that person signed
 * in again in this page (D12). An ended instance never sends them.
 *
 * The swap is synchronous: `terminate()` unregisters the old instance from the app before its first await, so the
 * `initializeFirestore` right after it builds a NEW instance (measured, firebase 12.13.0: `wp2/probes/sdk-probe`
 * A14). Only then is the old one's shutdown awaited. After this call:
 * - a write promise of the old instance never settles (A10): NOTHING may await one. The bounded flush runs before;
 * - a read in flight on the old instance rejects `aborted`, about a millisecond after `terminate()` resolves (B2, B3),
 *   and its listeners get `aborted` (B4);
 * - every call on the old instance throws `failed-precondition` synchronously (A11, A12);
 * - the new instance does not hold the old one's unsent writes (A15).
 */
export async function replaceFirestore(): Promise<void> {
  const old = db;
  if (!app || !old) return;
  const terminating = terminate(old);
  db = initializeFirestore(app, { localCache: memoryLocalCache() });
  try {
    await terminating;
  } catch (e) {
    console.error("[account] ending the Firestore instance failed:", e instanceof Error ? e.message : "unknown");
  }
}

export const auth: Auth | null = app ? getAuth(app) : null;

/** True when Firebase SDK is initialized and available. */
export const isFirebaseAvailable = isFirebaseConfigured && app !== null;

// ---------------------------------------------------------------------------
// Cloud Functions callable factories (bulk-sharing invitation system).
//
// Each factory returns a typed `HttpsCallable<Input, Result>` when Firebase is
// configured, or `null` in local-only mode. Call sites must null-check before
// invoking — see `src/infrastructure/firebase/firestore-driver.ts` and
// `src/ui/components/SharingSection.tsx` for usage patterns.
//
// Region pinned to us-central1 to match the spert-suite Cloud Functions repo.
// ---------------------------------------------------------------------------

const functions = app ? getFunctions(app, "us-central1") : null;

export function getSendInvitationEmail(): HttpsCallable<
  SendInvitationEmailInput,
  SendInvitationEmailResult
> | null {
  return functions ? httpsCallable(functions, "sendInvitationEmail") : null;
}

export function getClaimPendingInvitations(): HttpsCallable<
  Record<string, never>,
  ClaimPendingInvitationsResult
> | null {
  return functions ? httpsCallable(functions, "claimPendingInvitations") : null;
}

export function getRevokeInvite(): HttpsCallable<
  RevokeInviteInput,
  RevokeInviteResult
> | null {
  return functions ? httpsCallable(functions, "revokeInvite") : null;
}

export function getResendInvite(): HttpsCallable<
  ResendInviteInput,
  ResendInviteResult
> | null {
  return functions ? httpsCallable(functions, "resendInvite") : null;
}

/**
 * AI Connectivity: server-side session teardown (best-effort). Deletes the
 * shared anonymous-session doc + its subcollections when a pairing ends. If it
 * fails, the session's `expiresAt` TTL cleans up within 7 days.
 */
export function getTeardownAiSession(): HttpsCallable<
  { sessionId: string },
  { success?: boolean }
> | null {
  return functions ? httpsCallable(functions, "teardownAiSession") : null;
}

/**
 * AI Connectivity: mint a single-use WORD-NNNN pairing code for an AI session.
 * `sessionId` is the session's document id, made by the connectivity hook and kept
 * by this browser. The user reads the code aloud/pastes it to their AI, which calls
 * `resolve_session_code` on the MCP server and gets a separate token of its own.
 */
export function getGeneratePairingCode(): HttpsCallable<
  { sessionId: string },
  { code: string; expiresAt: string }
> | null {
  return functions ? httpsCallable(functions, "generatePairingCode") : null;
}
