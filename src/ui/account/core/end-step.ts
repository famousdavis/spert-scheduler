// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { Project } from "@domain/models/types";
import { ownedCounterpart, recognised, type AccountRow, type CryptoLike } from "./content-form";
import { findHold } from "./holds";
import { judgedWith, readJudged, removeJudged } from "./judged";
import {
  activeScenariosKey, collapsedSectionsKey, judgedKey, preferencesKey, projectIndexKey, projectPrefix, sGet, sKeys,
  sRemove,
} from "./keys";
import { NOT_GRANTED, type AccountLock } from "./locks";
import { ownerOf, readEntries, rescueEntry } from "./phase";

/**
 * The end step of the live cache (Step 1e §3.3b, 1f §2, and erratum **E1**; BUILD-PLAN §1.5). The caller runs it at
 * every settle whose user is not L (signed out, or another person), never inside a sign-out's own steps. It needs L's
 * lock with `ifAvailable: true`; not granted, it skips (the next settle tries again, R18).
 *
 * For each `spert:project:L:*`, in order:
 * a. unreadable → skip (I1);
 * b. `owner` a string other than L → remove;
 * c. the judged record holds the key with the entry's current fingerprint → remove;
 * d. a hold of L (either kind) with the entry's `id` and `fp` reads back → remove;
 * e. **E1:** `captured` present and, for an `owner = L` entry, an owned counterpart in it; for an `owner`-null entry,
 *    an owned row in it that EQUALS the entry (recognised) → remove;
 * f. otherwise rescue now (K5-stripped) and remove the entry only after the hold reads back; refused → leave it.
 * Then `spert:project-index:L`, `spert:user-preferences:L`, both L view-state keys and the judged record go.
 */

export interface EndStepInput {
  storage: Storage;
  /** L. Null: there is no live cache, and nothing to do. */
  liveUid: string | null;
  /** The rows this page held for L when L's session ended here; absent when this page never had L's session. */
  captured?: readonly AccountRow[];
  lock: AccountLock;
  now?: () => number;
  newId?: () => string;
  crypto?: CryptoLike;
}

export type EndStepSkip = "noLiveUid" | "nothing" | "lockNotGranted";

export interface EndStepResult {
  ran: boolean;
  skipped?: EndStepSkip;
  /** Entry keys removed, by the rule that removed them. */
  removed: { key: string; by: "b" | "c" | "d" | "e" | "f" }[];
  /** Entries rescued now (step f), each with its hold. */
  rescued: { entryKey: string; holdKey: string }[];
  /** Entries left in place: unreadable, or a rescue storage refused. */
  left: string[];
  /** The index, settings, view-state and judged keys removed in step 3. */
  cleared: string[];
}

function tailKeys(L: string): string[] {
  return [projectIndexKey(L), preferencesKey(L), activeScenariosKey(L), collapsedSectionsKey(L), judgedKey(L)];
}

/** Whether anything of L's cache is in this browser (the end step's "if any … exists"). */
export function hasLiveCache(storage: Storage, L: string): boolean {
  return sKeys(storage, projectPrefix(L)).length > 0 || tailKeys(L).some((k) => sGet(storage, k) !== null);
}

/** Step 2 e (E1). */
export function capturedCovers(project: Project, captured: readonly AccountRow[], L: string): boolean {
  return ownerOf(project.owner) === L ? ownedCounterpart(project, captured, L) !== undefined : recognised(project, captured, L);
}

type Removal = EndStepResult["removed"][number]["by"];

/** Steps 2 b–e: the rule that removes this entry without a rescue, or null. */
function removalRule(
  storage: Storage,
  L: string,
  e: { key: string; project: Project; fp: string },
  judged: ReturnType<typeof readJudged>,
  captured: readonly AccountRow[] | undefined,
): Removal | null {
  const owner = ownerOf(e.project.owner);
  if (owner !== null && owner !== L) return "b";
  if (judgedWith(judged, e.key, e.fp)) return "c";
  if (findHold(storage, L, e.project.id, e.fp)) return "d";
  if (captured && capturedCovers(e.project, captured, L)) return "e";
  return null;
}

async function endLocked(input: EndStepInput, L: string): Promise<EndStepResult> {
  const { storage } = input;
  const out: EndStepResult = { ran: true, removed: [], rescued: [], left: [], cleared: [] };
  const now = (input.now ?? Date.now)();
  const newId = input.newId ?? (() => crypto.randomUUID());
  const judged = readJudged(storage, L);
  const { entries, unreadable } = await readEntries(storage, L, input.crypto);
  out.left.push(...unreadable);
  for (const e of entries) {
    const rule = removalRule(storage, L, e, judged, input.captured);
    if (rule !== null) {
      sRemove(storage, e.key);
      out.removed.push({ key: e.key, by: rule });
      continue;
    }
    const hold = rescueEntry(storage, L, e, now, newId);
    if (hold === null) {
      out.left.push(e.key); // refused: the next settle tries again (ruling 24)
      continue;
    }
    sRemove(storage, e.key);
    out.removed.push({ key: e.key, by: "f" });
    out.rescued.push({ entryKey: e.key, holdKey: hold });
  }
  for (const key of tailKeys(L)) {
    if (sGet(storage, key) !== null) out.cleared.push(key);
    if (key === judgedKey(L)) removeJudged(storage, L);
    else sRemove(storage, key);
  }
  return out;
}

/** The end step for L. */
export async function runEndStep(input: EndStepInput): Promise<EndStepResult> {
  const L = input.liveUid;
  const empty = { ran: false, removed: [], rescued: [], left: [], cleared: [] };
  if (L === null) return { ...empty, skipped: "noLiveUid" };
  if (!hasLiveCache(input.storage, L)) return { ...empty, skipped: "nothing" };
  const result = await input.lock(L, "ifAvailable", () => endLocked(input, L));
  return result === NOT_GRANTED ? { ...empty, skipped: "lockNotGranted" } : result;
}
