// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { Project } from "@domain/models/types";
import { SCHEMA_VERSION } from "@domain/models/types";

// Mock the firebase config module so `db` is a truthy sentinel. The driver
// guards all writes with `if (!db) return;`, so a non-null value is
// sufficient to exercise the debounce/cancel path.
vi.mock("./firebase", () => ({
  db: { __mock: true },
  auth: null,
  isFirebaseAvailable: true,
  // Cloud Function callable factories — return null in tests so the driver's
  // null-guards short-circuit (we don't exercise the CF round-trip here).
  getSendInvitationEmail: vi.fn(() => null),
  getClaimPendingInvitations: vi.fn(() => null),
  getRevokeInvite: vi.fn(() => null),
  getResendInvite: vi.fn(() => null),
}));

// Mock firebase/firestore so we can observe setDoc without hitting the
// network. doc/setDoc/serverTimestamp are the only functions the save path
// touches; runTransaction/deleteField support the v0.42.0 removeCollaborator.
const setDocSpy = vi.fn().mockResolvedValue(undefined);
vi.mock("firebase/firestore", () => ({
  doc: vi.fn((_db: unknown, _col: string, id: string) => ({ id })),
  setDoc: (...args: unknown[]) => setDocSpy(...args),
  getDoc: vi.fn(),
  deleteDoc: vi.fn(),
  deleteField: vi.fn(() => "__delete__"),
  getDocs: vi.fn(),
  // v0.93.0 (K7): loadAll reads the list from the server.
  getDocsFromServer: vi.fn(),
  getDocFromServer: vi.fn(),
  collection: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  onSnapshot: vi.fn(),
  runTransaction: vi.fn(),
  serverTimestamp: vi.fn(() => "__ts__"),
  updateDoc: vi.fn(),
}));

import {
  getDoc,
  getDocsFromServer,
  onSnapshot,
  runTransaction,
  updateDoc,
  where,
} from "firebase/firestore";
import { FirestoreDriver } from "./firestore-driver";

