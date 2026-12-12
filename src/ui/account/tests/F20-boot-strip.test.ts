// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * F20: the boot phase's results strip (Step 1d §3.1 "The results strip", ruling 29; §7.3 F20). Seeds are projects made
 * by `createProject`, simulated by the app's own service, and saved by the real `LocalStorageRepository.save` in uid
 * namespaces and in `local`; the refused values (not JSON, `schemaVersion: 99`, `schemaVersion: -1`) are the only
 * hand-written strings, because no create path can make them.
 *
 * Falsifiers (each run once alone, see the WP1 report):
 * - F20-F1: drop the version check (`stripOne` without `acceptedSchemaVersion`) → the 99 and -1 keys lose their results:
 *   "refused keys byte-unchanged" red.
 * - F20-F2: strip `local` too (no `ns !== LOCAL_NS`) → "`local` byte-unchanged" red.
 * - F20-F3: skip `resultsStripped` (never mark) → "idempotent: a second load writes nothing" red (it re-writes keys
 *   whose results an old tab put back).
 */

import { beforeEach, describe, expect, it } from "vitest";
import type { Project } from "@domain/models/types";
import { SCHEMA_VERSION } from "@domain/models/types";
import { LocalStorageRepository } from "@infrastructure/persistence/local-storage-repository";
import { _resetBootLoadForTests, readBoot, runBootPhase } from "../core/boot";
import { projectIndexKey, projectKey } from "../core/keys";
import { QuotaStorage } from "./fakes/quota-storage";
import { makeProject, withResults } from "./support";

const A = "uid-a";
const B = "uid-b";

interface Seed {
  storage: Record<string, string>;
  stripped: string[];
  untouched: string[];
}

const hasResults = (raw: string): boolean =>
  (JSON.parse(raw) as Project).scenarios.some((sc) => sc.simulationResults !== undefined);

/** Seeds made by the real repository in jsdom's localStorage, then read out whole. */
function seed(): Seed {
  localStorage.clear();
  const a1 = withResults(makeProject("A one", 3));
  const a2 = withResults(makeProject("A two", 2, A));
  const b1 = withResults(makeProject("B one", 2, B));
  const plain = makeProject("B without results", 1, B);
  const loc = withResults(makeProject("Local with results", 2));
  new LocalStorageRepository(A).save(a1);
  new LocalStorageRepository(A).save(a2);
  new LocalStorageRepository(B).save(b1);
  new LocalStorageRepository(B).save(plain);
  new LocalStorageRepository("local").save(loc);
  const older = { ...withResults(makeProject("A older", 1, A)), schemaVersion: SCHEMA_VERSION - 1 };
  const refused99 = { ...withResults(makeProject("Future", 1, A)), schemaVersion: 99 };
  const refusedNeg = { ...withResults(makeProject("Negative", 1, A)), schemaVersion: -1 };
  localStorage.setItem(projectKey(A, older.id), JSON.stringify(older));
  localStorage.setItem(projectKey(A, "unreadable"), "{\"scenarios\": [");
  localStorage.setItem(projectKey(A, refused99.id), JSON.stringify(refused99));
  localStorage.setItem(projectKey(A, refusedNeg.id), JSON.stringify(refusedNeg));
  const storage = Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)!]));
  localStorage.clear();
  return {
    storage,
    stripped: [projectKey(A, a1.id), projectKey(A, a2.id), projectKey(B, b1.id), projectKey(A, older.id)],
    untouched: [
      projectKey("local", loc.id), projectKey(A, "unreadable"), projectKey(A, refused99.id),
      projectKey(A, refusedNeg.id), projectKey(B, plain.id), projectIndexKey(A), projectIndexKey(B),
      projectIndexKey("local"),
    ],
  };
}

/** The value with every scenario's results removed, in its own key order: what the strip must leave. */
function withoutResults(raw: string): string {
  const v = JSON.parse(raw) as { scenarios: Record<string, unknown>[] };
  for (const sc of v.scenarios) delete sc.simulationResults;
  return JSON.stringify(v);
}

