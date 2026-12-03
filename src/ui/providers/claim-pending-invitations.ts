// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { User as FirebaseUser } from "firebase/auth";
import { getClaimPendingInvitations } from "@infrastructure/firebase/firebase";
import {
  INVITE_CLAIM_SETTLED_EVENT,
  type ClaimPendingInvitationsResult,
  type InviteClaimSettledDetail,
  type SpertModelsChangedDetail,
} from "@infrastructure/firebase/invitation-types";
import { INVITATIONS_ENABLED } from "@app/featureFlags";

/**
 * The ONE rejection code logged at debug rather than error, and it must stay exactly one. The claim callable throws it
 * for a caller whose email is unverified AND whose sign-in provider is not allowlisted; since landing v2.5.34 Microsoft
 * is allowlisted, so it reaches only a Google account that Firebase reports unverified. Widening this to any other code
 * silences the failure channel this module exists to open.
 */
export const CLAIM_DOWNGRADED_CODE = "functions/failed-precondition";

function dispatch<T>(name: string, detail: T): void {
  window.dispatchEvent(new CustomEvent<T>(name, { detail }));
}

function settleAnswer(claimed: ClaimPendingInvitationsResult["claimed"], email: string | null): void {
  if (claimed.length === 0) {
    // No pending row for this address, or every row was expired, pointed at a deleted project, or failed its own
    // transaction: the server answers [] for all of them, and when the token carries no email at all.
    dispatch<InviteClaimSettledDetail>(INVITE_CLAIM_SETTLED_EVENT, { outcome: "none", email });
    return;
  }
  // Unchanged since v0.42.0: every app's rows, unfiltered. useCloudSync re-fetches on it; useInvitationLanding files it.
  dispatch<SpertModelsChangedDetail>("spert:models-changed", { claimed });
}

function settleRejection(err: unknown): void {
  const code = (err as { code?: unknown } | null)?.code;
  const known = typeof code === "string" ? code : "unknown";
  if (known === CLAIM_DOWNGRADED_CODE) {
    console.debug("claimPendingInvitations refused:", known);
  } else {
    console.error("claimPendingInvitations failed:", known);
  }
  dispatch<InviteClaimSettledDetail>(INVITE_CLAIM_SETTLED_EVENT, { outcome: "error", code: known });
}

/**
 * Ask the claimPendingInvitations callable to accept every pending invitation for the signed-in address, and report its
 * answer through exactly one window event:
 *
 *   `spert:models-changed`        — one or more rows (detail `{ claimed }`, every app's rows, unfiltered, as before)
 *   `spert:invite-claim-settled`  — no rows (`{ outcome: "none", email }`) or a rejection (`{ outcome: "error", code }`)
 *
 * useInvitationLanding turns either into what the InvitationBanner says. Fire and forget: AuthProvider calls it from
 * `onAuthStateChanged`, after the profile write and the Terms check and BEFORE `setUser`, and never awaits it. The
 * server is idempotent, so it is safe on every auth resolution.
 *
 * Guards: the `INVITATIONS_ENABLED` kill switch, and Firebase Functions not initialised (local-only mode: no call,
 * nothing dispatched). Nothing else.
 *
 * ⚠️ v0.91.1 (WI-3): the `emailVerified` guard is DELETED. It read `if (!firebaseUser.emailVerified) return;` and said
 * the Cloud Function rejects unverified accounts. But Firebase marks EVERY `microsoft.com` sign-in
 * `emailVerified: false`, work and school accounts included, so the guard stopped every Microsoft user from ever asking
 * the server, which has accepted Microsoft since landing v2.5.34. The server's check is the policy; the client does not
 * decide. Do not re-add a provider or verified check here. (MyScrumBudget v0.38.1 and the other SPERT apps removed the
 * same line.)
 *
 * The personal-account toast that used to follow a `functions/failed-precondition` refusal is gone too (WI-3, W7): the
 * banner now says what happened, and the toast's claim was false — personal Microsoft accounts cannot sign in at all.
 *
 * Never reads the invitation document: as the invitee, that read hits `email_verified == true` in the rules and would
 * re-break the same people.
 *
 * NEVER THROWS SYNCHRONOUSLY (WI-3 ruling R11). AuthProvider calls this before `setUser`, so a throw here would leave
 * the person looking signed out. Everything that runs before the callable's promise exists is inside the `try`; a throw
 * there is settled as a rejection, like any other.
 *
 * `.then(onAnswer, onRejection)` rather than `.then().catch()`, so an error thrown while dispatching the answer can
 * never dispatch a second event.
 */
export function claimPendingInvitationsAndNotify(firebaseUser: FirebaseUser): void {
  let call: Promise<{ data: ClaimPendingInvitationsResult }>;
  try {
    if (!INVITATIONS_ENABLED) return;
    const callable = getClaimPendingInvitations();
    if (!callable) return;
    call = callable({});
  } catch (err) {
    settleRejection(err);
    return;
  }
  call.then((res) => settleAnswer(res?.data?.claimed ?? [], firebaseUser.email ?? null), settleRejection);
}
