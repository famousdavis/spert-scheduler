// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { UserPreferences } from "@domain/models/types";
import { DEFAULT_USER_PREFERENCES } from "@domain/models/types";
import { UserPreferencesSchema } from "@domain/schemas/preferences.schema";
// v0.45.3 — UID-namespaced preferences keys (sibling pattern to
// local-storage-repository.ts M4). Pre-v0.45.3 used a single shared key
// `spert:user-preferences`, which let User A's preferences leak into
// User B's session on a shared device when User A's session ended
// without an explicit sign-out (crash, tab close).
//
// v0.93.0 (ACCT26; design 1d §3.6, 1f ruling 49, E7): this browser's settings
// live under `spert:user-preferences:local` only, signed in or out. Signed
// out, the whole object, as before. Signed in, the account's settings live in
// memory (`use-preferences-store.ts`), and only the three per-device keys are
// written here, one key at a time (`savePerDeviceKey`). Nothing is written
// under a uid again; a uid's key from an earlier release is never read here.
const KEY_BASE = "spert:user-preferences";
const LEGACY_KEY = KEY_BASE; // pre-v0.45.3 unscoped key
/** The one namespace this module writes. */
const PREFERENCES_NAMESPACE = "local";
const LOCAL_KEY = `${KEY_BASE}:${PREFERENCES_NAMESPACE}`;

/**
 * The per-device settings (1d §3.6, 1f ruling 49, E7): kept in this browser only, in `:local`, signed in or out, and
 * never sent to the account. Every other preference is account-held while signed in.
 */
export const PER_DEVICE_KEYS = [
  "theme",
  "suppressLocalStorageWarning",
  "storeFullSimulationData",
] as const satisfies readonly (keyof UserPreferences)[];

export type PerDeviceKey = (typeof PER_DEVICE_KEYS)[number];

/** Read → write-and-verify → delete migration of the pre-v0.45.3 legacy
 *  key into the `local` namespace. Read-before-delete ordering means a
 *  mid-migration crash leaves the data under BOTH keys (recoverable),
 *  never under neither. Idempotent. */
let legacyMigrationDone = false;
export function migrateLegacyPreferencesToLocal(): void {
  if (legacyMigrationDone) return;
  legacyMigrationDone = true;

  const value = localStorage.getItem(LEGACY_KEY);
  if (value === null) return;

  // The legacy key shape collides with the new namespaced key when
  // namespace === "" — but namespace defaults to "local" and is never empty,
  // so `LEGACY_KEY === KEY_BASE` is structurally distinct from
  // `${KEY_BASE}:local`. Safe.
  const targetKey = `${KEY_BASE}:local`;
  try {
    localStorage.setItem(targetKey, value);
    if (localStorage.getItem(targetKey) === value) {
      localStorage.removeItem(LEGACY_KEY);
    }
  } catch {
    // Quota exceeded — leave the legacy key in place; the next boot retries.
  }
}

// Run the migration at module load. Tests that need a clean slate can call
// `_resetLegacyPreferencesMigrationForTests()`.
if (typeof localStorage !== "undefined") {
  migrateLegacyPreferencesToLocal();
}

export function _resetLegacyPreferencesMigrationForTests(): void {
  legacyMigrationDone = false;
}

// -- WI-68: forward compatibility --------------------------------------------
//
// A preference VALUE a newer release writes but this copy does not know — say a
// `defaultDistributionType` it has never heard of — used to cost the user EVERY other
// preference. One `safeParse` ran over the whole object and a single bad field
// returned `DEFAULT_USER_PREFERENCES` in full, so date format, theme and trial
// count all reverted; the next save then wrote that reset over the stored copy
// (and, in cloud mode, over every other device's).
//
// The read is now per field. A field that fails its own schema falls back to
// its default AT RUNTIME, and its RAW value is RETAINED so that an unrelated
// save writes it back untouched. A field the user actually changes drops its
// retained value, because the user's choice is now the newer one.
//
// This protects copies built from here on. An older copy still wipes.

