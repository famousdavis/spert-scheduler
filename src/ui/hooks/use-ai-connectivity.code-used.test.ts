// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// The panel's "code was used" line (v0.94.0), at its source: the real hook over a Firestore fake keyed by path, whose
// session document this file changes as the server does when a code is used. The time is this browser's clock, faked.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";

const server = vi.hoisted(() => ({
  docs: new Map<string, Record<string, unknown>>(),
  writes: [] as unknown[],
  listeners: new Map<string, { next: (s: unknown) => void; error: (e: unknown) => void }>(),
}));

vi.mock("firebase/firestore", () => {
  const STAMP = { seconds: 1_600_000_000, nanoseconds: 123_456_000 };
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
    getDocFromServer: async (ref: { path: string }) => snapOf(ref.path),
    setDoc: async (ref: { path: string }, data: Record<string, unknown>) => {
      server.writes.push(data);
      server.docs.set(ref.path, { ...data, ...(data.createdAt === SENTINEL ? { createdAt: { ...STAMP } } : {}) });
    },
    updateDoc: async (ref: { path: string }, data: Record<string, unknown>) => {
      server.writes.push(data);
      server.docs.set(ref.path, { ...server.docs.get(ref.path), ...data });
    },
    deleteDoc: async (ref: { path: string }) => {
      server.docs.delete(ref.path);
    },
    onSnapshot: (ref: { path: string }, next: (s: unknown) => void, error: (e: unknown) => void) => {
      server.listeners.set(ref.path, { next, error });
      return () => server.listeners.delete(ref.path);
    },
  };
});
vi.mock("@infrastructure/firebase/firebase", () => ({
  db: { __db: true },
  isFirebaseAvailable: true,
  getTeardownAiSession: () => async () => ({}),
}));

import { useAiConnectivity } from "./use-ai-connectivity";
import { AI_SESSION_CREATED_KEY, AI_SESSION_ID_KEY } from "@app/ai-connectivity-constants";
import type { Project } from "@domain/models/types";

const project = { id: "P1", name: "Beta", scenarios: [] } as unknown as Project;
const OLD = "sess-old";
const NOW = new Date(2026, 11, 22, 12, 41, 0);
const LATER = new Date(2026, 11, 22, 15, 5, 0);
const pathOf = (id: string) => `anonymous_sessions/${id}`;
const errors: unknown[] = [];

/** A live session this browser created and stored, opened for `openProductId`. */
function seedStored(over: Record<string, unknown> = {}) {
  const stamp = { seconds: 1_600_000_000, nanoseconds: 123_456_000 };
  server.docs.set(pathOf(OLD), {
    createdAt: { ...stamp },
    consentRead: true,
    openProductId: "P1",
    lastSeq: 0,
    expiresAt: { toDate: () => new Date(Date.now() + 1_000_000) },
    ...over,
  });
  localStorage.setItem(AI_SESSION_ID_KEY, OLD);
  localStorage.setItem(AI_SESSION_CREATED_KEY, JSON.stringify({ id: OLD, ...stamp }));
}

