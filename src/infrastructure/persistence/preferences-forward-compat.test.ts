// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * WI-68 — one preference value this copy does not understand must not wipe all
 * the others, and must not be destroyed by the next unrelated save.
 *
 * Measured at `88dc6b2` before the fix: a single `defaultDistributionType:
 * "betaPert"` made `loadPreferences()` return a value EXACTLY equal to
 * `DEFAULT_USER_PREFERENCES` (9 customised values lost), and made the cloud
 * load return `{}` — 0 of 23 keys. The next save then wrote that reset over
 * both copies.
 *
 * ⚠️ Every fixture here is deliberately built so it CANNOT pass vacuously: each
 * asserted field differs from its default, so a regression to "return the
 * defaults" fails on every one of them. The three tests already in
 * `preferences-repository.test.ts` that look like wipe pins do not
 * discriminate — their fixtures' other fields all equal their defaults.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { DEFAULT_USER_PREFERENCES } from "@domain/models/types";
import type { UserPreferences } from "@domain/models/types";

// v0.93.0 (ACCT26 WP2): the CLOUD cases run the driver's settings API over the rules-faithful Firestore fake
// (`src/ui/account/tests/fakes/firestore.ts`); `db` is the fake's instance, read live.
const H = vi.hoisted(() => ({ db: null as unknown }));

vi.mock("../firebase/firebase", () => ({
  get db() {
    return H.db;
  },
  auth: null,
  isFirebaseAvailable: true,
  getSendInvitationEmail: vi.fn(() => null),
  getClaimPendingInvitations: vi.fn(() => null),
  getRevokeInvite: vi.fn(() => null),
  getResendInvite: vi.fn(() => null),
}));

vi.mock("firebase/firestore", async () => (await import("@ui/account/tests/fakes/firestore")).fakeFirestore.module);

import { fakeFirestore, isDeleteField, settingsPath } from "@ui/account/tests/fakes/firestore";
import { FirestoreDriver } from "../firebase/firestore-driver";
import {
  activePreferencesNamespace,
  loadPreferences,
  savePreferences,
  clearRetainedPreferences,
  _resetRetainedPreferencesForTests,
} from "./preferences-repository";
import { usePreferencesStore } from "@ui/hooks/use-preferences-store";

const UID = "uid-forward-compat";
// v0.93.0: this browser's settings live under `:local` only, signed in or out (1d §3.6).
const STORAGE_KEY = "spert:user-preferences:local";

/**
 * A value this copy's enum rejects, standing in for one only a NEWER release knows.
 *
 * ⚠️ Deliberately NOT a real type. It was "betaPert" until v0.72.0 made that value readable —
 * and then this file silently stopped guarding the write-back: with retention turned off, no
 * test here failed any more. A value no release will ever ship keeps it a test of the
 * mechanism, whatever the enum grows to.
 */
const UNKNOWN_VALUE = "no-such-distribution";
/** A key only a NEWER release knows. */
const UNKNOWN_KEY = "defaultRiskAppetite";

/** Nine settings, every one of them different from its default. */
const CUSTOMISED = {
  defaultTrialCount: 25000,
  dateFormat: "DD/MM/YYYY",
  theme: "dark",
  autoRunSimulation: true,
  defaultActivityTarget: 0.6,
  defaultConfidenceLevel: "highConfidence",
  ganttShowArrows: false,
  defaultHolidayCountry: "DE",
  targetFinishGreenPct: 60,
} as const;

function storedWith(extra: Record<string, unknown>): Record<string, unknown> {
  return { ...DEFAULT_USER_PREFERENCES, ...CUSTOMISED, ...extra };
}

function storedWithout(key: string): Record<string, unknown> {
  const stored = storedWith({});
  delete stored[key];
  return stored;
}

function expectCustomisedSurvived(prefs: Partial<UserPreferences>): void {
  expect(prefs.defaultTrialCount).toBe(25000);
  expect(prefs.dateFormat).toBe("DD/MM/YYYY");
  expect(prefs.theme).toBe("dark");
  expect(prefs.autoRunSimulation).toBe(true);
  expect(prefs.defaultActivityTarget).toBe(0.6);
  expect(prefs.defaultConfidenceLevel).toBe("highConfidence");
  expect(prefs.ganttShowArrows).toBe(false);
  expect(prefs.defaultHolidayCountry).toBe("DE");
  expect(prefs.targetFinishGreenPct).toBe(60);
}

