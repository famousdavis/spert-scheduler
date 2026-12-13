// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { Project } from "@domain/models/types";
import { candidateKey, type Candidate, type CandidateLabel } from "./candidates";
import {
  equalsRowWithId, fingerprint, ownedCounterpart, readStoredProject, recognised, rowRelation, type AccountRow,
  type CryptoLike,
} from "./content-form";
import { findHold, listHolds, removeHold, writeHold, type Hold, type ListedHold } from "./holds";
import { judgedWith, readJudged, writeJudged, type JudgedRecord } from "./judged";
import {
  LOCAL_NS, activeScenariosKey, collapsedSectionsKey, holdKey, projectKey, projectPrefix, sGet, sKeys, sRemove,
  type UploadSource,
} from "./keys";
import { NOT_GRANTED, type AccountLock } from "./locks";
import {
  addMovedLine, dropRecord, getDismissed, keptUnchanged, listRecords, pendingForAnyUid, readBrowserItem,
  removeBrowserItem, type ListedRecord,
} from "./records";
import { signedOutListedIds } from "./signed-out-list";

/**
 * The per-account phase (Step 1e §3.3 with 1f §2 and E8; BUILD-PLAN §1.4). At every settle of U, after the Terms check,
 * once the first account load is `ready` (list AND settings), under U's account lock (normal request). Every step is
 * idempotent. `rows` are the first load's rows; only server-confirmed ones are evidence (K7).
 *
 * 1. **Class:** U's namespace is **live** iff U is L, else **held**. Nothing is written.
 * 2. **Recognise** every `spert:project:U:*` (by prefix) and every hold of U. Unreadable keys are untouched, never
 *    offered, never recorded (I1).
 * 3. **Act.** Live: nothing is removed; each readable entry not already judged with its current fingerprint is judged
 *    (`owner` another person's: left for the end step, unrecorded; `owner = U` with an owned counterpart, or `owner`
 *    null and recognised: `end`; otherwise rescued, and recorded `rescued` only once its hold reads back); the judged
 *    record is written once, whole, then read back. Held: a recognised entry is removed; the rest are candidates.
 *    Holds: removed when recognised, when a rescued `owner = U` hold has an owned counterpart, or when an unsent hold of
 *    a shared project equals the readable row with its id. Anything with a `pending` record of any uid is excluded (K4).
 * 4. **Settings** (`spert:user-preferences:U`): never touched here (live: the end step; held: R13).
 * 5. **Upload records of U:** `pending` → returned for the retry (D21); `moved` → the item removed on a fingerprint
 *    match only, the record dropped, the removal counted in the moved line; `kept` whose copy is gone → dropped. **Run
 *    before step 3's removals** (L-02), so a moved held entry or hold is removed here and counted, never by step 3.
 * 6. **View state** (`spert-scheduler:active-scenarios:U`, `…:collapsed-sections:U`): held → removed; live → end step.
 * 7. **Candidates** from `local` (only what the signed-out list shows: `signedOutListedIds`, L-01), U's held namespace
 *    (held class only) and U's holds. Live entries never; their holds are.
 */

export interface PhaseInput {
  storage: Storage;
  /** U: the account that settled. */
  uid: string;
  /** L: `liveUid(storage)`. */
  liveUid: string | null;
  rows: readonly AccountRow[];
  lock: AccountLock;
  now?: () => number;
  newId?: () => string;
  crypto?: CryptoLike;
}

export interface PhaseResult {
  /** False only when the lock was not granted (a normal request always is). */
  granted: boolean;
  cls: "live" | "held";
  candidates: Candidate[];
  /** Keys removed at this phase. */
  removed: string[];
  /** Live entries rescued at this phase (or found already held with the same id and fingerprint). */
  rescued: { entryKey: string; holdKey: string }[];
  /** U's `pending` upload records, for the retry (D21). */
  pending: ListedRecord[];
  /** Keys that could not be read (never listed or offered). */
  unreadable: string[];
  /** Live class: whether the judged record wrote and read back. Null in the held class. */
  judgedWritten: boolean | null;
}

interface Ctx {
  storage: Storage;
  uid: string;
  rows: readonly AccountRow[];
  now: number;
  newId: () => string;
  crypto?: CryptoLike;
}

interface Entry {
  key: string;
  srcKey: string;
  project: Project;
  fp: string;
}

