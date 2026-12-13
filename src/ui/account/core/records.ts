// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { Project } from "@domain/models/types";
import { fingerprint, readStoredProject, type CryptoLike } from "./content-form";
import { readHold } from "./holds";
import {
  DISMISSED_PREFIX, LOCAL_NS, MOVED_LINE_KEY, UPLOAD_PREFIX, dismissedKey, holdKey, isPlainObject, parseUploadKey,
  projectIndexKey, projectKey, sGet, sJSON, sKeys, sRemove, sSetJSONReadBack, sSetReadBack, uploadKey, uploadPrefix,
  type UploadSource,
} from "./keys";

/**
 * Upload records, browser copies, dismissals and the moved line (Step 1d §3.5; ACCOUNT-CONTRACT §7.1, §7.4;
 * BUILD-PLAN §1.6). Nothing here touches the network: the move's network half (WP4) calls these.
 *
 * Record: `spert-scheduler:acct:upload:{uid}:{src}:{srcKey}` = `{ accountId, at, fp, state, name }`, `src ∈ local |
 * held | hold`, `srcKey` the project id (`local`, `held`) or the hold id. A Scheduler project is one document (P1), so
 * a record holds no content: a retry creates only while the browser item still matches `fp`.
 *
 * **No branch removes a browser item unless it still matches the record's fingerprint** (R1): not Close, not a `moved`
 * record found at the phase. On a mismatch the record is dropped and the item stays, a candidate again.
 */

export type UploadState = "pending" | "moved" | "kept";

export interface UploadRecord {
  /** The id this browser minted for the account copy. */
  accountId: string;
  at: number;
  /** The item's fingerprint when the record was written: what the move sends. */
  fp: string;
  state: UploadState;
  /** The item's name then, for a result line after the item is gone. */
  name: string;
}

export interface ListedRecord {
  uid: string;
  src: UploadSource;
  srcKey: string;
  rec: UploadRecord;
}

function asRecord(v: unknown): UploadRecord | null {
  if (!isPlainObject(v)) return null;
  const { accountId, at, fp, state, name } = v;
  if (typeof accountId !== "string" || accountId === "" || typeof at !== "number" || typeof fp !== "string") {
    return null;
  }
  if (state !== "pending" && state !== "moved" && state !== "kept") return null;
  return { accountId, at, fp, state, name: typeof name === "string" ? name : "" };
}

export function getRecord(storage: Storage, uid: string, src: UploadSource, srcKey: string): UploadRecord | null {
  return asRecord(sJSON(storage, uploadKey(uid, src, srcKey)));
}

function listUnder(storage: Storage, prefix: string): ListedRecord[] {
  const out: ListedRecord[] = [];
  for (const key of sKeys(storage, prefix)) {
    const parsed = parseUploadKey(key);
    const rec = parsed ? asRecord(sJSON(storage, key)) : null;
    if (parsed && rec) out.push({ ...parsed, rec });
  }
  return out;
}

/** This account's readable upload records. Never another account's. */
export function listRecords(storage: Storage, uid: string): ListedRecord[] {
  return listUnder(storage, uploadPrefix(uid)).filter((r) => r.uid === uid);
}

/** Every account's readable upload records. */
export function listAllRecords(storage: Storage): ListedRecord[] {
  return listUnder(storage, UPLOAD_PREFIX);
}

/** K4 (C4): a `pending` record of ANY account excludes its item from every candidate list. */
export function pendingForAnyUid(storage: Storage, src: UploadSource, srcKey: string): boolean {
  return listAllRecords(storage).some((r) => r.src === src && r.srcKey === srcKey && r.rec.state === "pending");
}

/**
 * Step 1 of a move: the `pending` record, written before anything is sent, then read back. Null when storage refused
 * it (the item fails with `REASON_FAILED`).
 */
export function writePending(
  storage: Storage,
  uid: string,
  src: UploadSource,
  srcKey: string,
  item: { fp: string; name: string; at: number },
  newId: () => string,
): UploadRecord | null {
  const rec: UploadRecord = { accountId: newId(), at: item.at, fp: item.fp, state: "pending", name: item.name };
  return sSetJSONReadBack(storage, uploadKey(uid, src, srcKey), rec) ? rec : null;
}

