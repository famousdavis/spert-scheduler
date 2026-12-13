// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useEffect, useId, useRef } from "react";
import {
  KEEP_AND_SIGN_OUT, SIGN_OUT_ANYWAY, STAY_SIGNED_IN, UNSENT_LOST_ADDENDUM, UNSENT_PROMPT,
} from "@ui/helpers/spert-account";
import type { UnsentChoice, UnsentQuestion } from "./types";
import { BTN_PRIMARY, BTN_SECONDARY, TEXT } from "./styles";

export interface SignOutPromptProps {
  question: UnsentQuestion;
  /** A choice is being carried out: every button is disabled. */
  busy: boolean;
  onChoose: (choice: UnsentChoice) => void;
}

/**
 * §8.1's question, shown in the Account dialog in place of "Sign out" when the flush fails or times out (I9):
 * "Some changes haven't reached your account yet." with three choices. **"Stay signed in" is the default**: it takes
 * focus when the question appears, and the Account dialog's Escape, × and backdrop choose it. "Keep them in this browser
 * and sign out" is offered only when something can be held (K8), and the lost-changes line names what cannot.
 */
export function SignOutPrompt({ question, busy, onChoose }: Readonly<SignOutPromptProps>) {
  const stayRef = useRef<HTMLButtonElement>(null);
  const promptId = useId();
  useEffect(() => {
    stayRef.current?.focus();
  }, []);
  return (
    <div role="group" aria-labelledby={promptId} className="space-y-2" data-testid="account-sign-out-prompt">
      <p id={promptId} role="alert" className={`${TEXT} font-medium`}>
        {UNSENT_PROMPT}
      </p>
      {question.lost && <p className={TEXT}>{UNSENT_LOST_ADDENDUM}</p>}
      <div className="flex flex-col gap-2">
        <button ref={stayRef} type="button" onClick={() => onChoose("stay")} disabled={busy} className={BTN_PRIMARY}>
          {STAY_SIGNED_IN}
        </button>
        {question.canKeep && (
          <button type="button" onClick={() => onChoose("keep")} disabled={busy} className={BTN_SECONDARY}>
            {KEEP_AND_SIGN_OUT}
          </button>
        )}
        <button type="button" onClick={() => onChoose("anyway")} disabled={busy} className={BTN_SECONDARY}>
          {SIGN_OUT_ANYWAY}
        </button>
      </div>
    </div>
  );
}