/** An `owner` that names a person; an empty string reads as none, as v0.92.3's `isCloudCopy` reads it. */
export const ownerOf = (owner: string | null | undefined): string | null =>
  typeof owner === "string" && owner !== "" ? owner : null;

/** Every key under `ns` with its migrated project and fingerprint; unreadable keys apart. */
export async function readEntries(
  storage: Storage,
  ns: string,
  cryptoImpl?: CryptoLike,
): Promise<{ entries: Entry[]; unreadable: string[] }> {
  const prefix = projectPrefix(ns);
  const entries: Entry[] = [];
  const unreadable: string[] = [];
  for (const key of sKeys(storage, prefix)) {
    const project = readStoredProject(sGet(storage, key));
    if (!project) {
      unreadable.push(key);
      continue;
    }
    entries.push({ key, srcKey: key.slice(prefix.length), project, fp: await fingerprint(project, cryptoImpl) });
  }
  return { entries, unreadable };
}

// ── Rescue (shared with the end step) ────────────────────────────────────────────────────────────────────────────

/**
 * Rescue (1d §3.3, ruling 24): a hold of the same `id` and `fp` that reads back is enough; otherwise a new `rescued`
 * hold, K5-stripped, written under a fresh id and read back. The hold's key, or null when storage refused it.
 */
export function rescueEntry(
  storage: Storage,
  uid: string,
  e: { project: Project; fp: string },
  now: number,
  newId: () => string,
): string | null {
  const existing = findHold(storage, uid, e.project.id, e.fp);
  if (existing) return existing.key;
  return writeHold(storage, uid, { kind: "rescued", project: e.project, fp: e.fp, at: now }, newId);
}

// ── Step 3, live ─────────────────────────────────────────────────────────────────────────────────────────────────

/** The live table's `end` rows (1f §2): `owner = U` with an owned counterpart; `owner` null and recognised. */
export function liveEnds(project: Project, rows: readonly AccountRow[], uid: string): boolean {
  return ownerOf(project.owner) === uid ? ownedCounterpart(project, rows, uid) !== undefined : recognised(project, rows, uid);
}

function judgeLive(ctx: Ctx, entries: readonly Entry[], out: PhaseResult): void {
  const rec: JudgedRecord = readJudged(ctx.storage, ctx.uid);
  for (const e of entries) {
    if (judgedWith(rec, e.key, e.fp)) continue;
    const owner = ownerOf(e.project.owner);
    if (owner !== null && owner !== ctx.uid) continue; // removed at the end step, never recorded
    if (liveEnds(e.project, ctx.rows, ctx.uid)) {
      rec[e.key] = { fp: e.fp, v: "end" };
      continue;
    }
    const hold = rescueEntry(ctx.storage, ctx.uid, e, ctx.now, ctx.newId);
    if (hold === null) continue; // refused: nothing recorded (ruling 24)
    rec[e.key] = { fp: e.fp, v: "rescued" };
    out.rescued.push({ entryKey: e.key, holdKey: hold });
  }
  out.judgedWritten = writeJudged(ctx.storage, ctx.uid, rec);
}

// ── Step 3, held and holds ───────────────────────────────────────────────────────────────────────────────────────

function removeRecognisedHeld(ctx: Ctx, entries: readonly Entry[], out: PhaseResult): void {
  for (const e of entries) {
    if (pendingForAnyUid(ctx.storage, "held", e.srcKey)) continue; // K4
    if (!recognised(e.project, ctx.rows, ctx.uid)) continue;
    removeBrowserItem(ctx.storage, ctx.uid, "held", e.srcKey);
    out.removed.push(e.key);
  }
}

/** The holds table's removal rows (1e §3.3, 1f §2). */
export function holdGoes(hold: Hold, rows: readonly AccountRow[], uid: string): boolean {
  if (recognised(hold.project, rows, uid)) return true;
  const owner = ownerOf(hold.owner);
  if (hold.kind === "rescued") return owner === uid && ownedCounterpart(hold.project, rows, uid) !== undefined;
  return owner !== null && owner !== uid && equalsRowWithId(hold.project, rows);
}

function settleHolds(ctx: Ctx, out: PhaseResult): void {
  const { holds, unreadable } = listHolds(ctx.storage, ctx.uid);
  out.unreadable.push(...unreadable);
  for (const h of holds) {
    if (pendingForAnyUid(ctx.storage, "hold", h.holdId)) continue; // K4
    if (!holdGoes(h.hold, ctx.rows, ctx.uid)) continue;
    removeHold(ctx.storage, h.key);
    out.removed.push(h.key);
  }
}

