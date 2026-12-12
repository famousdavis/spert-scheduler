// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { create } from "zustand";
import type { Candidate } from "@ui/account/core/candidates";
import type { UploadResultRow } from "@ui/account/components/types";

/**
 * The signed-in account's own state in this page (v0.93.0, ACCT26; ACCOUNT-CONTRACT §7; design 1d §3.5, 1e §3.3):
 * the per-account phase's candidates, for the Account dialog's line and "Review…", the candidates notice and the
 * upload dialog; and the upload dialog itself (open, first-visit line, "Moving…", the result screen). Page memory
 * only, for ONE session: `uid` names it, and every session end empties it (`resetAccountState`).
 */

export interface UploadState {
  open: boolean;
  /** D10's first visit after the release: the dialog adds the first-visit line. */
  firstVisit: boolean;
  moving: boolean;
  /** The result screen's rows; null while choosing or moving. */
  result: UploadResultRow[] | null;
}

export interface AccountState {
  /** The session the candidates belong to; null signed out, restoring, or before the phase ran. */
  uid: string | null;
  candidates: Candidate[];
  upload: UploadState;
}

const CLOSED: UploadState = { open: false, firstVisit: false, moving: false, result: null };

export const useAccountStateStore = create<AccountState>(() => ({ uid: null, candidates: [], upload: CLOSED }));

/** The phase's candidates for `uid`'s session. */
export function setCandidates(uid: string, candidates: Candidate[]): void {
  useAccountStateStore.setState({ uid, candidates });
}

/** "Don't show again for these": the given keys are marked dismissed in memory (the caller stored them). */
export function markDismissed(keys: readonly string[]): void {
  const set = new Set(keys);
  useAccountStateStore.setState((s) => ({
    candidates: s.candidates.map((c) => (set.has(c.key) ? { ...c, dismissed: true } : c)),
  }));
}

/** Opens the upload dialog (Review…, the line's Review…, D10 or the interactive auto-open). */
export function openUpload(firstVisit = false): void {
  useAccountStateStore.setState({ upload: { open: true, firstVisit, moving: false, result: null } });
}

export function setMoving(moving: boolean): void {
  useAccountStateStore.setState((s) => ({ upload: { ...s.upload, moving } }));
}

export function showResult(result: UploadResultRow[]): void {
  useAccountStateStore.setState((s) => ({ upload: { ...s.upload, moving: false, result } }));
}

export function closeUploadDialog(): void {
  useAccountStateStore.setState({ upload: CLOSED });
}

/** Every session end: nothing of the ended session's account stays in memory. */
export function resetAccountState(): void {
  useAccountStateStore.setState({ uid: null, candidates: [], upload: CLOSED });
}
