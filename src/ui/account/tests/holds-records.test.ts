// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * Holds, upload records, Close, dismissals, the moved line and the judged record (Step 1d §3.3 "Rescue", §3.5;
 * 1e §3.3 "The judged record"; ACCOUNT-CONTRACT §7.1, §7.4).
 *
 * Falsifiers (each run once, see the WP1 report):
 * - F-H1: `writeHold` writes over a present key (no `sGet` check) → "never written over" red.
 * - F-H2: `writeHold` returns the key without the read-back → "a hold the store loses is not written" red.
 * - F-R1: `closeMove` removes without the fingerprint check → "an item edited during the move stays" red.
 * - F-R2: `closeMove` keeps held rows too → "Keep a copy keeps only local rows" red.
 */

import { beforeEach, describe, expect, it } from "vitest";
import { SCHEMA_VERSION } from "@domain/models/types";
import { fingerprint } from "../core/content-form";
import { findHold, listHolds, readHold, writeHold } from "../core/holds";
import { judgedWith, readJudged, removeJudged, writeJudged } from "../core/judged";
import { holdKey, judgedKey, projectIndexKey, projectKey, uploadKey } from "../core/keys";
import {
  addDismissed, addMovedLine, closeMove, getDismissed, getRecord, keptUnchanged, listAllRecords, listRecords,
  markKept, markMoved, pendingForAnyUid, readMovedLine, removeMovedLine, writePending,
} from "../core/records";
import { QuotaStorage } from "./fakes/quota-storage";
import { asRow, edited, idSource, makeProject, put, withResults } from "./support";

const U = "uid-u";
let s: QuotaStorage;
beforeEach(() => {
  s = new QuotaStorage();
});

describe("holds", () => {
  it("are K5-stripped, stored at the current schema, and read back", async () => {
    const p = withResults({ ...makeProject("H"), owner: null });
    const fp = await fingerprint(p);
    const key = writeHold(s, U, { kind: "rescued", project: asRow(p, U).project, fp, at: 5 }, idSource());
    expect(key).toBe(holdKey(U, "h1"));
    const raw = JSON.parse(s.getItem(key!)!) as { project: Record<string, unknown> };
    expect(raw.project.schemaVersion).toBe(SCHEMA_VERSION);
    expect("_owner" in raw.project || "_members" in raw.project).toBe(false);
    const hold = readHold(s, key!);
    expect(hold).toMatchObject({ kind: "rescued", id: p.id, name: p.name, createdAt: p.createdAt, at: 5, fp });
    expect(await fingerprint(hold!.project)).toBe(fp);
  });

  it("are never written over: a key found present takes a new id", async () => {
    const p = makeProject("Twice");
    const fp = await fingerprint(p);
    s.setItem(holdKey(U, "h1"), "someone else's");
    const key = writeHold(s, U, { kind: "unsent", project: p, fp, at: 1 }, idSource());
    expect(key).toBe(holdKey(U, "h2"));
    expect(s.getItem(holdKey(U, "h1"))).toBe("someone else's");
  });

  it("a refused write records nothing, and a hold the store loses is not written", async () => {
    const p = makeProject("Refused");
    const fp = await fingerprint(p);
    s.refuse = /acct:hold:/;
    expect(writeHold(s, U, { kind: "rescued", project: p, fp, at: 1 }, idSource())).toBeNull();
    expect(listHolds(s, U).holds).toHaveLength(0);
    s.refuse = null;
    const lying = new QuotaStorage();
    const origSet = lying.setItem.bind(lying);
    lying.setItem = (k: string, v: string) => origSet(k, k.includes("acct:hold:") ? v.slice(1) : v);
    expect(writeHold(lying, U, { kind: "rescued", project: p, fp, at: 1 }, idSource())).toBeNull();
  });

  it("list apart the unreadable; find by id and fingerprint", async () => {
    const p = makeProject("Find");
    const fp = await fingerprint(p);
    writeHold(s, U, { kind: "rescued", project: p, fp, at: 1 }, idSource("a"));
    s.setItem(holdKey(U, "junk"), "{");
    const { holds, unreadable } = listHolds(s, U);
    expect(holds.map((h) => h.holdId)).toEqual(["a1"]);
    expect(unreadable).toEqual([holdKey(U, "junk")]);
    expect(findHold(s, U, p.id, fp)?.holdId).toBe("a1");
    expect(findHold(s, U, p.id, "other")).toBeUndefined();
    expect(findHold(s, "uid-other", p.id, fp)).toBeUndefined();
  });
});

describe("upload records", () => {
  it("pending is written and read back; refused → null; states move pending → moved → kept only", () => {
    const rec = writePending(s, U, "local", "p1", { fp: "f", name: "P", at: 3 }, () => "acct-1");
    expect(rec).toEqual({ accountId: "acct-1", at: 3, fp: "f", state: "pending", name: "P" });
    expect(markKept(s, U, "local", "p1")).toBe(false);
    expect(markMoved(s, U, "local", "p1")).toBe(true);
    expect(markMoved(s, U, "local", "p1")).toBe(false);
    expect(markKept(s, U, "local", "p1")).toBe(true);
    expect(getRecord(s, U, "local", "p1")?.state).toBe("kept");
    expect(keptUnchanged(s, U, "local", "p1", "f")).toBe(true);
    expect(keptUnchanged(s, U, "local", "p1", "g")).toBe(false);
    s.refuse = /acct:upload:/;
    expect(writePending(s, U, "held", "p2", { fp: "f", name: "P", at: 3 }, () => "acct-2")).toBeNull();
  });

  it("K4: a pending record of ANY uid excludes; listRecords is per uid", () => {
    writePending(s, "uid-other", "hold", "h9", { fp: "f", name: "P", at: 1 }, () => "x");
    expect(pendingForAnyUid(s, "hold", "h9")).toBe(true);
    expect(pendingForAnyUid(s, "local", "h9")).toBe(false);
    expect(listRecords(s, U)).toHaveLength(0);
    expect(listAllRecords(s)).toHaveLength(1);
    s.setItem(uploadKey(U, "local", "bad"), "{");
    expect(listAllRecords(s)).toHaveLength(1);
  });
});

