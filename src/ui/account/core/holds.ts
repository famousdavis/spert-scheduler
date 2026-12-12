// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { Project } from "@domain/models/types";
import { SCHEMA_VERSION } from "@domain/models/types";
import { k5Strip, migrateStored } from "./content-form";
import { holdKey, holdPrefix, isPlainObject, sGet, sJSON, sKeys, sRemove, sSetReadBack } from "./keys";

/**
 * Holds (Step 1d §3.3 "Rescue", §3.5 "Records and holds"; 1e §3.3): `spert-scheduler:acct:hold:{uid}:{holdId}` =
 * `{ kind, id, owner, name, createdAt, at, fp, project }`, `project` K5-stripped and stored at the current schema.
 * Two kinds: `unsent` (a sign-out's unsent changes, §3.7) and `rescued` (a live cache entry the account lacks, §3.3).
 *
 * A hold is **never written over**: a key found present takes a new id. A write is read back, and only a hold that
 * reads back counts as written (ruling 24): a refused write records nothing.
 */

export type HoldKind = "unsent" | "rescued";

export interface Hold {
  kind: HoldKind;
  /** The held project's id. */
  id: string;
  /** The held project's `owner` when it was held. */
  owner: string | null;
  name: string;
  createdAt: string;
  /** When it was held (ms). */
  at: number;
  /** The project's fingerprint (`content-form.ts`). */
  fp: string;
  project: Project;
}

export interface ListedHold {
  key: string;
  holdId: string;
  hold: Hold;
}

function asHold(v: unknown): Hold | null {
  if (!isPlainObject(v)) return null;
  const { kind, id, owner, at, fp } = v;
  if (kind !== "unsent" && kind !== "rescued") return null;
  if (typeof id !== "string" || typeof fp !== "string" || typeof at !== "number") return null;
  if (owner !== null && typeof owner !== "string") return null;
  const project = migrateStored(v.project);
  if (!project) return null;
  return { kind, id, owner, name: project.name, createdAt: project.createdAt, at, fp, project };
}

/** The hold at `key`, migrated; null when absent or unreadable (never listed or offered, I1). */
export function readHold(storage: Storage, key: string): Hold | null {
  return asHold(sJSON(storage, key));
}

/** This uid's holds: the readable ones, and the keys that could not be read. */
export function listHolds(storage: Storage, uid: string): { holds: ListedHold[]; unreadable: string[] } {
  const prefix = holdPrefix(uid);
  const holds: ListedHold[] = [];
  const unreadable: string[] = [];
  for (const key of sKeys(storage, prefix)) {
    const hold = readHold(storage, key);
    if (hold) holds.push({ key, holdId: key.slice(prefix.length), hold });
    else unreadable.push(key);
  }
  return { holds, unreadable };
}

/** A hold of `uid`, of either kind, with this `id` and `fp` that reads back (1e §3.3b step 2 d; the rescue's skip). */
export function findHold(storage: Storage, uid: string, id: string, fp: string): ListedHold | undefined {
  return listHolds(storage, uid).holds.find((h) => h.hold.id === id && h.hold.fp === fp);
}

export interface NewHold {
  kind: HoldKind;
  /** The project as it is now (any `_owner`, `_members` and results are stripped here). */
  project: Project;
  fp: string;
  at: number;
}

/** How many fresh ids a write tries when each one it draws is already a key: a bound, never reached in practice. */
const MAX_ID_TRIES = 8;

/**
 * Writes a new hold under a fresh id (never over a present key), then reads it back. Returns the hold's key, or null
 * when storage refused it (nothing is recorded then).
 */
export function writeHold(storage: Storage, uid: string, h: NewHold, newId: () => string): string | null {
  const project = { ...k5Strip(h.project), schemaVersion: SCHEMA_VERSION };
  const value = JSON.stringify({
    kind: h.kind, id: project.id, owner: project.owner, name: project.name, createdAt: project.createdAt,
    at: h.at, fp: h.fp, project,
  });
  for (let i = 0; i < MAX_ID_TRIES; i++) {
    const key = holdKey(uid, newId());
    if (sGet(storage, key) !== null) continue;
    return sSetReadBack(storage, key, value) ? key : null;
  }
  return null;
}

export function removeHold(storage: Storage, key: string): void {
  sRemove(storage, key);
}
