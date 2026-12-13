// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * X5m (Step 1d §7.2; 1e §7.2): X5's committed regression guard. An old v0.92.3 tab's null-event cleanup is replayed as
 * a MODEL, read from `git show 7e7de54:src/ui/providers/StorageProvider.tsx` (`clearSignedInUserData`, `:65`, called
 * at a null event through the registered cleanup, `:192`) and `local-storage-repository.ts` (`clearAll`, `:661`,
 * `isCloudCopy`, `:63`): in cloud mode, every key of the uid namespace whose `owner` is a non-empty string, the index,
 * `spert:user-preferences:{uid}` and both view-state keys; in local mode, nothing. It runs in both orders around
 * v0.93.0's REAL end step (and real phase before it), on X5's seed, with every removal logged by the tab that made it.
 * The model's tie to the real old tab, key for key, is X5's at Step 2 (not committed: a public repo vendors no old
 * tree); it was also checked once against this tree's own v0.92.3 code (the WP1 report).
 *
 * Falsifiers (each run once alone, see the WP1 report):
 * - X5m-F1: skip the end step (`runEndStep` returns at once) → the `owner`-null equal entry stays: red.
 * - X5m-F2: run the end step before `signOut` (the sequence's `endStepAt: "row7"`, the stand-in for WP4's sign-out
 *   order) → the call-log order: red.
 */

import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_USER_PREFERENCES, type Project } from "@domain/models/types";
import { _resetBootLoadForTests, liveUid, runBootPhase, writeFirstReport } from "../core/boot";
import type { AccountRow } from "../core/content-form";
import { runEndStep } from "../core/end-step";
import { listHolds } from "../core/holds";
import {
  STORAGE_MODE_KEY, activeScenariosKey, collapsedSectionsKey, judgedKey, preferencesKey, projectIndexKey, projectKey,
  projectPrefix,
} from "../core/keys";
import { runAccountPhase } from "../core/phase";
import { QuotaStorage } from "./fakes/quota-storage";
import { asRow, edited, fakeLock, makeProject, put, withResults } from "./support";

const L = "uid-l";
const V = "uid-v";

// ── The model of v0.92.3's old tab ───────────────────────────────────────────────────────────────────────────────

/** `isCloudCopy` at 7e7de54: an object whose `owner` is a non-empty string. */
function isCloudCopy(raw: string | null): boolean {
  if (raw === null) return false;
  try {
    const v = JSON.parse(raw) as { owner?: unknown } | null;
    return typeof v === "object" && v !== null && typeof v.owner === "string" && v.owner !== "";
  } catch {
    return false;
  }
}

/** v0.92.3's cleanup at a null event, for a tab signed in as `uid` whose persisted mode is `mode`. */
function oldTabNullCleanup(s: QuotaStorage, uid: string, mode: "cloud" | "local"): void {
  if (mode !== "cloud") return;
  for (const key of s.keys()) {
    if (key.startsWith(projectPrefix(uid)) && isCloudCopy(s.getItem(key))) s.removeItem(key);
  }
  s.removeItem(projectIndexKey(uid));
  s.removeItem(activeScenariosKey(uid));
  s.removeItem(collapsedSectionsKey(uid));
  s.removeItem(preferencesKey(uid));
}

/**
 * The old tab's Settings visit (C's P1c, R5 b), as a model: signed in, it sends back what `:uid` holds, or the defaults
 * whole when `:uid` is gone; signed out it sends nothing.
 */
function oldTabSettingsWrite(s: QuotaStorage, uid: string, signedIn: boolean): Record<string, unknown> | null {
  if (!signedIn) return null;
  const raw = s.getItem(preferencesKey(uid));
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : { ...DEFAULT_USER_PREFERENCES };
}

/** The old tab's Dashboard: v0.92.3 lists the index and loads each key; a missing key is a load error. */
function oldTabLoadErrors(s: QuotaStorage, uid: string): string[] {
  const index = JSON.parse(s.getItem(projectIndexKey(uid)) ?? "[]") as string[];
  return index.filter((id) => s.getItem(projectKey(uid, id)) === null);
}

// ── The seed (X5's) ──────────────────────────────────────────────────────────────────────────────────────────────

interface World {
  s: QuotaStorage;
  rows: AccountRow[];
  p: Record<"ownEqual" | "ownDiff" | "ownNoRow" | "ofV" | "nullEqual" | "refused", Project>;
}

const ACCOUNT_SETTINGS = { theme: "dark", workDays: [1, 2, 3, 4] };

function seedWorld(): World {
  const s = new QuotaStorage();
  s.setItem(STORAGE_MODE_KEY, "cloud");
  _resetBootLoadForTests();
  runBootPhase(s);
  writeFirstReport(s, L);
  const mk = (name: string, owner: string | null) => withResults(makeProject(name, 1, owner));
  const p = {
    ownEqual: mk("Own equal", L),
    ownDiff: mk("Own differs", L),
    ownNoRow: mk("Own no row", L),
    ofV: mk("Shared by V", V),
    nullEqual: mk("Null equal", null),
    refused: mk("Refused rescue", L),
  };
  for (const proj of Object.values(p)) put(s, L, proj);
  s.setItem(projectIndexKey(L), JSON.stringify(Object.values(p).map((x) => x.id)));
  s.setItem(preferencesKey(L), JSON.stringify(ACCOUNT_SETTINGS));
  s.setItem(activeScenariosKey(L), "{}");
  s.setItem(collapsedSectionsKey(L), "{}");
  const refusedId = p.refused.id;
  s.refuse = (k, v) => k.includes("acct:hold:") && v.includes(refusedId);
  const rows = [asRow(p.ownEqual, L), asRow(edited(p.ownDiff), L), asRow(p.nullEqual, L), asRow(p.ofV, V)];
  return { s, rows, p };
}