async function start() {
  const hook = renderHook(() =>
    useAiConnectivity({
      project,
      activeScenarioId: null,
      workCalendar: undefined,
      applyAiBatch: () => [],
      clearAiUndoFrame: () => {},
    }),
  );
  const begin = async () => {
    let ok: boolean | undefined;
    await act(async () => { ok = await hook.result.current.startSession(true); });
    expect(ok).toBe(true);
  };
  await begin();
  const state = () => hook.result.current.sessionState;
  const id = () => state().sessionId!;
  /** The server's document changes, and the listener hears of it. */
  const heard = (change: Record<string, unknown> = {}) => {
    const path = pathOf(id());
    server.docs.set(path, { ...server.docs.get(path), ...change });
    const data = server.docs.get(path);
    act(() => server.listeners.get(path)!.next({ exists: () => true, data: () => data }));
  };
  return { ...hook, begin, state, heard, id };
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  localStorage.clear();
  server.docs.clear();
  server.listeners.clear();
  server.writes.length = 0;
  errors.length = 0;
  for (const level of ["log", "info", "debug", "warn", "error"] as const) {
    vi.spyOn(console, level).mockImplementation((...args: unknown[]) => { errors.push(args); });
  }
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("a session just started", () => {
  it("says nothing until the code is used, and then says when", async () => {
    const { state, heard } = await start();
    expect(state().codeUsed ?? null).toBeNull();
    heard();
    expect(state().codeUsed ?? null).toBeNull();
    heard({ tokenHash: "hash-one" });
    expect(state().codeUsed).toEqual({ at: NOW });
  });

  it("keeps that time while nothing new is used, whatever else the document says", async () => {
    const { state, heard } = await start();
    heard({ tokenHash: "hash-one" });
    vi.setSystemTime(LATER);
    heard({ lastSeq: 4, aiLastSeenAt: { toDate: () => LATER } });
    expect(state().aiConnected).toBe(true);
    expect(state().codeUsed).toEqual({ at: NOW });
  });

  it("a second pairing replaces it with the new time", async () => {
    const { state, heard } = await start();
    heard({ tokenHash: "hash-one" });
    vi.setSystemTime(LATER);
    heard({ tokenHash: "hash-two" });
    expect(state().codeUsed).toEqual({ at: LATER });
  });

  it("closing the panel (clearNotice) does not take it away", async () => {
    const { state, heard, result } = await start();
    heard({ tokenHash: "hash-one" });
    act(() => result.current.clearNotice());
    expect(state().codeUsed).toEqual({ at: NOW });
  });
});

describe("a session carried on with", () => {
  it("whose code was used before says so without a time, and the listener's first answer adds none", async () => {
    seedStored({ tokenHash: "hash-one" });
    const { state, heard, id } = await start();
    expect(id()).toBe(OLD);
    expect(state().codeUsed).toEqual({ at: null });
    heard();
    expect(state().codeUsed).toEqual({ at: null });
  });

  it("then says when the code is used again", async () => {
    seedStored({ tokenHash: "hash-one" });
    const { state, heard } = await start();
    heard();
    vi.setSystemTime(LATER);
    heard({ tokenHash: "hash-two" });
    expect(state().codeUsed).toEqual({ at: LATER });
  });

  it("whose code was never used says nothing, and the first use shows its time even in the listener's first answer", async () => {
    seedStored();
    const { state, heard, id } = await start();
    expect(id()).toBe(OLD);
    expect(state().codeUsed ?? null).toBeNull();
    heard({ tokenHash: "hash-one" });
    expect(state().codeUsed).toEqual({ at: NOW });
  });

  it("a new session in place of one for another project says nothing of that one's code", async () => {
    seedStored({ tokenHash: "hash-one", openProductId: "P2" });
    const { state, id } = await start();
    expect(id()).not.toBe(OLD);
    expect(state().codeUsed ?? null).toBeNull();
  });
});

describe("the listener reconnecting", () => {
  async function reconnect(hook: Awaited<ReturnType<typeof start>>) {
    const path = pathOf(hook.id());
    const before = server.listeners.get(path);
    act(() => before!.error(new Error("unavailable")));
    vi.setSystemTime(LATER);
    await act(async () => { await vi.advanceTimersByTimeAsync(5_000); });
    expect(server.listeners.get(path)).not.toBe(before);
  }

  it("keeps the time it had: the same use is not said again", async () => {
    const hook = await start();
    hook.heard({ tokenHash: "hash-one" });
    await reconnect(hook);
    hook.heard();
    expect(hook.state().codeUsed).toEqual({ at: NOW });
  });

  it("shows a use it missed in between, by the time it hears of it", async () => {
    const hook = await start();
    hook.heard({ tokenHash: "hash-one" });
    await reconnect(hook);
    const heardAt = new Date();
    hook.heard({ tokenHash: "hash-two" });
    expect(hook.state().codeUsed).toEqual({ at: heardAt });
    expect(heardAt.getTime()).toBeGreaterThan(NOW.getTime());
  });
});

describe("the session's end", () => {
  it("Disconnect takes the line away, and the next session starts without one", async () => {
    const { state, heard, result, begin } = await start();
    heard({ tokenHash: "hash-one" });
    await act(async () => { await result.current.stopSession(); });
    expect(state().codeUsed ?? null).toBeNull();
    await begin();
    expect(state().codeUsed ?? null).toBeNull();
    // The same mark on the new session's document is a use of the new code: nothing is remembered from before.
    heard({ tokenHash: "hash-one" });
    expect(state().codeUsed).toEqual({ at: NOW });
  });

  it("the session's document going away takes it away too", async () => {
    const { state, heard, id } = await start();
    heard({ tokenHash: "hash-one" });
    const path = pathOf(id());
    act(() => server.listeners.get(path)!.next({ exists: () => false, data: () => undefined, metadata: { fromCache: false } }));
    expect(state().sessionId).toBeNull();
    expect(state().codeUsed ?? null).toBeNull();
  });
});

it("the mark itself is never written, stored, logged or put in the state", async () => {
  const MARK = "mark-never-to-be-seen";
  seedStored({ tokenHash: MARK });
  const { state, heard } = await start();
  heard();
  heard({ tokenHash: `${MARK}-2` });
  await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
  const seen = JSON.stringify([state(), { ...localStorage }, server.writes, errors]);
  expect(seen).not.toContain(MARK);
  // Must-find control: the same reading does see what is stored.
  expect(seen).toContain(OLD);
});
