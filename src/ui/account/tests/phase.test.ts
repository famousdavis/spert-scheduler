// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * The per-account phase, held class, `local` and holds (Step 1d §3.3 held table, §3.4 `local` table; 1e §3.3 holds
 * table with 1f §2; steps 4–7; K4). The live class is T17's (`T17-judged.test.ts`). Every row asserts its label and
 * whether it is counted (E9).
 *
 * Falsifiers (each run once, see the WP1 report):
 * - F-P1: the held class skips the K4 check (`removeRecognisedHeld` without `pendingForAnyUid`) → "K4: a pending record
 *   of any uid excludes" red (the entry is removed).
 * - F-P2: `holdGoes` applies the counterpart rule to `owner`-null rescued holds (1e's rule) → "holds table" red.
 * - F-P3: `labelFor` counts an `owner = U` row with no row → "held table" red.
 * - F-P4: `resolveRecords` removes a moved item without the fingerprint check → "step 5" red.
 * - F-P5: P2 reversed: the `local` table recognises an `owner = V` copy against V's row → "local table" red.
 * - F-L02 (fix round, L-02): step 5 back after step 3's removals (the order at `8efd2f4`) → "L-02: a move whose Close
 *   never ran" red (the moved line reads 1, not 3: the recogniser removed the held entry and the hold uncounted).
 * - F-F21 (fix round 2, F2-1): round 1's content condition put back (`records.ts` and `kept-copies.ts` as at `53b4fb8`)
 *   → "F2-1: the kept-copy marker follows the record" red (the edited kept copy is not marked).
 * - F-L02 also turns FC-09's two cases red: "L-02, live class" and "L-02, after a Close that ran for some rows only".
 */

import { beforeEach, describe, expect, it } from "vitest";
import type { Project } from "@domain/models/types";
import { fingerprint } from "../core/content-form";
import { listHolds, writeHold } from "../core/holds";
import {
  activeScenariosKey, collapsedSectionsKey, holdKey, preferencesKey, projectKey, uploadKey,
} from "../core/keys";
import { runAccountPhase, type PhaseResult } from "../core/phase";
import {
  addDismissed, closeMove, getRecord, keptCopyIds, markKept, markMoved, readMovedLine, writePending,
} from "../core/records";
import { QuotaStorage } from "./fakes/quota-storage";
import { asRow, edited, fakeLock, idSource, makeProject, put } from "./support";

const U = "uid-u";
const V = "uid-v";
let s: QuotaStorage;
beforeEach(() => {
  s = new QuotaStorage();
});

const own = (name: string) => makeProject(name, 1, U);
const nul = (name: string) => makeProject(name, 1, null);
const ofV = (name: string) => makeProject(name, 1, V);

function phase(rows: ReturnType<typeof asRow>[], liveUid: string | null = null): Promise<PhaseResult> {
  return runAccountPhase({ storage: s, uid: U, liveUid, rows, lock: fakeLock().lock, newId: idSource(), now: () => 1 });
}

const byName = (r: PhaseResult) =>
  Object.fromEntries(r.candidates.map((c) => [c.name, { source: c.source, label: c.label, counted: c.counted, sharedAlso: c.sharedAlso }]));

describe("held class (U is not L): the held table", () => {
  it("removes only what an owned confirmed row recognises; labels and counts the rest", async () => {
    const rec = nul("Recognised");
    const ownNoRow = own("Own no row");
    const ownDiff = own("Own differs");
    const nullNoRow = nul("Null no row");
    const nullMember = nul("Null member");
    const nullDiff = nul("Null differs");
    const vEqual = ofV("V equal");
    const vDiff = ofV("V differs");
    for (const p of [rec, ownNoRow, ownDiff, nullNoRow, nullMember, nullDiff, vEqual, vDiff]) put(s, U, p);
    s.setItem(projectKey(U, "broken"), "{");
    const rows = [
      asRow(rec, U), asRow(edited(ownDiff), U), asRow(nullMember, V), asRow(edited(nullDiff), U), asRow(vEqual, V),
      asRow(edited(vDiff), V),
    ];
    const r = await phase(rows);
    expect(r.cls).toBe("held");
    expect(r.removed).toEqual([projectKey(U, rec.id)]);
    expect(r.unreadable).toEqual([projectKey(U, "broken")]);
    expect(s.getItem(projectKey(U, "broken"))).toBe("{");
    expect(byName(r)).toEqual({
      "Own no row": { source: "held", label: "savedWhileSignedIn", counted: false, sharedAlso: undefined },
      "Own differs": { source: "held", label: "mayAlready", counted: false, sharedAlso: undefined },
      "Null no row": { source: "held", label: "savedWhileSignedIn", counted: true, sharedAlso: undefined },
      "Null member": { source: "held", label: "shared", counted: false, sharedAlso: undefined },
      "Null differs": { source: "held", label: "mayAlready", counted: false, sharedAlso: undefined },
      "V equal": { source: "held", label: "shared", counted: false, sharedAlso: undefined },
      "V differs": { source: "held", label: "shared", counted: false, sharedAlso: undefined },
    });
    for (const p of [ownNoRow, ownDiff, nullNoRow, nullMember, nullDiff, vEqual, vDiff]) {
      expect(s.getItem(projectKey(U, p.id)), p.name).not.toBeNull();
    }
  });

  it("an unconfirmed row is no evidence (K7): the equal entry stays, listed as having no row, counted", async () => {
    const p = nul("Pending write");
    put(s, U, p);
    const r = await phase([asRow(p, U, { confirmed: false })]);
    expect(r.removed).toEqual([]);
    expect(byName(r)["Pending write"]).toMatchObject({ label: "savedWhileSignedIn", counted: true });
  });

  it("K4: a pending record of any uid excludes an entry from removal and from the list", async () => {
    const p = nul("Mid-move");
    put(s, U, p);
    writePending(s, "uid-other", "held", p.id, { fp: "x", name: p.name, at: 1 }, () => "acct");
    const r = await phase([asRow(p, U)]);
    expect(r.removed).toEqual([]);
    expect(r.candidates).toEqual([]);
    expect(s.getItem(projectKey(U, p.id))).not.toBeNull();
  });

  it("steps 4 and 6: :U settings untouched; :U view state removed", async () => {
    s.setItem(preferencesKey(U), JSON.stringify({ theme: "dark" }));
    s.setItem(activeScenariosKey(U), "{}");
    s.setItem(collapsedSectionsKey(U), "{}");
    const r = await phase([]);
    expect(s.getItem(preferencesKey(U))).toBe(JSON.stringify({ theme: "dark" }));
    expect(s.getItem(activeScenariosKey(U))).toBeNull();
    expect(s.getItem(collapsedSectionsKey(U))).toBeNull();
    expect(r.removed).toEqual([activeScenariosKey(U), collapsedSectionsKey(U)]);
  });

  it("runs under U's lock, requested normally", async () => {
    const { locks, lock } = fakeLock();
    await runAccountPhase({ storage: s, uid: U, liveUid: null, rows: [], lock });
    expect(locks.requests).toEqual([{ name: "spert-scheduler:account:uid-u", ifAvailable: false }]);
  });
});

describe("the local table (1d §3.4, P2)", () => {
  it("labels and counts each row; a recognised one is not a candidate and stays", async () => {
    const rec = nul("L recognised");
    const nullMember = nul("L null member");
    const nullNoRow = nul("L null no row");
    const nullDiff = nul("L null differs");
    const ownNoRow = own("L own no row");
    const ownDiff = own("L own differs");
    const vEqual = ofV("L V equal");
    for (const p of [rec, nullMember, nullNoRow, nullDiff, ownNoRow, ownDiff, vEqual]) put(s, "local", p);
    const rows = [
      asRow(rec, U), asRow(nullMember, V), asRow(edited(nullDiff), U), asRow(edited(ownDiff), U), asRow(vEqual, V),
    ];
    const r = await phase(rows);
    expect(byName(r)).toEqual({
      "L null member": { source: "local", label: "shared", counted: false, sharedAlso: undefined },
      "L null no row": { source: "local", label: null, counted: true, sharedAlso: undefined },
      "L null differs": { source: "local", label: "mayAlready", counted: false, sharedAlso: undefined },
      "L own no row": { source: "local", label: null, counted: false, sharedAlso: undefined },
      "L own differs": { source: "local", label: "mayAlready", counted: false, sharedAlso: undefined },
      "L V equal": { source: "local", label: "shared", counted: false, sharedAlso: undefined },
    });
    expect(s.getItem(projectKey("local", rec.id))).not.toBeNull();
    expect(r.removed).toEqual([]);
  });

  it("excluded: a pending record of any uid, and an unchanged kept record; an edited kept copy is a candidate again", async () => {
    const pend = nul("Pending");
    const kept = nul("Kept");
    const keptEdited = nul("Kept edited");
    for (const p of [pend, kept, keptEdited]) put(s, "local", p);
    writePending(s, V, "local", pend.id, { fp: "f", name: "x", at: 1 }, () => "a1");
    for (const p of [kept, keptEdited]) {
      writePending(s, U, "local", p.id, { fp: await fingerprint(p), name: p.name, at: 1 }, () => `a-${p.id}`);
      markMoved(s, U, "local", p.id);
      markKept(s, U, "local", p.id);
    }
    put(s, "local", edited(keptEdited));
    const r = await phase([]);
    expect(r.candidates.map((c) => c.name)).toEqual(["Kept edited"]);
  });

  it("F2-1: the kept-copy marker follows the record, edited or not; candidacy still follows the content (§7.4)", async () => {
    const kept = nul("Kept");
    const keptEdited = nul("Kept edited");
    const keptForV = nul("Kept for V");
    const moved = nul("Moved");
    const plain = nul("Plain");
    for (const p of [kept, keptEdited, keptForV, moved, plain]) put(s, "local", p);
    const keep = async (uid: string, p: Project) => {
      writePending(s, uid, "local", p.id, { fp: await fingerprint(p), name: p.name, at: 1 }, () => `a-${uid}-${p.id}`);
      markMoved(s, uid, "local", p.id);
      return markKept(s, uid, "local", p.id);
    };
    expect(await keep(U, kept)).toBe(true);
    expect(await keep(U, keptEdited)).toBe(true);
    expect(await keep(V, keptForV)).toBe(true);
    writePending(s, U, "local", moved.id, { fp: await fingerprint(moved), name: moved.name, at: 1 }, () => "a-moved");
    markMoved(s, U, "local", moved.id); // moved, not kept: never marked
    put(s, "local", edited(keptEdited)); // edited since the move: a candidate again, and still marked
    // Marked: every `local` item with a `kept` record of any account, edited or not (contract §7.4's marker bullet; the
    // three other apps). Not marked: a `moved` one, a project with no record. Read through `Promise.resolve` so that
    // round 1's asynchronous version, the falsifier, fails on the assertion rather than on a type.
    const marked = new Set(await Promise.resolve(keptCopyIds(s)));
    expect([...marked].sort()).toEqual([kept.id, keptEdited.id, keptForV.id].sort());
    // Candidacy (§7.4's next bullet): an unchanged kept copy stays off its own account's list, and only that account's;
    // the edited one is a candidate again for both.
    const forU = await phase([]);
    expect(forU.candidates.map((c) => c.name).sort()).toEqual(["Kept edited", "Kept for V", "Plain"]);
    const forV = await runAccountPhase({ storage: s, uid: V, liveUid: null, rows: [], lock: fakeLock().lock, now: () => 1 });
    expect(forV.candidates.map((c) => c.name).sort()).toEqual(["Kept", "Kept edited", "Plain"]);
  });

  it("dismissed candidates are listed and marked", async () => {
    const p = nul("Dismissed");
    put(s, "local", p);
    addDismissed(s, U, [`local:${p.id}`]);
    const r = await phase([]);
    expect(r.candidates).toHaveLength(1);
    expect(r.candidates[0]).toMatchObject({ dismissed: true, counted: true, key: `local:${p.id}` });
  });
});

describe("the holds table (1e §3.3 with 1f §2)", () => {
  async function hold(kind: "rescued" | "unsent", p: Project): Promise<string> {
    return writeHold(s, U, { kind, project: p, fp: await fingerprint(p), at: 1 }, idSource(`${kind}-${p.name}-`))!;
  }

  it("removes what the rows answer for, and labels and counts the rest", async () => {
    const recognisedHold = nul("Hold recognised");
    const ownCounterpart = own("Hold own counterpart");
    const nullCounterpart = nul("Hold null counterpart");
    const nullNoRow = nul("Hold null no row");
    const nullMember = nul("Hold null member");
    const ownNoRow = own("Hold own no row");
    const unsentArrived = ofV("Unsent arrived");
    const unsentShared = ofV("Unsent shared");
    const unsentOwn = own("Unsent own");
    const keys = {
      recognisedHold: await hold("rescued", recognisedHold),
      ownCounterpart: await hold("rescued", ownCounterpart),
      unsentArrived: await hold("unsent", unsentArrived),
    };
    await hold("rescued", nullCounterpart);
    await hold("rescued", nullNoRow);
    await hold("rescued", nullMember);
    await hold("rescued", ownNoRow);
    await hold("unsent", unsentShared);
    await hold("unsent", unsentOwn);
    const rows = [
      asRow(recognisedHold, U), asRow(edited(ownCounterpart), U), asRow(edited(nullCounterpart), U),
      asRow(nullMember, V), asRow(unsentArrived, V), asRow(edited(unsentShared), V), asRow(edited(unsentOwn), U),
    ];
    const r = await phase(rows);
    expect(r.removed.sort()).toEqual([keys.recognisedHold, keys.ownCounterpart, keys.unsentArrived].sort());
    expect(byName(r)).toEqual({
      "Hold null counterpart": { source: "hold", label: "mayAlready", counted: false, sharedAlso: undefined },
      "Hold null no row": { source: "hold", label: "savedWhileSignedIn", counted: true, sharedAlso: undefined },
      "Hold null member": { source: "hold", label: "shared", counted: false, sharedAlso: undefined },
      "Hold own no row": { source: "hold", label: "savedWhileSignedIn", counted: false, sharedAlso: undefined },
      "Unsent shared": { source: "hold", label: "unsent", counted: true, sharedAlso: true },
      "Unsent own": { source: "hold", label: "unsent", counted: true, sharedAlso: undefined },
    });
  });

  it("a hold with a pending record is excluded, never removed", async () => {
    const p = nul("Hold pending");
    const key = await hold("rescued", p);
    const holdId = key.slice(holdKey(U, "").length);
    writePending(s, U, "hold", holdId, { fp: "f", name: p.name, at: 1 }, () => "a");
    const r = await phase([asRow(p, U)]);
    expect(r.removed).toEqual([]);
    expect(r.candidates).toEqual([]);
    expect(r.pending.map((x) => x.srcKey)).toEqual([holdId]);
    expect(listHolds(s, U).holds).toHaveLength(1);
  });
});

describe("step 5: upload records", () => {
  async function movedRecord(src: "local" | "held", p: Project) {
    writePending(s, U, src, p.id, { fp: await fingerprint(p), name: p.name, at: 1 }, () => `a-${p.id}`);
    markMoved(s, U, src, p.id);
  }

  it("moved: removed on a fingerprint match only (and counted on the moved line); mismatch and absent drop the record", async () => {
    const match = nul("Moved match");
    const changed = nul("Moved changed");
    const gone = nul("Moved gone");
    put(s, "local", match);
    put(s, "local", edited(changed));
    for (const p of [match, changed, gone]) await movedRecord("local", p);
    const r = await phase([]);
    expect(s.getItem(projectKey("local", match.id))).toBeNull();
    expect(s.getItem(projectKey("local", changed.id))).not.toBeNull();
    for (const p of [match, changed, gone]) expect(getRecord(s, U, "local", p.id)).toBeNull();
    expect(r.candidates.map((c) => c.name)).toEqual(["Moved changed"]);
    expect(readMovedLine(s)?.n).toBe(1);
  });

  it("L-02: a move whose Close never ran — the next phase removes the moved held entry, `local` item and rescued hold, and counts all three (n = 3)", async () => {
    // Rev-ACCT-SCHPR-L's P1 (ee13741c), as a test. Each item is moved (`pending` → `moved`, its copy in the account: a
    // new id, the item's own createdAt, name and content), and the page closed on the result screen: no Close.
    const held = nul("Held one");
    const local = nul("Local one");
    const rescued = nul("Rescued one");
    put(s, U, held);
    put(s, "local", local);
    const hk = writeHold(s, U, { kind: "rescued", project: rescued, fp: await fingerprint(rescued), at: 1 }, idSource("r"));
    expect(hk).toBe(holdKey(U, "r1"));
    const moveWithoutClose = async (src: "local" | "held" | "hold", srcKey: string, p: Project) => {
      const rec = writePending(s, U, src, srcKey, { fp: await fingerprint(p), name: p.name, at: 1 }, () => `acct-${srcKey}`);
      expect(rec).not.toBeNull();
      expect(markMoved(s, U, src, srcKey)).toBe(true);
      return asRow({ ...p, id: rec!.accountId }, U);
    };
    const rows = [
      await moveWithoutClose("held", held.id, held),
      await moveWithoutClose("local", local.id, local),
      await moveWithoutClose("hold", "r1", rescued),
    ];
    const r = await phase(rows);
    const keys = [projectKey(U, held.id), projectKey("local", local.id), holdKey(U, "r1")];
    for (const k of keys) expect(s.getItem(k), k).toBeNull();
    expect([...r.removed].sort()).toEqual([...keys].sort());
    expect(getRecord(s, U, "held", held.id)).toBeNull();
    expect(getRecord(s, U, "local", local.id)).toBeNull();
    expect(getRecord(s, U, "hold", "r1")).toBeNull();
    // Orch's moved-line ruling: ‹N› counts every item the phase's resolution of `moved` records removed.
    expect(readMovedLine(s)?.n).toBe(3);
    // A second phase finds nothing more to count.
    const again = await phase(rows);
    expect(again.removed).toEqual([]);
    expect(readMovedLine(s)?.n).toBe(3);
  });

  it("L-02, live class (FC-09): a rescued hold moved without Close is removed and counted once at the next live phase, never rescued again", async () => {
    const e = nul("Live unsent");
    put(s, U, e);
    const ids = idSource("r");
    const live = (rows: ReturnType<typeof asRow>[], now: number) =>
      runAccountPhase({ storage: s, uid: U, liveUid: U, rows, lock: fakeLock().lock, newId: ids, now: () => now });
    const p1 = await live([], 1);
    expect(p1.cls).toBe("live");
    expect(p1.rescued).toHaveLength(1);
    const hk = p1.rescued[0]!.holdKey;
    const holdId = hk.slice(hk.lastIndexOf(":") + 1);
    expect(p1.candidates.find((c) => c.source === "hold")?.srcKey).toBe(holdId);
    // The hold is moved (its copy in the account: a new id, the entry's createdAt, name and content); no Close.
    const rec = writePending(s, U, "hold", holdId, { fp: await fingerprint(e), name: e.name, at: 1 }, () => "acct-h");
    expect(markMoved(s, U, "hold", holdId)).toBe(true);
    const rows = [asRow({ ...e, id: rec!.accountId }, U)];
    const p2 = await live(rows, 2);
    expect(s.getItem(hk)).toBeNull();
    expect(p2.removed).toEqual([hk]);
    expect(readMovedLine(s)?.n).toBe(1);
    expect(p2.rescued).toEqual([]);
    expect(listHolds(s, U).holds).toHaveLength(0);
    expect(p2.candidates).toEqual([]);
    expect(s.getItem(projectKey(U, e.id))).not.toBeNull(); // the live entry stays for the end step
    const p3 = await live(rows, 3);
    expect(p3.removed).toEqual([]);
    expect(readMovedLine(s)?.n).toBe(1);
  });

  it("L-02, after a Close that ran for some rows only (FC-09): the rest are resolved and counted at the next phase", async () => {
    const held = nul("Held one");
    const local = nul("Local one");
    put(s, U, held);
    put(s, "local", local);
    const rows: ReturnType<typeof asRow>[] = [];
    for (const [src, p] of [["held", held], ["local", local]] as const) {
      const r = writePending(s, U, src, p.id, { fp: await fingerprint(p), name: p.name, at: 1 }, () => `acct-${p.id}`);
      expect(markMoved(s, U, src, p.id)).toBe(true);
      rows.push(asRow({ ...p, id: r!.accountId }, U));
    }
    // Close ran for the `local` row only (the held row's candidate had left the dialog's list).
    const closed = await closeMove(s, U, [{ src: "local", srcKey: local.id }], { keepLocal: false, now: 1 });
    expect(closed.removed).toEqual([{ src: "local", srcKey: local.id }]);
    expect(readMovedLine(s)?.n).toBe(1);
    const r = await phase(rows);
    expect(r.removed).toEqual([projectKey(U, held.id)]);
    expect(s.getItem(projectKey(U, held.id))).toBeNull();
    expect(getRecord(s, U, "held", held.id)).toBeNull();
    expect(readMovedLine(s)?.n).toBe(2);
    expect(r.candidates).toEqual([]);
  });

  it("kept whose copy is gone: dropped; kept present: stays; pending: returned for the retry", async () => {
    const keptGone = nul("Kept gone");
    const keptHere = nul("Kept here");
    const pend = nul("Pending here");
    put(s, "local", keptHere);
    put(s, "local", pend);
    for (const p of [keptGone, keptHere]) {
      await movedRecord("local", p);
      markKept(s, U, "local", p.id);
    }
    writePending(s, U, "local", pend.id, { fp: await fingerprint(pend), name: pend.name, at: 1 }, () => "a-p");
    const r = await phase([]);
    expect(s.getItem(uploadKey(U, "local", keptGone.id))).toBeNull();
    expect(getRecord(s, U, "local", keptHere.id)?.state).toBe("kept");
    expect(r.pending.map((x) => x.srcKey)).toEqual([pend.id]);
  });
});
