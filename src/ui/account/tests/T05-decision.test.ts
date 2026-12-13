// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * T5 (Step 1d §7.1 T5, amended by 1e ruling 39, 1f ruling 50 and erratum E4): D10's decision and the interactive
 * opening, on candidates produced by the REAL boot phase and per-account phase, asserting each case's labels and counts
 * (E9).
 *
 * Falsifiers (each run once alone, see the WP1 report):
 * - T5-F1..F4: drop each of D10's four conditions alone (`oldMode === "local"`, `liveSignal`, the `d10` marker, the
 *   invitation token) → that condition's negation case red.
 * - T5-F5 (ruling 39): open for any held row (`countsForLine` → `!dismissed`) → each uncounted case red.
 * - T5-F6 (ruling 50): 1e's step 8, counted HELD rows only (drop `local` from D10) → "a counted local row alone opens
 *   D10" red.
 */

import { beforeEach, describe, expect, it } from "vitest";
import type { Project } from "@domain/models/types";
import { _resetBootLoadForTests, runBootPhase } from "../core/boot";
import {
  consumeD10, d10Decision, shouldOpenAfterInteractiveSignIn, type Candidate,
} from "../core/candidates";
import { fingerprint } from "../core/content-form";
import { writeHold } from "../core/holds";
import { D10_KEY, STORAGE_MODE_KEY, TOS_ACCEPTED_KEY } from "../core/keys";
import { runAccountPhase } from "../core/phase";
import { addDismissed } from "../core/records";
import { QuotaStorage } from "./fakes/quota-storage";
import { asRow, edited, fakeLock, idSource, makeProject, put } from "./support";

const U = "uid-u";
const V = "uid-v";
type Row = ReturnType<typeof asRow>;

let s: QuotaStorage;
/** A browser recorded at boot in local mode with a live-session signal: D10's first two conditions hold. */
function bootLocalWithSignal(storage: QuotaStorage): void {
  storage.setItem(TOS_ACCEPTED_KEY, "03-31-2026");
  _resetBootLoadForTests();
  runBootPhase(storage);
}

beforeEach(() => {
  s = new QuotaStorage();
  bootLocalWithSignal(s);
});

const settle = async (rows: Row[]) =>
  (await runAccountPhase({ storage: s, uid: U, liveUid: null, rows, lock: fakeLock().lock, newId: idSource() })).candidates;
const summary = (cs: Candidate[]) => cs.map((c) => ({ source: c.source, label: c.label, counted: c.counted }));
const rescuedHold = async (p: Project) =>
  writeHold(s, U, { kind: "rescued", project: p, fp: await fingerprint(p), at: 1 }, idSource(`r-${p.name}-`));

/** One counted held row: an owner-null entry with no row. */
const countedHeld = () => put(s, U, makeProject("Counted held", 1, null));

describe("D10's four conditions, each negated", () => {
  it("all four hold: opens, and is consumed", async () => {
    countedHeld();
    const cs = await settle([]);
    expect(summary(cs)).toEqual([{ source: "held", label: "savedWhileSignedIn", counted: true }]);
    expect(d10Decision(s, cs, { inviteToken: false })).toEqual({ open: true, consume: true });
  });

  it("oldMode = cloud: shut, consumed", async () => {
    const c = new QuotaStorage();
    c.setItem(STORAGE_MODE_KEY, "cloud");
    bootLocalWithSignal(c);
    s = c;
    countedHeld();
    expect(d10Decision(s, await settle([]), { inviteToken: false })).toEqual({ open: false, consume: true });
  });

  it("no live-session signal at boot: shut, consumed", async () => {
    s = new QuotaStorage();
    _resetBootLoadForTests();
    runBootPhase(s);
    countedHeld();
    expect(d10Decision(s, await settle([]), { inviteToken: false })).toEqual({ open: false, consume: true });
  });

  it("not the first account to settle since the boot record (d10 consumed): shut, not consumed again", async () => {
    countedHeld();
    const cs = await settle([]);
    expect(consumeD10(s)).toBe(true);
    expect(s.getItem(D10_KEY)).toBe("consumed");
    expect(d10Decision(s, cs, { inviteToken: false })).toEqual({ open: false, consume: false });
  });

  it("an invitation token defers it: neither opened nor consumed; the next settle without one opens it, once", async () => {
    countedHeld();
    const cs = await settle([]);
    expect(d10Decision(s, cs, { inviteToken: true })).toEqual({ open: false, consume: false });
    expect(s.getItem(D10_KEY)).toBeNull();
    const later = d10Decision(s, cs, { inviteToken: false });
    expect(later).toEqual({ open: true, consume: true });
    consumeD10(s);
    expect(d10Decision(s, cs, { inviteToken: false })).toEqual({ open: false, consume: false });
  });

  it("no boot record (a refused write): shut, nothing consumed", async () => {
    s = new QuotaStorage();
    countedHeld();
    expect(d10Decision(s, await settle([]), { inviteToken: false })).toEqual({ open: false, consume: false });
  });
});

