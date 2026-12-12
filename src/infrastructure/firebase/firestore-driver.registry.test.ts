// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * v0.93.0 (ACCT26 WP2): the driver's in-flight registry, the upload's create, the server-only list load and the
 * confirmed rows, against the rules-faithful Firestore fake (`src/ui/account/tests/fakes/firestore.ts`).
 *
 * Design: 1d §3.5 (the upload), §3.6 (the forward never awaited, ruling 26), §3.7 (the registry, rulings 1 and 28);
 * 1e §3.3b "Rows" (ruling 42) and §3.7 (`flush`, ruling 43); contract §7.1, §9.4 (K7). The T14 and T15 rows named
 * below are their DRIVER halves; the page halves belong to the integration package.
 *
 * Every case names its falsifier (E9). Each was run once; the results are in `wp2/REPORT.md`.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const H = vi.hoisted(() => ({ db: null as unknown }));

vi.mock("firebase/firestore", async () => (await import("@ui/account/tests/fakes/firestore")).fakeFirestore.module);
vi.mock("./firebase", () => ({
  get db() {
    return H.db;
  },
  getRevokeInvite: () => null,
  getResendInvite: () => null,
}));

import { fakeFirestore, flushTasks, projectPath, PROJECTS } from "@ui/account/tests/fakes/firestore";
import type { FakeInstance } from "@ui/account/tests/fakes/firestore";
import { FirestoreDriver } from "./firestore-driver";
import { createProject, createScenario } from "@app/api/project-service";
import { SCHEMA_VERSION } from "@domain/models/types";
import type { Project, SimulationRun } from "@domain/models/types";

const UID = "uid-alice";
const fake = fakeFirestore;

function project(name: string): Project {
  return { ...createProject(name, "2026-12-07"), owner: UID };
}

function run(): SimulationRun {
  return {
    id: "run-1", timestamp: "2026-12-01T00:00:00.000Z", trialCount: 10, seed: "s", engineVersion: "1.1.1",
    percentiles: { 50: 10 }, histogramBins: [], mean: 10, standardDeviation: 1, minSample: 8, maxSample: 12, samples: [10],
  };
}

/** A document as v0.77.2 left it (schema 24): a list load migrates it and starts a forward. */
function oldDoc(name: string): Record<string, unknown> {
  return {
    name, createdAt: "2026-10-01T09:00:00.000Z", schemaVersion: 24,
    scenarios: JSON.parse(JSON.stringify([createScenario("Baseline", "2026-11-02")])),
    owner: UID, members: { [UID]: "owner" }, updatedAt: "2026-10-18T03:21:02.840Z",
  };
}

/** The current document as a create of `p` stores it (for seeding confirmed rows). */
function storedDoc(p: Project): Record<string, unknown> {
  // eslint-disable-next-line sonarjs/no-unused-vars
  const { id: _id, ...rest } = p; // NOSONAR — intentional destructuring discard
  return JSON.parse(JSON.stringify({ ...rest, schemaVersion: SCHEMA_VERSION, owner: UID, members: { [UID]: "owner" } }));
}

/** Resolves to "timeout" if `p` has not settled within `ms` of real time. */
async function within<T>(p: Promise<T>, ms: number): Promise<T | "timeout"> {
  return Promise.race([p, new Promise<"timeout">((r) => setTimeout(() => r("timeout"), ms))]);
}

const kinds = (d: FirestoreDriver) => d.inFlightEntries().map((e) => `${e.kind}:${e.projectId}${e.failed ? ":failed" : ""}`);

let driver: FirestoreDriver;

