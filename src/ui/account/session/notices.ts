// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { create } from "zustand";

/**
 * The session's notices (ACCOUNT-CONTRACT §8.2, §8.3, §11.1 rows 3 and 4; design 1d §3.7 "Terms sign-out and signed
 * out elsewhere"): they replace v0.92.3's three toasts. The session layer sets them; the notices slot shows them with
 * WP5's `TermsSignOutNotice` and `SignedOutElsewhereNotice` (placed by the frame), each with its "Got it".
 */

export interface TermsNotice {
  /** Something unsent could not be held: the notice adds `UNSENT_LOST_ADDENDUM`. */
  lost: boolean;
}

export interface ElsewhereNotice {
  /** Unsent changes were held: the notice adds `UNSENT_KEPT_ADDENDUM`. */
  held: boolean;
  lost: boolean;
}

interface NoticesState {
  terms: TermsNotice | null;
  elsewhere: ElsewhereNotice | null;
}

export const useAccountNoticesStore = create<NoticesState>(() => ({ terms: null, elsewhere: null }));

export function showTermsNotice(n: TermsNotice): void {
  useAccountNoticesStore.setState({ terms: n, elsewhere: null });
}

export function showElsewhereNotice(n: ElsewhereNotice): void {
  useAccountNoticesStore.setState({ elsewhere: n, terms: null });
}

export function dismissTermsNotice(): void {
  useAccountNoticesStore.setState({ terms: null });
}

export function dismissElsewhereNotice(): void {
  useAccountNoticesStore.setState({ elsewhere: null });
}

/** A signed-in settle: what the notices said about the last session is past. */
export function clearSessionNotices(): void {
  useAccountNoticesStore.setState({ terms: null, elsewhere: null });
}
