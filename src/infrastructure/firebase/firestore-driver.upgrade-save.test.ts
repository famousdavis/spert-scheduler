// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { describe, it, expect, vi, beforeEach, afterEach, type MockInstance } from "vitest";

/**
 * WI-128 (owner ruling, 2026-10-18): the save a load makes to upgrade a project is logged if refused, and never
 * reported as a cloud sync error. That ruling stands (N6 pins it). It carries no change of the user's, and as loadAll makes it — naming `_owner` and
 * `_members` — cloud storage refuses it for every document as 0.77.2's driver leaves one, so each refusal reported
 * after the first load (an invitation's re-fetch, for one) showed "Cloud sync error — changes may not have saved"
 * when nothing was lost. Every other save is reported as before.
 *
 * v0.91.4 (WI-128 option A, Orch-CW's rulings R1–R3, 2026-12-04): loadAll's upgrade save is now made before the two
 * aliases are attached, so it names neither and is let through, and each old project is stored at the current schema
 * the first time an owner or an editor lists it. Neither upgrade save (loadAll's or load's) is tried for any other
 * role: the rules' update statement would refuse it. Four tests that pinned the refusal were rewritten to the new
 * behaviour: the first loadAll test, load's viewer test, the change's save, and the second loadAll.
 *
 * The fake Firestore applies the canonical rules' update rule for a project document: the caller must be an owner or
 * an editor of it, and every key the save AFFECTS — a field it names whose value differs from the stored one, or is
 * absent there — must be on the Scheduler's field list. Each document is stored as 0.77.2's driver left one: schema
 * 24, the project's date (or none) on the project, its owner and members, and no `_owner` or `_members`.
 */

/** The Scheduler's field list in the canonical rules (`spertSchedulerProjectFields`). */
const FIELD_LIST = [
  "name", "owner", "members",
  "schemaVersion", "createdAt", "updatedAt",
  "scenarios", "globalCalendarOverride", "convertedWorkDays",
  "forcedWorkDays", "targetFinishDate", "showTargetOnGantt",
  "showActivityIds", "ganttAppearance", "archived", "tileColor",
];

const cloud = vi.hoisted(() => ({
  docs: new Map<string, Record<string, unknown>>(),
  /** Who is signed in: the rules read the caller's role from the stored document. */
  caller: "",
  /** Each save's document id, in the order tried; and those the rules let through. */
  tried: [] as string[],
  stored: [] as string[],
  /** Each save's top-level data keys and mergeFields, in the order tried. */
  writes: [] as { id: string; dataKeys: string[]; mergeFields: string[] }[],
  /** Documents whose next save fails as a network error would, whatever the rules say. */
  failing: new Set<string>(),
  clone: <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T,
}));

vi.mock("@infrastructure/firebase/firebase", () => ({
  db: { fake: true },
  auth: null,
  isFirebaseAvailable: true,
  getSendInvitationEmail: () => null,
  getClaimPendingInvitations: () => null,
  getRevokeInvite: () => null,
  getResendInvite: () => null,
}));