beforeEach(() => {
  fake.reset();
  fake.ctl.uid = UID;
  H.db = fake.module.initializeFirestore({}, {});
  driver = new FirestoreDriver(UID);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the in-flight registry (1d §3.7)", () => {
  // Falsifier "drop creates from the registry" (T14 c): `create` calls `writeCreate` without `registry.track` →
  // no create entry, and the hold list is empty.
  it("a create is registered with the project as written, and held until it settles", async () => {
    const p = project("Offline create");
    fake.ctl.hang = (w) => w.path === projectPath(p.id);
    driver.create(p);
    await flushTasks();
    expect(kinds(driver)).toEqual([`create:${p.id}`]);
    expect(driver.unsettledForHold()).toEqual([{ projectId: p.id, project: p }]);
    expect(driver.unsettledForHold()[0]!.project).toBe(p);
  });

  // Falsifier "remove the registry" (T14 b): `track` returns the write without entering it → the settled case passes
  // but the hung save is not listed.
  it("a save is registered before setDoc and leaves when it settles", async () => {
    const settles = project("Settles");
    fake.seed(projectPath(settles.id), storedDoc(settles));
    await driver.saveImmediate({ ...settles, name: "Settled" });
    expect(kinds(driver)).toEqual([]);
    expect(fake.stored(projectPath(settles.id))?.name).toBe("Settled");

    const hangs = project("Hangs");
    fake.seed(projectPath(hangs.id), storedDoc(hangs));
    fake.ctl.hang = (w) => w.path === projectPath(hangs.id);
    driver.saveImmediate({ ...hangs, name: "Never acknowledged" });
    await flushTasks();
    expect(kinds(driver)).toEqual([`save:${hangs.id}`]);
  });

  // Falsifier "pending timers not counted": drop the `pendingSaves` loop in `unsettledForHold` → the debounced
  // edit is not offered for a hold.
  it("a debounce timer not yet fired counts as unsettled, with the project it holds", () => {
    vi.useFakeTimers();
    const p = project("Typing");
    driver.save({ ...p, name: "Typ" });
    driver.save({ ...p, name: "Typing fast" });
    expect(driver.unsettledForHold().map((h) => h.project.name)).toEqual(["Typing fast"]);
    expect(kinds(driver)).toEqual([]);
  });

  // Falsifier "a failed write leaves": in `onRejected`, delete the entry → `failed` is not listed.
  it("a failed write stays, marked failed, until a later save of the project settles", async () => {
    const p = project("Flaky");
    fake.seed(projectPath(p.id), storedDoc(p));
    fake.ctl.fail = true;
    await driver.saveImmediate({ ...p, name: "Lost?" });
    expect(kinds(driver)).toEqual([`save:${p.id}:failed`]);
    expect(driver.unsettledForHold().map((h) => h.project.name)).toEqual(["Lost?"]);
    const { unsettled } = await driver.flush(50);
    expect(unsettled.map((e) => [e.kind, e.failed])).toEqual([["save", true]]);

    fake.ctl.fail = false;
    await driver.saveImmediate({ ...p, name: "Sent" });
    expect(kinds(driver), "the later whole-project save carried the change").toEqual([]);
  });

  // Falsifier T14 g "keep only {kind, projectId} in the registry": the entry without `project` → the hold has no
  // project, and the newest edit is not the one held.
  it("unsettledForHold keeps the NEWEST project as written per id, never a forward", async () => {
    const p = project("Edited offline");
    fake.seed(projectPath(p.id), storedDoc(p));
    fake.ctl.hang = (w) => w.path === projectPath(p.id);
    const v1 = { ...p, name: "v1" };
    const v2 = { ...p, name: "v2" };
    driver.saveImmediate(v1);
    driver.saveImmediate(v2);
    fake.seed(projectPath("old"), oldDoc("Old"));
    fake.ctl.hang = true;
    await driver.loadAll();
    await flushTasks();
    expect(kinds(driver)).toEqual([`save:${p.id}`, `save:${p.id}`, "forward:old"]);
    const held = driver.unsettledForHold();
    expect(held.map((h) => h.projectId)).toEqual([p.id]);
    expect(held[0]!.project).toBe(v2);
  });

  // Falsifier "flush awaits forwards too" (ruling 43): `flush` waits on every entry → with only a forward hung, it
  // does not resolve until the timeout.
  it("flush fires the timers, awaits save and create only, and returns the unsettled within the bound", async () => {
    fake.seed(projectPath("old"), oldDoc("Old"));
    fake.ctl.hang = (w) => w.path === projectPath("old");
    await driver.loadAll();
    expect(kinds(driver)).toEqual(["forward:old"]);
    const quick = await within(driver.flush(), 200);
    expect(quick, "a hung forward alone does not hold the flush").toEqual({ unsettled: [] });

    vi.useFakeTimers();
    const p = project("Never");
    const created = project("Never created");
    fake.seed(projectPath(p.id), storedDoc(p));
    fake.ctl.hang = true;
    driver.save({ ...p, name: "debounced" });
    driver.create(created);
    let result: { unsettled: { kind: string; projectId: string }[] } | null = null;
    driver.flush().then((r) => { result = r; });
    await vi.advanceTimersByTimeAsync(4_990);
    expect(result, "still waiting at 4.99 s").toBeNull();
    await vi.advanceTimersByTimeAsync(20);
    expect(result!.unsettled.map((e) => `${e.kind}:${e.projectId}`).sort()).toEqual([`create:${created.id}`, `save:${p.id}`].sort());
  });

  // Falsifier: `dropRegistry` without `cancelPendingSaves` → the timer fires a save after the session ended.
  it("dropRegistry forgets every entry, cancels timers unsent, and starts no more forwards", async () => {
    vi.useFakeTimers();
    const p = project("Dropped");
    fake.seed(projectPath(p.id), storedDoc(p));
    fake.ctl.hang = true;
    driver.saveImmediate(p);
    driver.save({ ...p, name: "Waiting" });
    driver.dropRegistry();
    expect(kinds(driver)).toEqual([]);
    expect(driver.unsettledForHold()).toEqual([]);
    const before = fake.writes.length;
    await vi.advanceTimersByTimeAsync(500);
    expect(fake.writes.length, "the debounced save was never sent").toBe(before);
    fake.seed(projectPath("old"), oldDoc("Old"));
    const loading = driver.loadAll();
    await vi.advanceTimersByTimeAsync(10);
    await loading;
    expect(kinds(driver), "no forward after the session ended").toEqual([]);
  });
});

