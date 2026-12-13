// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useCallback, useState } from "react";
import { isFirebaseAvailable } from "@infrastructure/firebase/firebase";
import type { Provider } from "@ui/helpers/spert-account";
import type { SignInFailure } from "@ui/account/components/sign-in-error";
import { popupSignIn } from "./controller";
import { useSessionStore } from "./session-store";
import { storeAcceptance, storedAcceptanceCurrent } from "./terms";

export interface SignInControl {
  /** The last failure, for §6.3's words (`useSignInErrorMessage`); cleared by the next attempt. */
  failure: SignInFailure | null;
  /** The provider whose popup is open anywhere in this page, or null. */
  signingIn: Provider | null;
  firebaseAvailable: boolean;
  /** Starts a sign-in: the Terms dialog first when this browser holds no current acceptance (§6.1), else the popup. */
  signIn: (provider: Provider) => void;
  /** The Terms dialog is open. */
  termsOpen: boolean;
  /** Accepting stores the acceptance, then opens the popup. */
  acceptTerms: () => void;
  /** Cancel, × and Escape show nothing. */
  cancelTerms: () => void;
}

/**
 * The ONE way to start a sign-in (ACCOUNT-CONTRACT §6.1, §6.3; T11): the Account dialog and the invitation banner both
 * use it. A popup that closes or fails forgets the stored acceptance (D22, in `popupSignIn`).
 */
export function useSignIn(): SignInControl {
  const signingIn = useSessionStore((s) => s.signingIn);
  const [failure, setFailure] = useState<SignInFailure | null>(null);
  const [termsFor, setTermsFor] = useState<Provider | null>(null);

  const start = useCallback(async (provider: Provider) => {
    setFailure(null);
    setFailure(await popupSignIn(provider));
  }, []);

  const signIn = useCallback(
    (provider: Provider) => {
      setFailure(null);
      if (storedAcceptanceCurrent()) void start(provider);
      else setTermsFor(provider);
    },
    [start],
  );

  const acceptTerms = useCallback(() => {
    const provider = termsFor;
    setTermsFor(null);
    if (provider === null) return;
    storeAcceptance();
    void start(provider);
  }, [termsFor, start]);

  const cancelTerms = useCallback(() => setTermsFor(null), []);

  return {
    failure, signingIn, firebaseAvailable: isFirebaseAvailable, signIn, termsOpen: termsFor !== null, acceptTerms,
    cancelTerms,
  };
}