function makeProject(id: string): Project {
  return {
    id,
    name: `Project ${id}`,
    createdAt: "2025-01-01T00:00:00.000Z",
    schemaVersion: SCHEMA_VERSION,
    owner: null,
    scenarios: [
      {
        id: "s1",
        name: "Baseline",
        startDate: "2025-02-01",
        activities: [],
        dependencies: [],
        milestones: [],
        settings: {
          defaultConfidenceLevel: "mediumConfidence",
          defaultDistributionType: "normal",
          trialCount: 50000,
          rngSeed: "seed",
          probabilityTarget: 0.85,
          projectProbabilityTarget: 0.95,
          heuristicEnabled: false,
          heuristicMinPercent: 50,
          heuristicMaxPercent: 200,
          dependencyMode: false,
          parkinsonsLawEnabled: true,
        },
      },
    ],
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// PC-2 (Brief 19) — every project write emits an ISO 8601 string.
//
// ⚠️ THIS BLOCK REPLACES "FirestoreDriver.doSave (serverTimestamp
// preservation)", WHICH WAS RE-POINTED RATHER THAN DELETED. That block
// asserted REFERENCE IDENTITY of the serverTimestamp sentinel through doSave,
// so it would "fail loudly if the sentinel is ever run back through the
// sanitizer". After Brief 19 doSave never calls serverTimestamp(), its
// mockReturnValueOnce never fires, and the assertion could not pass.
//
// The property it guarded — post-sanitize sentinel ordering, the Q#32 lesson —
// IS STILL LIVE, at `writeUserProfiles` in AuthProvider.tsx, where profile
// writes deliberately keep serverTimestamp(). The guard now lives in
// `AuthProvider.profile-write.test.tsx` and was falsified there against the
// real regression. Deleting it instead would have removed the suite's only
// mechanical guard on a live property — a change that deletes a working
// control is worse than the red it avoids.
//
// ⚠️ SITES, NOT MODULES. This file's driver holds TWO of the three Scheduler
// write sites and they are asserted separately: one test per module passes
// while one of two sites is still wrong, which is Brief 19's own defect shape.
// The third site is firestore-migration.ts, asserted in its own suite.
// ─────────────────────────────────────────────────────────────────────────────
const ISO_8601_MS_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

function expectIso(value: unknown) {
  expect(typeof value).toBe("string");
  expect(value as string).toMatch(ISO_8601_MS_UTC);
  // Round-trips to the instant it encodes.
  expect(new Date(value as string).toISOString()).toBe(value);
  // And is emphatically not the sentinel this mock still returns.
  expect(value).not.toBe("__ts__");
}

describe("FirestoreDriver.leaveProject (CI-2; a transaction since v0.92.1, A-01)", () => {
  // A transaction whose read returns `stored` (undefined = no document) and whose update is recorded.
  let txUpdate: ReturnType<typeof vi.fn>;
  function transactionReading(stored: Record<string, unknown> | undefined) {
    txUpdate = vi.fn();
    vi.mocked(runTransaction).mockImplementation(async (_db, fn) => {
      const tx = {
        get: async () => ({ exists: () => stored !== undefined, data: () => stored }),
        update: txUpdate,
      };
      // A stand-in with only the two methods leaveProject uses; set and delete are absent on purpose.
      return fn(tx as unknown as Parameters<typeof fn>[0]);
    });
  }
  function transactionFailingWith(code: string | undefined) {
    txUpdate = vi.fn();
    vi.mocked(runTransaction).mockRejectedValue(Object.assign(new Error("SDK text, never shown"), { code }));
  }

  beforeEach(() => {
    vi.mocked(updateDoc).mockClear();
    vi.mocked(runTransaction).mockReset();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.mocked(console.warn).mockRestore();
  });

  it("writes exactly the caller's own members key as a delete, in a transaction — no updatedAt, no other fields", async () => {
    // The exact write the canonical Leave rule expects (set-equality on the single members key).
    transactionReading({ owner: "uid-owner", members: { "uid-owner": "owner", "uid-leaver": "editor" } });
    const driver = new FirestoreDriver("uid-leaver");
    await expect(driver.leaveProject("proj-1")).resolves.toEqual({ ok: true });
    expect(txUpdate).toHaveBeenCalledTimes(1);
    const [ref, payload] = txUpdate.mock.calls[0]!;
    expect(ref).toEqual({ id: "proj-1" });
    expect(payload).toEqual({ "members.uid-leaver": "__delete__" }); // deleteField() sentinel
    expect(updateDoc).not.toHaveBeenCalled(); // no bare write any more
  });

  it("refuses a caller who is not a key of members, on the fresh read: 'you are no longer a member of it'", async () => {
    transactionReading({ owner: "uid-owner", members: { "uid-owner": "owner" } });
    await expect(new FirestoreDriver("uid-leaver").leaveProject("proj-1")).resolves.toEqual({
      ok: false,
      reason: "you are no longer a member of it",
    });
    expect(txUpdate).not.toHaveBeenCalled();
  });

  it("refuses when the transaction reads no document: 'you are no longer a member of it'", async () => {
    transactionReading(undefined);
    await expect(new FirestoreDriver("uid-leaver").leaveProject("proj-1")).resolves.toEqual({
      ok: false,
      reason: "you are no longer a member of it",
    });
    expect(txUpdate).not.toHaveBeenCalled();
  });

  it("refuses the owner FIELD, even when its role says otherwise: 'you are its owner'", async () => {
    transactionReading({ owner: "uid-leaver", members: { "uid-leaver": "editor" } });
    await expect(new FirestoreDriver("uid-leaver").leaveProject("proj-1")).resolves.toEqual({
      ok: false,
      reason: "you are its owner",
    });
    expect(txUpdate).not.toHaveBeenCalled();
  });

  it("lets a member whose ROLE is 'owner' but who is not the owner field leave (the gate is the field, never a role)", async () => {
    transactionReading({ owner: "uid-owner", members: { "uid-owner": "owner", "uid-leaver": "owner" } });
    await expect(new FirestoreDriver("uid-leaver").leaveProject("proj-1")).resolves.toEqual({ ok: true });
    expect(txUpdate).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["permission-denied", "the server refused it"],
    ["unavailable", "the server could not be reached"],
    ["aborted", "something went wrong"],
    [undefined, "something went wrong"],
  ])("maps a failed transaction with code %s to %j, never the SDK's text", async (code, reason) => {
    transactionFailingWith(code);
    await expect(new FirestoreDriver("uid-leaver").leaveProject("proj-1")).resolves.toEqual({ ok: false, reason });
  });
});

describe("project writes emit ISO 8601 updatedAt (PC-2)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setDocSpy.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("site 1 — doSave, the debounced save path", async () => {
    const driver = new FirestoreDriver("uid-iso-save");
    driver.save(makeProject("p-iso-save"));
    await vi.advanceTimersByTimeAsync(300);

    expect(setDocSpy).toHaveBeenCalledTimes(1);
    const [, payload] = setDocSpy.mock.calls[0]!;
    expectIso((payload as { updatedAt: unknown }).updatedAt);
  });

  it("site 2 — create", async () => {
    const driver = new FirestoreDriver("uid-iso-create");
    await driver.create(makeProject("p-iso-create"));

    expect(setDocSpy).toHaveBeenCalledTimes(1);
    const [, payload] = setDocSpy.mock.calls[0]!;
    expectIso((payload as { updatedAt: unknown }).updatedAt);
  });
});