/** The new (v0.93.0) tab's sign-out by choice, around the real end step. `endStepAt` is X5m-F2's switch. */
async function newTabSignOut(w: World, log: string[], endStepAt: "afterSettle" | "row7" = "afterSettle"): Promise<void> {
  const end = async () => {
    log.push("endStep:new");
    await w.s.asActor("new", () => runEndStep({ storage: w.s, liveUid: liveUid(w.s), captured: w.rows, lock: fakeLock().lock }));
  };
  if (endStepAt === "row7") await end();
  log.push("signOut:new");
  log.push("nullEvent:new");
  log.push("settled:new");
  if (endStepAt === "afterSettle") await end();
}

async function oldTabNull(w: World, log: string[]): Promise<void> {
  log.push("nullEvent:old");
  await w.s.asActor("old", () => oldTabNullCleanup(w.s, L, "cloud"));
}

let w: World;
beforeEach(async () => {
  w = seedWorld();
  expect(liveUid(w.s)).toBe(L);
  await w.s.asActor("new", () =>
    runAccountPhase({ storage: w.s, uid: L, liveUid: liveUid(w.s), rows: w.rows, lock: fakeLock().lock }),
  );
});

function assertEndState(): void {
  const s = w.s;
  expect(s.keys().filter((k) => k.startsWith(projectPrefix(L)))).toEqual([]);
  for (const k of [projectIndexKey(L), preferencesKey(L), activeScenariosKey(L), collapsedSectionsKey(L), judgedKey(L)]) {
    expect(s.getItem(k), k).toBeNull();
  }
  const held = listHolds(s, L).holds.map((h) => h.hold.name);
  expect(held).toEqual(["Own no row"]);
}

describe("X5m: during the session", () => {
  it("the old tab's Settings visit sends the account's own values back, and its Dashboard shows no load error", () => {
    expect(oldTabSettingsWrite(w.s, L, true)).toEqual(ACCOUNT_SETTINGS);
    expect(oldTabLoadErrors(w.s, L)).toEqual([]);
    expect(listHolds(w.s, L).holds.map((h) => h.hold.name)).toEqual(["Own no row"]);
  });
});

describe("X5m: the null event, both orders", () => {
  it("(i) the new tab first, the old tab after a delay", async () => {
    const log: string[] = [];
    await newTabSignOut(w, log);
    expect(w.s.removedBy(projectKey(L, w.p.nullEqual.id))).toBe("new");
    expect(w.s.removedBy(projectKey(L, w.p.ownDiff.id))).toBe("new");
    expect(w.s.removedBy(projectKey(L, w.p.ofV.id))).toBe("new");
    expect(w.s.getItem(projectKey(L, w.p.refused.id))).not.toBeNull();
    // R5 b, pinned as a residual: a Settings visit in the old tab between the two null events writes the defaults.
    expect(oldTabSettingsWrite(w.s, L, true)).toEqual({ ...DEFAULT_USER_PREFERENCES });
    await oldTabNull(w, log);
    // R4 b, pinned as a residual: the refused rescue's original is removed by the old tab.
    expect(w.s.removedBy(projectKey(L, w.p.refused.id))).toBe("old");
    expect(oldTabSettingsWrite(w.s, L, false)).toBeNull();
    expect(log.indexOf("endStep:new")).toBeGreaterThan(log.indexOf("settled:new"));
    expect(log.indexOf("endStep:new")).toBeGreaterThan(log.indexOf("signOut:new"));
    assertEndState();
  });

  it("(ii) the old tab first", async () => {
    const log: string[] = [];
    await oldTabNull(w, log);
    // v0.92.3's cleanup never removes the owner-null entry; only the new tab's end step does.
    expect(w.s.getItem(projectKey(L, w.p.nullEqual.id))).not.toBeNull();
    for (const k of [w.p.ownEqual, w.p.ownDiff, w.p.ofV, w.p.refused, w.p.ownNoRow]) {
      expect(w.s.removedBy(projectKey(L, k.id)), k.name).toBe("old");
    }
    await newTabSignOut(w, log);
    expect(w.s.removedBy(projectKey(L, w.p.nullEqual.id))).toBe("new");
    expect(log.indexOf("endStep:new")).toBeGreaterThan(log.indexOf("settled:new"));
    expect(log.indexOf("endStep:new")).toBeGreaterThan(log.indexOf("signOut:new"));
    assertEndState();
  });

  it("an old tab in local mode removes nothing at its null event", async () => {
    const before = w.s.snapshot();
    oldTabNullCleanup(w.s, L, "local");
    expect(w.s.snapshot()).toEqual(before);
  });
});

