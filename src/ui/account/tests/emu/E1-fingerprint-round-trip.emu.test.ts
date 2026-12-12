// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * E1 (Step 1d §7.2; BUILD-PLAN §1.3, §1.6): the content form and the fingerprint across a REAL round trip on the
 * Firestore emulator, under this repository's rules mirror. Projects are made by the app's own create code
 * (`createProject` + `createActivity`, and the sample's `buildSampleProject`), simulated by the app's own service, written
 * by the real driver (`create`, then the debounced `save` of an edit) and read back by `loadAll`
 * (`getDocsFromServer`). The browser side is the same project stored by `LocalStorageRepository.save` and read as the
 * phase reads a browser key (`readStoredProject`).
 *
 * Falsifiers (each run once; recorded in the WP7 report):
 * - E1-F1 (a): the debounced save never writes (`save`'s timer callback skips `doSave`) → a goes red (the row keeps the
 *   created content; the forms differ).
 * - E1-F2 (b): `contentForm` drops `scenarios` (the estimates) → b goes red (one changed estimate no longer changes the
 *   form or the fingerprint).
 * - E1-F3 (c): `createForUpload` writes a new `createdAt` (`new Date().toISOString()`) instead of the item's → c goes red
 *   (no owned counterpart by `createdAt` and `name`; rung (c) fails).
 */

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Project } from "@domain/models/types";
import { buildSampleProject } from "@app/api/sample-project-service";
import { updateActivity } from "@app/api/project-service";
import { FirestoreDriver, type LoadAllResult } from "@infrastructure/firebase/firestore-driver";
import { LocalStorageRepository } from "@infrastructure/persistence/local-storage-repository";
import {
  contentForm,
  fingerprint,
  ownedCounterpart,
  readStoredProject,
  recognised,
  rowRelation,
  type AccountRow,
} from "../../core/content-form";
import { projectKey } from "../../core/keys";
import { asRow, makeProject, withResults } from "../support";
import {
  EMULATOR_PORT,
  MemStorage,
  asUser,
  clearEmulator,
  endClients,
  setEmulatorProject,
  useMirrorRules,
} from "./emu";

vi.mock("@infrastructure/firebase/firebase", async () => (await import("./emu")).firebaseModule);

setEmulatorProject("e1");

const U = "uid-e1-alice";
const storage = new MemStorage();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The rows as the phase receives them: `_owner` as `owner`, confirmed per the load's own `hasPendingWrites`. */
function rowsOf(result: LoadAllResult): AccountRow[] {
  return result.projects.map((p) => ({
    id: p.id,
    owner: p._owner ?? null,
    confirmed: result.confirmed.get(p.id) === true,
    project: p,
  }));
}

/** The project stored in this browser by the repository's own save, read back as the phase reads a browser key. */
function browserEntry(project: Project): Project {
  new LocalStorageRepository("local").save(project);
  const entry = readStoredProject(storage.getItem(projectKey("local", project.id)));
  if (!entry) throw new Error("the browser key did not read back");
  return entry;
}

/** One activity's three estimates changed by the app's own `updateActivity`. */
function withEstimates(project: Project, index: number, min: number, mostLikely: number, max: number): Project {
  const s = project.scenarios[0]!;
  const a = s.activities[index]!;
  return { ...project, scenarios: [updateActivity(s, a.id, { min, mostLikely, max }), ...project.scenarios.slice(1)] };
}

/** Waits until the driver holds no unsent or unsettled change (the debounce fired and the write was acknowledged). */
async function settled(driver: FirestoreDriver): Promise<void> {
  for (let i = 0; i < 400; i++) {
    if (driver.unsettledForHold().length === 0) return;
    await wait(25);
  }
  throw new Error("the driver's writes did not settle");
}

