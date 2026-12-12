// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * Every browser key of Scheduler's account model (ACCT26 stage 4, v0.93.0; BUILD-PLAN §1.1), the Web Lock's name, the
 * key parsers, and `Storage` helpers that never throw. Every new key is under `spert-scheduler:acct:`.
 *
 * | Key | Holds |
 * |---|---|
 * | `spert-scheduler:acct:boot` | `{ oldMode, liveSignal, sameLoad, resultsStripped? }` (boot phase, once) |
 * | `spert-scheduler:acct:first-report` | JSON: the uid auth first reported in the boot load, or `null` (once) |
 * | `spert-scheduler:acct:hint` | `"1"` while a session may live here |
 * | `spert-scheduler:acct:pending-acceptance` | `{ uid, version }`, `uid` possibly `'*'` (K6) |
 * | `spert-scheduler:acct:hold:{uid}:{holdId}` | a hold, never written over |
 * | `spert-scheduler:acct:upload:{uid}:{src}:{srcKey}` | an upload record |
 * | `spert-scheduler:acct:judged:{L}` | the live cache's judged record |
 * | `spert-scheduler:acct:d10` | `"consumed"` |
 * | `spert-scheduler:acct:dismissed:{uid}` | candidate keys dismissed by "Don't show again for these" |
 * | `spert-scheduler:acct:moved-line` | `{ n, date }` |
 *
 * Keys of earlier releases that this one reads are named below them. Nothing here imports React or Firebase.
 */

export const ACCT_PREFIX = "spert-scheduler:acct:";
export const BOOT_KEY = `${ACCT_PREFIX}boot`;
export const FIRST_REPORT_KEY = `${ACCT_PREFIX}first-report`;
export const HINT_KEY = `${ACCT_PREFIX}hint`;
export const PENDING_ACCEPTANCE_KEY = `${ACCT_PREFIX}pending-acceptance`;
export const HOLD_PREFIX = `${ACCT_PREFIX}hold:`;
export const UPLOAD_PREFIX = `${ACCT_PREFIX}upload:`;
export const JUDGED_PREFIX = `${ACCT_PREFIX}judged:`;
export const D10_KEY = `${ACCT_PREFIX}d10`;
export const D10_CONSUMED = "consumed";
export const DISMISSED_PREFIX = `${ACCT_PREFIX}dismissed:`;
export const MOVED_LINE_KEY = `${ACCT_PREFIX}moved-line`;

/** The per-account Web Lock (K3): the phase (normal), the end step (`ifAvailable`), each move. */
export const accountLockName = (uid: string): string => `spert-scheduler:account:${uid}`;

export const holdPrefix = (uid: string): string => `${HOLD_PREFIX}${uid}:`;
export const holdKey = (uid: string, holdId: string): string => `${holdPrefix(uid)}${holdId}`;
export const judgedKey = (uid: string): string => `${JUDGED_PREFIX}${uid}`;
export const dismissedKey = (uid: string): string => `${DISMISSED_PREFIX}${uid}`;

/** Where a candidate (and its upload record) comes from: `local`, a held namespace entry, or a hold. */
export type UploadSource = "local" | "held" | "hold";
const SOURCES: readonly UploadSource[] = ["local", "held", "hold"];
export const isUploadSource = (v: unknown): v is UploadSource =>
  typeof v === "string" && (SOURCES as readonly string[]).includes(v);

export const uploadPrefix = (uid: string): string => `${UPLOAD_PREFIX}${uid}:`;
export const uploadKey = (uid: string, src: UploadSource, srcKey: string): string =>
  `${uploadPrefix(uid)}${src}:${srcKey}`;

// ── Keys earlier releases wrote, which this one reads ────────────────────────────────────────────────────────────

/** v0.12.0–v0.92.3's storage choice, raw `"cloud"` or anything else. Kept, read only by the boot record. */
export const STORAGE_MODE_KEY = "spert:storage-mode";
/** The stored Terms acceptance (the version string). */
export const TOS_ACCEPTED_KEY = "spert_tos_accepted_version";
/** Retired (P8): `"true"` while an acceptance write was owed. Its successor is the pending-acceptance record (K6). */
export const TOS_WRITE_PENDING_KEY = "spert_tos_write_pending";

/** This browser's signed-out namespace. */
export const LOCAL_NS = "local";