function readStored(): Record<string, unknown> {
  return JSON.parse(localStorage.getItem(STORAGE_KEY)!) as Record<string, unknown>;
}

function lastCloudWrite(): Record<string, unknown> {
  return fakeFirestore.writes.at(-1)?.data as Record<string, unknown>;
}

/** Puts the account's settings document on the fake server. */
function cloudDoc(data: Record<string, unknown>): void {
  fakeFirestore.seed(settingsPath(UID), data);
}

const cloudStored = (): Record<string, unknown> => fakeFirestore.stored(settingsPath(UID))!;

/** The account-held values of CUSTOMISED: `theme` is per-device since v0.93.0 (ruling 49, E7). */
function expectAccountCustomisedSurvived(prefs: Partial<UserPreferences>): void {
  expectCustomisedSurvived({ ...prefs, theme: "dark" });
  expect(Object.hasOwn(prefs, "theme"), "a per-device key is never an account value").toBe(false);
}

async function readCloud(driver: FirestoreDriver): Promise<Partial<UserPreferences>> {
  const read = await driver.readSettings();
  if (read.state !== "ready") throw new Error("the settings read was unreachable");
  return read.values;
}

beforeEach(() => {
  localStorage.clear();
  _resetRetainedPreferencesForTests();
  fakeFirestore.reset();
  fakeFirestore.ctl.uid = UID;
  H.db = fakeFirestore.module.initializeFirestore({}, {});
  usePreferencesStore.getState().clearInMemory();
});

describe("WI-68 · the retained map is this browser's only (v0.93.0)", () => {
  // Until v0.92.3 the storage namespace was the signed-in uid and the driver shared its retained map. v0.93.0 keeps
  // no retained map on the account side (its writes are merges of the changed keys only), so the local side's key is
  // always "local".
  it("the local side is keyed 'local'", () => {
    expect(activePreferencesNamespace()).toBe("local");
  });
});

describe("WI-68 · LOCAL — one unreadable value", () => {
  it("keeps every other preference", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(storedWith({ defaultDistributionType: UNKNOWN_VALUE }))
    );

    const loaded = loadPreferences();

    expectCustomisedSurvived(loaded);
    // The one it cannot read falls back to its default at runtime.
    expect(loaded.defaultDistributionType).toBe(
      DEFAULT_USER_PREFERENCES.defaultDistributionType
    );
    expect(loaded).not.toEqual(DEFAULT_USER_PREFERENCES);
  });

  it("writes the unreadable value back unchanged on an unrelated save", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(storedWith({ defaultDistributionType: UNKNOWN_VALUE }))
    );
    const loaded = loadPreferences();

    // The user changes something else entirely.
    savePreferences({ ...loaded, theme: "light" }, ["theme"]);

    const stored = readStored();
    expect(stored.defaultDistributionType).toBe(UNKNOWN_VALUE);
    expect(stored.theme).toBe("light");
    expect(stored.defaultTrialCount).toBe(25000);
  });

  it("a user change to THAT field replaces the unreadable value", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(storedWith({ defaultDistributionType: UNKNOWN_VALUE }))
    );
    const loaded = loadPreferences();

    savePreferences({ ...loaded, defaultDistributionType: "uniform" }, [
      "defaultDistributionType",
    ]);

    expect(readStored().defaultDistributionType).toBe("uniform");
  });

  it("an unknown KEY is still dropped on save — RULED, and deliberate", () => {
    // ⚠️ `spertscheduler_settings` validates with `keys().hasOnly([...])`, so
    // writing an unallowlisted key back would make EVERY preferences save for
    // that user fail. Dropping it costs only what it already costs today.
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(storedWith({ [UNKNOWN_KEY]: "aggressive" }))
    );
    const loaded = loadPreferences();

    expectCustomisedSurvived(loaded);
    savePreferences(loaded, ["theme"]);

    expect(Object.hasOwn(readStored(), UNKNOWN_KEY)).toBe(false);
  });

  it("CONTROL — a document with nothing unreadable retains nothing", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storedWith({})));
    const loaded = loadPreferences();

    savePreferences({ ...loaded, theme: "light" }, ["theme"]);

    expect(readStored().theme).toBe("light");
  });

  it("a stored value that is not an object still yields the bare defaults", () => {
    for (const junk of ['"hello"', "[1,2,3]", "null", "42"]) {
      localStorage.setItem(STORAGE_KEY, junk);
      expect(loadPreferences()).toEqual(DEFAULT_USER_PREFERENCES);
    }
  });
});

