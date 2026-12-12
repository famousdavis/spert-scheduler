// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * T17: the judged record (Step 1e §7.1 T17 a–g, 1f §2 T17 h–k), through the real `runAccountPhase` (live class) and
 * the real `runEndStep`, with labels and counts asserted wherever a candidate results (E9). Plus 1e's T4 h (rulings 23
 * and 37) through the real records and Close: a rescued, moved and Closed entry is never offered again.
 *
 * Falsifiers (each run once alone, see the WP1 report):
 * - T17-F1: re-judge every settle (`judgeLive` ignores the record) → (b) red.
 * - T17-F2: ignore the record at the end step (`removalRule` skips rule c) → (c) red.
 * - T17-F3: record `rescued` before the read-back (record even when `rescueEntry` returns null) → (f) red: the work is
 *   lost at the end step.
 * - T17-F4: rescue every differing entry (1d's scope: `liveEnds` by recognition for `owner = L`) → (e) red: the old
 *   tab's rewrite is judged again and rescued. (1e named (a); with the record kept, (a)'s entry is never judged again,
 *   so 1d's scope shows only on an entry judged for the first time, or again after a change: (e).)
 * - T17-F5: drop the record at the end of the phase instead of the end step → (d) red.
 * - T17-F6 (h, i): apply the counterpart rule to `owner`-null holds (1e) → the hold is removed, the newer work in no key.
 * - T17-F7 (k): judge an `owner`-null entry with a differing counterpart `end` (1e's live row) → the original is
 *   removed with no hold.
 */

import { beforeEach, describe, expect, it } from "vitest";
import type { Project } from "@domain/models/types";
import { fingerprint } from "../core/content-form";
import { runEndStep } from "../core/end-step";
import { listHolds } from "../core/holds";
import { readJudged } from "../core/judged";
import { holdKey, judgedKey, projectKey, projectPrefix } from "../core/keys";
import { runAccountPhase, type PhaseResult } from "../core/phase";
import { closeMove, markMoved, writePending } from "../core/records";
import { QuotaStorage } from "./fakes/quota-storage";
import { asRow, edited, fakeLock, idSource, makeProject, put, renamed, withResults } from "./support";

const L = "uid-l";
type Row = ReturnType<typeof asRow>;
let s: QuotaStorage;
let ids: () => string;
beforeEach(() => {
  s = new QuotaStorage();
  ids = idSource();
});

const entry = (name: string, owner: string | null): Project => withResults(makeProject(name, 2, owner));
const settle = (rows: Row[]): Promise<PhaseResult> =>
  runAccountPhase({ storage: s, uid: L, liveUid: L, rows, lock: fakeLock().lock, newId: ids, now: () => 3 });
const endStep = (captured?: Row[]) =>
  runEndStep({ storage: s, liveUid: L, captured, lock: fakeLock().lock, newId: ids, now: () => 4 });
const holds = () => listHolds(s, L).holds;
const cacheKeys = () => s.keys().filter((k) => k.startsWith(projectPrefix(L)));
const labels = (r: PhaseResult) => Object.fromEntries(r.candidates.map((c) => [c.name, { label: c.label, counted: c.counted }]));

describe("T17 (1e): each live entry is judged once per fingerprint", () => {
  it("(a) edit P in v0.93.0, reload: no hold, nothing offered", async () => {
    const p = entry("P", L);
    put(s, L, p);
    await settle([asRow(p, L)]);
    const r = await settle([asRow(edited(p), L)]);
    expect(holds()).toHaveLength(0);
    expect(r.candidates).toEqual([]);
  });

  it("(b) delete P in v0.93.0, reload: no hold, nothing offered", async () => {
    const p = entry("P", L);
    put(s, L, p);
    await settle([asRow(p, L)]);
    const r = await settle([]);
    expect(holds()).toHaveLength(0);
    expect(r.candidates).toEqual([]);
  });

  it("(c) edit P, delete Q, sign out by choice: both entries removed, no hold, the record removed", async () => {
    const p = entry("P", L);
    const q = entry("Q", L);
    put(s, L, p);
    put(s, L, q);
    await settle([asRow(p, L), asRow(q, L)]);
    expect(Object.keys(readJudged(s, L))).toHaveLength(2);
    const r = await endStep([asRow(edited(p), L)]);
    expect(r.removed.map((x) => x.by)).toEqual(["c", "c"]);
    expect(cacheKeys()).toEqual([]);
    expect(holds()).toHaveLength(0);
    expect(s.getItem(judgedKey(L))).toBeNull();
  });

  it("(d) a settle with no rows after (a): judged entries removed, no hold (L-20)", async () => {
    const p = entry("P", L);
    put(s, L, p);
    await settle([asRow(p, L)]);
    await settle([asRow(edited(p), L)]);
    const r = await endStep(undefined);
    expect(r.removed).toEqual([{ key: projectKey(L, p.id), by: "c" }]);
    expect(holds()).toHaveLength(0);
  });

  it("(e) an old tab rewrites a judged entry: judged again, and removed at the end step (a counterpart exists)", async () => {
    const p = entry("P", L);
    put(s, L, p);
    await settle([asRow(p, L)]);
    const firstFp = readJudged(s, L)[projectKey(L, p.id)]!.fp;
    put(s, L, edited(p, "old tab"));
    const r = await settle([asRow(p, L)]);
    const again = readJudged(s, L)[projectKey(L, p.id)]!;
    expect(again.fp).not.toBe(firstFp);
    expect(again.v).toBe("end");
    expect(r.candidates).toEqual([]);
    await endStep([asRow(p, L)]);
    expect(cacheKeys()).toEqual([]);
    expect(holds()).toHaveLength(0);
  });

  it("(f) a refused rescue is not recorded, and the next end step with room rescues it", async () => {
    const x = entry("X", null);
    put(s, L, x);
    s.refuse = /acct:hold:/;
    const r = await settle([]);
    expect(r.rescued).toEqual([]);
    expect(readJudged(s, L)).toEqual({});
    s.refuse = null;
    const e = await endStep(undefined);
    expect(e.removed).toEqual([{ key: projectKey(L, x.id), by: "f" }]);
    expect(holds()).toHaveLength(1);
    expect(labels(await settle([]))).toEqual({ X: { label: "savedWhileSignedIn", counted: true } });
  });

  it("(g) the record write refused: the next settle judges again and writes no second hold", async () => {
    const x = entry("X", null);
    put(s, L, x);
    s.refuse = /acct:judged:/;
    const first = await settle([]);
    expect(first.judgedWritten).toBe(false);
    expect(holds()).toHaveLength(1);
    const second = await settle([]);
    expect(second.rescued.map((r) => r.holdKey)).toEqual(first.rescued.map((r) => r.holdKey));
    expect(holds()).toHaveLength(1);
    expect(labels(second)).toEqual({ X: { label: "savedWhileSignedIn", counted: true } });
  });
});

describe("T17 (1f, ruling 48): the counterpart rule is for owner = U only", () => {
  /** An owner-null live entry the account lacks: rescued (counted) and recorded; the end step removes its original. */
  async function rescuedAndRetired(): Promise<Project> {
    const x = entry("X", null);
    put(s, L, x);
    const r = await settle([]);
    expect(labels(r)).toEqual({ X: { label: "savedWhileSignedIn", counted: true } });
    expect(readJudged(s, L)[projectKey(L, x.id)]?.v).toBe("rescued");
    const e = await endStep(undefined);
    expect(e.removed).toEqual([{ key: projectKey(L, x.id), by: "c" }]);
    expect(cacheKeys()).toEqual([]);
    return x;
  }

  it("(h) an older backup imported with the same id leaves the newer work held, \"May already…\", uncounted", async () => {
    const x = await rescuedAndRetired();
    const r = await settle([asRow(edited(x, "older backup"), L)]);
    expect(labels(r)).toEqual({ X: { label: "mayAlready", counted: false } });
    expect(holds()).toHaveLength(1);
    expect(holds()[0]!.hold.fp).toBe(await fingerprint(x));
  });

  it("(i) the same with a backup that matches by createdAt and name only (a different id)", async () => {
    const x = await rescuedAndRetired();
    const r = await settle([asRow(edited(x, "older backup"), L, { id: "backup-id" })]);
    expect(labels(r)).toEqual({ X: { label: "mayAlready", counted: false } });
    expect(holds()[0]!.hold.fp).toBe(await fingerprint(x));
  });

  it("(j) control: a backup EQUAL to the hold recognises it, and it goes (the account holds the content)", async () => {
    const x = await rescuedAndRetired();
    const r = await settle([asRow(x, L)]);
    expect(r.candidates).toEqual([]);
    expect(holds()).toHaveLength(0);
  });

  it("(k) an owner-null live entry whose owned counterpart differs: rescued, \"May already…\", uncounted; the original goes only after the hold reads back", async () => {
    const n = entry("N", null);
    put(s, L, n);
    const rows = [asRow(edited(n, "account"), L)];
    s.refuse = /acct:hold:/;
    await settle(rows);
    await endStep(rows);
    expect(s.getItem(projectKey(L, n.id))).not.toBeNull();
    expect(holds()).toHaveLength(0);
    s.refuse = null;
    const r = await settle(rows);
    expect(labels(r)).toEqual({ N: { label: "mayAlready", counted: false } });
    const e = await endStep(rows);
    expect(e.removed).toEqual([{ key: projectKey(L, n.id), by: "c" }]);
    expect(holds()[0]!.hold.fp).toBe(await fingerprint(n));
  });
});

describe("1e T4 h (rulings 23, 37): rescued, moved and Closed is never offered again", () => {
  for (const change of ["unchanged", "edited", "renamed", "deleted"] as const) {
    it(`h: then the moved project is ${change}: no candidate, no new hold, the original removed at the end step`, async () => {
      const x = entry("Moved X", L);
      put(s, L, x);
      const first = await settle([]);
      expect(labels(first)).toEqual({ "Moved X": { label: "savedWhileSignedIn", counted: false } });
      const [h] = holds();
      const holdId = h!.key.slice(holdKey(L, "").length);
      writePending(s, L, "hold", holdId, { fp: h!.hold.fp, name: h!.hold.name, at: 5 }, () => "account-y");
      markMoved(s, L, "hold", holdId);
      await closeMove(s, L, [{ src: "hold", srcKey: holdId }], { keepLocal: false, now: 6 });
      expect(holds()).toHaveLength(0);
      const y = asRow(h!.hold.project, L, { id: "account-y" });
      const later: Record<typeof change, Row[]> = {
        unchanged: [y],
        edited: [asRow(edited(h!.hold.project), L, { id: "account-y" })],
        renamed: [asRow(renamed(h!.hold.project, "Renamed Y"), L, { id: "account-y" })],
        deleted: [],
      };
      const r = await settle(later[change]);
      expect(r.candidates).toEqual([]);
      expect(holds()).toHaveLength(0);
      await endStep(later[change]);
      expect(cacheKeys()).toEqual([]);
      expect(holds()).toHaveLength(0);
    });
  }
});
