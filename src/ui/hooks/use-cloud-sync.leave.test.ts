// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * v0.92.1 (A-01): a Leave and the project's live listener.
 *
 * After a Leave the member can no longer read the project, so its listener (attached at load) reports
 * permission-denied, and `useCloudSync` would show "A project was removed because you no longer have
 * access." beside "You left “‹name›”.". `removeProjectLocally` does not stop that listener; only the bus's
 * delete branch did. Orch-A01's ruling, preferred form: STOP the listener when the Leave succeeds (the bus's
 * new "left" event), so the leaving mark can clear as the Leave settles, and a later genuine revocation still
 * shows its toast.
 *
 * Both orders are pinned: the denial arriving while the Leave's transaction is still in flight (the mark
 * silences it), and the Leave settling first (the listener is stopped before the mark clears, so no denial
 * can follow). The harness is `use-cloud-sync-create.test.ts`'s: the real hook, the real bus and store, and a
 * driver whose every method is a spy.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import type { Project, UserPreferences } from "@domain/models/types";

vi.mock("@ui/providers/AuthProvider", () => ({
  useAuth: vi.fn(() => ({ user: { uid: "member-uid" } })),
}));
vi.mock("@ui/providers/StorageProvider", () => ({
  useStorage: vi.fn(() => ({ mode: "cloud" })),
}));
vi.mock("@infrastructure/simulation/simulation-cancellation", () => ({
  bumpSimulationGeneration: vi.fn(),
}));

type DriverMock = Record<string, ReturnType<typeof vi.fn>>;
let driverMock: DriverMock;

/** v0.93.0 (WP4c): a list load's answer with every row server-confirmed (K7). Hoisted: `vi.mock` lifts it too. */
function withConfirmed<T extends { projects: { id: string }[] }>(r: T): T & { confirmed: Map<string, boolean> } {
  return { ...r, confirmed: new Map(r.projects.map((x) => [x.id, true] as const)) };
}

vi.mock("@infrastructure/firebase/firestore-driver", () => ({
  FirestoreDriver: class {
    constructor() {
      return new Proxy({}, { get: (_t, prop: string) => {
          // v0.93.0 (WP4c): a list load also says which rows the server confirmed (K7); the driver names its uid.
          if (prop === "uid") return "member-uid";
          if (prop === "loadAll") {
            return (...a: unknown[]) =>
              (driverMock.loadAll as (...x: unknown[]) => Promise<{ projects: { id: string }[] }>)(...a).then(withConfirmed);
          }
          return driverMock[prop as keyof typeof driverMock];
        } });
    }
  },
}));

import { useSessionStore } from "@ui/account/session/session-store";
import { useCloudSync } from "./use-cloud-sync";
import { useProjectStore } from "./use-project-store";
import { useNotificationStore } from "./use-notification-store";
import { leaveSharedProject } from "./leave-shared-project";
import { isLeaving } from "./leaving-projects";
import { createProject } from "@app/api/project-service";

const ACCESS_LOST = "A project was removed because you no longer have access.";

let unsubSpy: ReturnType<typeof vi.fn>;
let onListenerError: ((e: unknown) => void) | undefined;
let shared: Project;

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

const messages = () => useNotificationStore.getState().notifications.map((n) => n.message);
const inStore = (id: string) => useProjectStore.getState().projects.some((p) => p.id === id);

/** Mount the hook with one shared project loaded and its listener attached. */
async function mountWithListener(): Promise<void> {
  renderHook(() => useCloudSync());
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
  expect(driverMock.subscribeToProject).toHaveBeenCalledTimes(1);
  expect(onListenerError).toBeDefined();
  expect(inStore(shared.id)).toBe(true);
}

