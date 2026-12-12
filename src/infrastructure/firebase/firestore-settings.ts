// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * The account's settings document, `spertscheduler_settings/{uid}` (v0.93.0, ACCT26; design 1d §3.6 with 1f ruling
 * 49 and erratum E7; `projectOrder` 1c §3.9).
 *
 * - **Read** from the server only (`getDocFromServer`), in three states: an absent document is `ready({})`; ANY error
 *   is `unreachable`, never `{}` (T15). Each field is validated alone (WI-68's per-field read); a value this build
 *   cannot read is left out and never written back (the account keeps no retained map: a merge write leaves it on
 *   the server untouched).
 * - **The per-device keys** (`theme`, `suppressLocalStorageWarning`, `storeFullSimulationData`) live in this browser
 *   only. An account document that still holds one (written by v0.92.x) is ignored on read and never sent (E7).
 * - **Writes** are merges that name only what changed (`setDoc(ref, changed, { merge: true })`), never the whole
 *   document, so a key this build does not know, and `projectOrder`, stay as they are.
 *
 * Every function reads `db` at the moment of use (the live binding, `firebase.ts`).
 */

import {
  arrayRemove,
  arrayUnion,
  deleteField,
  doc,
  getDocFromServer,
  setDoc,
} from "firebase/firestore";
import { db } from "./firebase";
import { sanitizeForFirestore } from "./firestore-sanitize";
import type { UserPreferences } from "@domain/models/types";
import { readPreferencesPerField } from "@infrastructure/persistence/preferences-repository";

export const SETTINGS_COL = "spertscheduler_settings";

/** Kept in this browser only, signed in or out (ruling 49, E7). */
export const PER_DEVICE_KEYS = [
  "theme",
  "suppressLocalStorageWarning",
  "storeFullSimulationData",
] as const satisfies readonly (keyof UserPreferences)[];

/** The optional account keys absent from the defaults: a reset deletes them (1d §3.6 "Reset"). */
export const RESET_DELETED_KEYS = [
  "globalCalendar",
  "defaultHolidayCountry",
  "targetFinishGreenPct",
  "targetFinishAmberPct",
] as const satisfies readonly (keyof UserPreferences)[];

/** An account id in `projectOrder` is at most 64 characters (1c §3.9). */
const PROJECT_ORDER_ID_MAX = 64;

type PerDeviceKey = (typeof PER_DEVICE_KEYS)[number];

/** The account's values: every account-held preference it holds and can read, and its project order. */
export type AccountSettingsValues = Partial<Omit<UserPreferences, PerDeviceKey>> & {
  projectOrder?: string[];
};

export type SettingsRead =
  | { state: "ready"; values: AccountSettingsValues }
  | { state: "unreachable"; error: unknown };

const isPerDevice = (key: string): boolean => (PER_DEVICE_KEYS as readonly string[]).includes(key);

/** The stored order's well-formed ids; the sanitiser (`project-order.ts`) decides the rest at use. */
function readProjectOrder(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw.filter(
    (id): id is string => typeof id === "string" && id.length > 0 && id.length <= PROJECT_ORDER_ID_MAX,
  );
}

/** The account's values from a stored document: per field, per-device keys dropped (E7). */
export function accountValuesFrom(data: unknown): AccountSettingsValues {
  const { valid } = readPreferencesPerField(data);
  const values: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(valid)) {
    if (!isPerDevice(key)) values[key] = value;
  }
  const order = readProjectOrder((data as Record<string, unknown> | null | undefined)?.projectOrder);
  if (order) values.projectOrder = order;
  return values as AccountSettingsValues;
}

function settingsRef(uid: string) {
  if (!db) throw new Error("Firestore not initialized");
  return doc(db, SETTINGS_COL, uid);
}

/** Reads the account's settings from the server (K7). Never throws. */
export async function readSettings(uid: string): Promise<SettingsRead> {
  try {
    const snap = await getDocFromServer(settingsRef(uid));
    if (!snap.exists()) return { state: "ready", values: {} };
    return { state: "ready", values: accountValuesFrom(snap.data()) };
  } catch (error) {
    return { state: "unreachable", error };
  }
}

/**
 * Writes the changed account keys only, as a merge. A per-device key is never sent (E7); a key whose value is
 * `undefined` is deleted (it was cleared). Nothing to send: no write. Rejects when the write fails.
 */
export async function mergeSettings(uid: string, changed: Partial<UserPreferences>): Promise<void> {
  const data: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(changed)) {
    if (isPerDevice(key)) continue;
    data[key] = value === undefined ? deleteField() : sanitizeForFirestore(value);
  }
  if (Object.keys(data).length === 0) return;
  await setDoc(settingsRef(uid), data, { merge: true });
}

/**
 * Reset (signed in): the defaults for every account key, as a merge, and `deleteField()` for the four optional keys
 * the defaults lack. Never a per-device key (E7), never `projectOrder`. Rejects when the write fails.
 */
export async function resetSettings(uid: string, defaults: UserPreferences): Promise<void> {
  const data: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(defaults)) {
    if (isPerDevice(key) || value === undefined) continue;
    data[key] = sanitizeForFirestore(value);
  }
  for (const key of RESET_DELETED_KEYS) data[key] = deleteField();
  await setDoc(settingsRef(uid), data, { merge: true });
}

/** Adds an account id to `projectOrder` (create, clone, sample, imports, the upload's create). */
export async function appendProjectOrder(uid: string, id: string): Promise<void> {
  await setDoc(settingsRef(uid), { projectOrder: arrayUnion(id) }, { merge: true });
}

/** Removes an account id from `projectOrder` (delete, Leave). */
export async function removeFromProjectOrder(uid: string, id: string): Promise<void> {
  await setDoc(settingsRef(uid), { projectOrder: arrayRemove(id) }, { merge: true });
}

/** Writes the whole order (a drag), as a merge: every other key stays. */
export async function writeProjectOrder(uid: string, ids: readonly string[]): Promise<void> {
  await setDoc(settingsRef(uid), { projectOrder: [...ids] }, { merge: true });
}