describe("ruling 39: uncounted rows never open it alone", () => {
  const cases: { name: string; seed: () => Promise<Row[]>; want: { source: string; label: string | null; counted: boolean } }[] = [
    {
      name: "May already be in your account (held, differing)",
      seed: async () => {
        const p = makeProject("Differs", 1, null);
        put(s, U, p);
        return [asRow(edited(p), U)];
      },
      want: { source: "held", label: "mayAlready", counted: false },
    },
    {
      name: "From a project shared with you (held owner = V)",
      seed: async () => {
        const p = makeProject("Theirs", 1, V);
        put(s, U, p);
        return [asRow(p, V)];
      },
      want: { source: "held", label: "shared", counted: false },
    },
    {
      name: "From a project shared with you (a rescued member-row hold)",
      seed: async () => {
        const p = makeProject("Member hold", 1, null);
        await rescuedHold(p);
        return [asRow(p, V)];
      },
      want: { source: "hold", label: "shared", counted: false },
    },
    {
      name: "an own project the account lacks (held owner = U, no row)",
      seed: async () => {
        put(s, U, makeProject("Own gone", 1, U));
        return [];
      },
      want: { source: "held", label: "savedWhileSignedIn", counted: false },
    },
    {
      name: "an own project the account lacks (a rescued one)",
      seed: async () => {
        await rescuedHold(makeProject("Own gone hold", 1, U));
        return [];
      },
      want: { source: "hold", label: "savedWhileSignedIn", counted: false },
    },
  ];

  for (const c of cases) {
    it(`${c.name}: listed, uncounted, never opens by itself; one counted row added opens it`, async () => {
      const rows = await c.seed();
      const alone = await settle(rows);
      expect(summary(alone)).toEqual([c.want]);
      expect(d10Decision(s, alone, { inviteToken: false })).toEqual({ open: false, consume: true });
      expect(shouldOpenAfterInteractiveSignIn(alone, [])).toBe(false);
      countedHeld();
      const withCounted = await settle(rows);
      expect(summary(withCounted)).toContainEqual({ source: "held", label: "savedWhileSignedIn", counted: true });
      expect(d10Decision(s, withCounted, { inviteToken: false }).open).toBe(true);
      expect(shouldOpenAfterInteractiveSignIn(withCounted, [])).toBe(true);
    });
  }

  it("a dismissed counted row alone opens neither", async () => {
    const p = makeProject("Dismissed", 1, null);
    put(s, U, p);
    addDismissed(s, U, [`held:${p.id}`]);
    const cs = await settle([]);
    expect(cs.map((c) => ({ counted: c.counted, dismissed: c.dismissed }))).toEqual([{ counted: true, dismissed: true }]);
    expect(d10Decision(s, cs, { inviteToken: false }).open).toBe(false);
    expect(shouldOpenAfterInteractiveSignIn(cs, [])).toBe(false);
  });
});

describe("ruling 50 and E4: local rows and D10", () => {
  it("a counted local row alone opens D10 once; after an interactive sign-in only when this page touched it", async () => {
    const p = makeProject("Local counted", 1, null);
    put(s, "local", p);
    const cs = await settle([]);
    expect(summary(cs)).toEqual([{ source: "local", label: null, counted: true }]);
    expect(d10Decision(s, cs, { inviteToken: false })).toEqual({ open: true, consume: true });
    expect(shouldOpenAfterInteractiveSignIn(cs, [])).toBe(false);
    expect(shouldOpenAfterInteractiveSignIn(cs, [p.id])).toBe(true);
  });

  it("E4: an uncounted local row alone leaves D10 shut — an owner = V copy, and a differing copy", async () => {
    const theirs = makeProject("Local theirs", 1, V);
    put(s, "local", theirs);
    const v = await settle([asRow(theirs, V)]);
    expect(summary(v)).toEqual([{ source: "local", label: "shared", counted: false }]);
    expect(d10Decision(s, v, { inviteToken: false })).toEqual({ open: false, consume: true });
    s.removeItem(`spert:project:local:${theirs.id}`);
    const mine = makeProject("Local differs", 1, null);
    put(s, "local", mine);
    const d = await settle([asRow(edited(mine), U)]);
    expect(summary(d)).toEqual([{ source: "local", label: "mayAlready", counted: false }]);
    expect(d10Decision(s, d, { inviteToken: false })).toEqual({ open: false, consume: true });
    expect(shouldOpenAfterInteractiveSignIn(d, [mine.id])).toBe(false);
  });
});