/** Raw values of known preference keys this copy could not read. */
export type RetainedPreferences = Record<string, unknown>;

/** Keyed by storage namespace. Since v0.93.0 only "local" is written: the
 *  account side keeps no retained map (1d §3.6: unread server values are never
 *  written, because its writes are merges of the changed keys only). */
const retainedByNamespace = new Map<string, RetainedPreferences>();

const PREFERENCE_KEYS = Object.keys(
  UserPreferencesSchema.shape
) as (keyof UserPreferences)[];

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export interface TolerantPreferencesRead {
  /** The fields this copy can use. Spread over the defaults for a runtime
   *  object, or used as-is where a partial is wanted (the cloud load). */
  valid: Partial<UserPreferences>;
  /** Raw values of KNOWN keys that were present and unreadable.
   *
   *  ⚠️ Unknown KEYS are deliberately NOT retained. The
   *  `spertscheduler_settings` rule validates with `keys().hasOnly([...])`, so
   *  a single key outside the deployed allowlist would make EVERY preferences
   *  save for that user fail with PERMISSION_DENIED. Dropping an unknown key
   *  costs exactly what it already costs today; writing one back could cost
   *  the user every future preference change.
   *
   *  ⚠️ That applies to the LOCAL read too, and not merely for symmetry:
   *  `retainedByNamespace` is ONE map shared with the cloud driver, so a key
   *  retained from localStorage lands in the next cloud `setDoc` payload and
   *  fails `hasOnly` there. Retaining unknown keys locally is the same hazard
   *  by a longer route. */
  retained: RetainedPreferences;
}

/** Parse a stored preferences object one field at a time. Pure. */
export function readPreferencesPerField(stored: unknown): TolerantPreferencesRead {
  const valid: Record<string, unknown> = {};
  const retained: RetainedPreferences = {};
  if (!isPlainRecord(stored)) return { valid, retained };

  for (const key of PREFERENCE_KEYS) {
    const present = Object.hasOwn(stored, key);
    const result = UserPreferencesSchema.shape[key].safeParse(stored[key]);
    if (result.success) {
      if (present) valid[key] = result.data;
    } else if (present) {
      retained[key] = stored[key];
    }
  }
  return { valid, retained };
}

/** Replace the retained entries for a namespace with what this load found. */
export function setRetainedPreferences(
  namespace: string,
  retained: RetainedPreferences
): void {
  if (Object.keys(retained).length === 0) {
    retainedByNamespace.delete(namespace);
    return;
  }
  retainedByNamespace.set(namespace, { ...retained });
}

export function getRetainedPreferences(namespace: string): RetainedPreferences {
  return retainedByNamespace.get(namespace) ?? {};
}

/** The user has chosen a value for these keys, so the retained ones are stale. */
export function dropRetainedPreferences(
  namespace: string,
  keys: Iterable<string>
): void {
  const current = retainedByNamespace.get(namespace);
  if (!current) return;
  for (const key of keys) delete current[key];
  if (Object.keys(current).length === 0) retainedByNamespace.delete(namespace);
}

/** Called by `resetPreferences` BEFORE it saves, and on sign-out cleanup, so a
 *  reset really does write nothing but the defaults. */
export function clearRetainedPreferences(namespace: string): void {
  retainedByNamespace.delete(namespace);
}

/** The map outlives `localStorage.clear()`, which tests reach for in
 *  `beforeEach`. Without this, one test's retained value is written back by the
 *  next test's save. */
export function _resetRetainedPreferencesForTests(): void {
  retainedByNamespace.clear();
}

/** The document to persist: the runtime preferences, with the values this copy
 *  could not read written back over them. */
export function withRetainedPreferences(
  namespace: string,
  prefs: UserPreferences
): Record<string, unknown> {
  return { ...prefs, ...getRetainedPreferences(namespace) };
}

