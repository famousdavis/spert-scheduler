// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * Regression tests for the v0.47.1 cloud-sync create/delete races.
 *
 * TC-1 — Bug 1: listener-attach is deferred until driver.create() resolves
 * TC-2 — Path B: fast add-then-delete during in-flight create skips listener
 * TC-3 — Path A: delete tears down a previously-attached listener
 * TC-4 — Failed-create rollback removes the ghost project from the store
 * TC-5/TC-6 — v0.50.1 future-version guard: initial-load classification
 *   (eviction + the banner-entry-survives-setProjects ordering) and the
 *   mid-session onFutureVersion wiring (unsub, cancel, evict, report, toast)
 *
 * Approach: mock the AuthProvider, StorageProvider, and FirestoreDriver
 * constructor; drive the hook through the real cloudSyncBus + useProjectStore
 * via store actions (addProject / deleteProject). This exercises the full
 * code path from store mutation → sync-bus emit → handleSyncEvent branch,
 * which is where every fix in v0.47.1 lives.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

import type { Project, UserPreferences } from "@domain/models/types";
import { SCHEMA_VERSION } from "@domain/models/types";

// Mock providers BEFORE importing the hook so vi.mock hoisting catches them.
vi.mock("@ui/providers/AuthProvider", () => ({
  useAuth: vi.fn(() => ({ user: { uid: "test-uid" } })),
}));
vi.mock("@ui/providers/StorageProvider", () => ({
  useStorage: vi.fn(() => ({ mode: "cloud" })),
}));

// Mock FirestoreDriver. We control every method per test via the spies on
// the shared `driverMock` object; `new FirestoreDriver(uid)` returns it.
type Unsub = () => void;
interface DriverMock {
  onSaveError: ReturnType<typeof vi.fn>;
  loadAll: ReturnType<typeof vi.fn>;
  // v0.93.0 (1d §3.6): the first load's settings read, three states (`loadPreferences` is retired from the hook).
  readSettings: ReturnType<typeof vi.fn>;
  appendProjectOrder: ReturnType<typeof vi.fn>;
  removeFromProjectOrder: ReturnType<typeof vi.fn>;
  writeProjectOrder: ReturnType<typeof vi.fn>;
  subscribeToProject: ReturnType<typeof vi.fn>;
  save: ReturnType<typeof vi.fn>;
  create: ReturnType<typeof vi.fn>;
  remove: ReturnType<typeof vi.fn>;
  cancelPendingSave: ReturnType<typeof vi.fn>;
  cancelPendingSaves: ReturnType<typeof vi.fn>;
  unsentChangeIds: ReturnType<typeof vi.fn>;
  creatingIds: ReturnType<typeof vi.fn>;
  savePreferences: ReturnType<typeof vi.fn>;
  dispose: ReturnType<typeof vi.fn>;
}

let driverMock: DriverMock;

/** v0.93.0 (WP4c): a list load's answer with every row server-confirmed (K7). Hoisted: `vi.mock` lifts it too. */
function withConfirmed<T extends { projects: { id: string }[] }>(r: T): T & { confirmed: Map<string, boolean> } {
  return { ...r, confirmed: new Map(r.projects.map((x) => [x.id, true] as const)) };
}

vi.mock("@infrastructure/firebase/firestore-driver", () => ({
  // Use a real class so `new FirestoreDriver(uid)` works under vitest's
  // mock hoisting. The constructor delegates to the per-test driverMock
  // via a Proxy, so spy assertions in tests observe the live mock.
  FirestoreDriver: class {
    constructor() {
      return new Proxy(
        {},
        {
          get: (_t, prop: string) => {
          // v0.93.0 (WP4c): a list load also says which rows the server confirmed (K7); the driver names its uid.
          if (prop === "uid") return "test-uid";
          if (prop === "loadAll") {
            return (...a: unknown[]) =>
              (driverMock.loadAll as (...x: unknown[]) => Promise<{ projects: { id: string }[] }>)(...a).then(withConfirmed);
          }
          return driverMock[prop as keyof typeof driverMock];
        },
        },
      );
    }
  },
}));

// Mock simulation cancellation (the hook calls this on teardown; pure no-op
// is enough for these tests).
vi.mock("@infrastructure/simulation/simulation-cancellation", () => ({
  bumpSimulationGeneration: vi.fn(),
}));