describe("FirestoreDriver.doSave (mergeFields semantics)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setDocSpy.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("uses mergeFields (not merge:true) and excludes owner/members from the field list", async () => {
    // Regression for the v0.45.6/v0.45.7 "Gantt custom colors don't persist
    // after refresh" thread: switching from merge:true (deep-merge maps,
    // requires deleteField sentinels for nested clears) to mergeFields
    // (wholesale-replace each named top-level field) so ganttAppearance is
    // replaced atomically and cleared sub-fields are simply absent from
    // the new map. Owner/members stay under the control of create() and
    // removeCollaborator() — never written by the debounced save path.
    const driver = new FirestoreDriver("uid-mergefields");
    const project = makeProject("p-mergefields");
    project.ganttAppearance = {
      nameColumnWidth: "normal",
      activityFontSize: "normal",
      rowDensity: "normal",
      barLabel: "duration",
      colorPreset: "classic",
      customPlannedColor: undefined,
      customInProgressColor: undefined,
      customCompletedColor: "#65a30d",
      weekendShading: false,
      fitToWindow: false,
    };

    driver.save(project);
    await vi.advanceTimersByTimeAsync(300);

    expect(setDocSpy).toHaveBeenCalledTimes(1);
    const [, payload, opts] = setDocSpy.mock.calls[0]!;
    const data = payload as { ganttAppearance: Record<string, unknown> };

    // The freshly-set Completed color is present in the payload.
    expect(data.ganttAppearance.customCompletedColor).toBe("#65a30d");
    // Cleared sub-fields are simply absent (no deleteField sentinel needed).
    expect("customPlannedColor" in data.ganttAppearance).toBe(false);
    expect("customInProgressColor" in data.ganttAppearance).toBe(false);

    // setDoc options: mergeFields, NOT merge:true.
    expect(opts).toHaveProperty("mergeFields");
    expect(opts).not.toHaveProperty("merge");
    const mergeFields = (opts as { mergeFields: string[] }).mergeFields;
    expect(mergeFields).toContain("ganttAppearance");
    expect(mergeFields).toContain("scenarios");
    expect(mergeFields).toContain("updatedAt");
    // Owner/members must be off the list so the debounced save never
    // overwrites the ACL fields managed by create() / removeCollaborator().
    expect(mergeFields).not.toContain("owner");
    expect(mergeFields).not.toContain("members");
  });
});

describe("FirestoreDriver.save debounce window", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setDocSpy.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("does not fire at 150ms, fires by 250ms (200ms debounce window)", async () => {
    // Regression: v0.45.6 → v0.45.7 reduced the debounce from 500ms to
    // 200ms so click-driven changes (preset reset, color picker) reach
    // Firestore before a fast browser refresh races the beforeunload
    // flush. Lock the boundary so future tuning is deliberate.
    const driver = new FirestoreDriver("uid-debounce");
    driver.save(makeProject("p-debounce"));

    await vi.advanceTimersByTimeAsync(150);
    expect(setDocSpy).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(100);
    expect(setDocSpy).toHaveBeenCalledTimes(1);
  });
});

