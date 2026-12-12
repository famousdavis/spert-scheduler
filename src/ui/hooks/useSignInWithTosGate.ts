// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useCallback } from "react";
import { useSignIn, type SignInControl } from "@ui/account/session/use-sign-in";

/**
 * v0.93.0 (ACCT26): the legacy names over the ONE sign-in hook, `useSignIn` (`src/ui/account/session/use-sign-in.ts`),
 * for the entry points WP4c rewires (`StorageLoginModal`, `StorageModeSection`, `InvitationBanner`'s buttons).
 *
 * What changed under the names (ACCOUNT-CONTRACT §6.1, §6.3; design 1b §3.7):
 * - accepting the Terms stores the acceptance and opens the popup; `spert_tos_write_pending` is retired (the record
 *   this browser owes is the session's pending acceptance, written when the interactive sign-in settles);
 * - a popup that closes or fails removes the stored acceptance (D22);
 * - a failure is returned as `failure`, for `signInErrorMessage`'s words (no toast).
 */
export interface UseSignInWithTosGateResult extends SignInControl {
  consentOpen: boolean;
  handleGoogleClick: () => void;
  handleMicrosoftClick: () => void;
  handleAccept: () => void;
  handleCancel: () => void;
}

export function useSignInWithTosGate(): UseSignInWithTosGateResult {
  const control = useSignIn();
  const { signIn } = control;
  const handleGoogleClick = useCallback(() => signIn("google"), [signIn]);
  const handleMicrosoftClick = useCallback(() => signIn("microsoft"), [signIn]);
  return {
    ...control,
    consentOpen: control.termsOpen,
    handleGoogleClick,
    handleMicrosoftClick,
    handleAccept: control.acceptTerms,
    handleCancel: control.cancelTerms,
  };
}
