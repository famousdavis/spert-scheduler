// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * The boot phase's records, the hint, the retired write-pending flag, auth's first report and the live uid (Step 1d
 * §3.1, 1e §3.1 ruling 40; BUILD-PLAN §1.2). The results strip is F20's (`F20-boot-strip.test.ts`).
 *
 * Falsifiers (each run once, see the WP1 report):
 * - F-B1: `writeFirstReport` ignores `sameLoad` (writes in any load) → "a later load never writes the first report" red.
 * - F-B2: `writeFirstReport` acts at every call, not the first only → "only the first call acts" red.
 * - F-B3: `liveUid` ignores `oldMode` → "no live uid when the boot recorded local storage" red.
 * - F-B4: `retireWritePending` removes the flag in the boot load → "the retired flag goes on a LATER load" red.
 */

import { beforeEach, describe, expect, it } from "vitest";
import { TOS_VERSION } from "@app/legal-constants";
import {
  _resetBootLoadForTests, bootWrittenThisLoad, liveUid, pendingAcceptanceFor, readBoot, readFirstReport, readHint,
  readPendingAcceptance, removeHint, removePendingAcceptanceFor, runBootPhase, writeFirstReport, writeHint,
  writePendingAcceptance,
} from "../core/boot";
import {
  BOOT_KEY, FIRST_REPORT_KEY, HINT_KEY, PENDING_ACCEPTANCE_KEY, STORAGE_MODE_KEY, TOS_ACCEPTED_KEY,
  TOS_WRITE_PENDING_KEY,
} from "../core/keys";
import { QuotaStorage } from "./fakes/quota-storage";

let s: QuotaStorage;
let n = 0;
const token = () => `load-${++n}`;
/** A new page load over the same storage. */
const newLoad = () => _resetBootLoadForTests();

beforeEach(() => {
  s = new QuotaStorage();
  newLoad();
});

describe("the boot record", () => {
  it("records oldMode and liveSignal once, with this load's token", () => {
    s.setItem(STORAGE_MODE_KEY, "cloud");
    s.setItem(TOS_ACCEPTED_KEY, "03-31-2026");
    runBootPhase(s, { token: () => "first" });
    expect(readBoot(s)).toMatchObject({ oldMode: "cloud", liveSignal: true, sameLoad: "first" });
    expect(bootWrittenThisLoad()).toBe("first");
    s.setItem(STORAGE_MODE_KEY, "local");
    newLoad();
    runBootPhase(s, { token: () => "second" });
    expect(readBoot(s)).toMatchObject({ oldMode: "cloud", sameLoad: "first" });
    expect(bootWrittenThisLoad()).toBeNull();
  });

  it("oldMode is local for anything but \"cloud\"; liveSignal from an acceptance or a \"true\" write-pending flag", () => {
    const cases: [Record<string, string>, { oldMode: string; liveSignal: boolean }][] = [
      [{}, { oldMode: "local", liveSignal: false }],
      [{ [STORAGE_MODE_KEY]: "local" }, { oldMode: "local", liveSignal: false }],
      [{ [STORAGE_MODE_KEY]: '"cloud"' }, { oldMode: "local", liveSignal: false }],
      [{ [TOS_WRITE_PENDING_KEY]: "false" }, { oldMode: "local", liveSignal: false }],
      [{ [TOS_WRITE_PENDING_KEY]: "true" }, { oldMode: "local", liveSignal: true }],
      [{ [TOS_ACCEPTED_KEY]: "old-version" }, { oldMode: "local", liveSignal: true }],
    ];
    for (const [seed, want] of cases) {
      const st = QuotaStorage.from(seed);
      newLoad();
      runBootPhase(st, { token });
      expect(readBoot(st), JSON.stringify(seed)).toMatchObject(want);
    }
  });

  it("writes the hint from liveSignal in the boot load only", () => {
    s.setItem(TOS_ACCEPTED_KEY, "v");
    runBootPhase(s, { token });
    expect(readHint(s)).toBe(true);
    removeHint(s);
    newLoad();
    runBootPhase(s, { token });
    expect(s.getItem(HINT_KEY)).toBeNull();
    const quiet = new QuotaStorage();
    newLoad();
    runBootPhase(quiet, { token });
    expect(readHint(quiet)).toBe(false);
  });

  it("a refused boot record leaves no record and no live uid, and never throws", () => {
    s.setItem(STORAGE_MODE_KEY, "cloud");
    s.refuse = /acct:boot$/;
    expect(() => runBootPhase(s, { token })).not.toThrow();
    expect(s.getItem(BOOT_KEY)).toBeNull();
    writeFirstReport(s, "uid-u");
    expect(s.getItem(FIRST_REPORT_KEY)).toBeNull();
    expect(liveUid(s)).toBeNull();
  });

  it("never throws when storage throws on every call", () => {
    const broken = {
      get length(): number {
        throw new Error("blocked");
      },
      key: () => {
        throw new Error("blocked");
      },
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
      clear: () => undefined,
    } as unknown as Storage;
    expect(() => runBootPhase(broken)).not.toThrow();
    expect(() => writeFirstReport(broken, "u")).not.toThrow();
    expect(liveUid(broken)).toBeNull();
  });
});

