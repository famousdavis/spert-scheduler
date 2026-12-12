// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import {
  MICROSOFT_NOTE, NO_FIREBASE_TEXT, SIGN_IN_WITH_GOOGLE, SIGN_IN_WITH_MICROSOFT, SIGNING_IN, type Provider,
} from "@ui/helpers/spert-account";
import { GoogleIcon, MicrosoftIcon } from "@ui/components/auth/AuthProviderLogos";
import { useSignInErrorMessage, type SignInFailure } from "./sign-in-error";
import { Segments } from "./Segments";
import { BTN_PROVIDER, ERROR, MUTED } from "./styles";

/** §6.3's message for a failure, under `role="alert"`, or nothing. The one renderer both sign-in surfaces use. */
export function SignInError({ failure }: Readonly<{ failure: SignInFailure | null }>) {
  const message = useSignInErrorMessage(failure);
  if (!message) return null;
  return (
    <p role="alert" className={ERROR} data-testid="account-sign-in-error">
      <Segments value={message} />
    </p>
  );
}

export interface SignInChoicesProps {
  /** False in a build with no Firebase: both buttons disabled, and the no-Firebase line (§5). */
  firebaseAvailable: boolean;
  /** The provider whose popup is open, or null. While one is, both buttons are disabled. */
  signingIn: Provider | null;
  /** The last attempt's failure; the caller clears it at the next attempt (§5). */
  failure: SignInFailure | null;
  onSignIn: (provider: Provider) => void;
}

function ProviderButton({ provider, p }: Readonly<{ provider: Provider; p: SignInChoicesProps }>) {
  const label = provider === "google" ? SIGN_IN_WITH_GOOGLE : SIGN_IN_WITH_MICROSOFT;
  return (
    <button
      type="button"
      onClick={() => p.onSignIn(provider)}
      disabled={!p.firebaseAvailable || p.signingIn !== null}
      className={BTN_PROVIDER}
    >
      <span aria-hidden="true" className="inline-flex items-center justify-center rounded bg-white p-0.5">
        {provider === "google" ? <GoogleIcon /> : <MicrosoftIcon />}
      </span>
      <span>{p.signingIn === provider ? SIGNING_IN : label}</span>
    </button>
  );
}

/**
 * The two ways to sign in (ACCOUNT-CONTRACT §5, §10), the same in the Account dialog and the invitation banner's slot:
 * "Sign in with Google" then "Sign in with Microsoft", side by side, equal width, filled, each with its logo, named by
 * its text; the Microsoft note; with no Firebase, both disabled and the no-Firebase line; §6.3's error under the note.
 * While a popup is open both are disabled and the pressed one reads "Signing in…". No radios.
 */
export function SignInChoices(p: Readonly<SignInChoicesProps>) {
  return (
    <div className="space-y-2">
      <div className="flex items-stretch gap-2">
        <ProviderButton provider="google" p={p} />
        <ProviderButton provider="microsoft" p={p} />
      </div>
      <p className={MUTED}>{MICROSOFT_NOTE}</p>
      {!p.firebaseAvailable && <p className={MUTED}>{NO_FIREBASE_TEXT}</p>}
      <SignInError failure={p.failure} />
    </div>
  );
}
