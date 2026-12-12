// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import {
  DONT_SHOW_AGAIN, GOT_IT, REVIEW, UNSENT_KEPT_ADDENDUM, UNSENT_LOST_ADDENDUM, candidatesText, movedLine,
  signedOutElsewhereNotice, termsSignOutNotice,
} from "@ui/helpers/spert-account";
import { SCH_WORDS } from "../words";

/*
 * The account's notices for the frame's notices slot (ACCOUNT-CONTRACT §11.1; FRAME §6). The ORDER is the caller's:
 * invitation, first-run, Terms sign-out (3), signed out elsewhere (4), caution, the moved line (6), the candidates line
 * (7). Each is the frame's `.sf-notice` with its dismiss button `.sf-notice-dismiss`, and a stable `data-testid`.
 * "Got it" dismisses through the caller's callback; nothing here reads or writes storage.
 */

/** Notice 3 (§8.2): signed out because the Terms changed. `lost`: something could not be held (D20). */
export function TermsSignOutNotice({ lost, onGotIt }: Readonly<{ lost: boolean; onGotIt: () => void }>) {
  return (
    <div className="sf-notice sf-notice--caution no-print" role="status" data-testid="account-notice-terms">
      <p>
        {termsSignOutNotice(SCH_WORDS)}
        {lost && <> {UNSENT_LOST_ADDENDUM}</>}
      </p>
      <button type="button" onClick={onGotIt} className="sf-notice-dismiss">
        {GOT_IT}
      </button>
    </div>
  );
}

/**
 * Notice 4 (§8.3): signed out by something this page did not start (another tab, a revoked token). `held`: unsent items
 * were kept in this browser for the account; `lost`: something could not be (D20). Both can be true.
 */
export function SignedOutElsewhereNotice(
  { held, lost, onGotIt }: Readonly<{ held: boolean; lost: boolean; onGotIt: () => void }>,
) {
  return (
    <div className="sf-notice sf-notice--caution no-print" role="status" data-testid="account-notice-elsewhere">
      <p>
        {signedOutElsewhereNotice(SCH_WORDS)}
        {held && <> {UNSENT_KEPT_ADDENDUM}</>}
        {lost && <> {UNSENT_LOST_ADDENDUM}</>}
      </p>
      <button type="button" onClick={onGotIt} className="sf-notice-dismiss">
        {GOT_IT}
      </button>
    </div>
  );
}

/**
 * Notice 6 (§7.4, P3): signed out, after a move took projects out of this browser and kept no copy. It names no project
 * and no account. `date` is the latest move's, formatted by the caller.
 */
export function MovedLineNotice({ n, date, onGotIt }: Readonly<{ n: number; date: string; onGotIt: () => void }>) {
  return (
    <div className="sf-notice sf-notice--info no-print" role="status" data-testid="account-notice-moved">
      <p>{movedLine(n, date, SCH_WORDS)}</p>
      <button type="button" onClick={onGotIt} className="sf-notice-dismiss">
        {GOT_IT}
      </button>
    </div>
  );
}

/**
 * Notice 7 (§7.2): signed in, on the collection screen only, while ‹N› counted candidates are not dismissed. "Review…"
 * opens the upload dialog; "Don't show again for these" dismisses them. The caller shows it only when N > 0.
 */
export function CandidatesLineNotice(
  { count, onReview, onDismiss }: Readonly<{ count: number; onReview: () => void; onDismiss: () => void }>,
) {
  return (
    <div className="sf-notice sf-notice--info no-print" role="status" data-testid="account-notice-candidates">
      <p>
        {candidatesText(count, SCH_WORDS)}{" "}
        <button type="button" onClick={onReview} className="underline cursor-pointer">
          {REVIEW}
        </button>
      </p>
      <button type="button" onClick={onDismiss} className="sf-notice-dismiss">
        {DONT_SHOW_AGAIN}
      </button>
    </div>
  );
}
