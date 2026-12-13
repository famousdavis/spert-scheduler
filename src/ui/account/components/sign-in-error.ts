// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useMemo } from "react";
import { signInErrorMessage, type Provider, type Segments } from "@ui/helpers/spert-account";
import { SCH_WORDS } from "../words";

/** A failed sign-in, as the sign-in flow reports it: the Firebase code (or `SETUP_FAILED`) and the button pressed. */
export interface SignInFailure {
  code: string;
  provider: Provider;
}

/**
 * §6.3: the ONE place a sign-in failure becomes words, for every place a sign-in can start (the Account dialog and the
 * invitation banner). `null` shows nothing: no failure, or a Google popup the person closed.
 */
export function signInErrorSegments(failure: SignInFailure | null): Segments | null {
  return failure ? signInErrorMessage(failure.code, failure.provider, SCH_WORDS) : null;
}

/** The hook both surfaces render through (`SignInError`), so they cannot show different words for one code. */
export function useSignInErrorMessage(failure: SignInFailure | null): Segments | null {
  return useMemo(() => signInErrorSegments(failure), [failure]);
}
