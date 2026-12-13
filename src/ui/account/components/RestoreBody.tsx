// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { CONTINUE_WITHOUT_SIGNING_IN, RESTORE_TIMEOUT_TEXT, TRY_AGAIN } from "@ui/helpers/spert-account";
import { BTN_SECONDARY, WAIT_BOX } from "./styles";

export interface RestoreBodyProps {
  /** The 8 s bound has passed (§9.1). */
  timedOut: boolean;
  /** Starts the wait again. */
  onTryAgain: () => void;
  /** A sign-out by choice that keeps the invite token (§9.1). */
  onContinue: () => void;
}

/**
 * The body while a session restores with the hint (ACCOUNT-CONTRACT §9.1; FRAME §7 "Loading": the frame renders at full
 * geometry and only the body waits). Until the bound: the frame's loading state, a spinner alone, with no words: approved
 * line #8 is not shown, because it would be false if the restore ends signed out (the build GO's lesson from
 * Forecaster's waiting line, applied in `72fb1bd`). After it: "Couldn't check your sign-in." with "Try again" and
 * "Continue without signing in".
 */
export function RestoreBody({ timedOut, onTryAgain, onContinue }: Readonly<RestoreBodyProps>) {
  if (!timedOut) {
    return (
      // The frame's loading state only (contract §9.1). No words: until the restore settles, "Loading your account's
      // projects…" may be false (the session can end signed out), the GO's lesson from Forecaster's waiting line.
      <div className={WAIT_BOX} data-testid="account-restoring" aria-busy="true">
        <span
          aria-hidden="true"
          className="inline-block w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"
        />
      </div>
    );
  }
  return (
    <div role="alert" className={WAIT_BOX} data-testid="account-restore-timeout">
      <p className="text-gray-700 dark:text-gray-300">{RESTORE_TIMEOUT_TEXT}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={onTryAgain} className={BTN_SECONDARY}>
          {TRY_AGAIN}
        </button>
        <button type="button" onClick={onContinue} className={BTN_SECONDARY}>
          {CONTINUE_WITHOUT_SIGNING_IN}
        </button>
      </div>
    </div>
  );
}