function setState(storage: Storage, uid: string, src: UploadSource, srcKey: string, from: UploadState, to: UploadState): boolean {
  const rec = getRecord(storage, uid, src, srcKey);
  if (!rec || rec.state !== from) return false;
  return sSetJSONReadBack(storage, uploadKey(uid, src, srcKey), { ...rec, state: to });
}

/** Step 5 of a move: `pending` → `moved`. False when there is no pending record, or storage refused it. */
export function markMoved(storage: Storage, uid: string, src: UploadSource, srcKey: string): boolean {
  return setState(storage, uid, src, srcKey, "pending", "moved");
}

/** "Keep a copy in this browser": `moved` → `kept`, keeping the fingerprint of the content the move sent. */
export function markKept(storage: Storage, uid: string, src: UploadSource, srcKey: string): boolean {
  return setState(storage, uid, src, srcKey, "moved", "kept");
}

export function dropRecord(storage: Storage, uid: string, src: UploadSource, srcKey: string): void {
  sRemove(storage, uploadKey(uid, src, srcKey));
}

/** A `kept` record of `uid` for this item whose fingerprint is the item's current one (K4: not a candidate). */
export function keptUnchanged(storage: Storage, uid: string, src: UploadSource, srcKey: string, fp: string): boolean {
  const rec = getRecord(storage, uid, src, srcKey);
  return rec?.state === "kept" && rec.fp === fp;
}

/**
 * C-01 (fix round; contract §7.4): the ids of this browser's `local` projects that are kept copies, for the signed-out
 * marker (`KEPT_COPY_MARKER`). A kept copy is an item with a `kept` record of any account whose content still matches
 * the record's fingerprint, by `keptUnchanged`, the same rule that keeps it off that account's candidate list (K4).
 * Once edited it is a candidate again, and it is no longer marked.
 */
export async function keptCopyIds(storage: Storage, cryptoImpl?: CryptoLike): Promise<Set<string>> {
  const out = new Set<string>();
  for (const r of listAllRecords(storage)) {
    if (r.src !== "local" || r.rec.state !== "kept" || out.has(r.srcKey)) continue;
    const item = readBrowserItem(storage, r.uid, "local", r.srcKey);
    if (item && keptUnchanged(storage, r.uid, "local", r.srcKey, await fingerprint(item, cryptoImpl))) {
      out.add(r.srcKey);
    }
  }
  return out;
}

// ── Browser copies ───────────────────────────────────────────────────────────────────────────────────────────────

/** The browser item a record names: a `local` key, a held key of `uid`, or a hold of `uid`; null when absent or unreadable. */
export function readBrowserItem(storage: Storage, uid: string, src: UploadSource, srcKey: string): Project | null {
  if (src === "hold") return readHold(storage, holdKey(uid, srcKey))?.project ?? null;
  return readStoredProject(sGet(storage, projectKey(src === "local" ? LOCAL_NS : uid, srcKey)));
}

function dropFromIndex(storage: Storage, ns: string, id: string): void {
  const index = sJSON(storage, projectIndexKey(ns));
  if (!Array.isArray(index) || !index.every((x) => typeof x === "string")) return; // an index this version cannot read
  if (!index.includes(id)) return;
  sSetReadBack(storage, projectIndexKey(ns), JSON.stringify(index.filter((x) => x !== id)));
}

/** Removes the browser item a record names (a project key leaves its namespace's index too). */
export function removeBrowserItem(storage: Storage, uid: string, src: UploadSource, srcKey: string): void {
  if (src === "hold") {
    sRemove(storage, holdKey(uid, srcKey));
    return;
  }
  const ns = src === "local" ? LOCAL_NS : uid;
  sRemove(storage, projectKey(ns, srcKey));
  dropFromIndex(storage, ns, srcKey);
}

