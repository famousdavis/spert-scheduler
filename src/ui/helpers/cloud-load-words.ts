// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { ACCOUNT_LOADING_LINE } from "@ui/account/words";

/**
 * WI-113 — the words for what the app shows while, or after, it loads a signed-in user's projects from cloud storage
 * (owner rulings, 2026-10-16 and 2026-10-17): the Dashboard's line while a load is pending, which a project's page shows
 * too; and the project page's own lines. v0.93.0 (ACCT26): the loading line is William's approved line #8; a failed
 * first load shows the unreachable body instead (#14, `UnreachableBody`), so the two failure lines are retired.
 * Kept apart from `cloud-create-gate`, which holds the create controls' words, so each page imports only what it shows.
 */

/**
 * The Dashboard's line while a cloud load is pending and its list is empty — and a project's page, its project not in
 * the list, says the same, in place of both of its lines. One string for both, so that they cannot drift.
 */
export const CLOUD_LOADING_LINE = ACCOUNT_LOADING_LINE;

/** The project page's second line, its project not in the list while no one is signed in. */
export const PROJECT_SIGNED_OUT_LINE =
  "It isn't among the projects this browser can open while you're signed out. If it's in your account, sign in with the account that has it."; // v0.93.0: approved #19 (amend2)