describe("the upload's create (1d §3.5)", () => {
  // Falsifier "register createForUpload" (T14 d): wrap its setDoc in `registry.track("create", …)` → it is listed,
  // and a sign-out would hold it (a second account item).
  it("never enters the registry, even when its write never settles", async () => {
    const p = project("Moving");
    fake.ctl.hang = true;
    driver.createForUpload(p, { accountId: "acct-1", createdAt: p.createdAt, name: p.name });
    await flushTasks();
    expect(fake.writes.map((w) => w.path)).toEqual([projectPath("acct-1")]);
    expect(kinds(driver)).toEqual([]);
    expect(driver.unsettledForHold()).toEqual([]);
    expect((await driver.flush(20)).unsettled).toEqual([]);
  });

  // Falsifier "the upload's create with a fresh createdAt" (T4 h1): write `new Date().toISOString()` → createdAt
  // differs. Also: skip `stripForUpload` → `_owner` reaches the rules and the create is refused.
  it("writes owner, members, the item's own createdAt and name, migrated and K5-stripped, under the minted id", async () => {
    const base = project("Local name");
    const item = {
      ...base,
      schemaVersion: 26,
      owner: "uid-someone-else",
      _owner: "uid-someone-else",
      _members: { "uid-someone-else": "owner" },
      scenarios: base.scenarios.map((s) => ({ ...s, simulationResults: run() })),
    } as Project;
    await driver.createForUpload(item, { accountId: "acct-2", createdAt: "2025-03-04T05:06:07.000Z", name: "Item name" });
    const stored = fake.stored(projectPath("acct-2"))!;
    expect(stored.owner).toBe(UID);
    expect(stored.members).toEqual({ [UID]: "owner" });
    expect(stored.createdAt).toBe("2025-03-04T05:06:07.000Z");
    expect(stored.name).toBe("Item name");
    expect(stored.schemaVersion).toBe(SCHEMA_VERSION);
    expect(Object.keys(stored)).not.toEqual(expect.arrayContaining(["_owner"]));
    expect(Object.keys(stored)).not.toEqual(expect.arrayContaining(["_members"]));
    expect(Object.keys(stored)).not.toContain("id");
    expect((stored.scenarios as Record<string, unknown>[]).every((s) => !("simulationResults" in s))).toBe(true);
  });

  // Falsifier: drop the version check in `migrateForUpload` → a future-version item is written.
  it("refuses an item this build cannot read, and writes nothing", async () => {
    const future = { ...project("Future"), schemaVersion: SCHEMA_VERSION + 1 };
    await expect(driver.createForUpload(future, { accountId: "acct-3", createdAt: future.createdAt, name: future.name })).rejects.toThrow();
    expect(fake.writes).toEqual([]);
  });

  // Falsifier: map `permission-denied` to "other-error" → the minted-id read of a missing document reads as an
  // error and the upload would never create (I7's retry stuck at pending).
  it("docExistsOnServer: found, absent (refused or missing), other-error", async () => {
    const p = project("There");
    fake.seed(projectPath("acct-found"), storedDoc(p));
    expect(await driver.docExistsOnServer("acct-found")).toBe("found");
    expect(await driver.docExistsOnServer("acct-missing")).toBe("absent");
    fake.ctl.allowMissingGets = true;
    expect(await driver.docExistsOnServer("acct-missing")).toBe("absent");
    fake.ctl.offline = true;
    expect(await driver.docExistsOnServer("acct-found")).toBe("other-error");
  });
});

