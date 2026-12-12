// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { INVITE_SESSION_KEY } from "@app/constants";
import type { FirestoreDriver } from "@infrastructure/firebase/firestore-driver";
import type { Project } from "@domain/models/types";
import { liveUid } from "@ui/account/core/boot";
import { consumeD10, d10Decision, shouldOpenAfterInteractiveSignIn, type Candidate } from "@ui/account/core/candidates";
import { fingerprint, type AccountRow } from "@ui/account/core/content-form";
import { NOT_GRANTED, withAccountLock, type AccountLock } from "@ui/account/core/locks";
import { runAccountPhase } from "@ui/account/core/phase";
import {
  addDismissed, addMovedLine, closeMove, dropRecord, getRecord, markMoved, readBrowserItem, removeBrowserCopyOnMatch,
  writePending, type ListedRecord, type UploadRecord,
} from "@ui/account/core/records";
import type { UploadSource } from "@ui/account/core/keys";
import type { MoveOutcome, UploadResultRow } from "@ui/account/components/types";
import { currentRows } from "./captured-rows";
import { SESSION_ENDED, currentSessionEnd, sessionGeneration, untilSessionEnds } from "./session-end";
import { useSessionStore } from "./session-store";
import { reloadAccountList } from "./account-load";
import {
  closeUploadDialog, markDismissed, openUpload, setCandidates, setMoving, showResult, useAccountStateStore,
} from "./account-state";

/**
 * The per-account phase and the move, as the running session runs them (v0.93.0, ACCT26; BUILD-PLAN §1.4, §1.6; design
 * 1d §3.5; 1e §3.3; ACCOUNT-CONTRACT §7). WP1's pure steps (`core/`) do the work; this module runs them for the session
 * that is signed in NOW, with the account's driver, and drops every result of a session that has ended.
 *
 * - **The phase** runs once the first load is `ready`, under the account lock, with that load's rows. Its `pending`
 *   upload records are retried (D21: steps 2–5, no result screen, the browser copy removed on a fingerprint match).
 *   Then D10 and the interactive auto-open decide whether the upload dialog opens by itself.
 * - **The move** runs under the account lock: per item the `pending` record (read back), the server read of the id
 *   this account minted, the create on a fingerprint match only, `projectOrder`, `moved`. A step waiting on the network
 *   ends with its session: its record stays `pending`, for the retry.
 */

/** The driver's part the phase and the move use. */
export type AccountDriver = Pick<FirestoreDriver, "createForUpload" | "docExistsOnServer" | "appendProjectOrder">;

interface Running {
  uid: string;
  driver: AccountDriver;
  /** `sessionGeneration()` when the session's first load was ready. */
  gen: number;
}

let running: Running | null = null;
let lock: AccountLock = withAccountLock;

const current = (r: Running): boolean => running === r && sessionGeneration() === r.gen;

function logFailure(what: string, e: unknown): void {
  const code = (e as { code?: unknown } | null | undefined)?.code;
  let detail = "unknown";
  if (typeof code === "string") detail = code;
  else if (e instanceof Error) detail = e.message;
  console.error(`[account] ${what}:`, detail);
}

function hasInviteToken(): boolean {
  try {
    return sessionStorage.getItem(INVITE_SESSION_KEY) !== null;
  } catch {
    return false;
  }
}

// ── D21: a `pending` record of a move that did not finish ────────────────────────────────────────────────────────

/** A network step raced against the session's end. `SESSION_ENDED` when the session ended first. */
function whileSession<T>(p: Promise<T>): Promise<T | typeof SESSION_ENDED> {
  return untilSessionEnds(p, currentSessionEnd());
}

/** The create on a fingerprint match; `false` when the record was dropped (the item changed or went). */
async function createIfMatching(r: Running, item: Project | null, src: UploadSource, srcKey: string, rec: UploadRecord) {
  if (!item || (await fingerprint(item)) !== rec.fp) {
    dropRecord(localStorage, r.uid, src, srcKey);
    return "dropped" as const;
  }
  const created = await whileSession(
    r.driver.createForUpload(item, { accountId: rec.accountId, createdAt: item.createdAt, name: item.name }).then(
      () => true,
      (e: unknown) => {
        logFailure("the move's create failed", e);
        return false;
      },
    ),
  );
  return created === true ? ("created" as const) : ("stopped" as const);
}