// ── Steps 5 and 6 ────────────────────────────────────────────────────────────────────────────────────────────────

function browserKeyOf(uid: string, src: UploadSource, srcKey: string): string {
  if (src === "hold") return holdKey(uid, srcKey);
  return projectKey(src === "local" ? LOCAL_NS : uid, srcKey);
}

async function resolveRecords(ctx: Ctx, out: PhaseResult): Promise<void> {
  let movedOut = 0;
  for (const r of listRecords(ctx.storage, ctx.uid)) {
    if (r.rec.state === "pending") {
      out.pending.push(r);
      continue;
    }
    const itemKey = browserKeyOf(ctx.uid, r.src, r.srcKey);
    if (r.rec.state === "kept") {
      if (sGet(ctx.storage, itemKey) === null) dropRecord(ctx.storage, ctx.uid, r.src, r.srcKey);
      continue;
    }
    const item = readBrowserItem(ctx.storage, ctx.uid, r.src, r.srcKey);
    if (item && (await fingerprint(item, ctx.crypto)) === r.rec.fp) {
      removeBrowserItem(ctx.storage, ctx.uid, r.src, r.srcKey);
      out.removed.push(itemKey);
      movedOut++;
    }
    dropRecord(ctx.storage, ctx.uid, r.src, r.srcKey);
  }
  if (movedOut > 0) addMovedLine(ctx.storage, movedOut, ctx.now);
}

function removeHeldViewState(ctx: Ctx, out: PhaseResult): void {
  for (const key of [activeScenariosKey(ctx.uid), collapsedSectionsKey(ctx.uid)]) {
    if (sGet(ctx.storage, key) === null) continue;
    sRemove(ctx.storage, key);
    out.removed.push(key);
  }
}

// ── Step 7: labels and candidates ────────────────────────────────────────────────────────────────────────────────

interface Labelled {
  label: CandidateLabel;
  counted: boolean;
}

/**
 * A row's label and count by its source's table (1d §3.4 `local` table, §3.3 held table; 1e/1f live table for a
 * rescued hold). Recognised entries never reach here.
 */
export function labelFor(
  project: Project,
  rows: readonly AccountRow[],
  uid: string,
  source: "local" | "held" | "rescued",
): Labelled {
  const owner = ownerOf(project.owner);
  if (owner !== null && owner !== uid) return { label: "shared", counted: false };
  const rel = rowRelation(project, rows, uid);
  if (rel === "counterpart") return { label: "mayAlready", counted: false };
  if (owner === null && rel === "member") return { label: "shared", counted: false };
  const label: CandidateLabel = source === "local" ? null : "savedWhileSignedIn";
  return { label, counted: owner === null };
}

function unsentLabel(hold: Hold, uid: string): Labelled & { sharedAlso: boolean } {
  const owner = ownerOf(hold.owner);
  return { label: "unsent", counted: true, sharedAlso: owner !== null && owner !== uid };
}

function candidateOf(source: UploadSource, srcKey: string, project: Project, l: Labelled & { sharedAlso?: boolean }, dismissed: Set<string>): Candidate {
  const key = candidateKey(source, srcKey);
  const c: Candidate = {
    source, key, srcKey, id: project.id, name: project.name, createdAt: project.createdAt,
    label: l.label, counted: l.counted, dismissed: dismissed.has(key),
  };
  if (l.sharedAlso) c.sharedAlso = true;
  return c;
}

/**
 * L-01 (fix round): the `local` entries the signed-out list shows (`signedOutListedIds`, a non-writing twin of
 * `LocalStorageRepository("local").list()`), never a prefix scan: an unlisted key below WI-130's floor is unidentified
 * (I1). An unreadable one is not an entry (I1).
 */
async function readSignedOutEntries(storage: Storage, cryptoImpl?: CryptoLike): Promise<Entry[]> {
  const entries: Entry[] = [];
  for (const id of new Set(signedOutListedIds(storage))) {
    const key = projectKey(LOCAL_NS, id);
    const project = readStoredProject(sGet(storage, key));
    if (project) entries.push({ key, srcKey: id, project, fp: await fingerprint(project, cryptoImpl) });
  }
  return entries;
}

