// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { LOCAL_NS, projectIndexKey, projectKey, projectPrefix, sGet, sKeys } from "./keys";

/**
 * The ids the signed-out list shows, read without writing (v0.93.0 fix round, L-01; Step 1 §2.2, kept by 1b §11;
 * contract I1): a twin of `new LocalStorageRepository("local").list()` that never stores the index again.
 *
 * `list()` shows the index's ids whose key is stored, then every stored id the index leaves out whose value parses at
 * schema 21 or higher (WI-130's `isRecoverable`), in ascending order of id. An unlisted key below that floor is a
 * v0.12.0–v0.42.5 cloud mirror copy of a project the cloud stopped naming, possibly another person's: it is
 * **unidentified** (I1), never shown signed out, so it is never offered, counted or removed by a move either.
 *
 * The account phase reads its `local` candidates from exactly this set, never from a prefix scan. A uid namespace is
 * still read by prefix (design 1b §3.3 step 2, contract correction C12): there the person's own `owner`-null work is
 * unindexed after a v0.92.3 cloud-mode sign-out. `signed-out-list.test.ts` pins this function equal to `list()`.
 */

/** WI-130's floor, as `local-storage-repository.ts` states it (`RECOVERABLE_SCHEMA_VERSION`). */
const RECOVERABLE_SCHEMA_VERSION = 21;

/** WI-130's `isRecoverable`: a stored value the index leaves out is listed again when it parses at schema ≥ 21. */
function isRecoverable(raw: string | null): boolean {
  if (raw === null) return false;
  try {
    const parsed: unknown = JSON.parse(raw);
    const schemaVersion =
      typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>).schemaVersion : undefined;
    return typeof schemaVersion === "number" && schemaVersion >= RECOVERABLE_SCHEMA_VERSION;
  } catch {
    return false;
  }
}

/** The stored index as `list()` reads it: an array, else none. */
function readIndex(storage: Storage): unknown[] {
  const raw = sGet(storage, projectIndexKey(LOCAL_NS));
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** The ids `new LocalStorageRepository("local").list()` returns, in its order. Writes nothing. */
export function signedOutListedIds(storage: Storage): string[] {
  const ids = readIndex(storage).map(String);
  const kept = ids.filter((id) => sGet(storage, projectKey(LOCAL_NS, id)) !== null);
  const named = new Set(ids);
  const prefix = projectPrefix(LOCAL_NS);
  const unlisted: string[] = [];
  for (const key of sKeys(storage, prefix)) {
    const id = key.slice(prefix.length);
    if (id !== "" && !named.has(id) && isRecoverable(sGet(storage, key))) unlisted.push(id);
  }
  unlisted.sort((a, b) => (a < b ? -1 : 1));
  return kept.length === ids.length && unlisted.length === 0 ? ids : [...kept, ...unlisted];
}