/** Steps 2–5 for a record already `pending` (or just written). Its item stays where it is. */
async function completeRecord(
  r: Running,
  src: UploadSource,
  srcKey: string,
  rec: UploadRecord,
  item: Project | null,
): Promise<"moved" | "dropped" | "stopped"> {
  const presence = await whileSession(r.driver.docExistsOnServer(rec.accountId));
  if (presence === SESSION_ENDED || presence === "other-error") return "stopped";
  if (presence === "absent") {
    const made = await createIfMatching(r, item, src, srcKey, rec);
    if (made !== "created") return made;
  }
  await whileSession(r.driver.appendProjectOrder(rec.accountId).catch((e: unknown) => logFailure("projectOrder", e)));
  markMoved(localStorage, r.uid, src, srcKey);
  return "moved";
}

/** D21: a `pending` record found at the phase. Its browser copy goes on the fingerprint match; no copy is kept. */
async function retryRecord(r: Running, p: ListedRecord): Promise<boolean> {
  const item = readBrowserItem(localStorage, r.uid, p.src, p.srcKey);
  const out = await completeRecord(r, p.src, p.srcKey, p.rec, item);
  if (out !== "moved") return out === "dropped";
  const gone = await removeBrowserCopyOnMatch(localStorage, r.uid, p.src, p.srcKey, p.rec.fp);
  dropRecord(localStorage, r.uid, p.src, p.srcKey);
  if (gone) addMovedLine(localStorage, 1, Date.now());
  return true;
}

async function retryPending(r: Running, pending: readonly ListedRecord[]): Promise<boolean> {
  if (pending.length === 0) return false;
  const changed = await lock(r.uid, "normal", async () => {
    let any = false;
    for (const p of pending) {
      if (!current(r)) break;
      if (await retryRecord(r, p)) any = true;
    }
    return any;
  });
  return changed === true;
}

// ── The phase ────────────────────────────────────────────────────────────────────────────────────────────────────

async function phase(r: Running, rows: readonly AccountRow[]) {
  return runAccountPhase({ storage: localStorage, uid: r.uid, liveUid: liveUid(localStorage), rows, lock });
}

/** D10, then the interactive auto-open (contract §7.2; 1f ruling 50; E4). An invite token defers both. */
function openByItself(candidates: readonly Candidate[]): void {
  const d10 = d10Decision(localStorage, candidates, { inviteToken: hasInviteToken() });
  if (d10.consume) consumeD10(localStorage);
  if (d10.open) {
    openUpload(true);
    return;
  }
  const settle = useSessionStore.getState().lastSettle;
  if (!settle?.interactive || hasInviteToken()) return;
  if (shouldOpenAfterInteractiveSignIn(candidates, settle.touched)) openUpload(false);
}

/**
 * The per-account phase for the session that is signed in now, once its first load is `ready` (BUILD-PLAN §1.4).
 * `rows` are that load's rows. Nothing of an ended session is published.
 */
export async function runPhaseForSession(s: { uid: string; driver: AccountDriver; rows: readonly AccountRow[] }) {
  const r: Running = { uid: s.uid, driver: s.driver, gen: sessionGeneration() };
  running = r;
  try {
    let result = await phase(r, s.rows);
    if (!current(r) || !result.granted) return;
    if (await retryPending(r, result.pending)) {
      if (!current(r)) return;
      result = await phase(r, currentRows(r.uid));
      if (!current(r) || !result.granted) return;
    }
    setCandidates(r.uid, result.candidates);
    openByItself(result.candidates);
  } catch (e) {
    logFailure("the account phase failed", e);
  } finally {
    // The settle's auto-open is decided once.
    if (current(r)) useSessionStore.setState({ lastSettle: null });
  }
}