/** The namespace whose settings this module reads and writes: always "local" since v0.93.0. */
export function activePreferencesNamespace(): string {
  return PREFERENCES_NAMESPACE;
}

/** WI-113: the settings this browser keeps under `namespace` — a signed-in user's uid, or "local" — or null when
 *  it keeps none, read by key whatever the active namespace is, and without touching the values WI-68 retains
 *  (owner ruling, 2026-10-16). */
export function readStoredPreferences(namespace: string): UserPreferences | null {
  const raw = localStorage.getItem(`${KEY_BASE}:${namespace}`);
  if (!raw) return null;
  try {
    return { ...DEFAULT_USER_PREFERENCES, ...readPreferencesPerField(JSON.parse(raw)).valid };
  } catch {
    return null;
  }
}

/** This browser's settings (`:local`), as a whole object; records the values this copy could not read. */
export function loadPreferences(): UserPreferences {
  const namespace = PREFERENCES_NAMESPACE;
  const raw = localStorage.getItem(LOCAL_KEY);
  if (!raw) {
    clearRetainedPreferences(namespace);
    return { ...DEFAULT_USER_PREFERENCES };
  }

  try {
    const { valid, retained } = readPreferencesPerField(JSON.parse(raw));
    setRetainedPreferences(namespace, retained);
    if (import.meta.env.DEV && Object.keys(retained).length > 0) {
      console.warn(
        "User preferences: these values are not understood by this version and " +
          "will be left as they are:",
        Object.keys(retained)
      );
    }
    return { ...DEFAULT_USER_PREFERENCES, ...valid };
  } catch {
    clearRetainedPreferences(namespace);
    return { ...DEFAULT_USER_PREFERENCES };
  }
}

/** `changedKeys` are the keys the user just chose a value for; their retained
 *  raw values are dropped so the user's choice wins. Omit it for a save that
 *  changes nothing (the cloud echo), which must preserve them. */
export function savePreferences(
  prefs: UserPreferences,
  changedKeys?: Iterable<string>
): void {
  const namespace = PREFERENCES_NAMESPACE;
  if (changedKeys) dropRetainedPreferences(namespace, changedKeys);
  localStorage.setItem(
    LOCAL_KEY,
    JSON.stringify(withRetainedPreferences(namespace, prefs))
  );
}

/**
 * Signed in (v0.93.0; design 1d §3.6 "Writes", ruling 25): writes ONE per-device key into `:local` by a raw
 * read-modify-write. Absent → `{ [key]: value }`; a plain JSON object → that object with only `key` set, every other
 * key and value exactly as stored (unreadable values and unknown keys included); anything else (not JSON, not an
 * object) → nothing is written, and the change applies in memory for the session. Never `readStoredPreferences`
 * (which returns defaults plus the readable values) and never the in-memory object, which holds the account's values.
 * Returns whether it wrote.
 */
export function savePerDeviceKey(key: keyof UserPreferences, value: unknown): boolean {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (raw === null) {
      localStorage.setItem(LOCAL_KEY, JSON.stringify({ [key]: value }));
      return true;
    }
    const stored: unknown = JSON.parse(raw);
    if (!isPlainRecord(stored)) return false;
    localStorage.setItem(LOCAL_KEY, JSON.stringify({ ...stored, [key]: value }));
    return true;
  } catch {
    return false;
  }
}

/** The readable values `:local` holds for `keys` (per field, as `readPreferencesPerField` reads them). */
export function readLocalKeys<K extends keyof UserPreferences>(
  keys: readonly K[]
): Partial<Pick<UserPreferences, K>> {
  const out: Partial<Pick<UserPreferences, K>> = {};
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (raw === null) return out;
    const { valid } = readPreferencesPerField(JSON.parse(raw));
    for (const key of keys) {
      if (Object.hasOwn(valid, key)) out[key] = valid[key] as UserPreferences[K];
    }
  } catch {
    // Not JSON: no readable value.
  }
  return out;
}