import { useSessionStore } from "@ui/account/session/session-store";
import { useCloudSync } from "./use-cloud-sync";
import { useProjectStore } from "./use-project-store";
import { useNotificationStore } from "./use-notification-store";

function freshDriverMock(): DriverMock {
  return {
    onSaveError: vi.fn(),
    // v0.50.1 shape: { projects, errors }. A bare [] here would destructure to
    // undefined and silently throw the hook into its load-failure .catch path.
    loadAll: vi.fn().mockResolvedValue({ projects: [], errors: [] }),
    readSettings: vi.fn().mockResolvedValue({ state: "ready", values: {} as Partial<UserPreferences> }),
    appendProjectOrder: vi.fn().mockResolvedValue(undefined),
    removeFromProjectOrder: vi.fn().mockResolvedValue(undefined),
    writeProjectOrder: vi.fn().mockResolvedValue(undefined),
    subscribeToProject: vi.fn<(id: string, cb: (p: Project) => void, onErr?: (e: unknown) => void) => Unsub>(
      () => () => {},
    ),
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
  };
}

/** Build a deferred Promise we can resolve/reject from the test body. */
function deferred<T>(): {
  promise: Promise<T>;
  resolve: (v: T) => void;
  reject: (e: unknown) => void;
} {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Wait for the hook's initial loadAll().then() chain to settle so
 * initialLoadDoneRef becomes true and subsequent sync-bus events are handled. */
async function waitForInitialLoad(): Promise<void> {
  // loadAll → .then → setProjects → readSettings → .then → setCloudDataLoaded.
  // Two microtask flushes are enough; the wrapping act() ensures React
  // commits the setState calls inside the .then() chain.
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

beforeEach(() => {
  // v0.93.0 (WP4c): the hook runs for the SETTLED signed-in session (the session store), not a storage mode.
  useSessionStore.setState({ status: "signedIn", user: { uid: "test-uid", email: null, displayName: null, photoURL: null } });
  localStorage.clear();
  useProjectStore.setState({ projects: [], loadError: false, loadErrors: [] });
  useNotificationStore.setState({ notifications: [] });
  driverMock = freshDriverMock();
  // Silence error logs from the .catch() branches — they're expected in
  // failure-path tests and would otherwise pollute the test output.
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useCloudSync — create/delete race regressions (v0.47.1)", () => {
  // ─────────────────────────────────────────────────────────────────────────
  // TC-1 — Bug 1: listener-before-doc-exists
  // ─────────────────────────────────────────────────────────────────────────
  it("TC-1: defers addProjectListener until driver.create() resolves", async () => {
    const createDeferred = deferred<void>();
    driverMock.create.mockReturnValue(createDeferred.promise);

    renderHook(() => useCloudSync());
    await waitForInitialLoad();

    // Trigger the create path through the real store action.
    let created: Project | undefined;
    act(() => {
      created = useProjectStore.getState().addProject("TC-1 Project", "test-uid");
    });
    expect(created).toBeDefined();
    expect(driverMock.create).toHaveBeenCalledTimes(1);

    // Before create resolves: listener must NOT be attached and the project
    // must still be in the store (no spurious eviction).
    await act(async () => {
      await Promise.resolve();
    });
    expect(driverMock.subscribeToProject).not.toHaveBeenCalled();
    expect(useProjectStore.getState().getProject(created!.id)).toBeDefined();

    // Resolve the create promise; .then() should now attach the listener.
    await act(async () => {
      createDeferred.resolve();
      await Promise.resolve();
    });
    expect(driverMock.subscribeToProject).toHaveBeenCalledTimes(1);
    expect(driverMock.subscribeToProject.mock.calls[0]![0]).toBe(created!.id);
    expect(useProjectStore.getState().getProject(created!.id)).toBeDefined();
  });

  // ─────────────────────────────────────────────────────────────────────────
  // TC-2 — Path B: delete races in-flight create
  // ─────────────────────────────────────────────────────────────────────────
  it("TC-2: skips listener attach when project was deleted during in-flight create", async () => {
    const createDeferred = deferred<void>();
    driverMock.create.mockReturnValue(createDeferred.promise);

    renderHook(() => useCloudSync());
    await waitForInitialLoad();

    let created: Project | undefined;
    act(() => {
      created = useProjectStore.getState().addProject("TC-2 Project", "test-uid");
    });
    expect(driverMock.create).toHaveBeenCalledTimes(1);

    // User deletes before create resolves.
    act(() => {
      useProjectStore.getState().deleteProject(created!.id);
    });
    expect(driverMock.remove).toHaveBeenCalledWith(created!.id);
    expect(useProjectStore.getState().getProject(created!.id)).toBeUndefined();

    // Now resolve the create. The .then() callback runs but should skip
    // addProjectListener because getProject returns undefined.
    await act(async () => {
      createDeferred.resolve();
      await Promise.resolve();
    });
    expect(driverMock.subscribeToProject).not.toHaveBeenCalled();
    expect(useProjectStore.getState().getProject(created!.id)).toBeUndefined();
  });

  // ─────────────────────────────────────────────────────────────────────────
  // TC-3 — Path A: delete tears down a previously-attached listener
  // ─────────────────────────────────────────────────────────────────────────
  it("TC-3: delete branch unsubscribes the project's listener before driver.remove()", async () => {
    const unsubSpy = vi.fn();
    driverMock.subscribeToProject.mockReturnValue(unsubSpy);
    // Immediate-resolve create so the listener is attached in .then().
    driverMock.create.mockResolvedValue(undefined);

    renderHook(() => useCloudSync());
    await waitForInitialLoad();

    // Create the project; .then() runs synchronously after microtask flush
    // and attaches the listener via the captured subscribeToProject mock.
    let created: Project | undefined;
    act(() => {
      created = useProjectStore.getState().addProject("TC-3 Project", "test-uid");
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(driverMock.subscribeToProject).toHaveBeenCalledTimes(1);
    expect(unsubSpy).not.toHaveBeenCalled();

    // Delete the project. The "delete" branch must call the captured unsub
    // BEFORE driver.remove() fires (Path A teardown).
    act(() => {
      useProjectStore.getState().deleteProject(created!.id);
    });
    expect(unsubSpy).toHaveBeenCalledTimes(1);
    expect(driverMock.remove).toHaveBeenCalledWith(created!.id);
  });

  // ─────────────────────────────────────────────────────────────────────────
  // TC-4 — Failed-create rollback
  // ─────────────────────────────────────────────────────────────────────────
  it("TC-4: rejected driver.create() rolls back the local project and cancels pending saves", async () => {
    driverMock.create.mockRejectedValue(new Error("network down"));

    renderHook(() => useCloudSync());
    await waitForInitialLoad();

    let created: Project | undefined;
    act(() => {
      created = useProjectStore.getState().addProject("TC-4 Project", "test-uid");
    });
    expect(useProjectStore.getState().getProject(created!.id)).toBeDefined();

    // Flush the rejected promise's .catch() chain.
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    // Rollback effects: project removed from store, debounce timer cancelled,
    // no driver.remove() (the doc was never written).
    expect(useProjectStore.getState().getProject(created!.id)).toBeUndefined();
    expect(driverMock.cancelPendingSave).toHaveBeenCalledWith(created!.id);
    expect(driverMock.remove).not.toHaveBeenCalled();
  });
});

describe("useCloudSync — future-version guard (v0.50.1)", () => {
  function futureVersionError(projectId: string, projectName: string) {
    return {
      projectId,
      projectName,
      type: "future_version" as const,
      source: "cloud" as const,
      message: "Project was created with a newer version of SPERT Scheduler",
      details: `Project schema version: ${SCHEMA_VERSION + 1}, App schema version: ${SCHEMA_VERSION}. Please update the app.`,
    };
  }

  it("TC-5: initial load evicts a future-version project's stale mirror copy and the banner entry survives setProjects (ordering regression guard)", async () => {
    // Seed the store the way loadProjects() would from the localStorage
    // mirror — including a stale copy of the project that is future-version
    // in the cloud. addProject's emitCreate fires before the hook subscribes
    // to the bus, so no create round-trip is triggered.
    let cloudOk: Project | undefined;
    let staleCopy: Project | undefined;
    act(() => {
      cloudOk = useProjectStore.getState().addProject("Cloud OK", "test-uid");
      staleCopy = useProjectStore.getState().addProject("Stale Future", "test-uid");
    });

    driverMock.loadAll = vi.fn().mockResolvedValue({
      projects: [
        { ...cloudOk!, _owner: "test-uid", _members: { "test-uid": "owner" } },
      ],
      errors: [futureVersionError(staleCopy!.id, "Stale Future")],
    });

    renderHook(() => useCloudSync());
    await waitForInitialLoad();

    const state = useProjectStore.getState();
    // Evicted: the stale mirror copy is gone; the valid project loaded.
    expect(state.projects.some((p) => p.id === staleCopy!.id)).toBe(false);
    expect(state.projects.some((p) => p.id === cloudOk!.id)).toBe(true);
    // The ordering regression guard: setProjects resets loadErrors wholesale,
    // so the error report must land AFTER it. This assertion fails if the two
    // store writes are ever reordered.
    const err = state.loadErrors.find((e) => e.projectId === staleCopy!.id);
    expect(err).toBeDefined();
    expect(err!.type).toBe("future_version");
    expect(err!.source).toBe("cloud");
    expect(state.loadError).toBe(true);
    // No listener attaches for the future-version project; one for the ok one.
    expect(driverMock.subscribeToProject).toHaveBeenCalledTimes(1);
    expect(driverMock.subscribeToProject.mock.calls[0]![0]).toBe(cloudOk!.id);
  });

  it("TC-6: mid-session onFutureVersion unsubscribes the live listener, cancels saves, evicts, reports, and toasts once", async () => {
    const unsubSpy = vi.fn();
    let capturedOnFutureVersion:
      | ((info: { schemaVersion: number; appSchemaVersion: number }) => void)
      | undefined;
    driverMock.subscribeToProject = vi.fn(
      (
        _id: string,
        _cb: (p: Project) => void,
        _onErr?: (e: unknown) => void,
        onFutureVersion?: (info: {
          schemaVersion: number;
          appSchemaVersion: number;
        }) => void,
      ) => {
        capturedOnFutureVersion = onFutureVersion;
        return unsubSpy;
      },
    );

    let live: Project | undefined;
    act(() => {
      live = useProjectStore.getState().addProject("Live Project", "test-uid");
    });
    driverMock.loadAll = vi.fn().mockResolvedValue({
      projects: [
        { ...live!, _owner: "test-uid", _members: { "test-uid": "owner" } },
      ],
      errors: [],
    });

    renderHook(() => useCloudSync());
    await waitForInitialLoad();
    expect(driverMock.subscribeToProject).toHaveBeenCalledTimes(1);
    expect(capturedOnFutureVersion).toBeDefined();

    // Deliver the signal asynchronously — the real onSnapshot never fires in
    // the same tick as the subscribe call, and the handler's Map lookup
    // depends on the attach (unsubscribersRef.set) having completed. A
    // synchronous delivery here would look up an empty Map entry and let the
    // unsub assertion pass for the wrong reason.
    await act(async () => {
      await Promise.resolve();
      capturedOnFutureVersion!({
        schemaVersion: SCHEMA_VERSION + 1,
        appSchemaVersion: SCHEMA_VERSION,
      });
    });

    // The LIVE listener is actually unsubscribed, not just untracked — unlike
    // the permission-denied branch, where Firestore already ended the stream.
    expect(unsubSpy).toHaveBeenCalledTimes(1);
    // Armed debounced save cancelled before it can write the stale copy back.
    expect(driverMock.cancelPendingSave).toHaveBeenCalledWith(live!.id);
    // Evicted — structurally blocks any later sync-bus save for this id.
    const state = useProjectStore.getState();
    expect(state.projects.some((p) => p.id === live!.id)).toBe(false);
    const err = state.loadErrors.find((e) => e.projectId === live!.id);
    expect(err?.type).toBe("future_version");
    expect(err?.source).toBe("cloud");
    // Exactly one info toast.
    const infoToasts = () =>
      useNotificationStore
        .getState()
        .notifications.filter(
          (n) => n.type === "info" && n.message.includes("newer app version"),
        );
    expect(infoToasts()).toHaveLength(1);

    // Dedup ref: a second delivery is a complete no-op — no extra unsub call,
    // no duplicate banner entry, no repeat toast.
    act(() => {
      capturedOnFutureVersion!({
        schemaVersion: SCHEMA_VERSION + 1,
        appSchemaVersion: SCHEMA_VERSION,
      });
    });
    expect(unsubSpy).toHaveBeenCalledTimes(1);
    expect(
      useProjectStore
        .getState()
        .loadErrors.filter((e) => e.projectId === live!.id),
    ).toHaveLength(1);
    expect(infoToasts()).toHaveLength(1);
  });
});