describe("Close", () => {
  async function moved(src: "local" | "held" | "hold", ns: string, p: ReturnType<typeof makeProject>) {
    const fp = await fingerprint(p);
    if (src === "hold") {
      const key = writeHold(s, U, { kind: "rescued", project: p, fp, at: 1 }, idSource(`k${p.name}`))!;
      const srcKey = key.slice(holdKey(U, "").length);
      writePending(s, U, src, srcKey, { fp, name: p.name, at: 1 }, () => `a-${p.id}`);
      markMoved(s, U, src, srcKey);
      return { src, srcKey };
    }
    put(s, ns, p);
    s.setItem(projectIndexKey(ns), JSON.stringify([p.id]));
    writePending(s, U, src, p.id, { fp, name: p.name, at: 1 }, () => `a-${p.id}`);
    markMoved(s, U, src, p.id);
    return { src, srcKey: p.id };
  }

  it("Keep a copy keeps only local rows; held rows and holds leave on a fingerprint match", async () => {
    const items = [
      await moved("local", "local", makeProject("L")),
      await moved("held", U, makeProject("Held")),
      await moved("hold", U, makeProject("Hold")),
    ];
    const r = await closeMove(s, U, items, { keepLocal: true, now: Date.parse("2026-12-12T10:00:00Z") });
    expect(r.kept.map((m) => m.src)).toEqual(["local"]);
    expect(r.removed.map((m) => m.src)).toEqual(["held", "hold"]);
    expect(getRecord(s, U, "local", items[0]!.srcKey)?.state).toBe("kept");
    expect(s.getItem(projectKey("local", items[0]!.srcKey))).not.toBeNull();
    expect(s.getItem(projectKey(U, items[1]!.srcKey))).toBeNull();
    expect(JSON.parse(s.getItem(projectIndexKey(U))!)).toEqual([]);
    expect(s.getItem(holdKey(U, items[2]!.srcKey))).toBeNull();
    expect(readMovedLine(s)).toEqual({ n: 2, date: "2026-12-12T10:00:00.000Z" });
  });

  // Contract §7.4 (Orch-ACCT-4's ruling on e6b919b, 2026-12-12): ‹N› counts every item removed from this browser, held
  // rows and holds included, and a held-only move shows the line too (D19.1). Falsifier: count `local` rows only
  // (e6b919b): this test fails (no line).
  it("the moved line counts held rows and holds, and a held-only move shows it", async () => {
    const items = [await moved("held", U, makeProject("H1")), await moved("hold", U, makeProject("H2"))];
    await closeMove(s, U, items, { keepLocal: false, now: Date.parse("2026-12-12T10:00:00Z") });
    expect(readMovedLine(s)).toEqual({ n: 2, date: "2026-12-12T10:00:00.000Z" });
  });

  it("an item edited during the move stays, its record dropped (R1)", async () => {
    const p = makeProject("Edited");
    const m = await moved("local", "local", p);
    put(s, "local", edited(p));
    const r = await closeMove(s, U, [m], { keepLocal: false, now: 1 });
    expect(r.left).toEqual([m]);
    expect(s.getItem(projectKey("local", p.id))).not.toBeNull();
    expect(getRecord(s, U, "local", p.id)).toBeNull();
    expect(readMovedLine(s)).toBeNull();
  });
});

describe("dismissals, the moved line, the judged record", () => {
  it("dismissals accumulate per uid", () => {
    addDismissed(s, U, ["local:a"]);
    addDismissed(s, U, ["hold:b", "local:a"]);
    expect([...getDismissed(s, U)].sort()).toEqual(["hold:b", "local:a"]);
    expect(getDismissed(s, "uid-x").size).toBe(0);
  });

  it("the moved line adds up to Got it, dated by the latest move", () => {
    addMovedLine(s, 2, Date.parse("2026-12-01T00:00:00Z"));
    addMovedLine(s, 3, Date.parse("2026-12-02T00:00:00Z"));
    expect(readMovedLine(s)).toEqual({ n: 5, date: "2026-12-02T00:00:00.000Z" });
    removeMovedLine(s);
    expect(readMovedLine(s)).toBeNull();
  });

  it("the judged record: written whole, read back, garbage ignored", () => {
    expect(writeJudged(s, U, { "spert:project:u:p": { fp: "f", v: "end" } })).toBe(true);
    expect(judgedWith(readJudged(s, U), "spert:project:u:p", "f")).toBe(true);
    expect(judgedWith(readJudged(s, U), "spert:project:u:p", "g")).toBe(false);
    s.setItem(judgedKey(U), JSON.stringify({ a: { fp: "f", v: "maybe" }, b: { fp: 1, v: "end" }, c: { fp: "x", v: "rescued" } }));
    expect(readJudged(s, U)).toEqual({ c: { fp: "x", v: "rescued" } });
    s.refuse = /acct:judged:/;
    expect(writeJudged(s, U, {})).toBe(false);
    removeJudged(s, U);
    expect(s.getItem(judgedKey(U))).toBeNull();
  });
});