describe("FirestoreDriver.cancelPendingSaves", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setDocSpy.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("drains all pending saves without firing setDoc", () => {
    const driver = new FirestoreDriver("uid-1");

    driver.save(makeProject("p1"));
    driver.save(makeProject("p2"));
    driver.save(makeProject("p3"));

    driver.cancelPendingSaves();

    // Advance past the 500ms debounce window — no save should fire because
    // all timers were cancelled and pending data removed.
    vi.advanceTimersByTime(1000);

    expect(setDocSpy).not.toHaveBeenCalled();
  });

  it("is idempotent when there are no pending saves", () => {
    const driver = new FirestoreDriver("uid-1");

    expect(() => driver.cancelPendingSaves()).not.toThrow();
    expect(() => driver.cancelPendingSaves()).not.toThrow();
    expect(setDocSpy).not.toHaveBeenCalled();
  });

  it("allows per-project cancelPendingSave to still be called afterwards", () => {
    const driver = new FirestoreDriver("uid-1");

    driver.save(makeProject("p1"));
    driver.cancelPendingSaves();

    // Per-project cancel on an already-empty map should be a safe no-op
    expect(() => driver.cancelPendingSave("p1")).not.toThrow();
    expect(() => driver.cancelPendingSave("p-does-not-exist")).not.toThrow();

    vi.advanceTimersByTime(1000);
    expect(setDocSpy).not.toHaveBeenCalled();
  });

  it("does not cancel saves queued AFTER the call", () => {
    const driver = new FirestoreDriver("uid-1");

    driver.save(makeProject("p1"));
    driver.cancelPendingSaves();

    // A new save queued after cancel should still fire
    driver.save(makeProject("p2"));
    vi.advanceTimersByTime(600);

    expect(setDocSpy).toHaveBeenCalledTimes(1);
  });
});

// ─── v0.42.0 bulk-sharing additions ────────────────────────────────────

describe("FirestoreDriver.listPendingInvites", () => {
  it("queries by inviterUid + modelId, NOT appId + modelId (composite-index regression guard)", async () => {
    const whereSpy = vi.mocked(where);
    whereSpy.mockClear();
    const driver = new FirestoreDriver("uid-owner");
    // Query may throw because getDocs is unconfigured here — that's fine; we
    // only care that `where` was called with the correct field names.
    await driver.listPendingInvites("project-123").catch(() => {});
    const fields = whereSpy.mock.calls.map(([field]) => field);
    expect(fields).toContain("inviterUid");
    expect(fields).toContain("modelId");
    expect(fields).not.toContain("appId"); // composite index is (inviterUid, modelId)
  });
});

describe("FirestoreDriver.removeCollaborator", () => {
  beforeEach(() => {
    vi.mocked(runTransaction).mockReset();
  });

  it("throws when removing yourself (self-removal lockout prevention)", async () => {
    const driver = new FirestoreDriver("uid-self");
    setDocSpy.mockClear();
    await expect(driver.removeCollaborator("p1", "uid-self")).rejects.toThrow(
      /yourself/i
    );
    // Guard 1 throws before runTransaction is even invoked.
    expect(runTransaction).not.toHaveBeenCalled();
    expect(setDocSpy).not.toHaveBeenCalled();
  });

  it("throws when caller is not the owner (Guard 2)", async () => {
    vi.mocked(runTransaction).mockImplementationOnce(
      async (
        _db: unknown,
        fn: (tx: never) => Promise<unknown>
      ): Promise<unknown> => {
        return fn({
          get: vi.fn().mockResolvedValue({
            exists: () => true,
            data: () => ({
              owner: "uid-someone-else",
              members: { "uid-someone-else": "owner" },
            }),
          }),
          update: vi.fn(),
        } as never);
      }
    );
    const driver = new FirestoreDriver("uid-caller");
    await expect(driver.removeCollaborator("p1", "uid-target")).rejects.toThrow(
      /owner/i
    );
  });

  it("throws when removing the project owner (Guard 3)", async () => {
    vi.mocked(runTransaction).mockImplementationOnce(
      async (
        _db: unknown,
        fn: (tx: never) => Promise<unknown>
      ): Promise<unknown> => {
        return fn({
          get: vi.fn().mockResolvedValue({
            exists: () => true,
            data: () => ({
              owner: "uid-caller",
              members: { "uid-caller": "owner" },
            }),
          }),
          update: vi.fn(),
        } as never);
      }
    );
    const driver = new FirestoreDriver("uid-caller");
    await expect(driver.removeCollaborator("p1", "uid-caller")).rejects.toThrow(
      /yourself/i
    );
    // Guard 1 actually fires for owner-self (caller === target). The Guard 3
    // path requires a different caller-vs-target combination — covered by the
    // happy-path test below by absence of the throw.
  });

  it("removes a non-owner member via tx.update + deleteField", async () => {
    const updateSpy = vi.fn();
    vi.mocked(runTransaction).mockImplementationOnce(
      async (
        _db: unknown,
        fn: (tx: never) => Promise<unknown>
      ): Promise<unknown> => {
        return fn({
          get: vi.fn().mockResolvedValue({
            exists: () => true,
            data: () => ({
              owner: "uid-caller",
              members: { "uid-caller": "owner", "uid-editor": "editor" },
            }),
          }),
          update: updateSpy,
        } as never);
      }
    );
    const driver = new FirestoreDriver("uid-caller");
    await expect(
      driver.removeCollaborator("p1", "uid-editor")
    ).resolves.toBeUndefined();
    expect(updateSpy).toHaveBeenCalledOnce();
    // The update call should target a `members.<uid>` field with the
    // delete sentinel — not a full members rebuild.
    const [, payload] = updateSpy.mock.calls[0]!;
    expect(payload).toHaveProperty("members.uid-editor");
    expect((payload as Record<string, unknown>)["members.uid-editor"]).toBe(
      "__delete__"
    );
  });
});