/**
 * v0.93.0 (ACCT26; design 1d §3.6, E7): the account's settings are read per field from the server and written as
 * MERGES that name only what changed. So WI-68's property — one unreadable value costs only that field and is not
 * destroyed by an unrelated save — now holds on the SERVER: the merge never names the unreadable key, so it stays as
 * stored, and no retained map is needed on the account side. Until v0.92.3 these cases pinned a whole-document write
 * that carried the retained value back; that write is retired.
 */
describe("WI-68 · CLOUD — one unreadable value (v0.93.0: merges)", () => {
  // Falsifier: `readSettings` parses the whole document at once → every value lost, `{}`.
  it("keeps every other preference, where the whole-document parse returned {}", async () => {
    cloudDoc(storedWith({ defaultDistributionType: UNKNOWN_VALUE }));
    const driver = new FirestoreDriver(UID);

    const prefs = await readCloud(driver);

    expect(Object.keys(prefs).length).toBeGreaterThan(18);
    expectAccountCustomisedSurvived(prefs);
    // Unreadable, so it is absent from the values and the app keeps its default in memory.
    expect(Object.hasOwn(prefs, "defaultDistributionType")).toBe(false);
  });

  // Falsifier "whole-document settings write": `setDoc(ref, data)` → the unreadable value is replaced or dropped.
  it("an unrelated save leaves the unreadable value on the server untouched", async () => {
    cloudDoc(storedWith({ defaultDistributionType: UNKNOWN_VALUE }));
    const driver = new FirestoreDriver(UID);

    await driver.mergeSettings({ defaultTrialCount: 40000 });

    expect(Object.keys(lastCloudWrite())).toEqual(["defaultTrialCount"]);
    expect(cloudStored().defaultDistributionType).toBe(UNKNOWN_VALUE);
    expect(cloudStored().defaultTrialCount).toBe(40000);
    expect(cloudStored().dateFormat).toBe("DD/MM/YYYY");
  });

  // Falsifier: `mergeSettings` skips keys the read could not parse → the user's choice is never sent.
  it("a user change to THAT field replaces it", async () => {
    cloudDoc(storedWith({ defaultDistributionType: UNKNOWN_VALUE }));
    const driver = new FirestoreDriver(UID);

    await driver.mergeSettings({ defaultDistributionType: "uniform" });

    expect(cloudStored().defaultDistributionType).toBe("uniform");
  });

  // Falsifier: `accountValuesFrom` copies unknown keys → `defaultRiskAppetite` is an account value.
  it("an unknown KEY is never read and never sent; the rules then refuse every merge onto it (recorded residual)", async () => {
    cloudDoc(storedWith({ [UNKNOWN_KEY]: "aggressive" }));
    const driver = new FirestoreDriver(UID);

    const prefs = await readCloud(driver);
    expectAccountCustomisedSurvived(prefs);
    expect(Object.hasOwn(prefs, UNKNOWN_KEY)).toBe(false);

    // The deployed rule is `keys().hasOnly([...])` on the MERGED document, so a document holding a key off the
    // allowlist refuses any merge. Until v0.92.3 the whole-document write dropped such a key; no v0.93.0 write does.
    // No release has written one (every write passed the same rule), so this is reachable only if the allowlist
    // ever shrinks. Named in WP2's report.
    await expect(driver.mergeSettings({ defaultTrialCount: 1 })).rejects.toMatchObject({ code: "permission-denied" });
    expect(cloudStored()[UNKNOWN_KEY]).toBe("aggressive");
  });

  // Falsifier: the deprecated `savePreferences` wrapper writes the whole document → `options` has no merge.
  it("never a WHOLE-DOCUMENT setDoc: always { merge: true }, the deprecated wrapper included", async () => {
    const driver = new FirestoreDriver(UID);
    await driver.mergeSettings({ dateFormat: "YYYY/MM/DD" });
    await driver.savePreferences({ ...DEFAULT_USER_PREFERENCES });
    expect(fakeFirestore.writes.map((w) => w.options)).toEqual([{ merge: true }, { merge: true }]);
    expect(Object.keys(lastCloudWrite())).not.toContain("theme");
  });
});