/** Removes the browser copy only when it is present and still matches `fp` (R1). True when it was removed. */
export async function removeBrowserCopyOnMatch(
  storage: Storage,
  uid: string,
  src: UploadSource,
  srcKey: string,
  fp: string,
  cryptoImpl?: CryptoLike,
): Promise<boolean> {
  const item = readBrowserItem(storage, uid, src, srcKey);
  if (!item || (await fingerprint(item, cryptoImpl)) !== fp) return false;
  removeBrowserItem(storage, uid, src, srcKey);
  return true;
}

export interface CloseResult {
  /** Removed from this browser on a fingerprint match. */
  removed: { src: UploadSource; srcKey: string }[];
  /** Kept as copies (`local` rows only). */
  kept: { src: UploadSource; srcKey: string }[];
  /** Left in place: edited since the move (fingerprint mismatch) or already gone. Their records are dropped. */
  left: { src: UploadSource; srcKey: string }[];
}

/**
 * The result screen's Close (§3.5 "At Close"; contract §7.4). For each moved item: with `keepLocal`, a `local` row is
 * kept (its record `kept`); every other moved row (and every `local` row without it) goes on a fingerprint match and
 * its record goes; on a mismatch the record goes and the item stays, a candidate again. A held row or a hold is never
 * kept. When anything was removed, the moved line is added to (`addMovedLine`), dated `now`.
 */
export async function closeMove(
  storage: Storage,
  uid: string,
  moved: readonly { src: UploadSource; srcKey: string }[],
  opts: { keepLocal: boolean; now: number; crypto?: CryptoLike },
): Promise<CloseResult> {
  const out: CloseResult = { removed: [], kept: [], left: [] };
  for (const m of moved) {
    const rec = getRecord(storage, uid, m.src, m.srcKey);
    if (rec?.state !== "moved") continue;
    if (opts.keepLocal && m.src === "local" && markKept(storage, uid, m.src, m.srcKey)) {
      out.kept.push(m);
      continue;
    }
    const gone = await removeBrowserCopyOnMatch(storage, uid, m.src, m.srcKey, rec.fp, opts.crypto);
    dropRecord(storage, uid, m.src, m.srcKey);
    (gone ? out.removed : out.left).push(m);
  }
  if (out.removed.length > 0) addMovedLine(storage, out.removed.length, opts.now);
  return out;
}

// ── Dismissals ───────────────────────────────────────────────────────────────────────────────────────────────────

export function getDismissed(storage: Storage, uid: string): Set<string> {
  const v = sJSON(storage, dismissedKey(uid));
  return new Set(Array.isArray(v) ? v.filter((k): k is string => typeof k === "string") : []);
}

/** "Don't show again for these". False when storage refused it. */
export function addDismissed(storage: Storage, uid: string, keys: readonly string[]): boolean {
  const all = getDismissed(storage, uid);
  for (const k of keys) all.add(k);
  return sSetJSONReadBack(storage, dismissedKey(uid), [...all]);
}

/** Every uid with a dismissal list (for tests and the enumerator's exceptions). */
export function dismissalKeys(storage: Storage): string[] {
  return sKeys(storage, DISMISSED_PREFIX);
}

// ── The moved line (§7.4, P3, C5) ────────────────────────────────────────────────────────────────────────────────

export interface MovedLine {
  n: number;
  /** ISO 8601 time of the latest move; the caller formats it. */
  date: string;
}

export function readMovedLine(storage: Storage): MovedLine | null {
  const v = sJSON(storage, MOVED_LINE_KEY);
  if (!isPlainObject(v) || typeof v.n !== "number" || typeof v.date !== "string") return null;
  return Number.isInteger(v.n) && v.n > 0 ? { n: v.n, date: v.date } : null;
}

/** `n` more items moved out of this browser, dated by this (the latest) move. False when storage refused it. */
export function addMovedLine(storage: Storage, n: number, now: number): boolean {
  if (!Number.isInteger(n) || n < 1) return true;
  const prev = readMovedLine(storage);
  return sSetJSONReadBack(storage, MOVED_LINE_KEY, { n: (prev?.n ?? 0) + n, date: new Date(now).toISOString() });
}

/** "Got it". */
export function removeMovedLine(storage: Storage): void {
  sRemove(storage, MOVED_LINE_KEY);
}