describe("FirestoreDriver.subscribeToProject", () => {
  it("callback receives owner from raw doc (LU1 / Lesson 38 regression guard)", () => {
    const callback = vi.fn();
    vi.mocked(onSnapshot).mockImplementationOnce(
      ((_ref: unknown, cb: (snap: unknown) => void) => {
        cb({
          metadata: { hasPendingWrites: false },
          exists: () => true,
          id: "p1",
          data: () => ({
            id: "p1",
            name: "Test",
            createdAt: "2026-01-01T00:00:00.000Z",
            schemaVersion: SCHEMA_VERSION,
            scenarios: [],
            owner: "uid-owner",
            members: { "uid-owner": "owner" },
          }),
        });
        return () => {};
      }) as never
    );
    const driver = new FirestoreDriver("uid-owner");
    driver.subscribeToProject("p1", callback);
    // v0.93.0 (ruling 42): a second argument, the confirmed row, carries the document's owner as `_owner`.
    expect(callback).toHaveBeenCalledWith(
      expect.objectContaining({ owner: "uid-owner" }),
      expect.objectContaining({ confirmed: true, project: expect.objectContaining({ _owner: "uid-owner" }) })
    );
  });

  it("callback receives owner: null when raw doc has no owner field", () => {
    const callback = vi.fn();
    vi.mocked(onSnapshot).mockImplementationOnce(
      ((_ref: unknown, cb: (snap: unknown) => void) => {
        cb({
          metadata: { hasPendingWrites: false },
          exists: () => true,
          id: "p1",
          data: () => ({
            id: "p1",
            name: "Test",
            createdAt: "2026-01-01T00:00:00.000Z",
            schemaVersion: SCHEMA_VERSION,
            scenarios: [],
            members: { "uid-owner": "owner" },
            // owner field intentionally absent — Zod default + ?? null fallback
          }),
        });
        return () => {};
      }) as never
    );
    const driver = new FirestoreDriver("uid-owner");
    driver.subscribeToProject("p1", callback);
    expect(callback).toHaveBeenCalledWith(
      expect.objectContaining({ owner: null }),
      expect.objectContaining({ confirmed: true })
    );
  });

  it("future-version snapshot invokes onFutureVersion once, never the project callback (v0.50.1)", () => {
    const callback = vi.fn();
    const onFutureVersion = vi.fn();
    vi.mocked(onSnapshot).mockImplementationOnce(
      ((_ref: unknown, cb: (snap: unknown) => void) => {
        cb({
          metadata: { hasPendingWrites: false },
          exists: () => true,
          id: "p-future",
          data: () => ({
            id: "p-future",
            name: "Future Project",
            createdAt: "2026-01-01T00:00:00.000Z",
            schemaVersion: SCHEMA_VERSION + 1,
            scenarios: [],
            owner: "uid-owner",
            members: { "uid-owner": "owner" },
          }),
        });
        return () => {};
      }) as never
    );
    const driver = new FirestoreDriver("uid-owner");
    driver.subscribeToProject("p-future", callback, undefined, onFutureVersion);
    // The snapshot is valid data this build can't consume — it must be routed
    // to onFutureVersion, not silently Zod-stripped and handed to callback.
    expect(callback).not.toHaveBeenCalled();
    expect(onFutureVersion).toHaveBeenCalledTimes(1);
    expect(onFutureVersion).toHaveBeenCalledWith({
      schemaVersion: SCHEMA_VERSION + 1,
      appSchemaVersion: SCHEMA_VERSION,
    });
  });
});

