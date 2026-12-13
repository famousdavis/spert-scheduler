// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { AccountRow } from "@ui/account/core/content-form";

/**
 * `captured` (design 1e §3.3b "Rows", ruling 42; 1d §3.7 row 7): for each project in the account's list when its
 * session ended in this page, the LAST server-confirmed row this page received: the first load's server read, replaced
 * by each listener snapshot the driver delivers (the driver drops snapshots with pending writes, so every row it
 * passes up is confirmed). A project that left the list (deleted, revoked) is absent.
 *
 * **The hook point (`captureRows`) for the account load (WP4c):**
 * - `beginRows(uid)` when a session of `uid` settles (the session layer calls it);
 * - `captureRows.loaded(uid, rows)` with the first load's (or a re-fetch's) confirmed rows, replacing the list;
 * - `captureRows.received(uid, row)` with each confirmed listener row;
 * - `captureRows.left(uid, id)` when a project leaves the list.
 *
 * The session layer calls `captureFor(uid)` at row 7 of every sign-out and of a change of person (only when the uid is
 * L, the live uid), and the end step reads `capturedFor(L)`: absent when this page never had L's session in this load.
 * Only confirmed rows are kept. Page memory only.
 */

interface SessionRows {
  uid: string;
  rows: Map<string, AccountRow>;
}

let current: SessionRows | null = null;
const captured = new Map<string, AccountRow[]>();

/** A session of `uid` has settled in this page: its rows start empty. */
export function beginRows(uid: string): void {
  current = { uid, rows: new Map() };
}

function sessionOf(uid: string): Map<string, AccountRow> | null {
  return current && current.uid === uid ? current.rows : null;
}

export const captureRows = {
  /** The list load's rows (only confirmed ones are kept): the list as the account answered it. */
  loaded(uid: string, rows: readonly AccountRow[]): void {
    const map = sessionOf(uid);
    if (!map) return;
    map.clear();
    for (const row of rows) if (row.confirmed) map.set(row.id, row);
  },
  /** One confirmed row from a listener: replaces that project's row. */
  received(uid: string, row: AccountRow): void {
    const map = sessionOf(uid);
    if (map && row.confirmed) map.set(row.id, row);
  },
  /** The project left the list (deleted, revoked, left). */
  left(uid: string, id: string): void {
    sessionOf(uid)?.delete(id);
  },
};

/** The confirmed rows this page holds now for `uid`'s running session (the move's re-run of the phase reads them). */
export function currentRows(uid: string): AccountRow[] {
  return [...(sessionOf(uid)?.values() ?? [])];
}

/** Row 7: keeps `uid`'s current rows as its `captured`, when this page holds `uid`'s session. */
export function captureFor(uid: string): void {
  const map = sessionOf(uid);
  if (map) captured.set(uid, [...map.values()]);
}

/** The session's rows are let go (after row 7, at every session boundary). */
export function endRows(): void {
  current = null;
}

/** `captured` for L: absent when this page never had L's session in this load. */
export function capturedFor(uid: string): readonly AccountRow[] | undefined {
  return captured.get(uid);
}

/** Tests only. */
export function _resetCapturedRowsForTests(): void {
  current = null;
  captured.clear();
}