beforeEach(() => {
  // v0.93.0 (WP4c): the hook runs for the SETTLED signed-in session (the session store), not a storage mode.
  useSessionStore.setState({ status: "signedIn", user: { uid: "member-uid", email: null, displayName: null, photoURL: null } });
  localStorage.clear();
  useProjectStore.setState({ projects: [], loadError: false, loadErrors: [] });
  useNotificationStore.setState({ notifications: [] });
  shared = { ...createProject("Shared plan", "2026-12-07"), owner: "owner-uid" };
  unsubSpy = vi.fn();
  onListenerError = undefined;
  driverMock = {
    onSaveError: vi.fn(),
    loadAll: vi.fn().mockResolvedValue({
      projects: [{ ...shared, _owner: "owner-uid", _members: { "owner-uid": "owner", "member-uid": "editor" } }],
      errors: [],
    }),
    // v0.93.0 (1d §3.6): the first load's settings read (`loadPreferences` is retired from the hook).
    readSettings: vi.fn().mockResolvedValue({ state: "ready", values: {} as Partial<UserPreferences> }),
    removeFromProjectOrder: vi.fn().mockResolvedValue(undefined),
    subscribeToProject: vi.fn((_id: string, _cb: unknown, onErr?: (e: unknown) => void) => {
      onListenerError = onErr;
      return unsubSpy;
    }),
    save: vi.fn(),
    create: vi.fn().mockResolvedValue(undefined),
    remove: vi.fn().mockResolvedValue(undefined),
    cancelPendingSave: vi.fn(),
    cancelPendingSaves: vi.fn(),
    // v0.93.1: a list load keeps this page's unlanded edits and skips a creating project's listener.
    unsentChangeIds: vi.fn(() => new Set<string>()),
    creatingIds: vi.fn(() => new Set<string>()),
    savePreferences: vi.fn(),
    dispose: vi.fn(),
    leaveProject: vi.fn(),
  };
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("a Leave and the project's live listener (v0.92.1, A-01)", () => {
  it("control: a revocation that is NOT a Leave still evicts the project and shows the access toast", async () => {
    await mountWithListener();
    await act(async () => {
      onListenerError!({ code: "permission-denied" });
    });
    expect(inStore(shared.id)).toBe(false);
    expect(messages()).toContain(ACCESS_LOST);
  });

  it("order 1: the denial arrives while the Leave is in flight — no access toast, only “You left”", async () => {
    await mountWithListener();
    const write = deferred<{ ok: true }>();
    driverMock.leaveProject!.mockReturnValue(write.promise);

    let leaving!: Promise<unknown>;
    await act(async () => {
      leaving = leaveSharedProject(shared);
      await Promise.resolve();
    });
    expect(isLeaving(shared.id)).toBe(true);
    await act(async () => {
      onListenerError!({ code: "permission-denied" });
    });
    expect(inStore(shared.id)).toBe(false); // still evicted
    expect(messages()).not.toContain(ACCESS_LOST);

    await act(async () => {
      write.resolve({ ok: true });
      await leaving;
    });
    expect(messages()).toEqual(["You left “Shared plan”."]);
    expect(isLeaving(shared.id)).toBe(false);
  });

  it("order 2: the Leave settles first — the listener is stopped before the mark clears, so no denial can follow", async () => {
    await mountWithListener();
    driverMock.leaveProject!.mockImplementation(async () => {
      // While the write is in flight the listener is still live and the mark is set.
      expect(unsubSpy).not.toHaveBeenCalled();
      expect(isLeaving(shared.id)).toBe(true);
      return { ok: true };
    });

    await act(async () => {
      await leaveSharedProject(shared);
    });
    expect(unsubSpy).toHaveBeenCalledTimes(1);
    expect(isLeaving(shared.id)).toBe(false);
    expect(inStore(shared.id)).toBe(false);
    expect(messages()).toEqual(["You left “Shared plan”."]);
  });

  it("success cancels the project's pending save (R4)", async () => {
    await mountWithListener();
    driverMock.leaveProject!.mockResolvedValue({ ok: true });
    await act(async () => {
      await leaveSharedProject(shared);
    });
    expect(driverMock.cancelPendingSave).toHaveBeenCalledWith(shared.id);
  });

  // v0.93.0 (1c §3.9): a Leave takes the project out of the account's `projectOrder` (`arrayRemove`), through the order
  // sink this session installed. Falsifier: drop `projectOrderSink().remove` from `leaveSharedProject` → not called.
  it("success removes the project from the account's order; a refusal does not", async () => {
    await mountWithListener();
    driverMock.leaveProject!.mockResolvedValue({ ok: false, reason: "the server refused it" });
    await act(async () => {
      await leaveSharedProject(shared);
    });
    expect(driverMock.removeFromProjectOrder).not.toHaveBeenCalled();
    driverMock.leaveProject!.mockResolvedValue({ ok: true });
    await act(async () => {
      await leaveSharedProject(shared);
    });
    expect(driverMock.removeFromProjectOrder).toHaveBeenCalledExactlyOnceWith(shared.id);
  });

  it("a refused Leave cancels nothing, removes nothing, keeps the listener, and clears the mark", async () => {
    await mountWithListener();
    driverMock.leaveProject!.mockResolvedValue({ ok: false, reason: "the server refused it" });
    let result: unknown;
    await act(async () => {
      result = await leaveSharedProject(shared);
    });
    expect(result).toEqual({
      ok: false,
      message: "You couldn’t leave “Shared plan”: the server refused it. Nothing was changed.",
    });
    expect(driverMock.cancelPendingSave).not.toHaveBeenCalled();
    expect(unsubSpy).not.toHaveBeenCalled();
    expect(inStore(shared.id)).toBe(true);
    expect(isLeaving(shared.id)).toBe(false);
    expect(messages()).toEqual([]);

    // The mark does not linger: a genuine revocation afterwards is still reported.
    await act(async () => {
      onListenerError!({ code: "permission-denied" });
    });
    expect(messages()).toContain(ACCESS_LOST);
  });
});
