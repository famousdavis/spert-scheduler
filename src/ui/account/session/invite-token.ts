// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { INVITE_SESSION_KEY } from "@app/constants";

/**
 * The invitation token (ACCOUNT-CONTRACT §10): cleared by a sign-out by choice (but not by "Continue without signing
 * in", §9.1) and by a change of person (§6.2); kept by every other kind (§8.2, §8.3).
 */
export function clearInviteToken(): void {
  try {
    sessionStorage.removeItem(INVITE_SESSION_KEY);
  } catch {
    // no sessionStorage: nothing to clear
  }
}
