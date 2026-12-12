// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * T12, the live class (contract §14 T12: I1, I2, I3, adoption; both phases; the boot phase runs once). Each captured
 * fixture whose release load reads U's namespace as LIVE (boot `oldMode = cloud`, first report U): the boot phase, U's
 * settle (`runAccountPhase`, the live table of 1e §3.3 with 1f §2 and E8), a second settle, the end step at the page's
 * signed-out settle (`runEndStep`, 1e §3.3b with E1) with `captured` and without, and a later load.
 *
 * The expected outcome of every case is the governing table's cell, quoted in its `describe` and pinned to the
 * fixture's own `meta.expected`. Labels AND counts are asserted (E9).
 *
 * Falsifiers (each run once alone; see the WP6 report):
 * - (a) the live table judges an `owner`-null entry with a differing owned counterpart `end` (1e's rule:
 *   `liveEnds` returns `ownedCounterpart(...) !== undefined` for every owner) → F17-edited red ("rescued … 'May
 *   already…'"; the original would leave at the end step with no hold).
 * - (d) the phase reads L as the first report whatever `oldMode` says (`liveUid` without its `oldMode` check) → no
 *   case here moves (every live fixture is `oldMode = cloud`); the held file's F2, F6, F15, F16 go red.
 * - (e) the live phase removes `spert:user-preferences:{U}` itself (instead of the end step) → F10s red ("`:U`
 *   removed at the end step, never at the phase"), and every live case that pins `:U` byte-identical after the phase.
 */

import { describe, expect, it } from "vitest";
import { shouldOpenAfterInteractiveSignIn } from "../core/candidates";
import { listHolds } from "../core/holds";
import { readJudged } from "../core/judged";
import {
  activeScenariosKey, collapsedSectionsKey, holdKey, judgedKey, preferencesKey, projectIndexKey,
} from "../core/keys";
import {
  Page, count, delta, expectBoot, expectInvariants, expectLaterLoadInert, keyNamed, lines, loadFixture, namespaceOf,
  rowsOf, type CandidateLine, type Fixture,
} from "./T12-harness";

const U = "uid-ulla";

type Rule = "b" | "c" | "d" | "e" | "f";

interface LiveSpec {
  fixture: string;
  /** The governing table's cell, as the fixture's `meta.expected` quotes it. */
  quote: string;
  liveSignal: boolean;
  /** U's entries, each `[name, stored owner]`. */
  entries: Record<string, [string, string | null]>;
  /** Entry handles whose results the boot strips. */
  stripped: string[];
  /** The judged record after U's settle, by entry handle; an entry left out is unrecorded (another person's). */
  judged: Record<string, "end" | "rescued">;
  /** U's candidates after the settle: holds only (a live namespace offers none of its entries). */
  candidates: CandidateLine[];
  /** The end step's rule for each entry, with `captured` and without. */
  endBy: Record<string, Rule>;
}

const SAVED = "savedWhileSignedIn" as const;
const MAY = "mayAlready" as const;

const F4_ENTRIES: LiveSpec["entries"] = {
  v: ["Viktor's roadmap", "uid-viktor"],
  u: ["Ulla's cloud plan", U],
};

const SPECS: LiveSpec[] = [
  {
    fixture: "F4",
    quote: "live: zero candidates and zero holds during the session; at the end step, after the page settles signed out, every key, the index and `:U` gone",
    liveSignal: true, entries: F4_ENTRIES, stripped: ["u"],
    judged: { u: "end" }, candidates: [], endBy: { v: "b", u: "c" },
  },
  {
    fixture: "F4a",
    quote: "not rescued; recorded `end`; gone at the end step (William 1D)",
    liveSignal: true, entries: F4_ENTRIES, stripped: ["u"],
    judged: { u: "end" }, candidates: [], endBy: { v: "b", u: "c" },
  },
  {
    fixture: "F4b",
    quote: "rescued, §10 #4b, uncounted, once; does not open the dialog by itself",
    liveSignal: true, entries: F4_ENTRIES, stripped: ["u"],
    judged: { u: "rescued" },
    candidates: [{ source: "hold", name: "Ulla's cloud plan", label: SAVED, counted: false }],
    endBy: { v: "b", u: "c" },
  },
  {
    fixture: "F4c",
    quote: "gone at the end step",
    liveSignal: true, entries: F4_ENTRIES, stripped: ["u"],
    judged: { u: "end" }, candidates: [], endBy: { v: "b", u: "c" },
  },
  {
    fixture: "F4e",
    quote: "gone at the end step (William 12-12); never rescued",
    liveSignal: true, entries: F4_ENTRIES, stripped: ["u"],
    judged: { u: "end" }, candidates: [], endBy: { v: "b", u: "c" },
  },
  {
    fixture: "F5",
    quote: "as F4",
    liveSignal: true, entries: F4_ENTRIES, stripped: ["u"],
    judged: { u: "end" }, candidates: [], endBy: { v: "b", u: "c" },
  },
  {
    fixture: "F8",
    quote: "prefix scan: classified by `owner`",
    liveSignal: true,
    entries: { indexed: ["Ulla's renovation", U], unindexed: ["Ulla's archive sort", U] },
    stripped: [],
    // live table: `owner === U` with an owned counterpart → `end`; `owner === U`, no owned counterpart → rescue (#4b).
    judged: { indexed: "end", unindexed: "rescued" },
    candidates: [{ source: "hold", name: "Ulla's archive sort", label: SAVED, counted: false }],
    endBy: { indexed: "c", unindexed: "c" },
  },
  {
    fixture: "F10s",
    quote: "live: `owner`-null entries through the recogniser; `:U` removed at the end step, never at the phase",
    liveSignal: true,
    entries: { a: ["Ulla's office move", null], b: ["Ulla's budget review", null] },
    stripped: [],
    // live table: `owner === null`, no row of any kind → rescue, "Saved here while you were signed in", counted.
    judged: { a: "rescued", b: "rescued" },
    candidates: [
      { source: "hold", name: "Ulla's budget review", label: SAVED, counted: true },
      { source: "hold", name: "Ulla's office move", label: SAVED, counted: true },
    ],
    endBy: { a: "c", b: "c" },
  },
  {
    fixture: "F14",
    quote: "rung (c): removed if unchanged; uncounted if edited",
    liveSignal: true,
    entries: { copy: ["Ulla's house move", U], original: ["Ulla's house move", null] },
    stripped: [],
    // unchanged: the `owner`-null original is recognised by rung (c) → `end`; removed at the end step.
    judged: { copy: "end", original: "end" }, candidates: [], endBy: { copy: "c", original: "c" },
  },
  {
    fixture: "F14-edited",
    quote: "rung (c): removed if unchanged; uncounted if edited",
    liveSignal: true,
    entries: { copy: ["Ulla's house move", U], original: ["Ulla's house move", null] },
    stripped: [],
    // edited: `owner`-null with an owned counterpart that differs → rescue, "May already…", uncounted (1f ruling 48).
    judged: { copy: "end", original: "rescued" },
    candidates: [{ source: "hold", name: "Ulla's house move", label: MAY, counted: false }],
    endBy: { copy: "c", original: "c" },
  },
  {
    fixture: "F17",
    quote: "equal: recognised, `end`, gone at the end step",
    liveSignal: true, entries: { csv: ["Imported — 2026-12-12", null] }, stripped: [],
    judged: { csv: "end" }, candidates: [], endBy: { csv: "c" },
  },
  {
    fixture: "F17-edited",
    quote: "edited: rescued, 'May already…', uncounted",
    liveSignal: true, entries: { csv: ["Imported — 2026-12-12", null] }, stripped: [],
    judged: { csv: "rescued" },
    candidates: [{ source: "hold", name: "Imported — 2026-12-12", label: MAY, counted: false }],
    endBy: { csv: "c" },
  },
  {
    fixture: "F18",
    quote: "live; `owner`-null no row rescued, counted; `U` with a counterpart, equal or differing, gone at the end step; `V` and `:U` gone at the end step",
    liveSignal: true,
    entries: {
      nul: ["Ulla's local idea", null],
      differs: ["Ulla's cloud plan", U],
      equal: ["Ulla's second cloud plan", U],
      v: ["Viktor's roadmap", "uid-viktor"],
    },
    stripped: [],
    judged: { nul: "rescued", differs: "end", equal: "end" },
    candidates: [{ source: "hold", name: "Ulla's local idea", label: SAVED, counted: true }],
    endBy: { nul: "c", differs: "c", equal: "c", v: "b" },
  },
];

const keyOf = (f: Fixture, spec: LiveSpec, handle: string): string => {
  const [name, owner] = spec.entries[handle]!;
  return keyNamed(f, U, name, owner);
};

/** U's keys after the end step: only its holds may remain (the index, `:U`, view state and judged record gone). */
function expectOnlyHoldsLeft(page: Page, holds: number): void {
  const left = Object.keys(page.snap()).filter((k) => namespaceOf(k) === U).sort();
  expect(left).toEqual(listHolds(page.s, U).holds.map((h) => h.key).sort());
  expect(left).toHaveLength(holds);
  for (const k of [projectIndexKey(U), preferencesKey(U), activeScenariosKey(U), collapsedSectionsKey(U), judgedKey(U)]) {
    expect(page.s.getItem(k), k).toBeNull();
  }
}

for (const spec of SPECS) {
  describe(`${spec.fixture} — ${spec.quote}`, () => {
    const f = loadFixture(spec.fixture);
    const handles = Object.keys(spec.entries);
    const rescuedHandles = handles.filter((h) => spec.judged[h] === "rescued");

    it("is the fixture the table names (its meta quotes the cell)", () => {
      expect(f.meta.expected.replaceAll('\\"', '"')).toContain(spec.quote);
      expect(f.meta.uids.U).toBe(U);
      expect(f.firstReport).toBe(U);
      expect(f.oldMode).toBe("cloud");
      expect(Object.keys(f.localStorage).filter((k) => k.startsWith(`spert:project:${U}:`)).sort())
        .toEqual(handles.map((h) => keyOf(f, spec, h)).sort());
    });

    it("boot: L = U (oldMode cloud, first report U); the strip as the table says", () => {
      const page = Page.releaseLoad(f);
      expectBoot(page, { liveSignal: spec.liveSignal, stripped: spec.stripped.map((h) => keyOf(f, spec, h)) });
      expect(page.L).toBe(U);
    });

    it("U's settle (live): nothing removed; each entry judged as the live table says; holds and candidates; `:U` untouched", async () => {
      const page = Page.releaseLoad(f);
      const r = await page.settle(U);
      expect(r.granted).toBe(true);
      expect(r.cls).toBe("live");
      expect(r.removed, "live: nothing is removed at the phase").toEqual([]);
      expect(r.unreadable).toEqual([]);
      expect(r.pending).toEqual([]);
      expect(r.judgedWritten).toBe(true);
      // The judged record: exactly the table's verdicts, each with the entry's current fingerprint.
      const judged = readJudged(page.s, U);
      expect(Object.fromEntries(Object.entries(judged).map(([k, j]) => [k, j.v]))).toEqual(
        Object.fromEntries(Object.entries(spec.judged).map(([h, v]) => [keyOf(f, spec, h), v])),
      );
      // Rescues: one hold per rescued entry, of kind `rescued`, with that entry's id, owner and fingerprint.
      expect(r.rescued.map((x) => x.entryKey).sort()).toEqual(rescuedHandles.map((h) => keyOf(f, spec, h)).sort());
      const holds = listHolds(page.s, U).holds;
      expect(holds).toHaveLength(rescuedHandles.length);
      for (const x of r.rescued) {
        const h = holds.find((y) => y.key === x.holdKey)!;
        expect(h.hold.kind).toBe("rescued");
        expect(h.hold.fp).toBe(judged[x.entryKey]!.fp);
        expect(h.hold.project.scenarios.every((sc) => sc.simulationResults === undefined), "K5").toBe(true);
      }
      expect(lines(r.candidates)).toEqual(spec.candidates);
      expect(count(r)).toBe(spec.candidates.filter((c) => c.counted).length);
      // What the phase wrote: the judged record and the holds; nothing changed, nothing removed.
      expect(delta(page.afterBoot, page.snap())).toEqual({
        added: [judgedKey(U), ...holds.map((h) => h.key)].sort(),
        removed: [],
        changed: [],
      });
      expect(page.s.getItem(preferencesKey(U)), "`:U` never at the phase").toBe(page.before[preferencesKey(U)] ?? null);
      expectInvariants(page, [U]);
    });

    it("a second settle in the session: nothing more (each entry judged once per content; no new hold)", async () => {
      const page = Page.releaseLoad(f);
      const first = await page.settle(U);
      const snap = page.snap();
      const second = await page.settle(U);
      expect(second.removed).toEqual([]);
      expect(second.rescued).toEqual([]);
      expect(lines(second.candidates)).toEqual(lines(first.candidates));
      expect(page.snap()).toEqual(snap);
    });

    for (const withCaptured of [true, false]) {
      it(`the end step at the page's signed-out settle (${withCaptured ? "captured: the rows" : "no captured rows"}): every entry removed by its rule; index, \`:U\`, view state and judged record gone; holds kept`, async () => {
        const page = Page.releaseLoad(f);
        const settled = await page.settle(U);
        const holdsBefore = listHolds(page.s, U).holds.map((h) => h.key).sort();
        const r = await page.endStep(withCaptured ? rowsOf(f) : undefined);
        expect(r.ran).toBe(true);
        expect(r.rescued, "nothing rescued at the end step: the phase judged every own entry").toEqual([]);
        expect(r.left).toEqual([]);
        expect(Object.fromEntries(r.removed.map((x) => [x.key, x.by]))).toEqual(
          Object.fromEntries(Object.entries(spec.endBy).map(([h, by]) => [keyOf(f, spec, h), by])),
        );
        expect(r.cleared).toContain(judgedKey(U));
        expect(r.cleared).toContain(projectIndexKey(U));
        if (f.localStorage[preferencesKey(U)] !== undefined) expect(r.cleared).toContain(preferencesKey(U));
        expectOnlyHoldsLeft(page, holdsBefore.length);
        expect(listHolds(page.s, U).holds.map((h) => h.key).sort()).toEqual(holdsBefore);
        // The holds still offer what the phase offered (I3: the work is in a key, never shown signed out).
        const holdLines = lines(settled.candidates).filter((c) => c.source === "hold");
        expect(holdLines).toEqual(spec.candidates);
        expectInvariants(page, [U]);
        // Nothing left of L's cache: a second end step does nothing.
        expect((await page.endStep(withCaptured ? rowsOf(f) : undefined)).skipped).toBe("nothing");
      });
    }

    it("a later load does nothing more (the boot ran once; the strip marker set)", async () => {
      const page = Page.releaseLoad(f);
      await page.settle(U);
      await page.endStep(rowsOf(f));
      expectLaterLoadInert(page);
    });
  });
}

describe("F4b — rescued, §10 #4b, uncounted, once; does not open the dialog by itself", () => {
  it("neither opening: no counted row (after an interactive sign-in, nor D10)", async () => {
    const page = Page.releaseLoad(loadFixture("F4b"));
    const r = await page.settle(U);
    expect(count(r)).toBe(0);
    expect(shouldOpenAfterInteractiveSignIn(r.candidates, [])).toBe(false);
    expect(page.d10(r.candidates).open).toBe(false);
  });
});

describe("F8 — prefix scan: classified by `owner`", () => {
  it("the unindexed key is found by the prefix scan, not the index", async () => {
    const f = loadFixture("F8");
    const unindexed = keyNamed(f, U, "Ulla's archive sort");
    const index = JSON.parse(f.localStorage[projectIndexKey(U)]!) as string[];
    expect(index.some((id) => unindexed.endsWith(id))).toBe(false);
    const page = Page.releaseLoad(f);
    const r = await page.settle(U);
    expect(r.rescued.map((x) => x.entryKey)).toEqual([unindexed]);
  });
});

describe("F5 — as F4 — the session ends while the first load is still pending (R17: the end step with no rows)", () => {
  // 1d R17: "an own entry equal to the account becomes a rescued hold; at L's next settle here it is recognised and
  // removed, never offered". F5's first load never answered, so the page held no rows when the session ended.
  it("the end step without captured: U's entry rescued then removed (f), V's removed (b); at U's next settle the hold is recognised and removed, never offered", async () => {
    const f = loadFixture("F5");
    const page = Page.releaseLoad(f);
    const uKey = keyNamed(f, U, "Ulla's cloud plan");
    const vKey = keyNamed(f, U, "Viktor's roadmap");
    const r = await page.endStep(undefined);
    expect(Object.fromEntries(r.removed.map((x) => [x.key, x.by]))).toEqual({ [uKey]: "f", [vKey]: "b" });
    expect(r.rescued.map((x) => x.holdKey)).toEqual([holdKey(U, "h1")]);
    expectOnlyHoldsLeft(page, 1);
    const next = await page.settle(U);
    expect(next.removed).toEqual([holdKey(U, "h1")]);
    expect(lines(next.candidates)).toEqual([]);
    expect(listHolds(page.s, U).holds).toEqual([]);
    expectInvariants(page, [U]);
    expectLaterLoadInert(page);
  });
});

describe("F10s — `:U` removed at the end step, never at the phase", () => {
  it("`spert:user-preferences:U` is byte-identical after the phase, and gone after the end step", async () => {
    const f = loadFixture("F10s");
    const page = Page.releaseLoad(f);
    await page.settle(U);
    expect(page.s.getItem(preferencesKey(U))).toBe(f.localStorage[preferencesKey(U)]);
    await page.endStep(rowsOf(f));
    expect(page.s.getItem(preferencesKey(U))).toBeNull();
  });
});

describe("F17 / F17-edited — the view state of a live namespace goes at the end step, not at the phase", () => {
  for (const name of ["F17", "F17-edited"]) {
    it(name, async () => {
      const f = loadFixture(name);
      const page = Page.releaseLoad(f);
      await page.settle(U);
      expect(page.s.getItem(activeScenariosKey(U))).toBe(f.localStorage[activeScenariosKey(U)]);
      await page.endStep(rowsOf(f));
      expect(page.s.getItem(activeScenariosKey(U))).toBeNull();
    });
  }
});
