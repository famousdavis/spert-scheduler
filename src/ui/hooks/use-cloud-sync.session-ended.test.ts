// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * What the account's sync does with an answer that comes after its session has ended: nothing. A Leave, its mark
 * (`leaving-projects.ts`) and the project's listener; a save, a create and a delete. The real hook, store, bus and
 * session steps; the driver is a stand-in whose answers each test gives. The rules undone one at a time are in
 * `scripts/falsify-spec-session-ended.mjs`.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { User as FirebaseUser } from "firebase/auth";
import type { Project } from "@domain/models/types";

/** Every driver made in the test, in order: one for each session. */
const drivers = vi.hoisted(() => [] as FakeDriver[]);
interface FakeDriver extends Record<string, unknown> {
  uid: string;
  leaveProject: ReturnType<typeof vi.fn>;
  create: ReturnType<typeof vi.fn>;
  remove: ReturnType<typeof vi.fn>;
  removeFromProjectOrder: ReturnType<typeof vi.fn>;
  cancelPendingSave: ReturnType<typeof vi.fn>;
  subscribeToProject: ReturnType<typeof vi.fn>;
  /** The changes a sign-out holds. */
  unsent: { projectId: string; project: Project }[];
  /** A write refused, as the driver reports it. */
  refuseWrite: () => void;
  /** The listener of this project is refused. */
  refuseListener: (id: string) => void;
  unsubscribed: string[];
}
/** The projects the next session's list holds. */
const listed = vi.hoisted(() => ({ projects: [] as unknown[] }));

vi.mock("@infrastructure/firebase/firestore-driver", () => ({
  FirestoreDriver: class {
    constructor(uid: string) {
      const refusals = new Map<string, (e: unknown) => void>();
      let onSaveError: (e: unknown) => void = () => {};
      const denied = { code: "permission-denied" };
      const projects = listed.projects as { id: string }[];
      const d: FakeDriver = {
        uid,
        unsent: [],
        unsubscribed: [],
        refuseWrite: () => onSaveError(denied),
        refuseListener: (id) => refusals.get(id)?.(denied),
        onSaveError: (cb: (e: unknown) => void) => {
          onSaveError = cb;
        },
        loadAll: async () => ({ projects, errors: [], confirmed: new Map(projects.map((x) => [x.id, true])) }),
        readSettings: async () => ({ state: "ready", values: {} }),
        subscribeToProject: vi.fn((id: string, _next: unknown, onError: (e: unknown) => void) => {
          refusals.set(id, onError);
          return () => {
            refusals.delete(id); // a listener that was stopped reports nothing more
            d.unsubscribed.push(id);
          };
        }),
        leaveProject: vi.fn(),
        create: vi.fn(async () => {}),
        remove: vi.fn(async () => {}),
        save: vi.fn(),
        removeFromProjectOrder: vi.fn(async () => {}),
        appendProjectOrder: vi.fn(async () => {}),
        cancelPendingSave: vi.fn(),
        cancelPendingSaves: vi.fn(),
        unsentChangeIds: () => new Set(),
        creatingIds: () => new Set(),
        unsettledForHold: () => d.unsent,
        flush: async () => ({ unsettled: [] }),
        dropRegistry: vi.fn(),
        dispose: vi.fn(),
      };
      drivers.push(d);
      return d;
    }
  },
}));

/** The Connect AI end, which the sign-out's steps wait for: a test may hold it. */
const aiEnd = vi.hoisted(() => ({ calls: 0, hold: null as Promise<void> | null }));
vi.mock("@app/ai-session-teardown", async (original) => {
  const real = await original<typeof import("@app/ai-session-teardown")>();
  return {
    ...real,
    endAiSessionForSignOut: async () => {
      aiEnd.calls++;
      await aiEnd.hold;
      return real.endAiSessionForSignOut();
    },
  };
});

import { TOS_VERSION } from "@app/legal-constants";
import { createProject } from "@app/api/project-service";
import { onAuthReport } from "@ui/account/session/controller";
import { endSession, sessionGeneration } from "@ui/account/session/session-end";
import { useSessionStore } from "@ui/account/session/session-store";
import { resetAccountSessionForTests } from "@ui/account/session/test-reset";
import { isLeaving } from "./leaving-projects";
import { leaveSharedProject } from "./leave-shared-project";
import { useCloudSync } from "./use-cloud-sync";
import { useNotificationStore } from "./use-notification-store";
import { useProjectStore } from "./use-project-store";

