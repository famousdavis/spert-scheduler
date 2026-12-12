// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * T12, the signed-out fixtures and the boot phase alone (contract §14 T12; Step 1d §7.3 F1, F11, F20; BUILD-PLAN §1.2),
 * and the coverage guard: every fixture file in `fixtures/` is driven by one of the three T12 files.
 *
 * Falsifiers (each run once alone; see the WP6 report):
 * - (c) the boot strip skips the version check (`stripOne` without `acceptedSchemaVersion(parsed) === null`) → F20 red
 *   ("both refused keys byte-unchanged": the `schemaVersion: 99` and `-1` keys lose their results).
 * - coverage: a fixture file added without a case → "every fixture file has a T12 case" red.
 */

import { describe, expect, it } from "vitest";
import { readStoredProject } from "../core/content-form";
import { listHolds } from "../core/holds";
import { preferencesKey } from "../core/keys";
import {
  Page, count, expectBoot, expectInvariants, expectLaterLoadInert, fixtureFiles, keyNamed, lines, loadFixture, rowsOf,
} from "./T12-harness";

const U = "uid-ulla";
const V = "uid-viktor";

/** Every fixture file, and the T12 file that drives it. */
const COVERED: Record<string, string> = {
  F1: "boot", F11: "boot", F20: "boot",
  F2: "held", F3: "held", F4d: "held", F6: "held", F7: "held", F9: "held", F10: "held", F12: "held", F13: "held",
  F15: "held", F16: "held", "F16-revoked": "held", F19: "held",
  F4: "live", F4a: "live", F4b: "live", F4c: "live", F4e: "live", F5: "live", F8: "live", F10s: "live", F14: "live",
  "F14-edited": "live", F17: "live", "F17-edited": "live", F18: "live",
};

describe("T12 coverage", () => {
  it("every fixture file has a T12 case (and no case names a missing file)", () => {
    expect(fixtureFiles()).toEqual(Object.keys(COVERED).sort());
  });

  it("every fixture's rows read as the driver reads them (none refused)", () => {
    for (const name of fixtureFiles()) {
      const f = loadFixture(name);
      const rows = rowsOf(f);
      expect(rows.map((r) => r.id), name).toEqual(f.account.rows.map((r) => r.id));
      for (const r of rows) expect(r.owner, `${name} ${r.id}`).toBe(f.account.rows.find((x) => x.id === r.id)!.owner);
    }
  });
});

describe("F1 — shown signed out; untouched", () => {
  const f = loadFixture("F1");
  it("is the fixture the table names", () => {
    expect(f.meta.expected).toContain("shown signed out; untouched");
  });

  it("boot: the boot record and the first report only; every `local` key readable (shown signed out) and byte-identical", async () => {
    const page = Page.releaseLoad(f);
    expectBoot(page, { liveSignal: false, stripped: [] });
    expect(page.L).toBeNull();
    const local = Object.keys(f.localStorage).filter((k) => k.startsWith("spert:project:local:"));
    expect(local).toHaveLength(3);
    for (const k of local) expect(readStoredProject(page.s.getItem(k)), k).not.toBeNull();
    for (const [k, v] of Object.entries(f.localStorage)) expect(page.s.getItem(k), k).toBe(v);
    expect((await page.endStep(undefined)).skipped).toBe("noLiveUid");
    expectInvariants(page, []);
  });

  it("a later load does nothing more", () => {
    expectLaterLoadInert(Page.releaseLoad(f));
  });
});

describe("F11 — untouched", () => {
  const f = loadFixture("F11");
  it("is the fixture the table names", () => {
    expect(f.meta.expected).toContain("untouched");
  });

  it("boot: the legacy orphans, the `local` project and its index byte-identical", async () => {
    const page = Page.releaseLoad(f);
    expectBoot(page, { liveSignal: false, stripped: [] });
    for (const [k, v] of Object.entries(f.localStorage)) expect(page.s.getItem(k), k).toBe(v);
    expect(page.s.getItem("spert:active-scenarios")).toBe(f.localStorage["spert:active-scenarios"]);
    expect(page.s.getItem("spert:nager-countries")).toBe(f.localStorage["spert:nager-countries"]);
    expect((await page.endStep(undefined)).skipped).toBe("noLiveUid");
    expectInvariants(page, []);
  });

  it("a later load does nothing more", () => {
    expectLaterLoadInert(Page.releaseLoad(f));
  });
});

