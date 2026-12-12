// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * Keys, the lock, the candidate counts and openings, and `projectOrder`'s sanitiser.
 *
 * Falsifiers (each run once, see the WP1 report):
 * - F-L1: `makeAccountLock` ignores `mode` (always a normal request) → "ifAvailable: not granted at once" red.
 * - F-C1: `shouldOpenAfterInteractiveSignIn` drops `countsForLine` → "uncounted rows never open it" red.
 * - F-O1: `sanitizeProjectOrder` keeps ids that are not listed → "unknown ids are ignored" red.
 */

import { describe, expect, it } from "vitest";
import { lineCount, shouldOpenAfterInteractiveSignIn, type Candidate } from "../core/candidates";
import { parseHoldKey, parseProjectKey, parseUploadKey, sAllKeys } from "../core/keys";
import { NOT_GRANTED, makeAccountLock } from "../core/locks";
import { sanitizeProjectOrder } from "../core/project-order";
import { FakeLocks } from "./fakes/locks";
import { QuotaStorage } from "./fakes/quota-storage";

describe("keys", () => {
  it("parse project, hold and upload keys; the index never parses as a project", () => {
    expect(parseProjectKey("spert:project:uid-1:p:with:colons")).toEqual({ ns: "uid-1", id: "p:with:colons" });
    expect(parseProjectKey("spert:project-index:uid-1")).toBeNull();
    expect(parseProjectKey("spert:project:uid-1:")).toBeNull();
    expect(parseHoldKey("spert-scheduler:acct:hold:u:h-1")).toEqual({ uid: "u", holdId: "h-1" });
    expect(parseUploadKey("spert-scheduler:acct:upload:u:held:p:1")).toEqual({ uid: "u", src: "held", srcKey: "p:1" });
    expect(parseUploadKey("spert-scheduler:acct:upload:u:other:p")).toBeNull();
  });

  it("lists the keys of a browser's localStorage and of any other Storage alike", () => {
    localStorage.clear();
    localStorage.setItem("a", "1");
    localStorage.setItem("b", "2");
    expect(sAllKeys(localStorage).sort()).toEqual(["a", "b"]);
    const q = QuotaStorage.from({ x: "1" });
    expect(sAllKeys(q)).toEqual(["x"]);
    localStorage.clear();
  });
});

describe("the account lock", () => {
  it("is spert-scheduler:account:{uid}; ifAvailable: not granted at once while another tab holds it", async () => {
    const locks = new FakeLocks();
    const lock = makeAccountLock(locks);
    locks.holdElsewhere("spert-scheduler:account:u");
    let ran = false;
    const r = await lock("u", "ifAvailable", async () => {
      ran = true;
      return 1;
    });
    expect(r).toBe(NOT_GRANTED);
    expect(ran).toBe(false);
    expect(locks.requests).toEqual([{ name: "spert-scheduler:account:u", ifAvailable: true }]);
    const waiting = lock("u", "normal", async () => 2);
    let settled = false;
    waiting.then(() => (settled = true), () => undefined);
    await new Promise((r2) => setTimeout(r2, 5));
    expect(settled).toBe(false);
    locks.releaseElsewhere("spert-scheduler:account:u");
    expect(await waiting).toBe(2);
  });

  it("without Web Locks, a page-local lock serialises and refuses ifAvailable while held", async () => {
    const lock = makeAccountLock(null);
    const order: string[] = [];
    let release = (): void => undefined;
    const first = lock("u", "normal", () => new Promise<void>((r) => {
      order.push("first");
      release = r;
    }));
    await Promise.resolve();
    expect(await lock("u", "ifAvailable", async () => "x")).toBe(NOT_GRANTED);
    const second = lock("u", "normal", async () => order.push("second"));
    release();
    await first;
    await second;
    expect(order).toEqual(["first", "second"]);
  });
});

const cand = (over: Partial<Candidate>): Candidate => ({
  source: "local", key: "local:x", srcKey: "x", id: "x", name: "X", createdAt: "2026", label: null, counted: true,
  dismissed: false, ...over,
});

describe("candidate counts and the interactive opening", () => {
  it("the line counts counted rows that are not dismissed", () => {
    expect(lineCount([cand({}), cand({ counted: false }), cand({ dismissed: true })])).toBe(1);
  });

  it("opens for a counted held row or hold, or a counted local row this page touched; uncounted rows never open it", () => {
    const held = cand({ source: "held", label: "savedWhileSignedIn" });
    expect(shouldOpenAfterInteractiveSignIn([held], [])).toBe(true);
    expect(shouldOpenAfterInteractiveSignIn([cand({ source: "hold", label: "unsent" })], [])).toBe(true);
    expect(shouldOpenAfterInteractiveSignIn([cand({})], [])).toBe(false);
    expect(shouldOpenAfterInteractiveSignIn([cand({})], new Set(["x"]))).toBe(true);
    for (const label of ["mayAlready", "shared", "savedWhileSignedIn"] as const) {
      expect(shouldOpenAfterInteractiveSignIn([cand({ source: "held", label, counted: false })], [])).toBe(false);
      expect(shouldOpenAfterInteractiveSignIn([cand({ label, counted: false })], ["x"])).toBe(false);
    }
    expect(shouldOpenAfterInteractiveSignIn([{ ...held, dismissed: true }], [])).toBe(false);
  });
});

describe("projectOrder's sanitiser", () => {
  const listed = [
    { id: "a", createdAt: "2026-01-03" },
    { id: "b", createdAt: "2026-01-01" },
    { id: "c", createdAt: "2026-01-02" },
    { id: "d", createdAt: "2026-01-01" },
  ];
  it("named ids first, in order, once; unknown ids are ignored; the rest by createdAt", () => {
    expect(sanitizeProjectOrder(["c", "zz", "c", 7, "a"], listed)).toEqual(["c", "a", "b", "d"]);
    expect(sanitizeProjectOrder(undefined, listed)).toEqual(["b", "d", "c", "a"]);
    expect(sanitizeProjectOrder("a,b", listed)).toEqual(["b", "d", "c", "a"]);
    const long = "x".repeat(65);
    expect(sanitizeProjectOrder([long], [...listed, { id: long, createdAt: "2027" }])).toEqual(["b", "d", "c", "a", long]);
  });
});
