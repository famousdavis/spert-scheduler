// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { isPlainObject, judgedKey, sJSON, sRemove, sSetJSONReadBack } from "./keys";

/**
 * The judged record (Step 1e §3.3, ruling 37): `spert-scheduler:acct:judged:{L}` = `{ [entryKey]: { fp, v } }`, kept
 * for the live uid L only. `end` is written from confirmed rows; `rescued` only once its hold reads back. Written once
 * per phase, whole, then read back; removed by the end step. A refused write leaves entries to be judged again (R19).
 */

export type Verdict = "end" | "rescued";
export interface Judgement {
  fp: string;
  v: Verdict;
}
export type JudgedRecord = Record<string, Judgement>;

function asJudgement(v: unknown): Judgement | null {
  if (!isPlainObject(v) || typeof v.fp !== "string") return null;
  return v.v === "end" || v.v === "rescued" ? { fp: v.fp, v: v.v } : null;
}

/** The record's readable entries; anything else reads as empty. */
export function readJudged(storage: Storage, uid: string): JudgedRecord {
  const raw = sJSON(storage, judgedKey(uid));
  const out: JudgedRecord = {};
  if (!isPlainObject(raw)) return out;
  for (const [key, value] of Object.entries(raw)) {
    const j = asJudgement(value);
    if (j) out[key] = j;
  }
  return out;
}

/** Writes the whole record and reads it back; false when storage refused it. */
export function writeJudged(storage: Storage, uid: string, record: JudgedRecord): boolean {
  return sSetJSONReadBack(storage, judgedKey(uid), record);
}

/** Whether the record holds `entryKey` with this fingerprint. */
export function judgedWith(record: JudgedRecord, entryKey: string, fp: string): boolean {
  return record[entryKey]?.fp === fp;
}

export function removeJudged(storage: Storage, uid: string): void {
  sRemove(storage, judgedKey(uid));
}
