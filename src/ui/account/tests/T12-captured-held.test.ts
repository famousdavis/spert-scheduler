// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * T12, the held class and `local` (contract §14 T12: I1, I2, I3, adoption; both phases; the boot phase runs once).
 * Each captured fixture whose release load leaves U's namespace HELD (boot `oldMode = local`, or a first report that
 * is not U): the boot phase, U's settle (`runAccountPhase`: 1d §3.3 held table, §3.4 `local` table, 1e/1f holds
 * table; steps 4–7), a second settle, the end step at a later settle (none: there is no L), and a later load.
 *
 * The expected outcome of every case is the governing table's cell, quoted in its `describe` and pinned to the
 * fixture's own `meta.expected`. Labels AND counts are asserted (E9), and D10 where §1.4 decides it.
 *
 * Falsifiers (each run once alone; see the WP6 report):
 * - (b) the held class removes an `owner = V` entry equal to V's row (P2 reversed: `removeRecognisedHeld` also
 *   removes an entry another person owns whose form equals its row with id) → F4d red (and F15).
 * - (d) the phase reads L as the first report whatever `oldMode` says (`liveUid` without its `oldMode` check) → F2,
 *   F6, F15, F16 red (U's namespace read as live: nothing held, its work rescued). F10 does NOT go red: its first
 *   report is nobody, so L is none either way (reported).
 * - F-L01 (fix round, L-01): the `local` candidates read by prefix again (`readEntries(storage, LOCAL_NS)`, as at
 *   `8efd2f4`) → "F9-unlisted" red: W and U are offered Viktor's unlisted project, and W's Close removes it.
 */

import { describe, expect, it } from "vitest";
import { pendingAcceptanceFor } from "../core/boot";
import { shouldOpenAfterInteractiveSignIn } from "../core/candidates";
import { fingerprint } from "../core/content-form";
import { listHolds } from "../core/holds";
import { activeScenariosKey, preferencesKey, projectIndexKey, projectKey } from "../core/keys";
import { closeMove, markMoved, readBrowserItem, readMovedLine, writePending } from "../core/records";
import { signedOutListedIds } from "../core/signed-out-list";
import {
  NOW, Page, count, delta, expectBoot, expectInvariants, expectLaterLoadInert, keyNamed, lines, loadFixture, rowsOf,
  type CandidateLine,
} from "./T12-harness";

const U = "uid-ulla";
const V = "uid-viktor";
const W = "uid-wren";
const SAVED = "savedWhileSignedIn" as const;
const MAY = "mayAlready" as const;
const SHARED = "shared" as const;

interface HeldSpec {
  fixture: string;
  quote: string;
  liveSignal: boolean;
  /** Keys whose results the boot strips (a uid namespace with results). */
  stripped?: (f: ReturnType<typeof loadFixture>) => string[];
  /** Keys the phase removes (the held table's "removed" rows, and held view state). */
  removed: (f: ReturnType<typeof loadFixture>) => string[];
  candidates: CandidateLine[];
  /** D10 at this first signed-in settle (BUILD-PLAN §1.4; T5): absent where no table decides it. */
  d10?: { open: boolean; consume: boolean };
  /** Keys the table says stay byte-identical (beyond what `expectInvariants` already pins). */
  untouched?: (f: ReturnType<typeof loadFixture>) => string[];
}

const SPECS: HeldSpec[] = [
  {
    fixture: "F2",
    quote: "held: counted; settings untouched (R13)",
    liveSignal: true,
    removed: () => [],
    candidates: [
      { source: "held", name: "Ulla's budget review", label: SAVED, counted: true },
      { source: "held", name: "Ulla's office move", label: SAVED, counted: true },
      { source: "held", name: "Ulla's office move (Copy)", label: SAVED, counted: true },
    ],
    d10: { open: true, consume: true },
    untouched: (f) => [preferencesKey(U), ...Object.keys(f.localStorage).filter((k) => k.startsWith(`spert:project:${U}:`))],
  },
  {
    fixture: "F3",
    quote: "the same, with no hint",
    liveSignal: false, // the local sign-out removed the acceptance, so the boot finds no live-session signal: no hint
    removed: () => [],
    candidates: [
      { source: "held", name: "Ulla's budget review", label: SAVED, counted: true },
      { source: "held", name: "Ulla's office move", label: SAVED, counted: true },
      { source: "held", name: "Ulla's office move (Copy)", label: SAVED, counted: true },
    ],
    d10: { open: false, consume: true }, // no live-session signal (T5's second condition, negated)
    untouched: (f) => [preferencesKey(U), ...Object.keys(f.localStorage).filter((k) => k.startsWith(`spert:project:${U}:`))],
  },
  {
    fixture: "F4d",
    quote: "held: equal `U` entries removed at the phase; differing `U` uncounted \"May already…\"; every `V` entry offered \"From a project shared with you\", equal ones included (P2)",
    liveSignal: true,
    stripped: (f) => [keyNamed(f, U, "Ulla's cloud plan")], // a dead cloud page's full-data mirror
    removed: (f) => [keyNamed(f, U, "Ulla's cloud plan")],
    candidates: [{ source: "held", name: "Viktor's roadmap", label: SHARED, counted: false }],
    d10: { open: false, consume: true },
    untouched: (f) => [preferencesKey(U), keyNamed(f, U, "Viktor's roadmap")],
  },
  {
    fixture: "F6",
    quote: "`null` counted; `U` differs uncounted \"May already…\"; `V`, edited or not, offered \"From a project shared with you\", never removed",
    liveSignal: true,
    removed: () => [],
    candidates: [
      { source: "held", name: "Ulla's cloud plan", label: MAY, counted: false },
      { source: "held", name: "Ulla's local idea", label: SAVED, counted: true },
      { source: "held", name: "Viktor's roadmap", label: SHARED, counted: false },
    ],
    d10: { open: true, consume: true },
    untouched: (f) => [preferencesKey(U), ...Object.keys(f.localStorage).filter((k) => k.startsWith(`spert:project:${U}:`))],
  },
  {
    fixture: "F7",
    quote: "untouched by U; if it is L's, its end step at U's settle",
    liveSignal: false,
    removed: () => [],
    candidates: [],
    d10: { open: false, consume: true },
    untouched: (f) => Object.keys(f.localStorage),
  },
  {
    fixture: "F9",
    quote: "`local`, by §3.4's `local` table",
    liveSignal: true,
    removed: () => [],
    // `local` table: recognised (U's own copy, equal to U's row) → not a candidate, not removed; `owner` null with a
    // member row only (V's project) → "From a project shared with you", uncounted.
    candidates: [{ source: "local", name: "Viktor's quarterly plan", label: SHARED, counted: false }],
    d10: { open: false, consume: true },
    untouched: (f) => Object.keys(f.localStorage),
  },
  {
    fixture: "F10",
    quote: "held; `user-preferences:U` byte-identical",
    liveSignal: true,
    removed: () => [],
    candidates: [
      { source: "held", name: "Ulla's budget review", label: SAVED, counted: true },
      { source: "held", name: "Ulla's office move", label: SAVED, counted: true },
    ],
    d10: { open: false, consume: false }, // an invitation token defers D10 (neither opens nor consumes)
    untouched: (f) => [preferencesKey(U), ...Object.keys(f.localStorage).filter((k) => k.startsWith(`spert:project:${U}:`))],
  },
  {
    fixture: "F13",
    quote: "prefix scan; held; counted",
    liveSignal: false,
    removed: () => [],
    candidates: [
      { source: "held", name: "Ulla's budget review", label: SAVED, counted: true },
      { source: "held", name: "Ulla's office move", label: SAVED, counted: true },
    ],
    d10: { open: false, consume: true },
    untouched: (f) => Object.keys(f.localStorage),
  },
  {
    fixture: "F15",
    quote: "per R11",
    liveSignal: true,
    // R11 (1d): `owner = U`: an ordinary `owner = U` entry (held table: recognised → removed); `owner = V`: held,
    // offered "From a project shared with you", never removed by equality to V's row (P2).
    removed: (f) => [keyNamed(f, U, "Ulla's laptop plan")],
    candidates: [{ source: "held", name: "Viktor's shared rollout", label: SHARED, counted: false }],
    d10: { open: false, consume: true }, // E4: uncounted rows alone leave D10 shut
    untouched: (f) => [keyNamed(f, U, "Viktor's shared rollout")],
  },
  {
    fixture: "F16",
    quote: "held, \"From a project shared with you\", uncounted, not removed",
    liveSignal: true,
    removed: () => [activeScenariosKey(U)], // step 6: held view state goes at the phase
    candidates: [{ source: "held", name: "Viktor's shared launch plan", label: SHARED, counted: false }],
    d10: { open: false, consume: true }, // E4
    untouched: (f) => [keyNamed(f, U, "Viktor's shared launch plan")],
  },
  {
    fixture: "F16-revoked",
    quote: "after V revokes: still held and offered",
    liveSignal: true,
    removed: () => [activeScenariosKey(U)],
    // still held and offered; the held table's row for `owner` null with no row: "Saved here while you were signed
    // in", counted.
    candidates: [{ source: "held", name: "Viktor's shared launch plan", label: SAVED, counted: true }],
    untouched: (f) => [keyNamed(f, U, "Viktor's shared launch plan")],
  },
  {
    fixture: "F19",
    quote: "candidate, \"From a project shared with you\", uncounted (P2); Keep a copy offered",
    liveSignal: true,
    removed: () => [],
    // a `local` candidate: "Keep a copy in this browser" is shown when ≥ 1 moved row is `local` (§1.6).
    candidates: [{ source: "local", name: "Viktor's quarterly plan", label: SHARED, counted: false }],
    d10: { open: false, consume: true }, // E4 (and boot oldMode = cloud)
    untouched: (f) => Object.keys(f.localStorage),
  },
];

for (const spec of SPECS) {
  describe(`${spec.fixture} — ${spec.quote}`, () => {
    const f = loadFixture(spec.fixture);

    it("is the fixture the table names (its meta quotes the cell)", () => {
      expect(f.meta.expected.replaceAll('\\"', '"')).toContain(spec.quote);
      expect(f.firstReport === U && f.oldMode === "cloud", "not a live fixture").toBe(false);
    });

    it("boot: no L for U; the strip as the table says", () => {
      const page = Page.releaseLoad(f);
      expectBoot(page, { liveSignal: spec.liveSignal, stripped: spec.stripped?.(f) ?? [] });
      expect(page.L).not.toBe(U);
    });

    it("U's settle (held): removed, kept and offered as the table says; labels and counts", async () => {
      const page = Page.releaseLoad(f);
      const r = await page.settle(U);
      expect(r.granted).toBe(true);
      expect(r.cls).toBe("held");
      expect(r.judgedWritten).toBeNull();
      expect(r.rescued).toEqual([]);
      expect(r.unreadable).toEqual([]);
      const removed = spec.removed(f).sort();
      expect([...r.removed].sort()).toEqual(removed);
      // A removed project key leaves its namespace's index too: the index is rewritten without its id, nothing else.
      const index = projectIndexKey(U);
      const removedIds = removed.filter((k) => k.startsWith(`spert:project:${U}:`)).map((k) => k.slice(`spert:project:${U}:`.length));
      const indexed = (JSON.parse(page.afterBoot[index] ?? "[]") as string[]);
      const indexMoves = removedIds.some((id) => indexed.includes(id));
      expect(delta(page.afterBoot, page.snap())).toEqual({ added: [], removed, changed: indexMoves ? [index] : [] });
      if (indexMoves) expect(JSON.parse(page.s.getItem(index)!)).toEqual(indexed.filter((id) => !removedIds.includes(id)));
      expect(listHolds(page.s, U).holds).toEqual([]);
      expect(lines(r.candidates)).toEqual(spec.candidates);
      expect(count(r)).toBe(spec.candidates.filter((c) => c.counted).length);
      if (spec.d10) expect(page.d10(r.candidates)).toEqual(spec.d10);
      for (const k of spec.untouched?.(f) ?? []) expect(page.s.getItem(k), `untouched: ${k}`).toBe(f.localStorage[k]);
      expectInvariants(page, [U]);
    });

    it("a second settle: nothing more; the same candidates", async () => {
      const page = Page.releaseLoad(f);
      const first = await page.settle(U);
      const snap = page.snap();
      const second = await page.settle(U);
      expect(second.removed).toEqual([]);
      expect(lines(second.candidates)).toEqual(lines(first.candidates));
      expect(page.snap()).toEqual(snap);
    });

    it("no end step: there is no live cache (L is not U), so a later settle leaves U's namespace as the phase did", async () => {
      const page = Page.releaseLoad(f);
      await page.settle(U);
      const snap = page.snap();
      const r = await page.endStep(rowsOf(f));
      if (page.L === null) expect(r.skipped).toBe("noLiveUid");
      expect(page.snap()).toEqual(snap);
    });

    it("a later load does nothing more", async () => {
      const page = Page.releaseLoad(f);
      await page.settle(U);
      expectLaterLoadInert(page);
    });
  });
}

describe("F2 — held: counted — and its opening after an interactive sign-in", () => {
  it("a counted row held for this account opens the dialog after an interactive sign-in", async () => {
    const page = Page.releaseLoad(loadFixture("F2"));
    const r = await page.settle(U);
    expect(shouldOpenAfterInteractiveSignIn(r.candidates, [])).toBe(true);
  });
});

describe("F3 — the same, with no hint", () => {
  it("no hint is written (no live-session signal)", () => {
    const page = Page.releaseLoad(loadFixture("F3"));
    expect(page.s.getItem("spert-scheduler:acct:hint")).toBeNull();
  });
});

describe("F7 — untouched by U; if it is L's, its end step at U's settle", () => {
  it("not L's (boot oldMode local): W's namespace byte-identical after U's settle and the end step", async () => {
    const f = loadFixture("F7");
    const page = Page.releaseLoad(f);
    expect(page.L).toBeNull();
    await page.settle(U);
    await page.endStep(undefined);
    for (const [k, v] of Object.entries(f.localStorage)) expect(page.s.getItem(k), k).toBe(v);
  });

  // DERIVED from F7 (not a captured state): the same browser had it been L's — the boot record says `oldMode = cloud`
  // and the first report W — so the table's second clause applies. W's `owner`-null entry with no row (this page never
  // had W's rows: no `captured`) is rescued into W's hold, then removed; W's index goes; U's settle touches nothing.
  it("derived: had it been L's (mode cloud, first report W), its end step runs at U's settle", async () => {
    const f = { ...loadFixture("F7"), firstReport: W, oldMode: "cloud" as const };
    const page = Page.releaseLoad(f, { ...f.localStorage, "spert:storage-mode": "cloud" });
    expect(page.L).toBe(W);
    const phase = await page.settle(U);
    expect(phase.removed).toEqual([]);
    expect(lines(phase.candidates)).toEqual([]);
    const entry = keyNamed(f, W, "Wren's reading list");
    const r = await page.endStep(undefined);
    expect(r.removed).toEqual([{ key: entry, by: "f" }]);
    expect(page.s.getItem(entry)).toBeNull();
    expect(page.s.getItem("spert:project-index:uid-wren")).toBeNull();
    const holds = listHolds(page.s, W).holds;
    expect(holds.map((h) => h.hold.name)).toEqual(["Wren's reading list"]);
    // W's next settle offers it: `owner` null, no row → "Saved here while you were signed in", counted.
    const w = await page.settle(W, []);
    expect(lines(w.candidates)).toEqual([{ source: "hold", name: "Wren's reading list", label: SAVED, counted: true }]);
  });
});

// DERIVED from F9 (not a captured state; L-01, fix round): the same browser after v0.41's cloud answer stopped naming
// Viktor's project, so the `local` index leaves its key out (Step 1 §2.2: such a key is UNIDENTIFIED, I1). v0.92.3 hides
// it (WI-130's schema-21 floor: it was saved at schema 20); v0.93.0 must neither show, offer, count nor remove it.
describe("F9-unlisted — DERIVED from F9: Viktor's project dropped from the `local` index (unidentified, I1)", () => {
  const f = loadFixture("F9");
  const VIKTOR = "Viktor's quarterly plan";
  const ULLA = "Ulla's cloud budget";
  const viktorKey = keyNamed(f, "local", VIKTOR);
  const ullaKey = keyNamed(f, "local", ULLA);
  const ullaId = ullaKey.slice("spert:project:local:".length);
  const storage = { ...f.localStorage, [projectIndexKey("local")]: JSON.stringify([ullaId]) };

  it("is the fixture F9, with only the index changed; Viktor's key is a schema-20 value", () => {
    expect(JSON.parse(f.localStorage[projectIndexKey("local")]!)).toHaveLength(2);
    expect((JSON.parse(f.localStorage[viktorKey]!) as { schemaVersion?: number }).schemaVersion).toBe(20);
  });

  it("the signed-out list leaves it out", () => {
    const page = Page.releaseLoad(f, storage);
    expect(signedOutListedIds(page.s)).toEqual([ullaId]);
  });

  it("a third person (W) is not offered it; a move of everything W is offered, then Close, removes nothing of it", async () => {
    const page = Page.releaseLoad(f, storage);
    const r = await page.settle(W, []);
    expect(r.removed).toEqual([]);
    // `local` table: Ulla's project, `owner` null (pre-v0.42.0), no row of W's: offered, counted (C-03's model).
    expect(lines(r.candidates)).toEqual([{ source: "local", name: ULLA, label: null, counted: true }]);
    for (const c of r.candidates) {
      const item = readBrowserItem(page.s, W, c.source, c.srcKey)!;
      writePending(page.s, W, c.source, c.srcKey, { fp: await fingerprint(item), name: item.name, at: NOW }, () => `acct-${c.srcKey}`);
      expect(markMoved(page.s, W, c.source, c.srcKey)).toBe(true);
    }
    const closed = await closeMove(page.s, W, r.candidates.map((c) => ({ src: c.source, srcKey: c.srcKey })), { keepLocal: false, now: NOW });
    expect(closed.removed).toEqual([{ src: "local", srcKey: ullaId }]);
    expect(readMovedLine(page.s)?.n).toBe(1);
    expect(page.s.getItem(viktorKey), "Viktor's key, byte-identical").toBe(f.localStorage[viktorKey]);
    const again = await page.settle(W, []);
    expect(lines(again.candidates)).toEqual([]);
    expect(page.s.getItem(viktorKey), "Viktor's key, byte-identical").toBe(f.localStorage[viktorKey]);
  });

  it("U is not offered it either (listed, F9 offers it to U as \"From a project shared with you\")", async () => {
    const page = Page.releaseLoad(f, storage);
    const r = await page.settle(U);
    expect(lines(r.candidates)).toEqual([]);
    expect(r.removed).toEqual([]);
    expect(page.s.getItem(viktorKey)).toBe(f.localStorage[viktorKey]);
  });
});

describe("F12 — `'*'`, verify once", () => {
  const f = loadFixture("F12");
  it("is the fixture the table names", () => {
    expect(f.meta.expected).toContain("`'*'`, verify once");
    expect(f.localStorage.spert_tos_write_pending).toBe("true");
  });

  it("boot: the left write-pending flag becomes the pending acceptance `{ uid: '*' }`; the hint from the live signal", () => {
    const page = Page.releaseLoad(f);
    expectBoot(page, { liveSignal: true, stripped: [], extraAdded: ["spert-scheduler:acct:pending-acceptance"] });
    const pending = JSON.parse(page.s.getItem("spert-scheduler:acct:pending-acceptance")!) as { uid: string };
    expect(pending.uid).toBe("*");
    // '*' is owed to whoever signs in next, by reading once: it is never a local pass for U.
    expect(pendingAcceptanceFor(page.s, U)).toBeNull();
    // The retired flag stays on the load that wrote the boot record (P8 deletes it on a LATER load).
    expect(page.s.getItem("spert_tos_write_pending")).toBe("true");
  });

  it("a later load deletes only the retired flag (P8); the pending acceptance stays until verified", () => {
    const page = Page.releaseLoad(f);
    const pending = page.s.getItem("spert-scheduler:acct:pending-acceptance");
    expectLaterLoadInert(page, ["spert_tos_write_pending"]);
    expect(page.s.getItem("spert-scheduler:acct:pending-acceptance")).toBe(pending);
  });
});

describe("F16 → F16-revoked — after V revokes: still held and offered (one browser, two settles)", () => {
  it("first settle with V's row: offered \"shared\", uncounted, not removed; next settle with no row: still held and offered", async () => {
    const f = loadFixture("F16");
    const page = Page.releaseLoad(f);
    const entry = keyNamed(f, U, "Viktor's shared launch plan");
    const first = await page.settle(U);
    expect(lines(first.candidates)).toEqual([
      { source: "held", name: "Viktor's shared launch plan", label: SHARED, counted: false },
    ]);
    const revoked = rowsOf(loadFixture("F16-revoked"));
    expect(revoked).toEqual([]);
    const second = await page.settle(U, revoked);
    expect(second.removed).toEqual([]);
    expect(lines(second.candidates)).toEqual([
      { source: "held", name: "Viktor's shared launch plan", label: SAVED, counted: true },
    ]);
    expect(page.s.getItem(entry)).toBe(f.localStorage[entry]);
  });
});

describe("F19 — the copy is `owner = V` and equal to V's readable row (P2: offered, not recognised)", () => {
  it("the `local` copy stays byte-identical, and V's row is the one with its id", async () => {
    const f = loadFixture("F19");
    const key = keyNamed(f, "local", "Viktor's quarterly plan", V);
    const page = Page.releaseLoad(f);
    await page.settle(U);
    expect(page.s.getItem(key)).toBe(f.localStorage[key]);
    expect(rowsOf(f).map((r) => [r.owner, projectKey("local", r.id)])).toEqual([[V, key]]);
  });
});