/** Equal as Firestore compares values: maps by key, whatever their order. */
function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => sameValue((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

vi.mock("firebase/firestore", () => ({
  doc: (_db: unknown, _collection: string, id: string) => ({ id }),
  collection: () => ({}),
  query: () => ({}),
  where: () => ({}),
  // v0.93.0 (K7): loadAll reads the list from the server; every row here is confirmed.
  getDocsFromServer: async () => ({
    docs: [...cloud.docs].map(([id, data]) => ({
      id,
      data: () => cloud.clone(data),
      metadata: { hasPendingWrites: false, fromCache: false },
    })),
  }),
  getDoc: async (ref: { id: string }) => ({
    id: ref.id,
    exists: () => cloud.docs.has(ref.id),
    data: () => cloud.clone(cloud.docs.get(ref.id)),
  }),
  // An update of an existing document: mergeFields replaces only the fields it names, and the rules decide.
  setDoc: async (ref: { id: string }, data: Record<string, unknown>, options?: { mergeFields?: string[] }) => {
    cloud.tried.push(ref.id);
    cloud.writes.push({ id: ref.id, dataKeys: Object.keys(data), mergeFields: [...(options?.mergeFields ?? [])] });
    if (cloud.failing.has(ref.id)) {
      throw Object.assign(new Error("Failed to get document because the client is offline."), { code: "unavailable" });
    }
    const before = cloud.docs.get(ref.id) ?? {};
    const after: Record<string, unknown> = { ...before };
    for (const field of options?.mergeFields ?? Object.keys(data)) after[field] = cloud.clone(data[field]);
    const affected = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
      (key) => !sameValue(before[key], after[key]),
    );
    const role = (before.members as Record<string, string> | undefined)?.[cloud.caller];
    const allowed =
      (role === "owner" || role === "editor") &&
      (role === "owner" || !affected.some((key) => key === "owner" || key === "members")) &&
      affected.every((key) => FIELD_LIST.includes(key));
    if (!allowed) {
      throw Object.assign(new Error("Missing or insufficient permissions."), { code: "permission-denied" });
    }
    cloud.docs.set(ref.id, after);
    cloud.stored.push(ref.id);
  },
  onSnapshot: () => () => {},
  deleteDoc: vi.fn(),
  deleteField: vi.fn(),
  runTransaction: vi.fn(),
  serverTimestamp: vi.fn(),
  updateDoc: vi.fn(),
}));

import { FirestoreDriver } from "./firestore-driver";
import { createScenario } from "@app/api/project-service";
import { SCHEMA_VERSION } from "@domain/models/types";
import type { Project } from "@domain/models/types";

const OWNER = "uid-wi128-owner";
const VIEWER = "uid-wi128-viewer";
const EDITOR = "uid-wi128-editor";
const DEC = "2026-12-18";
/** A scenario with no date: the key is absent. */
const ABSENT = "(no key)";

/** A document as 0.77.2's driver left it, shared with an editor and a viewer. */
function storedBy0772(name: string, date: string | null | undefined): Record<string, unknown> {
  const stored: Record<string, unknown> = {
    name,
    createdAt: "2026-10-01T09:00:00.000Z",
    schemaVersion: 24,
    scenarios: cloud.clone([createScenario("Baseline", "2026-11-02"), createScenario("Status", "2026-11-09")]),
    showTargetOnGantt: typeof date === "string",
    owner: OWNER,
    members: { [OWNER]: "owner", [EDITOR]: "editor", [VIEWER]: "viewer" },
    updatedAt: "2026-10-18T03:21:02.840Z",
  };
  if (date !== undefined) stored.targetFinishDate = date;
  return stored;
}

const versionOf = (id: string) => cloud.docs.get(id)?.schemaVersion;

/** Each scenario's date, or ABSENT where it holds none. */
function datesOf(project: { scenarios: readonly object[] }): unknown[] {
  return project.scenarios.map((s) => {
    const date = (s as Record<string, unknown>).targetFinishDate;
    return date === undefined ? ABSENT : date;
  });
}

/**
 * v0.93.0 (ruling 26): a load STARTS its upgrade save and returns without awaiting it. Every case below that reads
 * what the upgrade save did waits for it to settle first: one task lets the fake's write, and the driver's own
 * logging of a refusal, run.
 */
const afterUpgradeSaves = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

/** A driver signed in as `uid`, with every save error it reports collected. */
function driverFor(uid: string): { driver: FirestoreDriver; reported: unknown[] } {
  cloud.caller = uid;
  const driver = new FirestoreDriver(uid);
  const reported: unknown[] = [];
  driver.onSaveError((e) => reported.push(e));
  return { driver, reported };
}

/** A loaded project as the app holds it: `_owner` and `_members` taken off, the owner kept (as useCloudSync does). */
function asTheAppHoldsIt({ _owner, _members, ...project }: Project & { _owner: string; _members: unknown }): Project {
  return { ...project, owner: _owner };
}

let logged: MockInstance<typeof console.error>;

beforeEach(() => {
  cloud.docs.clear();
  cloud.caller = "";
  cloud.tried.length = 0;
  cloud.stored.length = 0;
  cloud.writes.length = 0;
  cloud.failing.clear();
  logged = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the save a load makes to upgrade a project (WI-128)", () => {
  it("loadAll: each project's upgrade save is let through and stores it at the current schema; nothing is logged or reported", async () => {
    cloud.docs.set("p-alder", storedBy0772("Alder", DEC));
    cloud.docs.set("p-birch", storedBy0772("Birch", null));
    cloud.docs.set("p-cedar", storedBy0772("Cedar", undefined));
    const { driver, reported } = driverFor(OWNER);
    const { projects, errors } = await driver.loadAll();
    await afterUpgradeSaves();
    expect(cloud.tried, "an upgrade save tried for each project").toEqual(["p-alder", "p-birch", "p-cedar"]);
    expect(cloud.stored, "each let through").toEqual(["p-alder", "p-birch", "p-cedar"]);
    expect(logged.mock.calls.filter(([what]) => what === "Firestore write error:"), "nothing logged").toHaveLength(0);
    expect(reported, "nothing reported").toEqual([]);
    expect([versionOf("p-alder"), versionOf("p-birch"), versionOf("p-cedar")]).toEqual([
      SCHEMA_VERSION, SCHEMA_VERSION, SCHEMA_VERSION,
    ]);
    expect(datesOf(cloud.docs.get("p-alder") as { scenarios: object[] }), "each stored scenario keeps the date").toEqual([DEC, DEC]);
    expect(errors).toEqual([]);
    expect(projects.map((p) => [p.name, datesOf(p)])).toEqual([
      ["Alder", [DEC, DEC]],
      ["Birch", [ABSENT, ABSENT]],
      ["Cedar", [ABSENT, ABSENT]],
    ]);
  });

  it("load: a viewer makes no upgrade save; the document stays at 24 and the project it returns is upgraded", async () => {
    cloud.docs.set("p-alder", storedBy0772("Alder", DEC));
    const { driver, reported } = driverFor(VIEWER);
    const project = await driver.load("p-alder");
    await afterUpgradeSaves();
    expect(cloud.tried, "no upgrade save tried").toEqual([]);
    expect(cloud.stored).toEqual([]);
    expect(reported).toEqual([]);
    expect(versionOf("p-alder")).toBe(24);
    expect(project && datesOf(project)).toEqual([DEC, DEC]);
  });

  it("load: its upgrade save names neither internal field, so an owner's is stored at the current schema", async () => {
    cloud.docs.set("p-alder", storedBy0772("Alder", DEC));
    const { driver, reported } = driverFor(OWNER);
    const project = await driver.load("p-alder");
    await afterUpgradeSaves();
    expect(cloud.stored, "let through").toEqual(["p-alder"]);
    expect(versionOf("p-alder")).toBe(SCHEMA_VERSION);
    expect(datesOf(cloud.docs.get("p-alder") as { scenarios: object[] })).toEqual([DEC, DEC]);
    expect(reported).toEqual([]);
    expect(project && datesOf(project)).toEqual([DEC, DEC]);
  });

  it("loadAll: a document that already holds `_owner` and `_members` with the same values is stored at the current schema as it loads", async () => {
    const stored = storedBy0772("Alder", DEC);
    cloud.docs.set("p-alder", { ...stored, _owner: stored.owner, _members: cloud.clone(stored.members) });
    const { driver, reported } = driverFor(OWNER);
    await driver.loadAll();
    await afterUpgradeSaves();
    expect(cloud.stored, "let through").toEqual(["p-alder"]);
    expect(versionOf("p-alder")).toBe(SCHEMA_VERSION);
    expect(datesOf(cloud.docs.get("p-alder") as { scenarios: object[] })).toEqual([DEC, DEC]);
    expect(reported).toEqual([]);
  });

  it("control: a change's refused save is reported, immediate or debounced", async () => {
    // Stamped with this build's version, so its load makes no upgrade save.
    cloud.docs.set("p-alder", { ...storedBy0772("Alder", DEC), schemaVersion: SCHEMA_VERSION });
    const { driver, reported } = driverFor(VIEWER);
    const { projects } = await driver.loadAll();
    await afterUpgradeSaves();
    const project = asTheAppHoldsIt(projects[0]!);
    await driver.saveImmediate({ ...project, name: "Alder, renamed" });
    expect(reported, "the immediate save's refusal").toHaveLength(1);
    vi.useFakeTimers();
    driver.save({ ...project, name: "Alder, renamed again" });
    await vi.advanceTimersByTimeAsync(250);
    expect(reported, "and the debounced save's").toHaveLength(2);
    expect(cloud.stored).toEqual([]);
  });

  it("a change's save is let through, and stores the project at the current schema with each scenario's date", async () => {
    cloud.docs.set("p-alder", storedBy0772("Alder", DEC));
    const { driver, reported } = driverFor(OWNER);
    const { projects } = await driver.loadAll();
    await afterUpgradeSaves();
    const project = asTheAppHoldsIt(projects[0]!);
    await driver.saveImmediate({ ...project, name: "Alder, renamed" });
    expect(versionOf("p-alder")).toBe(SCHEMA_VERSION);
    expect(cloud.stored, "the load's upgrade save, then the change's").toEqual(["p-alder", "p-alder"]);
    expect(datesOf(cloud.docs.get("p-alder") as { scenarios: object[] })).toEqual([DEC, DEC]);
    expect(cloud.docs.get("p-alder")?.name).toBe("Alder, renamed");
    expect(reported).toEqual([]);
  });

  it("a second loadAll on the same driver, as at an invitation's re-fetch: the first stores each upgrade, so the second tries none", async () => {
    cloud.docs.set("p-alder", storedBy0772("Alder", DEC));
    cloud.docs.set("p-birch", storedBy0772("Birch", null));
    cloud.docs.set("p-cedar", storedBy0772("Cedar", undefined));
    const { driver, reported } = driverFor(OWNER);
    await driver.loadAll();
    await afterUpgradeSaves();
    expect(reported, "the first load reports none").toEqual([]);
    await driver.loadAll();
    await afterUpgradeSaves();
    expect(cloud.tried, "each upgrade save tried once, at the first load").toEqual(["p-alder", "p-birch", "p-cedar"]);
    expect(cloud.stored, "each let through").toEqual(["p-alder", "p-birch", "p-cedar"]);
    expect(reported, "the second load reports none either").toEqual([]);
    expect([versionOf("p-alder"), versionOf("p-birch"), versionOf("p-cedar")]).toEqual([
      SCHEMA_VERSION, SCHEMA_VERSION, SCHEMA_VERSION,
    ]);
  });

  // ---- v0.91.4, WI-128 option A ----

  it("N1 loadAll: the upgrade write names neither `_owner` nor `_members`, for an owner or an editor", async () => {
    for (const uid of [OWNER, EDITOR]) {
      cloud.docs.clear();
      cloud.writes.length = 0;
      cloud.docs.set("p-alder", storedBy0772("Alder", DEC));
      await driverFor(uid).driver.loadAll();
      await afterUpgradeSaves();
      expect(cloud.writes, `one upgrade write (${uid})`).toHaveLength(1);
      const [write] = cloud.writes;
      expect(write!.dataKeys, `its data (${uid})`).not.toEqual(expect.arrayContaining(["_owner"]));
      expect(write!.dataKeys, `its data (${uid})`).not.toEqual(expect.arrayContaining(["_members"]));
      expect(write!.mergeFields.filter((k) => !FIELD_LIST.includes(k)), `its fields off the list (${uid})`).toEqual([]);
    }
  });

  it("N2 loadAll: an editor's upgrade save is let through, leaving the owner and the members as they were", async () => {
    cloud.docs.set("p-alder", storedBy0772("Alder", DEC));
    const { driver, reported } = driverFor(EDITOR);
    await driver.loadAll();
    await afterUpgradeSaves();
    expect(cloud.stored).toEqual(["p-alder"]);
    expect(versionOf("p-alder")).toBe(SCHEMA_VERSION);
    expect(cloud.docs.get("p-alder")?.owner).toBe(OWNER);
    expect(cloud.docs.get("p-alder")?.members).toEqual({ [OWNER]: "owner", [EDITOR]: "editor", [VIEWER]: "viewer" });
    expect(reported).toEqual([]);
  });

  it("N3 loadAll: a viewer makes no upgrade save; the project still loads, upgraded, and the document stays at 24", async () => {
    cloud.docs.set("p-alder", storedBy0772("Alder", DEC));
    const { driver, reported } = driverFor(VIEWER);
    const { projects, errors } = await driver.loadAll();
    await afterUpgradeSaves();
    expect(cloud.tried, "no upgrade save tried").toEqual([]);
    expect(versionOf("p-alder")).toBe(24);
    expect(errors).toEqual([]);
    expect(projects.map((p) => [p.name, datesOf(p)])).toEqual([["Alder", [DEC, DEC]]]);
    expect(reported).toEqual([]);
  });

  it("N4 load: only an owner or an editor tries the upgrade save — not a viewer, an unknown role, or none", async () => {
    const outcome: Record<string, boolean> = {};
    for (const [who, uid] of [
      ["owner", OWNER], ["editor", EDITOR], ["viewer", VIEWER], ["unknown role", "uid-wi128-commenter"], ["no role", "uid-wi128-stranger"],
    ] as const) {
      cloud.docs.clear();
      cloud.tried.length = 0;
      const stored = storedBy0772("Alder", DEC);
      (stored.members as Record<string, string>)["uid-wi128-commenter"] = "commenter";
      cloud.docs.set("p-alder", stored);
      await driverFor(uid).driver.load("p-alder");
      await afterUpgradeSaves();
      outcome[who] = cloud.tried.length > 0;
    }
    expect(outcome).toEqual({ owner: true, editor: true, viewer: false, "unknown role": false, "no role": false });
  });

  it("N5 loadAll: an upgraded project still carries `_owner` and `_members` as the document holds them, which the app reads", async () => {
    cloud.docs.set("p-alder", storedBy0772("Alder", DEC));
    const { driver } = driverFor(EDITOR);
    const { projects } = await driver.loadAll();
    await afterUpgradeSaves();
    expect(projects).toHaveLength(1);
    expect(projects[0]!._owner).toBe(OWNER);
    expect(projects[0]!._members).toEqual({ [OWNER]: "owner", [EDITOR]: "editor", [VIEWER]: "viewer" });
    expect(asTheAppHoldsIt(projects[0]!).owner, "useCloudSync's `owner`").toBe(OWNER);
  });

  it("N6 an upgrade save that still fails is logged and reported to no one, at loadAll and at load; the project still loads", async () => {
    cloud.docs.set("p-alder", storedBy0772("Alder", DEC));
    cloud.failing.add("p-alder");
    const { driver, reported } = driverFor(OWNER);
    const { projects } = await driver.loadAll();
    await afterUpgradeSaves();
    const one = await driver.load("p-alder");
    await afterUpgradeSaves();
    expect(cloud.tried, "tried at both").toEqual(["p-alder", "p-alder"]);
    expect(cloud.stored).toEqual([]);
    expect(logged.mock.calls.filter(([what]) => what === "Firestore write error:"), "each failure logged").toHaveLength(2);
    expect(reported, "neither reported").toEqual([]);
    expect(projects.map((p) => p.name)).toEqual(["Alder"]);
    expect(one?.name).toBe("Alder");
  });
});