describe.skipIf(!EMULATOR_PORT)("E1: the fingerprint across a real round trip (Firestore emulator)", () => {
  const saveErrors: unknown[] = [];
  let driver: FirestoreDriver;

  beforeAll(async () => {
    Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true, writable: true });
    await useMirrorRules();
    await clearEmulator();
    asUser(U);
    driver = new FirestoreDriver(U);
    driver.onSaveError((e) => saveErrors.push(e));
  });

  afterAll(async () => {
    driver?.dispose();
    await endClients();
  });

  // The item and its edit, made once and shared by a and b.
  let harbor: Project;
  let sample: Project;
  let rows: AccountRow[];

  it("a: create, then a debounced save of an edit; the row read back by loadAll has the browser copy's form and fingerprint", async () => {
    const created = withResults(withEstimates(makeProject("Harbor", 3), 0, 2, 4, 9));
    await driver.create(created);
    const sampleCreated = await buildSampleProject("Sample: Cloud ERP Solution", "2026-03-02");
    await driver.create(sampleCreated);

    // The edit: one estimate each, saved through the driver's debounce (200 ms), results attached as the store holds them.
    harbor = withResults(withEstimates(created, 1, 3, 5, 12));
    sample = withResults(withEstimates(sampleCreated, 4, 6, 8, 15), 50);
    driver.save(harbor);
    driver.save(sample);
    expect(driver.unsettledForHold().map((c) => c.projectId).sort()).toEqual([harbor.id, sample.id].sort());
    await settled(driver);
    expect(saveErrors).toEqual([]);

    const result = await driver.loadAll();
    expect(result.errors).toEqual([]);
    rows = rowsOf(result);
    expect(rows.map((r) => r.id).sort()).toEqual([harbor.id, sample.id].sort());

    for (const item of [harbor, sample]) {
      const row = rows.find((r) => r.id === item.id)!;
      expect(row.confirmed).toBe(true);
      expect(row.owner).toBe(U);
      // The save landed: the row holds the edited estimate.
      const edited = item === harbor ? row.project.scenarios[0]!.activities[1]! : row.project.scenarios[0]!.activities[4]!;
      expect([edited.min, edited.mostLikely, edited.max]).toEqual(item === harbor ? [3, 5, 12] : [6, 8, 15]);
      // The server document carries no results, the browser copy does: the form drops both.
      expect(row.project.scenarios.every((s) => s.simulationResults === undefined)).toBe(true);
      const entry = browserEntry(item);
      expect(entry.scenarios.every((s) => s.simulationResults !== undefined)).toBe(true);

      expect(contentForm(row.project, { stripId: false })).toBe(contentForm(entry, { stripId: false }));
      expect(await fingerprint(row.project)).toBe(await fingerprint(entry));
      expect(recognised(entry, rows, U)).toBe(true);
      expect(rowRelation(entry, rows, U)).toBe("recognised");
      // The jsdom suites' row model (`asRow`) gives the emulator's form: the T12 fixtures stand for the real path.
      expect(contentForm(asRow(item, U).project, { stripId: false })).toBe(contentForm(row.project, { stripId: false }));
    }
  });

  it("b: must-fail — one changed estimate makes the browser copy's form and fingerprint unequal to the row's", async () => {
    expect(rows).toBeDefined();
    for (const item of [harbor, sample]) {
      const row = rows.find((r) => r.id === item.id)!;
      const a = item.scenarios[0]!.activities[2]!;
      const changed = browserEntry(withEstimates(item, 2, a.min, a.mostLikely, a.max + 1));
      expect(contentForm(row.project, { stripId: false })).not.toBe(contentForm(changed, { stripId: false }));
      expect(await fingerprint(row.project)).not.toBe(await fingerprint(changed));
      expect(recognised(changed, rows, U)).toBe(false);
      // Still its owned counterpart (same id), only not equal.
      expect(rowRelation(changed, rows, U)).toBe("counterpart");
    }
  });

  it("c: a new-id upload (createForUpload, the item's createdAt and name) is recognised by rung (c) only, never rung (a)", async () => {
    // A browser item from an older build: schema 24, the Finish Target date on the project, results stored, made months
    // before this upload (so a create that stamped "now" could not match its `createdAt` by accident).
    const made = { ...withResults(withEstimates(makeProject("Lantern", 2), 0, 1, 2, 6)), createdAt: "2026-04-01T09:30:00.000Z" };
    const asV24 = { ...made, schemaVersion: 24, targetFinishDate: "2026-06-30" } as Project & { targetFinishDate: string };
    const raw = JSON.stringify(asV24);
    storage.setItem(projectKey("local", made.id), raw);
    const entry = readStoredProject(storage.getItem(projectKey("local", made.id)))!;
    expect(entry.scenarios[0]!.targetFinishDate).toBe("2026-06-30");

    const accountId = crypto.randomUUID();
    expect(await driver.docExistsOnServer(accountId)).toBe("absent");
    await driver.createForUpload(JSON.parse(raw) as Project, { accountId, createdAt: made.createdAt, name: made.name });
    expect(await driver.docExistsOnServer(accountId)).toBe("found");

    const all = rowsOf(await driver.loadAll());
    const row = all.find((r) => r.id === accountId)!;
    expect(row.confirmed).toBe(true);
    expect(row.owner).toBe(U);
    expect(row.project.createdAt).toBe(made.createdAt);
    expect(row.project.name).toBe(made.name);
    expect(row.project.scenarios[0]!.targetFinishDate).toBe("2026-06-30");

    // Rung (a) cannot hold: no row has the item's id, and the forms with id differ.
    expect(all.some((r) => r.id === entry.id)).toBe(false);
    expect(contentForm(row.project, { stripId: false })).not.toBe(contentForm(entry, { stripId: false }));
    expect(await fingerprint(row.project)).not.toBe(await fingerprint(entry));
    // Rung (c) holds: the owned counterpart by createdAt and name, equal with the id stripped.
    expect(ownedCounterpart(entry, all, U)?.id).toBe(accountId);
    expect(contentForm(row.project, { stripId: true })).toBe(contentForm(entry, { stripId: true }));
    expect(recognised(entry, all, U)).toBe(true);
    expect(rowRelation(entry, all, U)).toBe("recognised");

    // Must-fail under rung (c) too: one changed estimate is a counterpart, not recognised.
    const a = entry.scenarios[0]!.activities[1]!;
    const changed = withEstimates(entry, 1, a.min, a.mostLikely + 1, a.max);
    expect(recognised(changed, all, U)).toBe(false);
    expect(rowRelation(changed, all, U)).toBe("counterpart");
  });
});
