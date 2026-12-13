// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { TOS_VERSION } from "@app/legal-constants";
import { acceptedSchemaVersion } from "./content-form";
import {
  BOOT_KEY, FIRST_REPORT_KEY, HINT_KEY, LOCAL_NS, PENDING_ACCEPTANCE_KEY, STORAGE_MODE_KEY, TOS_ACCEPTED_KEY,
  TOS_WRITE_PENDING_KEY, isPlainObject, parseProjectKey, sAllKeys, sGet, sJSON, sRemove, sSet, sSetJSONReadBack,
  sSetReadBack,
} from "./keys";

/**
 * The boot phase (Step 1d §3.1, 1e §3.1 "Auth's first report"; BUILD-PLAN §1.2). Once per browser, at module load of
 * the persistence layer. It never throws and writes only absent records, the hint, and the results strip.
 *
 * - `spert-scheduler:acct:boot` = `{ oldMode, liveSignal, sameLoad }`, once (absent only). `oldMode` is `cloud` when
 *   `spert:storage-mode` reads `"cloud"`; `liveSignal` when a stored acceptance of any version is present or
 *   `spert_tos_write_pending === "true"`; `sameLoad` is this page load's token.
 * - **The hint** is written from `liveSignal` in the load that writes the boot record.
 * - **A left `spert_tos_write_pending === "true"`** becomes the pending-acceptance record `{ uid: '*', version }` in
 *   that load (verify once by reading); the retired key itself is deleted on a LATER load (P8).
 * - **The results strip** (W-S10, ruling 29), while `resultsStripped` is absent: every `spert:project:{uid}:*` key
 *   whose uid is not `local`, a JSON object with a `scenarios` array that the repository's version check accepts, loses
 *   every scenario's `simulationResults`, keeping every other key in its order; `setItem` in place; on a throw the key
 *   is left. No read-back, no restore. Then `resultsStripped: true`.
 * - **Auth's first report** (`writeFirstReport`): the uid (or `null`) of the first call of the `onAuthStateChanged`
 *   callback, written once, only if absent, and only in the page load that wrote the boot record (`sameLoad`).
 * - **The live uid** (`liveUid`): `first-report` when the boot record says `oldMode = cloud` and `first-report` is a
 *   uid; otherwise there is none. Both records are written once, so it never changes.
 */

export type OldMode = "cloud" | "local";

export interface BootRecord {
  oldMode: OldMode;
  liveSignal: boolean;
  sameLoad: string;
  resultsStripped?: true;
}

/** The boot record, or null when absent or unreadable. */
export function readBoot(storage: Storage): BootRecord | null {
  const v = sJSON(storage, BOOT_KEY);
  if (!isPlainObject(v)) return null;
  const { oldMode, liveSignal, sameLoad, resultsStripped } = v;
  if ((oldMode !== "cloud" && oldMode !== "local") || typeof liveSignal !== "boolean" || typeof sameLoad !== "string") {
    return null;
  }
  return resultsStripped === true ? { oldMode, liveSignal, sameLoad, resultsStripped } : { oldMode, liveSignal, sameLoad };
}

// ── This page load ───────────────────────────────────────────────────────────────────────────────────────────────

/** The token of the boot record THIS page load wrote, or null when it wrote none (an earlier load did, or refused). */
let thisLoadWroteBoot: string | null = null;
/** `writeFirstReport` acts at the first call of the auth callback only. */
let firstReportCalled = false;

/** The token of the boot record this page load wrote, or null. */
export function bootWrittenThisLoad(): string | null {
  return thisLoadWroteBoot;
}

/** Tests only: start a new page load. */
export function _resetBootLoadForTests(): void {
  thisLoadWroteBoot = null;
  firstReportCalled = false;
}

// ── The phase ────────────────────────────────────────────────────────────────────────────────────────────────────

export interface BootOptions {
  now?: () => number;
  /** This page load's token (default `crypto.randomUUID()`). */
  token?: () => string;
}

function computeBoot(storage: Storage, sameLoad: string): BootRecord {
  return {
    oldMode: sGet(storage, STORAGE_MODE_KEY) === "cloud" ? "cloud" : "local",
    liveSignal: sGet(storage, TOS_ACCEPTED_KEY) !== null || sGet(storage, TOS_WRITE_PENDING_KEY) === "true",
    sameLoad,
  };
}

/** Writes the boot record when absent; true when THIS call wrote it (and it reads back). */
function writeBootIfAbsent(storage: Storage, token: string): boolean {
  if (sGet(storage, BOOT_KEY) !== null) return false;
  const record = computeBoot(storage, token);
  if (!sSetJSONReadBack(storage, BOOT_KEY, record)) return false;
  thisLoadWroteBoot = token;
  if (record.liveSignal) writeHint(storage);
  if (sGet(storage, TOS_WRITE_PENDING_KEY) === "true" && readPendingAcceptance(storage) === null) {
    writePendingAcceptance(storage, "*", TOS_VERSION);
  }
  return true;
}