describe("the retired write-pending flag (P8, K6)", () => {
  it("a left \"true\" becomes the pending-acceptance record for '*' (F12)", () => {
    s.setItem(TOS_WRITE_PENDING_KEY, "true");
    runBootPhase(s, { token });
    expect(readPendingAcceptance(s)).toEqual({ uid: "*", version: TOS_VERSION });
  });

  it("the retired flag goes on a LATER load, never the one that recorded it", () => {
    s.setItem(TOS_WRITE_PENDING_KEY, "true");
    runBootPhase(s, { token });
    expect(s.getItem(TOS_WRITE_PENDING_KEY)).toBe("true");
    newLoad();
    runBootPhase(s, { token });
    expect(s.getItem(TOS_WRITE_PENDING_KEY)).toBeNull();
    expect(readPendingAcceptance(s)?.uid).toBe("*");
  });

  it("an existing pending-acceptance record is never written over", () => {
    writePendingAcceptance(s, "uid-a", "v1");
    s.setItem(TOS_WRITE_PENDING_KEY, "true");
    runBootPhase(s, { token });
    expect(readPendingAcceptance(s)).toEqual({ uid: "uid-a", version: "v1" });
  });

  it("the pending acceptance is removed only for its own uid (T6)", () => {
    writePendingAcceptance(s, "uid-b", "v");
    removePendingAcceptanceFor(s, "uid-a");
    expect(pendingAcceptanceFor(s, "uid-b")).toEqual({ uid: "uid-b", version: "v" });
    expect(pendingAcceptanceFor(s, "uid-a")).toBeNull();
    removePendingAcceptanceFor(s, "uid-b");
    expect(s.getItem(PENDING_ACCEPTANCE_KEY)).toBeNull();
  });
});

describe("auth's first report (ruling 40) and the live uid", () => {
  it("the first call's uid, whatever follows (a Terms sign-out or Continue without signing in)", () => {
    s.setItem(STORAGE_MODE_KEY, "cloud");
    runBootPhase(s, { token });
    writeFirstReport(s, "uid-u");
    writeFirstReport(s, null);
    expect(readFirstReport(s)).toBe("uid-u");
    expect(liveUid(s)).toBe("uid-u");
  });

  it("only the first call acts: a refused first write is not retried by a later call", () => {
    s.setItem(STORAGE_MODE_KEY, "cloud");
    runBootPhase(s, { token });
    s.refuse = /first-report$/;
    writeFirstReport(s, "uid-u");
    s.refuse = null;
    writeFirstReport(s, "uid-x");
    expect(s.getItem(FIRST_REPORT_KEY)).toBeNull();
    expect(liveUid(s)).toBeNull();
  });

  it("null when nobody was reported; no live uid then", () => {
    s.setItem(STORAGE_MODE_KEY, "cloud");
    runBootPhase(s, { token });
    writeFirstReport(s, null);
    expect(s.getItem(FIRST_REPORT_KEY)).toBe("null");
    expect(readFirstReport(s)).toBeNull();
    expect(liveUid(s)).toBeNull();
  });

  it("a later load never writes the first report", () => {
    s.setItem(STORAGE_MODE_KEY, "cloud");
    runBootPhase(s, { token });
    newLoad();
    runBootPhase(s, { token });
    writeFirstReport(s, "uid-u");
    expect(s.getItem(FIRST_REPORT_KEY)).toBeNull();
    expect(liveUid(s)).toBeNull();
  });

  it("written once, only if absent", () => {
    s.setItem(STORAGE_MODE_KEY, "cloud");
    runBootPhase(s, { token });
    s.setItem(FIRST_REPORT_KEY, JSON.stringify("uid-earlier"));
    writeFirstReport(s, "uid-u");
    expect(readFirstReport(s)).toBe("uid-earlier");
  });

  it("no live uid when the boot recorded local storage", () => {
    runBootPhase(s, { token });
    writeFirstReport(s, "uid-u");
    expect(readFirstReport(s)).toBe("uid-u");
    expect(liveUid(s)).toBeNull();
  });

  it("the hint helpers", () => {
    expect(writeHint(s)).toBe(true);
    expect(readHint(s)).toBe(true);
    removeHint(s);
    expect(readHint(s)).toBe(false);
  });
});
