// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { ACCOUNT_UNREACHABLE, ACCOUNT_UNREACHABLE_ACTION } from "../words";
import { Segments } from "./Segments";
import { BTN_SECONDARY, WAIT_BOX } from "./styles";

/**
 * §9.4 (I11): signed in and settled, and the account's first load fails. The body shows approved line #14, "Couldn't
 * reach your account. SPERT® Scheduler will keep trying.", with "Try again", and never an empty list. "Will keep
 * trying" is the caller's to keep true (a retry every 15 s and on `online`, R3); "Try again" retries at once.
 */
export function UnreachableBody({ onTryAgain }: Readonly<{ onTryAgain: () => void }>) {
  return (
    <div role="alert" className={WAIT_BOX} data-testid="account-unreachable">
      <p className="text-gray-700 dark:text-gray-300">
        <Segments value={ACCOUNT_UNREACHABLE} />
      </p>
      <button type="button" onClick={onTryAgain} className={BTN_SECONDARY}>
        {ACCOUNT_UNREACHABLE_ACTION}
      </button>
    </div>
  );
}