let seeded: Seed;
beforeEach(() => {
  _resetBootLoadForTests();
  seeded = seed();
});

describe("F20: the results strip", () => {
  it("strips every current-or-older uid key; leaves local, the unreadable key, both refused keys and the indexes byte-unchanged", () => {
    for (const k of seeded.stripped) expect(hasResults(seeded.storage[k]!), k).toBe(true);
    const s = QuotaStorage.from(seeded.storage);
    runBootPhase(s);
    for (const k of seeded.stripped) {
      expect(s.getItem(k), k).toBe(withoutResults(seeded.storage[k]!));
      expect(hasResults(s.getItem(k)!)).toBe(false);
    }
    for (const k of seeded.untouched) expect(s.getItem(k), k).toBe(seeded.storage[k]);
    expect(readBoot(s)?.resultsStripped).toBe(true);
  });

  it("works on the browser's own localStorage the same way", () => {
    for (const [k, v] of Object.entries(seeded.storage)) localStorage.setItem(k, v);
    runBootPhase(localStorage);
    for (const k of seeded.stripped) expect(localStorage.getItem(k)).toBe(withoutResults(seeded.storage[k]!));
    for (const k of seeded.untouched) expect(localStorage.getItem(k)).toBe(seeded.storage[k]);
    localStorage.clear();
  });

  it("keeps every other key in its order (estimates unchanged)", () => {
    const s = QuotaStorage.from(seeded.storage);
    runBootPhase(s);
    for (const k of seeded.stripped) {
      const before = JSON.parse(seeded.storage[k]!) as Record<string, unknown>;
      const after = JSON.parse(s.getItem(k)!) as Record<string, unknown>;
      expect(Object.keys(after)).toEqual(Object.keys(before));
    }
  });

  it("a write storage refuses leaves that key as it was; the strip still finishes", () => {
    const s = QuotaStorage.from(seeded.storage);
    const refusedKey = seeded.stripped[0]!;
    s.refuse = (k) => k === refusedKey;
    runBootPhase(s);
    expect(s.getItem(refusedKey)).toBe(seeded.storage[refusedKey]);
    expect(s.getItem(seeded.stripped[1]!)).toBe(withoutResults(seeded.storage[seeded.stripped[1]!]!));
    expect(readBoot(s)?.resultsStripped).toBe(true);
  });

  it("idempotent: a second load writes nothing, even where an old tab put results back (R15)", () => {
    const s = QuotaStorage.from(seeded.storage);
    runBootPhase(s);
    const after = s.snapshot();
    const k = seeded.stripped[0]!;
    s.setItem(k, seeded.storage[k]!); // an old v0.92.x tab saves the project with results again
    s.writes = [];
    _resetBootLoadForTests();
    runBootPhase(s);
    expect(s.writes).toEqual([]);
    expect(s.getItem(k)).toBe(seeded.storage[k]);
    expect({ ...s.snapshot(), [k]: after[k] }).toEqual(after);
  });

  it("a page that dies mid-strip: the next load strips the rest and reaches the same state", () => {
    const full = QuotaStorage.from(seeded.storage);
    runBootPhase(full, { token: () => "t" });
    const s = QuotaStorage.from(seeded.storage);
    s.recordSnapshots = true;
    runBootPhase(s, { token: () => "t" });
    const firstProjectWrite = s.writes.findIndex((w) => w.key.startsWith("spert:project:"));
    expect(firstProjectWrite).toBeGreaterThan(0);
    const died = QuotaStorage.from(s.snapshots[firstProjectWrite]!);
    expect(readBoot(died)?.resultsStripped).toBeUndefined();
    _resetBootLoadForTests();
    runBootPhase(died, { token: () => "t2" });
    expect(died.snapshot()).toEqual(full.snapshot());
  });
});