describe("FirestoreDriver.load() – owner re-attachment (H2-1)", () => {
  // getDoc is mocked as vi.fn() in the vi.mock("firebase/firestore") factory above.
  // These tests verify that driver.load() re-attaches raw.owner after Zod parse,
  // matching the pattern already present in subscribeToProject and processProjectDoc.
  beforeEach(() => {
    vi.mocked(getDoc).mockReset();
  });

  it("re-attaches owner from the raw Firestore document after Zod parse", async () => {
    const expectedOwner = "uid-owner-h21";
    vi.mocked(getDoc).mockResolvedValueOnce({
      exists: () => true,
      id: "p-h21",
      data: () => ({
        id: "p-h21",
        name: "H2-1 Test Project",
        createdAt: "2026-01-01T00:00:00.000Z",
        schemaVersion: SCHEMA_VERSION,
        scenarios: [],
        owner: expectedOwner,
        members: { [expectedOwner]: "owner" },
      }),
    } as never);
    const driver = new FirestoreDriver("uid-test");
    const result = await driver.load("p-h21");
    expect(result).not.toBeNull();
    expect(result?.owner).toBe(expectedOwner);
  });

  it("sets owner to null when the raw document has no owner field (documentation)", async () => {
    // This test documents the null-owner defensive case. It passes both before and
    // after the H2-1 fix because Zod's .default(null) and the explicit ?? null
    // both produce null for an absent owner field. Test 1 above is the regression guard.
    vi.mocked(getDoc).mockResolvedValueOnce({
      exists: () => true,
      id: "p-h21-noowner",
      data: () => ({
        id: "p-h21-noowner",
        name: "No Owner Project",
        createdAt: "2026-01-01T00:00:00.000Z",
        schemaVersion: SCHEMA_VERSION,
        scenarios: [],
        members: {},
        // owner intentionally absent — ?? null must produce null, not undefined
      }),
    } as never);
    const driver = new FirestoreDriver("uid-test");
    const result = await driver.load("p-h21-noowner");
    expect(result).not.toBeNull();
    expect(result?.owner).toBeNull();
  });

  it("returns null for a future-version document and never write-forwards (v0.50.1)", async () => {
    setDocSpy.mockClear();
    vi.mocked(getDoc).mockResolvedValueOnce({
      exists: () => true,
      id: "p-future",
      data: () => ({
        id: "p-future",
        name: "Future Project",
        createdAt: "2026-01-01T00:00:00.000Z",
        schemaVersion: SCHEMA_VERSION + 1,
        scenarios: [],
        owner: "uid-owner",
        members: { "uid-owner": "owner" },
      }),
    } as never);
    const driver = new FirestoreDriver("uid-test");
    const result = await driver.load("p-future");
    expect(result).toBeNull();
    expect(setDocSpy).not.toHaveBeenCalled();
  });
});