/** The candidates again (after a move's Close), from the rows this page holds now. */
async function refreshCandidates(r: Running): Promise<void> {
  const result = await phase(r, currentRows(r.uid));
  if (current(r) && result.granted) setCandidates(r.uid, result.candidates);
}

/** "Don't show again for these": the candidates the line counts now. */
export function dismissCountedCandidates(): void {
  const s = useAccountStateStore.getState();
  if (!s.uid) return;
  const keys = s.candidates.filter((c) => c.counted && !c.dismissed).map((c) => c.key);
  if (keys.length === 0) return;
  if (addDismissed(localStorage, s.uid, keys)) markDismissed(keys);
}

// ── The move (§1.6) ──────────────────────────────────────────────────────────────────────────────────────────────

/** Step 1, re-reading the record first (K3): a `moved` record is done, a `pending` one is resumed, else a new one. */
function recordFor(r: Running, c: Candidate, fp: string, name: string): UploadRecord | "moved" | null {
  const rec = getRecord(localStorage, r.uid, c.source, c.srcKey);
  if (rec?.state === "moved") return "moved";
  if (rec?.state === "pending") return rec;
  return writePending(localStorage, r.uid, c.source, c.srcKey, { fp, name, at: Date.now() }, () => crypto.randomUUID());
}

async function moveOne(r: Running, c: Candidate): Promise<MoveOutcome> {
  const item = readBrowserItem(localStorage, r.uid, c.source, c.srcKey);
  if (!item) return "unreadable";
  const rec = recordFor(r, c, await fingerprint(item), item.name);
  if (rec === "moved") return "moved";
  if (rec === null) return "failed";
  const out = await completeRecord(r, c.source, c.srcKey, rec, item);
  if (out === "moved") return "moved";
  return out === "dropped" ? "failed" : "unreachable";
}

const rowOf = (c: Candidate, outcome: MoveOutcome): UploadResultRow => ({
  key: c.key, name: c.name, source: c.source, outcome,
});

/**
 * "Move ‹N› ‹projects›": the ticked candidates, in order, under the account lock. The result screen follows. A session
 * that ends mid-move leaves its records `pending` and shows nothing.
 */
export async function moveTicked(ticked: readonly Candidate[]): Promise<void> {
  const r = running;
  if (!r || !current(r) || useAccountStateStore.getState().upload.moving) return;
  setMoving(true);
  const rows = await lock(r.uid, "normal", async () => {
    const out: UploadResultRow[] = [];
    for (const c of ticked) {
      out.push(rowOf(c, current(r) ? await moveOne(r, c) : "unreachable"));
    }
    return out;
  });
  if (!current(r)) return;
  if (rows === NOT_GRANTED) {
    setMoving(false);
    return;
  }
  showResult(rows);
  if (rows.some((row) => row.outcome === "moved")) {
    reloadAccountList().catch((e: unknown) => logFailure("reloading the account's list failed", e));
  }
}

/** The result screen's Close: the browser copies go on a fingerprint match (or `local` ones are kept), then the list. */
export async function closeMoveResult(keep: boolean): Promise<void> {
  const r = running;
  const result = useAccountStateStore.getState().upload.result;
  closeUploadDialog();
  if (!r || !current(r) || !result) return;
  const moved = result
    .filter((row) => row.outcome === "moved")
    .map((row) => {
      const c = useAccountStateStore.getState().candidates.find((x) => x.key === row.key);
      return c ? { src: c.source, srcKey: c.srcKey } : null;
    })
    .filter((m): m is { src: UploadSource; srcKey: string } => m !== null);
  await lock(r.uid, "normal", () => closeMove(localStorage, r.uid, moved, { keepLocal: keep, now: Date.now() }));
  if (current(r)) await refreshCandidates(r);
}

/** Every session end. */
export function endAccountPhase(): void {
  running = null;
}

/** Tests only: the lock the phase and the move take (default: the browser's Web Locks). */
export function _setAccountLockForTests(l: AccountLock | null): void {
  lock = l ?? withAccountLock;
}
