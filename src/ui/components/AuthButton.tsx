// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { AccountChipButton } from "@ui/account/AccountSurfaces";

/**
 * The account chip in the frame's brand row (v0.93.0, ACCT26; ACCOUNT-CONTRACT §4): WP5's `AccountChip`, in its three
 * states (Restoring, Signed out, Signed in), fed by the session. It opens the Account dialog (`AccountDialogHost`,
 * placed once by `Layout`) and never navigates. The file keeps its name so the frame's import is unchanged; the
 * pre-v0.93.0 chip (with its lock-icon signed-in state and the Storage & Sign In window) is retired.
 */
export function AuthButton() {
  return <AccountChipButton />;
}
