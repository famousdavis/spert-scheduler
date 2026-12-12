// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * v0.93.0 (ACCT26 WP2): the account's settings document through the driver, against the rules-faithful Firestore
 * fake. Design 1d §3.6, 1f ruling 49, erratum E7, 1c §3.9 (`projectOrder`); T15's driver half. Every case names its
 * falsifier (E9); the runs are in `wp2/REPORT.md`.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

const H = vi.hoisted(() => ({ db: null as unknown }));

vi.mock("firebase/firestore", async () => (await import("@ui/account/tests/fakes/firestore")).fakeFirestore.module);
vi.mock("./firebase", () => ({
  get db() {
    return H.db;
  },
  getRevokeInvite: () => null,
  getResendInvite: () => null,
}));

import { fakeFirestore, isDeleteField, settingsPath } from "@ui/account/tests/fakes/firestore";
import { FirestoreDriver } from "./firestore-driver";
import { DEFAULT_USER_PREFERENCES } from "@domain/models/types";

const UID = "uid-alice";
const fake = fakeFirestore;
let driver: FirestoreDriver;

/** Every value differs from its default, so "returned the defaults" cannot pass. */
const STORED = {
  defaultTrialCount: 25000,
  dateFormat: "DD/MM/YYYY",
  ganttShowArrows: false,
  defaultHolidayCountry: "DE",
  targetFinishGreenPct: 60,
  globalCalendar: { holidays: [{ id: "h1", name: "Founders' Day", startDate: "2026-03-02", endDate: "2026-03-02" }] },
  theme: "dark",
  suppressLocalStorageWarning: true,
  storeFullSimulationData: true,
  projectOrder: ["p2", "p1"],
};

beforeEach(() => {
  fake.reset();
  fake.ctl.uid = UID;
  H.db = fake.module.initializeFirestore({}, {});
  driver = new FirestoreDriver(UID);
});

describe("readSettings: three states, from the server (1d §3.6; T15)", () => {
  // Falsifier "readSettings returns {} on error": the catch answers `{ state: "ready", values: {} }` → red.
  it("any error is unreachable, never {}: offline, and an instance that refuses", async () => {
    fake.ctl.offline = true;
    const offline = await driver.readSettings();
    expect(offline.state).toBe("unreachable");
    expect(offline).not.toHaveProperty("values");
    fake.ctl.offline = false;
    fake.ctl.uid = "uid-not-alice"; // the rules refuse another person's settings
    const refused = await driver.readSettings();
    expect(refused).toMatchObject({ state: "unreachable", error: { code: "permission-denied" } });
  });

  // Falsifier: treat a missing document as unreachable → the first-load gate never opens for a new account.
  it("an absent document is ready with no values", async () => {
    expect(await driver.readSettings()).toEqual({ state: "ready", values: {} });
    expect(fake.reads.map((r) => r.kind)).toEqual(["getDocFromServer"]);
  });

  // Falsifier E7: keep `theme` in the values → the per-device key leaks into the account's settings.
  it("each field read alone; per-device keys dropped (E7); an unreadable value dropped; projectOrder passed", async () => {
    fake.seed(settingsPath(UID), { ...STORED, defaultDistributionType: "no-such-distribution", defaultRiskAppetite: "high" });
    const read = await driver.readSettings();
    expect(read.state).toBe("ready");
    if (read.state !== "ready") return;
    expect(read.values).toEqual({
      defaultTrialCount: 25000,
      dateFormat: "DD/MM/YYYY",
      ganttShowArrows: false,
      defaultHolidayCountry: "DE",
      targetFinishGreenPct: 60,
      globalCalendar: STORED.globalCalendar,
      projectOrder: ["p2", "p1"],
    });
  });

  // Falsifier: pass `projectOrder` through unchecked → the non-string and the over-long id survive.
  it("projectOrder keeps only well-formed ids", async () => {
    fake.seed(settingsPath(UID), { projectOrder: ["ok", 7, "", "x".repeat(65), "also-ok"] });
    const read = await driver.readSettings();
    expect(read).toEqual({ state: "ready", values: { projectOrder: ["ok", "also-ok"] } });
  });
});