const ACCESS_LOST = "A project was removed because you no longer have access.";
const SYNC_ERROR = "Cloud sync error — changes may not have saved. Check your connection.";
const person = (uid: string) => ({ uid, email: null, displayName: null, photoURL: null, providerData: [] }) as unknown as FirebaseUser;
const messages = () => useNotificationStore.getState().notifications.map((n) => n.message);
const names = () => useProjectStore.getState().projects.map((x) => x.name);

let shared: Project;

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const wait = (ms = 30) => act(async () => {
  await new Promise((r) => setTimeout(r, ms));
});

/** Auth reports this person (null: nobody), as a restore and another tab's sign-in or sign-out do. */
async function report(uid: string | null): Promise<void> {
  localStorage.setItem("spert_tos_accepted_version", TOS_VERSION);
  await act(async () => {
    await onAuthReport(uid === null ? null : person(uid));
  });
  await wait();
  expect(useSessionStore.getState().user?.uid ?? null).toBe(uid);
}

const settled = (p: Promise<unknown>) => Promise.race([p.then(() => true), new Promise((r) => setTimeout(r, 50, false))]);

beforeEach(async () => {
  localStorage.clear();
  drivers.length = 0;
  aiEnd.hold = null;
  vi.spyOn(console, "error").mockImplementation(() => {});
  useNotificationStore.setState({ notifications: [] });
  useProjectStore.setState(useProjectStore.getInitialState(), true);
  resetAccountSessionForTests("signedOut");
  shared = { ...createProject("Shared plan", "2026-12-07"), owner: "owner" };
  listed.projects = [{ ...shared, _owner: "owner", _members: { owner: "owner", ann: "editor", bob: "editor" } }];
  renderHook(() => useCloudSync());
  await report("ann");
  expect(names()).toEqual(["Shared plan"]);
});

afterEach(async () => {
  await report(null);
  cleanup();
  vi.restoreAllMocks();
});

type Answer = { ok: true } | { ok: false; reason: string };
const REFUSED: Answer = { ok: false, reason: "the server refused it" };

/** The person signed in leaves the shared project; the answer is given by the test. */
function leave() {
  const answer = deferred<Answer>();
  drivers.at(-1)!.leaveProject.mockReturnValue(answer.promise);
  const result = leaveSharedProject(shared);
  expect(isLeaving(shared.id)).toBe(true);
  return {
    result,
    answer: (a: Answer) => act(async () => {
      answer.resolve(a);
      await result;
    }),
  };
}

describe("a Leave answered after its session has ended", () => {
  it.each([["made", { ok: true } as Answer], ["refused", REFUSED]])("%s: nothing is removed and nothing is said", async (_how, answer) => {
    const left = leave();
    await report("bob");
    await left.answer(answer);
    await wait();
    expect(messages()).toEqual([]);
    expect(names()).toEqual(["Shared plan"]);
    const [ann, bob] = drivers;
    expect(ann!.cancelPendingSave).not.toHaveBeenCalled();
    expect(bob!.removeFromProjectOrder).not.toHaveBeenCalled();
    expect(bob!.unsubscribed).toEqual([]);
    expect(await left.result).toBeNull();
  });

  it("made just before the session ends, and read just after: nothing is said", async () => {
    const answer = deferred<Answer>();
    drivers[0]!.leaveProject.mockReturnValue(answer.promise);
    const result = leaveSharedProject(shared);
    await act(async () => {
      answer.resolve({ ok: true });
      endSession(); // in the same step: the answer is given first
      await result;
    });
    expect(messages()).toEqual([]);
    expect(names()).toEqual(["Shared plan"]);
    expect(await result).toBeNull();
  });

  it("made, after the project's listener was refused: nothing more is said", async () => {
    const left = leave();
    act(() => drivers[0]!.refuseListener(shared.id));
    expect(names()).toEqual([]);
    await report("bob");
    await left.answer({ ok: true });
    await wait();
    expect(names()).toEqual(["Shared plan"]);
    expect(messages()).toEqual([]);
  });
});

describe("a Leave that is never answered", () => {
  it("ends with its session", async () => {
    const left = leave();
    await report(null);
    expect(await settled(left.result)).toBe(true);
    expect(await left.result).toBeNull();
    expect(isLeaving(shared.id)).toBe(false);
  });

  it("does not silence a loss of access in the next session", async () => {
    leave();
    await report("bob");
    act(() => drivers.at(-1)!.refuseListener(shared.id));
    expect(names()).toEqual([]);
    expect(messages()).toEqual([ACCESS_LOST]);
  });
});

