// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/** The localStorage key holding the storage the user chose: "cloud", or anything else for local storage. */
export const STORAGE_MODE_KEY = "spert:storage-mode";

/**
 * The storage the user chose, as this browser keeps it — not the storage in effect, which is local while nobody is
 * signed in. ACCT26 (v0.92.2): read by StorageProvider, and by AuthProvider's message for a session that ends on its
 * own, which must say what a sign-out did with local storage chosen (owner ruling, 2026-12-06 (ACCT26 D5)). Its own
 * module because StorageProvider imports AuthProvider.
 */
export function readPersistedStorageMode(): "local" | "cloud" {
  return localStorage.getItem(STORAGE_MODE_KEY) === "cloud" ? "cloud" : "local";
}
