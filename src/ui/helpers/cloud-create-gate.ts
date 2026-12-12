// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import {
  ACTIVITY_IMPORT_WAITS_FOR_ACCOUNT, CREATE_WAITS_FOR_ACCOUNT, PROJECT_IMPORT_WAITS_FOR_ACCOUNT,
} from "@ui/account/words";

/**
 * WI-112 (v0.76.10) — the words and the screen-reader wiring for the controls that create a project,
 * greyed out while the first cloud load runs (`useCloudCreateBlocked`). Kept apart from that hook so a
 * section that only shows them does not import the store.
 *
 * v0.93.0 (ACCT26): the Dashboard's line and both import lines are William's approved lines #7 and #9
 * (`APPROVED-WORDS-sch-v0.93.0.md`), held in `@ui/account/words`; the gate is "restoring, or signed in with the
 * account's first load not ready". The other lines here are unchanged (no approved replacement).
 *
 * ⚠️ None of them promises anything about time: the load can be slow, or end in failure — and when it
 * fails the controls come back too, so "until … ends" is true in both cases, where "until your
 * projects have loaded" would not be. And none says "your projects": once the projects arrive the
 * user's settings are still loading, and the controls are still greyed.
 */

/** The Dashboard's line under its greyed-out buttons (v0.93.0: approved line #7). */
export const CLOUD_CREATE_CONTROLS_NOTE = CREATE_WAITS_FOR_ACCOUNT;

/** The New Project window's line, when the window was opened before the load began. */
export const CLOUD_CREATE_WAIT_NOTE = "A new project can’t be created until loading from cloud storage ends.";

/**
 * Settings' Import Activities' line, under its greyed-out button — for EVERY project it can import
 * into, a new one or one already on the list (owner ruling, 2026-10-09): an import into a project
 * already on the list was not sent to the cloud then either, and the load could undo it (found in review).
 */
export const CLOUD_IMPORT_WAIT_NOTE = ACTIVITY_IMPORT_WAITS_FOR_ACCOUNT;

/**
 * Import Projects' line — under Settings' greyed-out Choose File, and under the Dashboard toolbar's greyed-out
 * Import (v0.86.1) — for as long as an import would be refused: from the start of a cloud load until every load
 * has ended and the user's settings are in (WI-113). The words it replaces
 * said the projects were still loading — false once they were on screen and only the settings were still on their
 * way — and promised that the button would come back (owner ruling, 2026-10-10).
 */
export const CLOUD_PROJECT_IMPORT_WAIT_NOTE = PROJECT_IMPORT_WAITS_FOR_ACCOUNT;

/**
 * The second line when a file is refused AS IT IS PICKED, under the note's own words — a file can reach Import
 * Projects while Choose File (or the Dashboard's Import) is greyed out only from a file window opened before the
 * loading began (owner ruling, 2026-10-10). The words it replaces asked the user to wait for "sync".
 */
export const CLOUD_PROJECT_IMPORT_PICK_AGAIN = "Choose the file again when loading has ended.";

/**
 * The toast when Load Sample's build lands while the first cloud load runs, and nothing is added. A
 * toast and not the note: the user may have left the Dashboard, and the note, by then.
 */
export const SAMPLE_NOT_ADDED_MESSAGE =
  "The sample wasn’t added because loading from cloud storage hadn’t ended. Press Load Sample again when it has.";

/**
 * `aria-describedby` naming the reason while a control is unavailable, nothing otherwise — so a
 * screen reader hears why a greyed-out button does nothing. Spread it, as ActivityEditModal's
 * `saveBlockedAria` is, which keeps the condition out of the component.
 */
export function describedByWhile(unavailable: boolean, reasonId: string): { "aria-describedby"?: string } {
  return unavailable ? { "aria-describedby": reasonId } : {};
}
