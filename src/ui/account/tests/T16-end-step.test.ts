// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * T16: the end step of the live cache (Step 1d §7.1 T16, as amended by 1e §7.1 and 1f §2, and erratum E1), through the
 * real `runEndStep` and, where a hold results, the real `runAccountPhase` at L's next settle (its label and count).
 * Seeds are projects made by `createProject`, simulated by the app's engine, stored as the repository stores them.
 *
 * Falsifiers (each run once alone, see the WP1 report):
 * - T16-F1: remove on a rescue without a hold that reads back (`endLocked` removes when `rescueEntry` returns null) →
 *   "ruling 24" red: the work is in no key.
 * - T16-F2: request the lock without `ifAvailable` (`runEndStep` asks "normal") → "lock held elsewhere" red (it waits).
 * - T16-F3: rescue the entry unstripped (`writeHold` without `k5Strip`) → "ruling 30: the hold is K5-stripped" red.
 * - T16-F4: drop the unreadable skip (an unreadable entry is rescued or removed) → "an unreadable key stays" red.
 * - T16-F5: keep `owner = V` entries when there are no rows (rule b only with `captured`) → "owner = V" red.
 * - T16-F6 (1e): rescue a differing `owner = L` entry (step e by recognition for every owner, 1d's scope) → "captured:
 *   an own entry whose counterpart differs is removed" red.
 * - T16-F7 (E1): step e as 1e wrote it, "an owned counterpart" for every entry → "E1" red: the newer work is in no key.
 */

import { beforeEach, describe, expect, it } from "vitest";
import type { Project } from "@domain/models/types";
import { runEndStep, type EndStepResult } from "../core/end-step";
import { fingerprint } from "../core/content-form";
import { listHolds } from "../core/holds";
import {
  activeScenariosKey, collapsedSectionsKey, judgedKey, preferencesKey, projectIndexKey, projectKey, projectPrefix,
} from "../core/keys";
import { runAccountPhase } from "../core/phase";
import { QuotaStorage } from "./fakes/quota-storage";
import { asRow, edited, fakeLock, idSource, makeProject, put, withResults } from "./support";

const L = "uid-l";
const V = "uid-v";
const U2 = "uid-b";
let s: QuotaStorage;
let ids: () => string;
beforeEach(() => {
  s = new QuotaStorage();
  ids = idSource();
});

/** A live cache entry as v0.92.3's mirror left it: with results, and the store's aliases. */
function cacheEntry(name: string, owner: string | null): Project {
  const p = withResults(makeProject(name, 2, owner));
  return { ...p, _owner: owner ?? undefined, _members: owner ? { [owner]: "owner" } : undefined } as unknown as Project;
}

function end(captured?: ReturnType<typeof asRow>[], lock = fakeLock().lock): Promise<EndStepResult> {
  return runEndStep({ storage: s, liveUid: L, captured, lock, newId: ids, now: () => 7 });
}

/** L's next settle (live class): its candidates, by name, with label and count. */
async function nextSettle(rows: ReturnType<typeof asRow>[]) {
  const r = await runAccountPhase({ storage: s, uid: L, liveUid: L, rows, lock: fakeLock().lock, newId: ids });
  return Object.fromEntries(r.candidates.map((c) => [c.name, { label: c.label, counted: c.counted }]));
}

const entryKeys = () => s.keys().filter((k) => k.startsWith(projectPrefix(L)));

describe("T16: ruling 24 — a refused rescue is never removed", () => {
  it("refused at the end step: the original stays; the next end step with room holds it, reads it back, then removes it", async () => {
    const p = cacheEntry("No row", L);
    put(s, L, p);
    s.refuse = /acct:hold:/;
    const first = await end();
    expect(first.left).toEqual([projectKey(L, p.id)]);
    expect(s.getItem(projectKey(L, p.id))).not.toBeNull();
    expect(listHolds(s, L).holds).toHaveLength(0);
    s.refuse = null;
    put(s, L, p);
    const second = await end();
    expect(second.removed).toEqual([{ key: projectKey(L, p.id), by: "f" }]);
    const holds = listHolds(s, L).holds;
    expect(holds).toHaveLength(1);
    expect(holds[0]!.hold.fp).toBe(await fingerprint(p));
    expect(await nextSettle([])).toEqual({ "No row": { label: "savedWhileSignedIn", counted: false } });
  });

  it("a stop between a rescue's write and its entry's removal leaves exactly one copy after a re-run", async () => {
    const p = cacheEntry("Stopped", null);
    put(s, L, p);
    s.recordSnapshots = true;
    await end();
    const afterHoldWrite = s.snapshots.find((snap) => Object.keys(snap).some((k) => k.includes("acct:hold:")))!;
    expect(afterHoldWrite[projectKey(L, p.id)]).toBeDefined();
    s = QuotaStorage.from(afterHoldWrite);
    const rerun = await end();
    expect(rerun.removed).toEqual([{ key: projectKey(L, p.id), by: "d" }]);
    expect(listHolds(s, L).holds).toHaveLength(1);
    expect(entryKeys()).toEqual([]);
    expect(await nextSettle([])).toEqual({ Stopped: { label: "savedWhileSignedIn", counted: true } });
  });
});

describe("T16: ruling 30", () => {
  it("the hold is K5-stripped: no _owner, no _members, no simulationResults", async () => {
    const p = cacheEntry("Stripped", L);
    put(s, L, p);
    await end();
    const [h] = listHolds(s, L).holds;
    const raw = JSON.parse(s.getItem(h!.key)!) as { project: Record<string, unknown> & { scenarios: object[] } };
    expect("_owner" in raw.project || "_members" in raw.project).toBe(false);
    expect(raw.project.scenarios.every((sc) => !("simulationResults" in sc))).toBe(true);
  });

  it("an unreadable key stays", async () => {
    s.setItem(projectKey(L, "broken"), "{not json");
    s.setItem(projectKey(L, "future"), JSON.stringify({ ...makeProject("F"), schemaVersion: 99 }));
    const r = await end();
    expect(r.left.sort()).toEqual([projectKey(L, "broken"), projectKey(L, "future")]);
    expect(s.getItem(projectKey(L, "broken"))).toBe("{not json");
  });

  it("an owner = V entry is removed, with rows and without", async () => {
    for (const captured of [undefined, [] as ReturnType<typeof asRow>[]]) {
      s = new QuotaStorage();
      const v = cacheEntry("Theirs", V);
      put(s, L, v);
      const r = await end(captured);
      expect(r.removed).toEqual([{ key: projectKey(L, v.id), by: "b" }]);
      expect(listHolds(s, L).holds).toHaveLength(0);
    }
  });

  it("with the lock held elsewhere it returns at once and removes nothing", async () => {
    const { locks, lock } = fakeLock();
    locks.holdElsewhere("spert-scheduler:account:uid-l");
    const p = cacheEntry("Locked", null);
    put(s, L, p);
    s.setItem(projectIndexKey(L), JSON.stringify([p.id]));
    const before = s.snapshot();
    const r = await end(undefined, lock);
    expect(r).toMatchObject({ ran: false, skipped: "lockNotGranted" });
    expect(s.snapshot()).toEqual(before);
    expect(locks.requests).toEqual([{ name: "spert-scheduler:account:uid-l", ifAvailable: true }]);
  });

  it("then removes the index, :L settings, both view-state keys and the judged record", async () => {
    for (const k of [projectIndexKey(L), preferencesKey(L), activeScenariosKey(L), collapsedSectionsKey(L), judgedKey(L)]) {
      s.setItem(k, "[]");
    }
    s.setItem(preferencesKey("local"), "{}");
    const r = await end();
    expect(r.cleared).toHaveLength(5);
    expect(s.keys()).toEqual([preferencesKey("local")]);
  });

  it("does nothing without a live uid, or with nothing of L's", async () => {
    expect((await runEndStep({ storage: s, liveUid: null, lock: fakeLock().lock })).skipped).toBe("noLiveUid");
    put(s, U2, makeProject("Other account"));
    expect((await end()).skipped).toBe("nothing");
  });
});

describe("T16: rows (captured)", () => {
  it("with captured rows: an equal own entry is removed; an own entry whose counterpart differs is removed, not rescued (1e)", async () => {
    const eq = cacheEntry("Own equal", L);
    const diff = cacheEntry("Own differs", L);
    put(s, L, eq);
    put(s, L, diff);
    const captured = [asRow(eq, L), asRow(edited(diff), L)];
    const r = await end(captured);
    expect(r.removed.map((x) => x.by)).toEqual(["e", "e"]);
    expect(listHolds(s, L).holds).toHaveLength(0);
  });

  it("E1: an owner-null entry with an owned row in captured that DIFFERS is rescued, not removed", async () => {
    const n = cacheEntry("Null newer", null);
    put(s, L, n);
    const olderRow = asRow(edited(n, "older"), L);
    const r = await end([olderRow]);
    expect(r.removed).toEqual([{ key: projectKey(L, n.id), by: "f" }]);
    const holds = listHolds(s, L).holds;
    expect(holds).toHaveLength(1);
    expect(holds[0]!.hold.fp).toBe(await fingerprint(n));
    expect(await nextSettle([olderRow])).toEqual({ "Null newer": { label: "mayAlready", counted: false } });
  });

  it("E1: an owner-null entry EQUAL to an owned row in captured is removed (rung (a) and rung (c))", async () => {
    const a = cacheEntry("Null equal a", null);
    const c = cacheEntry("Null equal c", null);
    put(s, L, a);
    put(s, L, c);
    const r = await end([asRow(a, L), asRow(c, L, { id: "account-copy" })]);
    expect(r.removed.map((x) => x.by)).toEqual(["e", "e"]);
    expect(listHolds(s, L).holds).toHaveLength(0);
  });

  it("with no rows an equal own entry is rescued, then removed at L's next settle without being offered", async () => {
    const p = cacheEntry("Own, no rows", L);
    put(s, L, p);
    const r = await end(undefined);
    expect(r.removed).toEqual([{ key: projectKey(L, p.id), by: "f" }]);
    expect(listHolds(s, L).holds).toHaveLength(1);
    expect(await nextSettle([asRow(p, L)])).toEqual({});
    expect(listHolds(s, L).holds).toHaveLength(0);
  });
});
