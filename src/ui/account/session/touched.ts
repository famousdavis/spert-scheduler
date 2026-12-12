// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * "Touched while signed out" (v0.93.0, ACCT26; ACCOUNT-CONTRACT §7.2): the ids of this browser's own (`local`)
 * projects created or edited in THIS page since the last sign-out. Forgotten at every sign-out and at every signed-in
 * settle. Page memory only; the account provider marks it from the store's save and create events while signed out.
 */

const touched = new Set<string>();

export function markTouched(id: string): void {
  touched.add(id);
}

export function touchedIds(): ReadonlySet<string> {
  return new Set(touched);
}

export function forgetTouched(): void {
  touched.clear();
}
