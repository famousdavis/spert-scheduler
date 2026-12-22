// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// Connect AI carries on only with a session this browser created, recognised by the `createdAt` the server gave its
// document. The real hook, record and teardown modules over a Firestore fake keyed by path: every write and listener is
// logged with its path, so "nothing was written to that session" is asserted over all of them. The fake server's
// timestamps are set by the test and are nowhere near this machine's clock.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";

type Data = Record<string, unknown>;
interface Snap {
  exists: () => boolean;
  data: () => Data | undefined;
}

const server = vi.hoisted(() => ({
  docs: new Map<string, Record<string, unknown>>(),
  /** Writes and listeners, "kind path". Reads are kept apart. */
  touched: [] as string[],
  reads: [] as string[],
  listeners: new Map<string, (s: unknown) => void>(),
  stamp: { seconds: 0, nanoseconds: 0 },
  /** Runs before a read is answered; may throw, or wait. */
  beforeRead: (async () => {}) as (path: string) => Promise<void>,
  call: null as unknown as ReturnType<typeof vi.fn<(arg: { sessionId: string }) => Promise<unknown>>>,
}));

vi.mock("firebase/firestore", () => {
  const SENTINEL = { __serverTimestamp: true };
  const at = (_db: unknown, ...segs: string[]) => ({ path: segs.join("/") });
  const snapOf = (path: string) => {
    const data = server.docs.get(path);
    return { exists: () => data !== undefined, data: () => data };
  };
  return {
    doc: at,
    collection: at,
    query: (col: unknown) => col,
    where: () => ({}),
    orderBy: () => ({}),
    serverTimestamp: () => SENTINEL,
    getDocFromServer: async (ref: { path: string }) => {
      server.reads.push(ref.path);
      await server.beforeRead(ref.path);
      return snapOf(ref.path);
    },
    setDoc: async (ref: { path: string }, data: Record<string, unknown>) => {
      server.touched.push(`set ${ref.path}`);
      server.docs.set(ref.path, { ...data, ...(data.createdAt === SENTINEL ? { createdAt: { ...server.stamp } } : {}) });
    },
    updateDoc: async (ref: { path: string }, data: Record<string, unknown>) => {
      server.touched.push(`update ${ref.path}`);
      server.docs.set(ref.path, { ...server.docs.get(ref.path), ...data });
    },
    deleteDoc: async (ref: { path: string }) => {
      server.touched.push(`delete ${ref.path}`);
      server.docs.delete(ref.path);
    },
    onSnapshot: (ref: { path: string }, onNext: (s: unknown) => void) => {
      server.touched.push(`listen ${ref.path}`);
      server.listeners.set(ref.path, onNext);
      return () => server.listeners.delete(ref.path);
    },
  };
});
vi.mock("@infrastructure/firebase/firebase", () => ({
  db: { __db: true },
  isFirebaseAvailable: true,
  getTeardownAiSession: () => server.call,
}));

import { useAiConnectivity } from "./use-ai-connectivity";
import {
  AI_END_LIST_KEY,
  AI_LAST_SEQ_PREFIX,
  AI_SESSION_CREATED_KEY,
  AI_SESSION_ID_KEY,
  AI_TEARDOWN_PENDING_KEY,
  clearAiConnectivityKeys,
} from "@app/ai-connectivity-constants";
import type { Project } from "@domain/models/types";

const project = { id: "P1", name: "Beta", scenarios: [] } as unknown as Project;
const STAMP = { seconds: 1_600_000_000, nanoseconds: 123_456_000 };
const OLD = "sess-old";
const pathOf = (id: string) => `anonymous_sessions/${id}`;
const touchedOn = (id: string) => server.touched.filter((t) => t.includes(pathOf(id)));
const list = (): string[] => JSON.parse(localStorage.getItem(AI_END_LIST_KEY) ?? "[]") as string[];
const record = (): unknown => JSON.parse(localStorage.getItem(AI_SESSION_CREATED_KEY) ?? "null");
const storedId = () => localStorage.getItem(AI_SESSION_ID_KEY);
const endedIds = () => server.call.mock.calls.map(([arg]) => arg.sessionId);

/** A live document at `id`, and that id stored here. No record is stored. */
function seed(id: string, over: Data = {}) {
  server.docs.set(pathOf(id), {
    createdAt: { ...STAMP },
    consentRead: true,
    openProductId: "P1",
    lastSeq: 0,
    expiresAt: { toDate: () => new Date(Date.now() + 1_000_000) },
    ...over,
  });
  localStorage.setItem(AI_SESSION_ID_KEY, id);
}
const storeRecord = (value: unknown) => localStorage.setItem(AI_SESSION_CREATED_KEY, JSON.stringify(value));