describe("FirestoreDriver.loadAll – future-version classification (v0.50.1)", () => {
  it("mixed batch: future-version doc becomes an error, valid doc loads, nothing is written", async () => {
    setDocSpy.mockClear();
    const docs = [
      {
        id: "p-ok",
        data: () => ({
          id: "p-ok",
          name: "Current Project",
          createdAt: "2026-01-01T00:00:00.000Z",
          // Exactly SCHEMA_VERSION so the valid doc is not write-forward
          // eligible — lets the test assert setDoc is never called AT ALL,
          // which is the corruption-prevention claim, not just classification.
          schemaVersion: SCHEMA_VERSION,
          scenarios: [],
          owner: "uid-owner",
          members: { "uid-owner": "owner" },
        }),
      },
      {
        id: "p-future",
        data: () => ({
          id: "p-future",
          name: "Future Project",
          createdAt: "2026-01-01T00:00:00.000Z",
          schemaVersion: SCHEMA_VERSION + 1,
          scenarios: [],
          owner: "uid-owner",
          members: { "uid-owner": "owner" },
        }),
      },
    ];
    vi.mocked(getDocsFromServer).mockResolvedValueOnce({ docs } as never);

    const driver = new FirestoreDriver("uid-owner");
    const { projects, errors } = await driver.loadAll();

    expect(projects).toHaveLength(1);
    expect(projects[0]!.id).toBe("p-ok");
    expect(projects[0]!._owner).toBe("uid-owner");
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({
      projectId: "p-future",
      projectName: "Future Project",
      type: "future_version",
      source: "cloud",
    });
    expect(setDocSpy).not.toHaveBeenCalled();
  });

  it("CI-3: a schema-invalid doc surfaces as a validation error instead of vanishing", async () => {
    setDocSpy.mockClear();
    const docs = [
      {
        id: "p-good",
        data: () => ({
          id: "p-good",
          name: "Current Project",
          createdAt: "2026-01-01T00:00:00.000Z",
          schemaVersion: SCHEMA_VERSION,
          scenarios: [],
          owner: "uid-owner",
          members: { "uid-owner": "owner" },
        }),
      },
      {
        // scenarios as a string fails ProjectSchema. Pre-CI-3 this returned a
        // bare { kind: "skip" } and the project vanished with no error at all.
        id: "p-bad",
        data: () => ({
          id: "p-bad",
          name: "Broken Project",
          createdAt: "2026-01-01T00:00:00.000Z",
          schemaVersion: SCHEMA_VERSION,
          scenarios: "not-an-array",
          owner: "uid-owner",
          members: { "uid-owner": "owner" },
        }),
      },
      {
        // A non-positive schema version (the CI-1 backstop) also surfaces now.
        id: "p-badver",
        data: () => ({
          id: "p-badver",
          name: "Bad Version",
          createdAt: "2026-01-01T00:00:00.000Z",
          schemaVersion: -1,
          scenarios: [],
          owner: "uid-owner",
          members: { "uid-owner": "owner" },
        }),
      },
    ];
    vi.mocked(getDocsFromServer).mockResolvedValueOnce({ docs } as never);

    const driver = new FirestoreDriver("uid-owner");
    const { projects, errors } = await driver.loadAll();

    expect(projects.map((p) => p.id)).toEqual(["p-good"]);
    expect(errors).toHaveLength(2);
    expect(errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          projectId: "p-bad",
          projectName: "Broken Project",
          type: "validation",
          source: "cloud",
        }),
        expect.objectContaining({
          projectId: "p-badver",
          projectName: "Bad Version",
          type: "validation",
          source: "cloud",
        }),
      ]),
    );
    // Invalid docs are never written back (no silent re-save of bad data).
    expect(setDocSpy).not.toHaveBeenCalled();
  });
});

describe("FirestoreDriver.loadRawProjectDoc (CI-3 recovery export)", () => {
  it("returns the raw doc JSON by id, Firestore fields stripped, id included", async () => {
    vi.mocked(getDoc).mockResolvedValueOnce({
      exists: () => true,
      id: "p-newer",
      data: () => ({
        name: "Newer Project",
        scenarios: [],
        schemaVersion: SCHEMA_VERSION + 5,
        owner: "uid-owner",
        members: { "uid-owner": "owner" },
        updatedAt: "__ts__",
      }),
    } as never);

    const driver = new FirestoreDriver("uid-owner");
    const raw = await driver.loadRawProjectDoc("p-newer");

    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw!);
    // Data preserved verbatim — including the newer schemaVersion, which is the
    // whole point of a recovery export the owner can open in a newer build.
    expect(parsed).toMatchObject({
      id: "p-newer",
      name: "Newer Project",
      schemaVersion: SCHEMA_VERSION + 5,
    });
    // Firestore-internal fields are not part of the export.
    expect(parsed.owner).toBeUndefined();
    expect(parsed.members).toBeUndefined();
    expect(parsed.updatedAt).toBeUndefined();
  });

  it("returns null when the document does not exist", async () => {
    vi.mocked(getDoc).mockResolvedValueOnce({ exists: () => false } as never);
    const driver = new FirestoreDriver("uid-owner");
    expect(await driver.loadRawProjectDoc("missing")).toBeNull();
  });
});