export const projectPrefix = (ns: string): string => `spert:project:${ns}:`;
export const projectKey = (ns: string, id: string): string => `${projectPrefix(ns)}${id}`;
export const projectIndexKey = (ns: string): string => `spert:project-index:${ns}`;
export const preferencesKey = (ns: string): string => `spert:user-preferences:${ns}`;
export const activeScenariosKey = (ns: string): string => `spert-scheduler:active-scenarios:${ns}`;
export const collapsedSectionsKey = (ns: string): string => `spert-scheduler:collapsed-sections:${ns}`;

// ── Parsers ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** `spert:project:{ns}:{id}` → its namespace and id. The index (`spert:project-index:*`) never matches. */
export function parseProjectKey(key: string): { ns: string; id: string } | null {
  const prefix = "spert:project:";
  if (!key.startsWith(prefix)) return null;
  const rest = key.slice(prefix.length);
  const colon = rest.indexOf(":");
  if (colon <= 0) return null;
  const id = rest.slice(colon + 1);
  return id === "" ? null : { ns: rest.slice(0, colon), id };
}

/** `…hold:{uid}:{holdId}` → its uid and hold id. A Firebase uid holds no colon. */
export function parseHoldKey(key: string): { uid: string; holdId: string } | null {
  if (!key.startsWith(HOLD_PREFIX)) return null;
  const rest = key.slice(HOLD_PREFIX.length);
  const colon = rest.indexOf(":");
  if (colon <= 0 || colon === rest.length - 1) return null;
  return { uid: rest.slice(0, colon), holdId: rest.slice(colon + 1) };
}

/** `…upload:{uid}:{src}:{srcKey}` → its parts; `srcKey` may hold colons. */
export function parseUploadKey(key: string): { uid: string; src: UploadSource; srcKey: string } | null {
  if (!key.startsWith(UPLOAD_PREFIX)) return null;
  const rest = key.slice(UPLOAD_PREFIX.length);
  const a = rest.indexOf(":");
  const b = a < 0 ? -1 : rest.indexOf(":", a + 1);
  if (a <= 0 || b < 0) return null;
  const src = rest.slice(a + 1, b);
  const srcKey = rest.slice(b + 1);
  return isUploadSource(src) && srcKey !== "" ? { uid: rest.slice(0, a), src, srcKey } : null;
}

// ── Storage that never throws ────────────────────────────────────────────────────────────────────────────────────

export function sGet(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

/** False when storage refused the write (full or unavailable). */
export function sSet(storage: Storage, key: string, value: string): boolean {
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

/** Writes, then reads back: true only when the stored value is exactly `value`. */
export function sSetReadBack(storage: Storage, key: string, value: string): boolean {
  return sSet(storage, key, value) && sGet(storage, key) === value;
}

export function sRemove(storage: Storage, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    // Nothing that can be reached to remove.
  }
}

function keysByIndex(storage: Storage): string[] {
  const out: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k !== null) out.push(k);
  }
  return out;
}

/**
 * Every key, as a snapshot (safe to remove while walking). A browser's `localStorage` lists its keys as own properties,
 * which is linear in Firefox where `key(i)` is not (`local-storage-repository.ts`, review 31); any other `Storage`
 * (a test's fake) is walked by index.
 */
export function sAllKeys(storage: Storage): string[] {
  try {
    const own = Object.keys(storage);
    if (own.length === storage.length && own.every((k) => storage.getItem(k) !== null)) return own;
    return keysByIndex(storage);
  } catch {
    return [];
  }
}

export function sKeys(storage: Storage, prefix: string): string[] {
  return sAllKeys(storage).filter((k) => k.startsWith(prefix));
}

/** The parsed JSON at `key`, or `undefined` when absent or not JSON. The caller checks the shape. */
export function sJSON(storage: Storage, key: string): unknown {
  const raw = sGet(storage, key);
  if (raw === null) return undefined;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return undefined;
  }
}

/** Writes `value` as JSON and reads it back; false when it cannot be serialised or storage refused it. */
export function sSetJSONReadBack(storage: Storage, key: string, value: unknown): boolean {
  let raw: string;
  try {
    raw = JSON.stringify(value);
  } catch {
    return false;
  }
  return sSetReadBack(storage, key, raw);
}

export const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