async function start() {
  const hook = renderHook(() =>
    useAiConnectivity({
      project,
      activeScenarioId: null,
      workCalendar: undefined,
      applyAiBatch: () => [],
      clearAiUndoFrame: () => {},
      projectName: (id) => (id === "P2" ? "Alpha" : "Beta"),
    }),
  );
  let ok: boolean | undefined;
  await act(async () => {
    ok = await hook.result.current.startSession(true);
  });
  return { ...hook, ok };
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  server.docs.clear();
  server.listeners.clear();
  server.touched.length = 0;
  server.reads.length = 0;
  server.stamp = { ...STAMP };
  server.beforeRead = async () => {};
  server.call = vi.fn<(arg: { sessionId: string }) => Promise<unknown>>().mockRejectedValue(new Error("unavailable"));
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("recording a new session", () => {
  it("stores the id and the createdAt the server answers with", async () => {
    const { ok } = await start();
    expect(ok).toBe(true);
    expect(server.reads).toEqual([pathOf(storedId()!)]);
    expect(record()).toEqual({ id: storedId(), ...STAMP });
  });

  it("stores nothing when that read fails, and the session works until the page goes", async () => {
    server.beforeRead = async () => {
      throw new Error("unavailable");
    };
    const { ok, result } = await start();
    const id = storedId()!;
    expect(ok).toBe(true);
    expect(localStorage.getItem(AI_SESSION_CREATED_KEY)).toBeNull();
    // Nothing to compare with: whatever createdAt its document shows, it stays live and is not discarded.
    act(() => server.listeners.get(pathOf(id))!({ exists: () => true, data: () => ({ createdAt: { seconds: 1, nanoseconds: 2 } }) } satisfies Snap));
    expect(result.current.sessionState.sessionActive).toBe(true);
    expect(list()).toEqual([]);
    expect(server.reads).toEqual([pathOf(id)]);
  });

  it("stores nothing when another tab's session took the stored id meanwhile, and the start goes on", async () => {
    server.beforeRead = async () => localStorage.setItem(AI_SESSION_ID_KEY, "other-tab");
    const { ok } = await start();
    expect(ok).toBe(true);
    expect(server.reads).toHaveLength(1);
    expect(localStorage.getItem(AI_SESSION_CREATED_KEY)).toBeNull();
    expect(storedId()).toBe("other-tab");
    expect(list()).toEqual([]);
  });

  it.each(["answers", "fails"])("signed out while it is read (the read %s): the new session is listed and ended", async (how) => {
    server.beforeRead = async () => {
      clearAiConnectivityKeys();
      if (how === "fails") throw new Error("terminated");
    };
    const { ok, result } = await start();
    expect(ok).toBe(false);
    expect(list()).toHaveLength(1);
    expect(endedIds()).toEqual(list());
    expect(result.current.sessionState.sessionActive).toBe(false);
    expect(server.listeners.size).toBe(0);
    expect(localStorage.getItem(AI_SESSION_CREATED_KEY)).toBeNull();
  });

  it("Disconnect forgets the record", async () => {
    const { result } = await start();
    expect(record()).not.toBeNull();
    await act(async () => {
      await result.current.stopSession();
    });
    expect(localStorage.getItem(AI_SESSION_CREATED_KEY)).toBeNull();
  });
});

describe("carrying on with the stored session", () => {
  it("carries on with the session this browser created", async () => {
    seed(OLD);
    storeRecord({ id: OLD, ...STAMP });
    const { ok, result } = await start();
    expect(ok).toBe(true);
    expect(result.current.sessionState.sessionId).toBe(OLD);
    expect(server.touched.filter((t) => t.startsWith("set "))).toEqual([]);
    expect(touchedOn(OLD)).toContain(`listen ${pathOf(OLD)}`);
    expect(list()).toEqual([]);
    expect(record()).toEqual({ id: OLD, ...STAMP });
  });

  const REFUSED: Array<[string, () => void]> = [
    ["other nanoseconds", () => storeRecord({ id: OLD, ...STAMP, nanoseconds: 123_457_000 })],
    ["other seconds", () => storeRecord({ id: OLD, ...STAMP, seconds: STAMP.seconds + 1 })],
    ["no record", () => {}],
    ["a record for another id", () => storeRecord({ id: "sess-other", ...STAMP })],
    ["an unreadable record", () => localStorage.setItem(AI_SESSION_CREATED_KEY, "{")],
    ["a document with no createdAt", () => {
      storeRecord({ id: OLD, ...STAMP });
      seed(OLD, { createdAt: undefined, openProductId: "P2", lastSeq: 9 });
    }],
  ];
  it.each(REFUSED)("%s: that session is never written to or listened to, a new one starts, and nothing is said", async (_name, arrange) => {
    // Opened for another project, with changes waiting, and live in another tab: none of it reaches the user.
    seed(OLD, { openProductId: "P2", lastSeq: 9, browserConnectedAt: { toDate: () => new Date() } });
    localStorage.setItem(AI_LAST_SEQ_PREFIX + OLD, "4");
    arrange();
    const { ok, result } = await start();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    const id = result.current.sessionState.sessionId!;
    expect(ok).toBe(true);
    expect(id).not.toBe(OLD);
    expect(storedId()).toBe(id);
    expect(touchedOn(OLD)).toEqual([]);
    expect(touchedOn(id)).toContain(`set ${pathOf(id)}/snapshot/current`);
    expect(result.current.sessionState.notice).toBeNull();
    expect(endedIds()).toEqual([OLD]);
    expect(list()).toEqual([OLD]);
    expect(localStorage.getItem(AI_LAST_SEQ_PREFIX + OLD)).toBeNull();
    expect(localStorage.getItem(AI_TEARDOWN_PENDING_KEY)).toBeNull();
    expect(record()).toEqual({ id, ...STAMP });
  });

  it("asks before it looks at the expiry: an expired session with no record is ended too", async () => {
    seed(OLD, { expiresAt: { toDate: () => new Date(Date.now() - 1) } });
    await start();
    expect(endedIds()).toEqual([OLD]);
  });

  it("a failed read stops the start and changes nothing", async () => {
    seed(OLD);
    storeRecord({ id: OLD, ...STAMP });
    localStorage.setItem(AI_LAST_SEQ_PREFIX + OLD, "4");
    server.beforeRead = async () => {
      throw new Error("unavailable");
    };
    const before = { ...localStorage };
    const { ok } = await start();
    expect(ok).toBe(false);
    expect(server.reads).toEqual([pathOf(OLD)]);
    expect({ ...localStorage }).toEqual(before);
    expect(server.touched).toEqual([]);
    expect(endedIds()).toEqual([]);
  });

  it("two sessions refused one after the other are both kept until each is ended", async () => {
    seed(OLD);
    const first = await start();
    const second = storedId()!;
    first.unmount();
    server.docs.get(pathOf(second))!.createdAt = { seconds: 9, nanoseconds: 9 };
    await start();
    expect(storedId()).not.toBe(second);
    expect(list()).toEqual([OLD, second]);
  });
});

describe("the live session's own document", () => {
  const deliver = (id: string, createdAt: unknown) =>
    act(() => server.listeners.get(pathOf(id))!({ exists: () => true, data: () => ({ createdAt }) } satisfies Snap));

  it("with another createdAt ends the session here; no heartbeat, snapshot or listener follows, and it is ended", async () => {
    const { result } = await start();
    const id = storedId()!;
    server.touched.length = 0;
    deliver(id, { ...STAMP, nanoseconds: 1 });
    expect(result.current.sessionState).toEqual({ sessionActive: false, aiConnected: false, consentRead: false, sessionId: null, notice: null });
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(server.touched).toEqual([]);
    expect(server.listeners.size).toBe(0);
    expect(list()).toEqual([id]);
    expect(endedIds()).toEqual([id]);
    expect(record()).toBeNull();
    expect(localStorage.getItem(AI_LAST_SEQ_PREFIX + id)).toBeNull();
  });

  it("is compared for a session carried on with, too", async () => {
    seed(OLD);
    storeRecord({ id: OLD, ...STAMP });
    const { result } = await start();
    deliver(OLD, { ...STAMP, seconds: 1 });
    expect(result.current.sessionState.sessionActive).toBe(false);
    expect(list()).toEqual([OLD]);
  });

  it("with the recorded createdAt goes on (control: the heartbeat and the snapshot are written)", async () => {
    const { result } = await start();
    const id = storedId()!;
    server.touched.length = 0;
    deliver(id, { ...STAMP });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(result.current.sessionState.sessionActive).toBe(true);
    expect(server.touched).toEqual(expect.arrayContaining([`update ${pathOf(id)}`, `set ${pathOf(id)}/snapshot/current`]));
    expect(list()).toEqual([]);
  });
});