describe("WI-68 · RESET clears the retained values too", () => {
  it("LOCAL — reset writes exactly the defaults, with nothing written back", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(storedWith({ defaultDistributionType: UNKNOWN_VALUE }))
    );
    usePreferencesStore.getState().loadPreferences();

    usePreferencesStore.getState().resetPreferences();

    const stored = readStored();
    expect(stored).toEqual(DEFAULT_USER_PREFERENCES);
    expect(stored.defaultDistributionType).toBe(
      DEFAULT_USER_PREFERENCES.defaultDistributionType
    );
    // The four optional keys absent from the defaults must be gone, which is
    // what `{ merge: true }` in the cloud would have broken.
    for (const key of [
      "globalCalendar",
      "defaultHolidayCountry",
      "targetFinishGreenPct",
      "targetFinishAmberPct",
    ]) {
      expect(Object.hasOwn(stored, key)).toBe(false);
    }
  });

  // Falsifier: drop the `deleteField()` loop in `resetSettings` → the four optional keys survive the reset.
  it("CLOUD — the reset writes the defaults and deletes the four optional keys; the unreadable value is replaced", async () => {
    cloudDoc(storedWith({ defaultDistributionType: UNKNOWN_VALUE }));
    const driver = new FirestoreDriver(UID);

    await driver.resetSettings(DEFAULT_USER_PREFERENCES);

    const written = lastCloudWrite();
    for (const key of ["globalCalendar", "defaultHolidayCountry", "targetFinishGreenPct", "targetFinishAmberPct"]) {
      expect(isDeleteField(written[key]), key).toBe(true);
    }
    const stored = cloudStored();
    expect(stored.defaultDistributionType).toBe(DEFAULT_USER_PREFERENCES.defaultDistributionType);
    expect(stored.defaultTrialCount).toBe(DEFAULT_USER_PREFERENCES.defaultTrialCount);
    for (const key of ["defaultHolidayCountry", "targetFinishGreenPct"]) {
      expect(Object.hasOwn(stored, key), key).toBe(false);
    }
    // A per-device key is never touched by the account's reset (E7): the stored value stays as it was.
    expect(stored.theme).toBe("dark");
  });

  // v0.93.0 (1d §3.6): a sign-out's reset never writes `:local`, so it no longer clears this browser's retained values
  // (`clearPreferences`, which removed a uid's settings, is retired). Falsifier: `clearInMemory` writes the defaults.
  it("a sign-out's in-memory reset writes nothing, and the unreadable value stays retained", () => {
    const stored = JSON.stringify(storedWith({ defaultDistributionType: UNKNOWN_VALUE }));
    localStorage.setItem(STORAGE_KEY, stored);
    usePreferencesStore.getState().loadPreferences();

    usePreferencesStore.getState().clearInMemory();
    expect(localStorage.getItem(STORAGE_KEY)).toBe(stored);

    savePreferences({ ...loadPreferences(), defaultTrialCount: 30000 }, ["defaultTrialCount"]);
    expect(readStored().defaultDistributionType).toBe(UNKNOWN_VALUE);
  });
});

describe("WI-68 · consequences of the per-field read", () => {
  it("dateFormat keeps its legacy-format preprocess", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(storedWith({ dateFormat: "YYYY-MM-DD" }))
    );
    expect(loadPreferences().dateFormat).toBe("YYYY/MM/DD");
  });

  it("an absent OPTIONAL key now loads its documented default, not undefined", () => {
    // A deliberate, recorded change. Before the per-field read this returned
    // `undefined` whenever every required field happened to be valid, and the
    // full defaults whenever one was not — an accident of the whole-object
    // parse, not a designed behaviour.
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(storedWithout("ganttShowArrows"))
    );

    const loaded = loadPreferences();

    expect(loaded.ganttShowArrows).toBe(DEFAULT_USER_PREFERENCES.ganttShowArrows);
    expectCustomisedSurvived({ ...loaded, ganttShowArrows: false });
  });

  it("a missing REQUIRED field costs only that field", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(storedWithout("defaultTrialCount"))
    );

    const loaded = loadPreferences();

    expect(loaded.defaultTrialCount).toBe(DEFAULT_USER_PREFERENCES.defaultTrialCount);
    expect(loaded.theme).toBe("dark");
    expect(loaded.dateFormat).toBe("DD/MM/YYYY");
  });

  it("retained values are namespaced — clearing another namespace's leaves this browser's intact", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(storedWith({ defaultDistributionType: UNKNOWN_VALUE }))
    );
    loadPreferences();

    clearRetainedPreferences("uid-other");
    savePreferences({ ...DEFAULT_USER_PREFERENCES });

    expect(readStored().defaultDistributionType).toBe(UNKNOWN_VALUE);
    // Nothing is written under a uid (v0.93.0).
    expect(localStorage.getItem("spert:user-preferences:uid-other")).toBeNull();
  });
});