describe("mergeSettings: only what changed (1d §3.6; T15 ready)", () => {
  // Falsifier "whole-document settings write": `setDoc(ref, data)` without `{ merge: true }` → the extra key and the
  // order are gone.
  it("T15 ready (driver): an extra key and projectOrder ['p1'] survive a one-setting change", async () => {
    // The "extra key" is one this build cannot read (WI-68): a key off the allowlist would make the rules refuse
    // every merge onto the document (`keys().hasOnly()` reads the merged document), so it cannot be one of those.
    fake.seed(settingsPath(UID), { dateFormat: "DD/MM/YYYY", projectOrder: ["p1"], defaultDistributionType: "no-such-distribution" });
    await driver.mergeSettings({ defaultTrialCount: 5000 });
    expect(fake.stored(settingsPath(UID))).toEqual({
      dateFormat: "DD/MM/YYYY",
      projectOrder: ["p1"],
      defaultDistributionType: "no-such-distribution",
      defaultTrialCount: 5000,
    });
    const [write] = fake.writes;
    expect(write!.options).toEqual({ merge: true });
    expect(Object.keys(write!.data!)).toEqual(["defaultTrialCount"]);
  });

  // Falsifier: send per-device keys → `theme` reaches the account document.
  it("never sends a per-device key; a cleared key is deleted; nothing to send writes nothing", async () => {
    fake.seed(settingsPath(UID), { theme: "dark", targetFinishGreenPct: 60 });
    await driver.mergeSettings({ theme: "light", suppressLocalStorageWarning: true, storeFullSimulationData: true });
    expect(fake.writes).toEqual([]);
    await driver.mergeSettings({ targetFinishGreenPct: undefined, dateFormat: "YYYY/MM/DD" });
    expect(fake.stored(settingsPath(UID))).toEqual({ theme: "dark", dateFormat: "YYYY/MM/DD" });
  });

  // Falsifier: catch inside `mergeSettings` → a refused write resolves and the caller believes it saved.
  it("rejects when the write fails", async () => {
    fake.ctl.fail = true;
    await expect(driver.mergeSettings({ defaultTrialCount: 1 })).rejects.toMatchObject({ code: "unavailable" });
  });
});

describe("resetSettings (1d §3.6 Reset; E7)", () => {
  // Falsifiers: drop the `deleteField()` loop → `globalCalendar` survives the reset; write per-device keys →
  // `theme` is reset to "system" in the account; write without merge → `projectOrder` is lost.
  it("defaults for account keys with merge; deleteField for the four optional keys; never per-device or the order", async () => {
    fake.seed(settingsPath(UID), STORED);
    await driver.resetSettings(DEFAULT_USER_PREFERENCES);
    const [write] = fake.writes;
    expect(write!.options).toEqual({ merge: true });
    for (const key of ["globalCalendar", "defaultHolidayCountry", "targetFinishGreenPct", "targetFinishAmberPct"]) {
      expect(isDeleteField(write!.data![key]), key).toBe(true);
    }
    for (const key of ["theme", "suppressLocalStorageWarning", "storeFullSimulationData", "projectOrder"]) {
      expect(Object.keys(write!.data!), key).not.toContain(key);
    }
    const stored = fake.stored(settingsPath(UID))!;
    expect(stored.defaultTrialCount).toBe(DEFAULT_USER_PREFERENCES.defaultTrialCount);
    expect(stored.dateFormat).toBe(DEFAULT_USER_PREFERENCES.dateFormat);
    expect(stored.workDays).toEqual(DEFAULT_USER_PREFERENCES.workDays);
    expect(stored).not.toHaveProperty("globalCalendar");
    expect(stored).not.toHaveProperty("defaultHolidayCountry");
    expect(stored).not.toHaveProperty("targetFinishGreenPct");
    expect(stored.theme, "the stored per-device value is not touched").toBe("dark");
    expect(stored.projectOrder).toEqual(["p2", "p1"]);
  });
});

describe("projectOrder's writes (1c §3.9)", () => {
  // Falsifier: `appendProjectOrder` writes `[id]` → the existing order is replaced, not added to.
  it("append unions, remove removes, write replaces the array; every other key stays", async () => {
    fake.seed(settingsPath(UID), { dateFormat: "DD/MM/YYYY", projectOrder: ["a"] });
    await driver.appendProjectOrder("b");
    await driver.appendProjectOrder("a");
    expect(fake.stored(settingsPath(UID))!.projectOrder).toEqual(["a", "b"]);
    await driver.removeFromProjectOrder("a");
    expect(fake.stored(settingsPath(UID))!.projectOrder).toEqual(["b"]);
    await driver.writeProjectOrder(["c", "b"]);
    expect(fake.stored(settingsPath(UID))).toEqual({ dateFormat: "DD/MM/YYYY", projectOrder: ["c", "b"] });
    expect(fake.writes.every((w) => w.options?.merge === true)).toBe(true);
  });

  // Falsifier: refuse a merge onto a missing document in `appendProjectOrder` → a new account's first create fails.
  it("arrayUnion onto no document creates it with one key, which the rules allow", async () => {
    await driver.appendProjectOrder("first");
    expect(fake.stored(settingsPath(UID))).toEqual({ projectOrder: ["first"] });
  });
});
