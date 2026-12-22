// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * E2 (Step 1d §7.2; Step 1c §3.9's emulator cases; BUILD-PLAN §1.7, §1.9): the settings document's writes against the
 * rules, on the Firestore emulator under this repository's `firestore.rules` mirror (whose `spertscheduler_settings`
 * rule equals landing `642f434`'s canonical, `projectOrder` included). Every write is the driver's own
 * (`firestore-settings.ts`), made as the signed-in synthetic user; the stored document is read back with the rules
 * bypassed. v0.92.x's write is replayed as `7e7de54`'s `savePreferences` made it:
 * `setDoc(ref, sanitizeForFirestore(prefs))`, a whole document, no merge.
 *
 * Falsifiers (each run once; recorded in the WP7 report):
 * - E2-F1 (1, 2, 3): the mirror's `spertscheduler_settings` allowlist without `'projectOrder'` → 1, 2 and 3 go red
 *   (every `projectOrder` write refused).
 * - E2-F2 (2): `appendProjectOrder` without `{ merge: true }` → 2 goes red (the older settings are wiped).
 * - E2-F3 (3): `writeProjectOrder` sends `arrayUnion(...ids)` instead of the whole array → 3 goes red (the order is not
 *   the drag's).
 * - E2-F4 (4): `mergeSettings` without `{ merge: true }` → 4 goes red (`projectOrder` and the other keys are lost).
 * - E2-F5 (5): `resetSettings` without its `deleteField()` loop → 5 goes red (the four optional keys stay).
 * - E2-F6 (6): the mirror's settings rule also requires `projectOrder` (`keys().hasAll(['projectOrder'])`) → 6 goes red
 *   (v0.92.x's whole-document write refused).
 * - E2-F7 (7): the mirror's settings rule without its `keys().hasOnly([...])` allowlist → 7 goes red (the unknown key
 *   is accepted).
 */

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { arrayUnion, doc, setDoc } from "firebase/firestore";
import { DEFAULT_USER_PREFERENCES, type UserPreferences } from "@domain/models/types";
import { sanitizeForFirestore } from "@infrastructure/firebase/firestore-sanitize";
import {
  appendProjectOrder,
  mergeSettings,
  readSettings,
  removeFromProjectOrder,
  resetSettings,
  SETTINGS_COL,
  writeProjectOrder,
} from "@infrastructure/firebase/firestore-settings";
import {
  EMULATOR_PORT,
  asUser,
  clearEmulator,
  endClients,
  outcome,
  rawGet,
  rawSet,
  setEmulatorProject,
  useMirrorRules,
} from "./emu";

vi.mock("@infrastructure/firebase/firebase", async () => (await import("./emu")).firebaseModule);

setEmulatorProject("e2");

const path = (uid: string) => `${SETTINGS_COL}/${uid}`;

/** A person's settings as v0.92.x held them: the per-device keys among them, and the four optional keys set. */
const OLDER: UserPreferences = {
  ...DEFAULT_USER_PREFERENCES,
  defaultTrialCount: 20000,
  theme: "dark",
  storeFullSimulationData: true,
  suppressLocalStorageWarning: true,
  globalCalendar: { holidays: [{ id: "h-1", name: "Founders Day", startDate: "2026-03-02", endDate: "2026-03-02" }] },
  defaultHolidayCountry: "US",
  targetFinishGreenPct: 85,
  targetFinishAmberPct: 60,
};

/** v0.92.x's settings write (`7e7de54`, `savePreferences`): the WHOLE document, no merge (shape 1). */
function v092Write(uid: string, prefs: UserPreferences): Promise<void> {
  return setDoc(doc(asUser(uid), SETTINGS_COL, uid), sanitizeForFirestore(prefs));
}

/** The document v0.92.x left, written as v0.92.x wrote it (through the rules), then this user signed in. */
async function olderDocument(uid: string, extra: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
  expect(await outcome(v092Write(uid, OLDER))).toBe("accepted");
  if (Object.keys(extra).length > 0) await rawSet(path(uid), { ...(await rawGet(path(uid))), ...extra });
  asUser(uid);
  return (await rawGet(path(uid)))!;
}

describe.skipIf(!EMULATOR_PORT)("E2: projectOrder's writes against the rules (Firestore emulator)", () => {
  beforeAll(async () => {
    const rules = await useMirrorRules();
    // The mirror under test is the one with `projectOrder` in the settings allowlist (landing 642f434).
    expect(rules).toContain("'projectOrder'");
    await clearEmulator();
  });

  afterAll(async () => {
    await endClients();
  });

  it("1: arrayUnion onto no settings document creates it with projectOrder alone", async () => {
    const uid = "uid-e2-1";
    asUser(uid);
    expect(await rawGet(path(uid))).toBeNull();
    expect(await outcome(appendProjectOrder(uid, "p-1"))).toBe("accepted");
    expect(await rawGet(path(uid))).toEqual({ projectOrder: ["p-1"] });
    expect(await readSettings(uid)).toEqual({ state: "ready", values: { projectOrder: ["p-1"] } });
  });

  it("2: arrayUnion and arrayRemove onto a document with older settings keep every other key", async () => {
    const uid = "uid-e2-2";
    const before = await olderDocument(uid);
    expect(before).not.toHaveProperty("projectOrder");

    expect(await outcome(appendProjectOrder(uid, "p-1"))).toBe("accepted");
    expect(await outcome(appendProjectOrder(uid, "p-2"))).toBe("accepted");
    expect(await outcome(appendProjectOrder(uid, "p-1"))).toBe("accepted"); // a union: no second p-1
    expect(await rawGet(path(uid))).toEqual({ ...before, projectOrder: ["p-1", "p-2"] });

    expect(await outcome(removeFromProjectOrder(uid, "p-1"))).toBe("accepted");
    expect(await rawGet(path(uid))).toEqual({ ...before, projectOrder: ["p-2"] });

    // The read ignores the per-device keys v0.92.x stored in the account (E7) and keeps the order.
    const read = await readSettings(uid);
    expect(read.state).toBe("ready");
    const values = (read as { values: Record<string, unknown> }).values;
    expect(values.projectOrder).toEqual(["p-2"]);
    expect(values.defaultTrialCount).toBe(20000);
    for (const k of ["theme", "storeFullSimulationData", "suppressLocalStorageWarning"]) expect(values).not.toHaveProperty(k);
  });

  it("3: a drag writes the whole array, as a merge, in the dragged order", async () => {
    const uid = "uid-e2-3";
    const before = await olderDocument(uid, { projectOrder: ["p-a", "p-b", "p-c"] });
    expect(await outcome(writeProjectOrder(uid, ["p-c", "p-a", "p-b"]))).toBe("accepted");
    expect(await rawGet(path(uid))).toEqual({ ...before, projectOrder: ["p-c", "p-a", "p-b"] });
    expect(await outcome(writeProjectOrder(uid, ["p-b", "p-c"]))).toBe("accepted");
    expect(await rawGet(path(uid))).toEqual({ ...before, projectOrder: ["p-b", "p-c"] });
  });

  it("4: a merge of one changed setting changes that key only; projectOrder and the per-device keys stay", async () => {
    const uid = "uid-e2-4";
    const before = await olderDocument(uid, { projectOrder: ["p-a", "p-b"] });
    // `theme` is per-device (E7): never sent, so the account's stored `theme` stays as v0.92.x left it.
    expect(await outcome(mergeSettings(uid, { defaultTrialCount: 5000, theme: "light" }))).toBe("accepted");
    expect(await rawGet(path(uid))).toEqual({ ...before, defaultTrialCount: 5000 });
  });

  it("5: reset writes the account defaults and deletes the four optional keys; never a per-device key or projectOrder", async () => {
    const uid = "uid-e2-5";
    const before = await olderDocument(uid, { projectOrder: ["p-a"] });
    for (const k of ["globalCalendar", "defaultHolidayCountry", "targetFinishGreenPct", "targetFinishAmberPct"]) {
      expect(before).toHaveProperty(k);
    }
    expect(await outcome(resetSettings(uid, DEFAULT_USER_PREFERENCES))).toBe("accepted");
    const after = (await rawGet(path(uid)))!;
    for (const k of ["globalCalendar", "defaultHolidayCountry", "targetFinishGreenPct", "targetFinishAmberPct"]) {
      expect(after).not.toHaveProperty(k);
    }
    expect(after.defaultTrialCount).toBe(DEFAULT_USER_PREFERENCES.defaultTrialCount);
    expect(after.projectOrder).toEqual(["p-a"]);
    expect(after.theme).toBe("dark");
    expect(after.storeFullSimulationData).toBe(true);
    expect(after.suppressLocalStorageWarning).toBe(true);
  });

  it("6: v0.92.x's whole-document write of theme / storeFullSimulationData (shape 1) is still accepted", async () => {
    // Onto no document: an older tab's first write.
    const fresh = "uid-e2-6a";
    const written = { ...DEFAULT_USER_PREFERENCES, theme: "dark" as const, storeFullSimulationData: true };
    expect(await outcome(v092Write(fresh, written))).toBe("accepted");
    expect(await rawGet(path(fresh))).toEqual(sanitizeForFirestore(written));

    // Onto a document that holds projectOrder: accepted (no required key). A whole document drops projectOrder: the
    // rule allows it, as landing's R-a comment says; the sanitiser lists unnamed projects last by createdAt.
    const uid = "uid-e2-6b";
    await olderDocument(uid, { projectOrder: ["p-a", "p-b"] });
    const toggled = { ...OLDER, theme: "light" as const, storeFullSimulationData: false };
    expect(await outcome(v092Write(uid, toggled))).toBe("accepted");
    expect(await rawGet(path(uid))).toEqual(sanitizeForFirestore(toggled));
  });

  it("7: an unknown key is refused, by a merge, by the driver's merge and by a whole document; the stored one is unchanged", async () => {
    const uid = "uid-e2-7";
    const before = await olderDocument(uid, { projectOrder: ["p-a"] });
    const db = asUser(uid);
    expect(await outcome(setDoc(doc(db, SETTINGS_COL, uid), { notASetting: true }, { merge: true }))).toBe(
      "permission-denied",
    );
    expect(await outcome(mergeSettings(uid, { notASetting: 1 } as unknown as Partial<UserPreferences>))).toBe(
      "permission-denied",
    );
    expect(await outcome(v092Write(uid, { ...OLDER, notASetting: "x" } as unknown as UserPreferences))).toBe(
      "permission-denied",
    );
    expect(
      await outcome(setDoc(doc(db, SETTINGS_COL, uid), { projectOrder: arrayUnion("p-b"), extra: 1 }, { merge: true })),
    ).toBe("permission-denied");
    expect(await rawGet(path(uid))).toEqual(before);
    // Control: the same client's known-key write goes through, and nobody writes another person's settings.
    expect(await outcome(appendProjectOrder(uid, "p-b"))).toBe("accepted");
    expect(await outcome(setDoc(doc(db, SETTINGS_COL, "uid-e2-someone-else"), { projectOrder: ["p-z"] }))).toBe(
      "permission-denied",
    );
  });
});