async function localCandidates(ctx: Ctx, dismissed: Set<string>): Promise<Candidate[]> {
  const out: Candidate[] = [];
  for (const e of await readSignedOutEntries(ctx.storage, ctx.crypto)) {
    if (pendingForAnyUid(ctx.storage, "local", e.srcKey)) continue;
    if (keptUnchanged(ctx.storage, ctx.uid, "local", e.srcKey, e.fp)) continue;
    if (recognised(e.project, ctx.rows, ctx.uid)) continue;
    out.push(candidateOf("local", e.srcKey, e.project, labelFor(e.project, ctx.rows, ctx.uid, "local"), dismissed));
  }
  return out;
}

async function heldCandidates(ctx: Ctx, dismissed: Set<string>): Promise<Candidate[]> {
  const out: Candidate[] = [];
  for (const e of (await readEntries(ctx.storage, ctx.uid, ctx.crypto)).entries) {
    if (pendingForAnyUid(ctx.storage, "held", e.srcKey)) continue;
    if (recognised(e.project, ctx.rows, ctx.uid)) continue;
    out.push(candidateOf("held", e.srcKey, e.project, labelFor(e.project, ctx.rows, ctx.uid, "held"), dismissed));
  }
  return out;
}

function holdLabel(h: ListedHold, ctx: Ctx): Labelled & { sharedAlso?: boolean } {
  if (h.hold.kind === "unsent") return unsentLabel(h.hold, ctx.uid);
  return labelFor({ ...h.hold.project, owner: h.hold.owner }, ctx.rows, ctx.uid, "rescued");
}

function holdCandidates(ctx: Ctx, dismissed: Set<string>): Candidate[] {
  const out: Candidate[] = [];
  for (const h of listHolds(ctx.storage, ctx.uid).holds) {
    if (pendingForAnyUid(ctx.storage, "hold", h.holdId)) continue;
    if (holdGoes(h.hold, ctx.rows, ctx.uid)) continue;
    out.push(candidateOf("hold", h.holdId, h.hold.project, holdLabel(h, ctx), dismissed));
  }
  return out;
}

// ── The phase ────────────────────────────────────────────────────────────────────────────────────────────────────

async function runLocked(ctx: Ctx, cls: "live" | "held"): Promise<PhaseResult> {
  const out: PhaseResult = {
    granted: true, cls, candidates: [], removed: [], rescued: [], pending: [], unreadable: [], judgedWritten: null,
  };
  // L-02 (fix round): step 5 runs BEFORE step 3's removals. A moved item's copy in the account recognises it (rung (c):
  // its createdAt, name and content), so step 3 would remove a moved held entry or hold first, uncounted, and step 5
  // would then find it gone. Resolved first, every item a `moved` record licenses goes by R1's fingerprint match and is
  // counted in the moved line; step 3 sees only what is left. Step 3 never removes a `local` item, the only kind a
  // `kept` record names, so step 5's other rows are unchanged by the order. One step-3 row does change (FL-02): a live
  // entry not judged at its current fingerprint (its judged-record write was refused earlier) whose rescued hold was
  // moved, and whose moved copy is not among the confirmed rows, is rescued again into a new hold and offered again,
  // where the old order reused the moved hold. Conservative: the content stays and nothing is lost.
  await resolveRecords(ctx, out);
  const own = await readEntries(ctx.storage, ctx.uid, ctx.crypto);
  out.unreadable.push(...own.unreadable);
  if (cls === "live") judgeLive(ctx, own.entries, out);
  else removeRecognisedHeld(ctx, own.entries, out);
  settleHolds(ctx, out);
  if (cls === "held") removeHeldViewState(ctx, out);
  const dismissed = getDismissed(ctx.storage, ctx.uid);
  out.candidates = [
    ...(await localCandidates(ctx, dismissed)),
    ...(cls === "held" ? await heldCandidates(ctx, dismissed) : []),
    ...holdCandidates(ctx, dismissed),
  ];
  return out;
}

/** The per-account phase for U. */
export async function runAccountPhase(input: PhaseInput): Promise<PhaseResult> {
  const cls = input.uid === input.liveUid ? "live" : "held";
  const ctx: Ctx = {
    storage: input.storage,
    uid: input.uid,
    rows: input.rows,
    now: (input.now ?? Date.now)(),
    newId: input.newId ?? (() => crypto.randomUUID()),
    crypto: input.crypto,
  };
  const result = await input.lock(input.uid, "normal", () => runLocked(ctx, cls));
  if (result === NOT_GRANTED) {
    return { granted: false, cls, candidates: [], removed: [], rescued: [], pending: [], unreadable: [], judgedWritten: null };
  }
  return result;
}