/** Strips `simulationResults` from one stored uid-namespace value; leaves anything it may not touch. */
function stripOne(storage: Storage, key: string): void {
  const raw = sGet(storage, key);
  if (raw === null) return;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return;
  }
  if (!isPlainObject(parsed) || !Array.isArray(parsed.scenarios) || acceptedSchemaVersion(parsed) === null) return;
  let changed = false;
  for (const scenario of parsed.scenarios as unknown[]) {
    if (isPlainObject(scenario) && "simulationResults" in scenario) {
      delete scenario.simulationResults;
      changed = true;
    }
  }
  if (changed) sSet(storage, key, JSON.stringify(parsed)); // on a throw the key is left (no read-back, no restore)
}

/** The results strip over every uid namespace (never `local`, never an index key). */
export function stripResults(storage: Storage): void {
  for (const key of sAllKeys(storage)) {
    const parsed = parseProjectKey(key);
    if (parsed && parsed.ns !== LOCAL_NS) stripOne(storage, key);
  }
}

function markStripped(storage: Storage): void {
  const boot = readBoot(storage);
  if (boot && !boot.resultsStripped) sSetJSONReadBack(storage, BOOT_KEY, { ...boot, resultsStripped: true });
}

/** P8: the retired write-pending flag goes on a load later than the one that wrote the boot record. */
function retireWritePending(storage: Storage, wroteNow: boolean): void {
  if (!wroteNow && readBoot(storage) !== null) sRemove(storage, TOS_WRITE_PENDING_KEY);
}

/** The boot phase. Never throws. */
export function runBootPhase(storage: Storage, opts: BootOptions = {}): void {
  try {
    const token = (opts.token ?? (() => crypto.randomUUID()))();
    const wroteNow = writeBootIfAbsent(storage, token);
    retireWritePending(storage, wroteNow);
    if (!readBoot(storage)?.resultsStripped) {
      stripResults(storage);
      markStripped(storage);
    }
  } catch {
    // The boot phase never throws: whatever it could not do, the next load does.
  }
}

// ── Auth's first report and the live uid ─────────────────────────────────────────────────────────────────────────

/**
 * At the first call of the `onAuthStateChanged` callback (before the Terms check): the reported uid, or null. Written
 * once, only when absent, and only in the page load that wrote the boot record. Later calls do nothing.
 */
export function writeFirstReport(storage: Storage, uid: string | null): void {
  if (firstReportCalled) return;
  firstReportCalled = true;
  const boot = readBoot(storage);
  if (!boot || thisLoadWroteBoot === null || boot.sameLoad !== thisLoadWroteBoot) return;
  if (sGet(storage, FIRST_REPORT_KEY) !== null) return;
  sSetReadBack(storage, FIRST_REPORT_KEY, JSON.stringify(uid));
}

/** `undefined` when absent or unreadable; otherwise the uid, or null for "nobody". */
export function readFirstReport(storage: Storage): string | null | undefined {
  const v = sJSON(storage, FIRST_REPORT_KEY);
  if (v === null) return null;
  return typeof v === "string" && v !== "" ? v : undefined;
}

/** L: the first report's uid when the boot recorded `oldMode = cloud`; otherwise null. */
export function liveUid(storage: Storage): string | null {
  if (readBoot(storage)?.oldMode !== "cloud") return null;
  const first = readFirstReport(storage);
  return typeof first === "string" ? first : null;
}

// ── The hint ─────────────────────────────────────────────────────────────────────────────────────────────────────

export function readHint(storage: Storage): boolean {
  return sGet(storage, HINT_KEY) === "1";
}

/** False when storage refused it. */
export function writeHint(storage: Storage): boolean {
  return sSetReadBack(storage, HINT_KEY, "1");
}

export function removeHint(storage: Storage): void {
  sRemove(storage, HINT_KEY);
}

// ── The pending acceptance (K6) ──────────────────────────────────────────────────────────────────────────────────

export interface PendingAcceptance {
  /** The account it is owed for, or `'*'`: verify once, by reading, for whoever signs in next. */
  uid: string;
  version: string;
}

export function readPendingAcceptance(storage: Storage): PendingAcceptance | null {
  const v = sJSON(storage, PENDING_ACCEPTANCE_KEY);
  if (!isPlainObject(v) || typeof v.uid !== "string" || v.uid === "" || typeof v.version !== "string") return null;
  return { uid: v.uid, version: v.version };
}

/** False when storage refused it. */
export function writePendingAcceptance(storage: Storage, uid: string, version: string): boolean {
  return sSetJSONReadBack(storage, PENDING_ACCEPTANCE_KEY, { uid, version });
}

/** The record when it is owed for exactly this uid (not `'*'`). */
export function pendingAcceptanceFor(storage: Storage, uid: string): PendingAcceptance | null {
  const p = readPendingAcceptance(storage);
  return p && p.uid === uid ? p : null;
}

/** Removes the record only when its uid is `uid` (T6: a change of person never removes another's). */
export function removePendingAcceptanceFor(storage: Storage, uid: string): void {
  if (readPendingAcceptance(storage)?.uid === uid) sRemove(storage, PENDING_ACCEPTANCE_KEY);
}

export function removePendingAcceptance(storage: Storage): void {
  sRemove(storage, PENDING_ACCEPTANCE_KEY);
}