describe("the mark of a Leave", () => {
  it("stays on until the listeners stop: a refusal while unsent changes are held says nothing", async () => {
    leave();
    const ann = drivers[0]!;
    ann.unsent = [{ projectId: shared.id, project: shared }];
    const gen = sessionGeneration();
    let refused = false;
    await act(async () => {
      const ended = onAuthReport(null);
      while (sessionGeneration() === gen) await Promise.resolve();
      for (let i = 0; i < 5; i++) await Promise.resolve(); // what the session's end started has run
      if (ann.unsubscribed.length === 0) {
        ann.refuseListener(shared.id);
        refused = true;
      }
      await ended;
    });
    expect(refused, "the listener was still on").toBe(true);
    expect(messages()).toEqual([]);
  });

  it("belongs to its own session: an earlier Leave's end leaves the next one's mark on", async () => {
    const earlier = leave();
    await report("bob");
    const next = leave();
    await earlier.answer(REFUSED);
    expect(isLeaving(shared.id)).toBe(true);
    await next.answer({ ok: true });
    expect(isLeaving(shared.id)).toBe(false);
    expect(messages()).toEqual(["You left “Shared plan”."]);
  });
});

/** The first 2 s after a load show no sync error, by design. */
const pastTheGrace = () => wait(2050);

describe("a write answered after its session has ended", () => {
  const annsPlan = async () => {
    let plan!: Project;
    await act(async () => {
      plan = useProjectStore.getState().addProject("New plan", "ann");
    });
    return plan;
  };

  it("a save refused says nothing; refused in its own session, it says so", async () => {
    await report("bob");
    await pastTheGrace();
    act(() => drivers[0]!.refuseWrite());
    expect(messages()).toEqual([]);
    act(() => drivers[1]!.refuseWrite());
    expect(messages()).toEqual([SYNC_ERROR]);
  });

  it("a save refused while the sign-out's steps still run says nothing", async () => {
    await pastTheGrace();
    const connectAi = deferred<void>();
    aiEnd.hold = connectAi.promise;
    const before = aiEnd.calls;
    const ended = onAuthReport(null);
    await wait();
    expect(aiEnd.calls, "the steps are at the Connect AI end").toBe(before + 1);
    expect(useSessionStore.getState().user?.uid, "and not past it").toBe("ann");
    act(() => drivers[0]!.refuseWrite());
    expect(messages()).toEqual([]);
    await act(async () => {
      connectAi.resolve();
      await ended;
    });
    expect(messages()).toEqual([]);
  });

  it("a create refused removes nothing and says nothing", async () => {
    const answer = deferred<void>();
    drivers[0]!.create.mockReturnValue(answer.promise);
    const plan = await annsPlan();
    listed.projects = [...listed.projects, { ...plan, _owner: "ann", _members: { ann: "owner", bob: "editor" } }];
    await report("bob");
    await pastTheGrace();
    await act(async () => answer.reject({ code: "permission-denied" }));
    expect(names()).toContain("New plan");
    expect(messages()).toEqual([]);
    expect(drivers[0]!.cancelPendingSave).toHaveBeenCalledTimes(1); // the create's own, before it was sent
  });

  it("a create made adds no listener", async () => {
    const answer = deferred<void>();
    drivers[0]!.create.mockReturnValue(answer.promise);
    const plan = await annsPlan();
    await report("bob");
    act(() => useProjectStore.setState((s) => ({ projects: [...s.projects, plan] })));
    await act(async () => answer.resolve());
    expect(drivers[1]!.subscribeToProject.mock.calls.map((c) => c[0])).toEqual([shared.id]);
  });

  it("a delete refused says nothing", async () => {
    const answer = deferred<void>();
    drivers[0]!.remove.mockReturnValue(answer.promise);
    act(() => useProjectStore.getState().deleteProject(shared.id));
    await report("bob");
    await pastTheGrace();
    await act(async () => answer.reject({ code: "permission-denied" }));
    expect(messages()).toEqual([]);
  });

  it("control: a create and a delete refused in their own session say so, and the create is taken back", async () => {
    await pastTheGrace();
    drivers[0]!.create.mockRejectedValue({ code: "permission-denied" });
    await annsPlan();
    await wait();
    expect(names()).toEqual(["Shared plan"]);
    expect(messages()).toEqual([SYNC_ERROR]);
    drivers[0]!.remove.mockRejectedValue({ code: "permission-denied" });
    act(() => useProjectStore.getState().deleteProject(shared.id));
    await wait();
    expect(messages()).toEqual([SYNC_ERROR, SYNC_ERROR]);
  });
});