describe("list loads and rows (K7; ruling 26; ruling 42)", () => {
  // Falsifier "await the forward inside processProjectDoc" (T15 f): the load never resolves while the forward hangs.
  it("T15 f (driver): a list read that resolves with a migrated document whose forward never settles still returns", async () => {
    fake.seed(projectPath("old"), oldDoc("Old"));
    fake.ctl.hang = (w) => w.path === projectPath("old");
    const result = await within(driver.loadAll(), 500);
    expect(result, "loadAll answered from its read alone").not.toBe("timeout");
    if (result === "timeout") return;
    expect(result.projects.map((p) => [p.name, p.schemaVersion])).toEqual([["Old", SCHEMA_VERSION]]);
    expect(kinds(driver)).toEqual(["forward:old"]);
  });

  // Falsifier: `startForward` ignores `isCurrent` → a forward starts for a load that no longer belongs to the session.
  it("a forward starts only while the load is current", async () => {
    fake.seed(projectPath("old"), oldDoc("Old"));
    await driver.loadAll({ isCurrent: () => false });
    await flushTasks();
    expect(fake.writes).toEqual([]);
    await driver.loadAll({ isCurrent: () => true });
    await flushTasks();
    expect(fake.writes.map((w) => w.path)).toEqual([projectPath("old")]);
  });

  // Falsifier: `loadAll` reads with `getDocs` (cache) — in the fake the two agree, so this case pins the call: the
  // fake's read log records "getDocsFromServer" only when the server read is used; and offline it rejects.
  it("reads the list from the server: offline it rejects, never an empty list", async () => {
    fake.seed(projectPath("p"), storedDoc(project("P")));
    await driver.loadAll();
    expect(fake.reads.map((r) => r.kind)).toEqual(["getDocsFromServer"]);
    fake.ctl.offline = true;
    await expect(driver.loadAll()).rejects.toMatchObject({ code: "unavailable" });
  });

  // Falsifier: set `confirmed` to true for every row → the pending create reads as confirmed.
  it("marks each row confirmed or not: this client's own unsettled create is not confirmed", async () => {
    const seeded = project("On the server");
    fake.seed(projectPath(seeded.id), storedDoc(seeded));
    const fresh = project("Just created");
    fake.ctl.hang = (w) => w.path === projectPath(fresh.id);
    driver.create(fresh);
    const { projects, confirmed } = await driver.loadAll();
    expect(projects.map((p) => p.id).sort()).toEqual([seeded.id, fresh.id].sort());
    expect(confirmed.get(seeded.id)).toBe(true);
    expect(confirmed.get(fresh.id)).toBe(false);
  });

  // Falsifier: remove the `hasPendingWrites` drop in `subscribeToProject` (7e7de54 `:626`) → the pending raise is
  // delivered and the row list holds an unconfirmed row.
  it("the listener drops snapshots with pending writes and passes each confirmed row up", async () => {
    const p = project("Listened");
    fake.seed(projectPath(p.id), storedDoc(p));
    const rows: { name: string; confirmed: boolean; owner: string }[] = [];
    driver.subscribeToProject(p.id, (_project, row) => {
      rows.push({ name: row.project.name, confirmed: row.confirmed, owner: row.project._owner });
    });
    await flushTasks();
    await driver.saveImmediate({ ...p, name: "Own edit" });
    await flushTasks();
    fake.serverWrite(projectPath(p.id), { ...storedDoc(p), name: "Their edit" });
    await flushTasks();
    expect(rows).toEqual([
      { name: "Listened", confirmed: true, owner: UID },
      { name: "Their edit", confirmed: true, owner: UID },
    ]);
  });
});

describe("the fake is the driver's instance", () => {
  it("control: every driver call above went to the current instance", async () => {
    await driver.loadAll();
    expect(fake.reads.every((r) => r.instance === (H.db as FakeInstance).n)).toBe(true);
    expect(PROJECTS).toBe("spertscheduler_projects");
  });
});