describe("F20 — after boot: every current-or-older uid key stripped; `local`, the unreadable key and both refused keys byte-unchanged", () => {
  const f = loadFixture("F20");
  const stripped = [keyNamed(f, U, "Ulla's results A"), keyNamed(f, V, "Viktor's results")];
  const refused = [keyNamed(f, U, "Ulla's results B"), keyNamed(f, U, "Ulla's results C")];
  const unreadable = Object.keys(f.localStorage).filter((k) => {
    if (!k.startsWith(`spert:project:${U}:`)) return false;
    try {
      JSON.parse(f.localStorage[k]!);
      return false;
    } catch {
      return true;
    }
  });
  const local = keyNamed(f, "local", "Signed-out estimate");

  it("is the fixture the table names (one unreadable key, two refused versions, results everywhere)", () => {
    expect(f.meta.expected).toContain(
      "after boot: every current-or-older uid key stripped; `local`, the unreadable key and both refused keys byte-unchanged",
    );
    expect(unreadable).toHaveLength(1);
    expect(refused.map((k) => (JSON.parse(f.localStorage[k]!) as { schemaVersion: number }).schemaVersion)).toEqual([99, -1]);
    for (const k of [...stripped, ...refused, ...unreadable, local]) {
      expect(f.localStorage[k]!.includes('"simulationResults"'), k).toBe(true);
    }
  });

  it("boot: exactly U's and V's current keys stripped; `local`, the unreadable key and both refused keys byte-unchanged", () => {
    const page = Page.releaseLoad(f);
    expectBoot(page, { liveSignal: false, stripped });
    for (const k of [...refused, ...unreadable, local]) expect(page.s.getItem(k), k).toBe(f.localStorage[k]);
    // The strip keeps every other key of the value, in its order.
    for (const k of stripped) {
      const before = JSON.parse(f.localStorage[k]!) as { scenarios: Record<string, unknown>[] };
      for (const sc of before.scenarios) delete sc.simulationResults;
      expect(page.s.getItem(k)).toBe(JSON.stringify(before));
    }
  });

  /*
   * WP3 finding, pinned here: the capture ran `runSimulationSync`, which returns a run whose `id` is "" (the app's
   * `runSimulation` stamps `generateId()` over it). `ProjectSchema` needs `id` ≥ 1 character, so every captured value
   * WITH results is unreadable by the repository until its results are gone. In a uid namespace the boot strip removes
   * them (it checks the version only, never Zod), so those keys become readable; `local` is never stripped, so F20's
   * `local` project stays unreadable: by I1 it is untouched and never offered. Its only fault is the results.
   */
  it("F20's `local` project is unreadable only because of its captured results (a run `id` of \"\")", () => {
    const raw = f.localStorage[local]!;
    expect(readStoredProject(raw)).toBeNull();
    const v = JSON.parse(raw) as { scenarios: Record<string, unknown>[] };
    expect(v.scenarios.map((sc) => (sc.simulationResults as { id: string }).id)).toEqual([""]);
    for (const sc of v.scenarios) delete sc.simulationResults;
    expect(readStoredProject(JSON.stringify(v))).not.toBeNull();
  });

  // I1 at a later interactive sign-in of U (held): every unreadable key is untouched and never offered.
  it("U's settle (held): only the readable `owner`-null entry is offered (counted); every unreadable key untouched, never offered", async () => {
    const page = Page.releaseLoad(f);
    const r = await page.settle(U, []);
    expect(r.cls).toBe("held");
    expect([...r.unreadable].sort()).toEqual([...refused, ...unreadable].sort());
    expect(r.removed).toEqual([]);
    expect(lines(r.candidates)).toEqual([
      { source: "held", name: "Ulla's results A", label: "savedWhileSignedIn", counted: true },
    ]);
    expect(count(r)).toBe(1);
    expect(listHolds(page.s, U).holds).toEqual([]);
    for (const k of [...refused, ...unreadable, local, preferencesKey(U)]) expect(page.s.getItem(k), k).toBe(f.localStorage[k]);
    expectInvariants(page, [U]);
  });

  it("a later load does nothing more (no key stripped again)", async () => {
    const page = Page.releaseLoad(f);
    await page.settle(U, []);
    expectLaterLoadInert(page);
  });
});
