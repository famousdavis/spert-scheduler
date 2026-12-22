// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// v0.91.0 (owner's decision D2, 2026-11-29): starting Connect AI in a different project from the stored
// session's ENDS the earlier session on the server, unless another tab still holds it, and the panel
// says so in one line. Before v0.91.0 the earlier session, and its Read Mode snapshot, stayed on the
// relay until 7 days after the AI's last request, which the AI Privacy Notice §2.2 ("switching
// projects replaces the shared snapshot rather than adding to it") did not describe.
//
// The server teardown and the Web Lock module are mocked: these tests pin the hook's DECISION (end or
// leave, and which line), not the network. ai-session-lock.test.ts and the sign-out teardown tests
// cover those modules themselves.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

const fs = vi.hoisted(() => ({
  getDocFromServer: vi.fn(),
  updateDoc: vi.fn(),
  setDoc: vi.fn(),
  deleteDoc: vi.fn(),
  onSnapshot: vi.fn(() => () => {}),
}));

vi.mock("firebase/firestore", () => ({
  doc: vi.fn(() => ({ __ref: true })),
  collection: vi.fn(() => ({ __col: true })),
  query: vi.fn(() => ({ __query: true })),
  where: vi.fn(() => ({ __where: true })),
  orderBy: vi.fn(() => ({ __order: true })),
  serverTimestamp: vi.fn(() => ({ __ts: true })),
  getDocFromServer: fs.getDocFromServer,
  updateDoc: fs.updateDoc,
  setDoc: fs.setDoc,
  deleteDoc: fs.deleteDoc,
  onSnapshot: fs.onSnapshot,
}));

vi.mock("@infrastructure/firebase/firebase", () => ({
  db: { __db: true },
  isFirebaseAvailable: true,
  getTeardownAiSession: () => null,
}));

const teardownMock = vi.hoisted(() => ({
  endEarlierAiSession: vi.fn(() => Promise.resolve(true)),
  discardAiSession: vi.fn(),
}));
vi.mock("@app/ai-session-teardown", () => teardownMock);

const lockMock = vi.hoisted(() => ({
  queryLockedNames: vi.fn<() => Promise<Set<string> | null>>(),
  holdSessionLock: vi.fn<(id: string) => () => void>(),
}));
vi.mock("./ai-session-lock", () => ({
  sessionLockName: (id: string) => `spert-scheduler-ai:${id}`,
  queryLockedNames: lockMock.queryLockedNames,
  holdSessionLock: lockMock.holdSessionLock,
}));

import { useAiConnectivity } from "./use-ai-connectivity";
import { AI_SESSION_ID_KEY, AI_SESSION_CREATED_KEY, AI_LAST_SEQ_PREFIX } from "@app/ai-connectivity-constants";
import type { Project } from "@domain/models/types";

const BETA = { id: "P1", name: "Beta", scenarios: [] } as unknown as Project;
const NAMES: Record<string, string> = { P1: "Beta", P2: "Alpha" };

function makeParams(projectName: (id: string) => string | undefined = (id) => NAMES[id]) {
  return {
    project: BETA,
    activeScenarioId: null,
    workCalendar: undefined,
    applyAiBatch: vi.fn(() => []),
    clearAiUndoFrame: vi.fn(),
    projectName,
  };
}

/** The `createdAt` the stored session's document carries, and this browser's record of having created it. */
const CREATED_AT = { seconds: 1_700_000_000, nanoseconds: 123_000_000 };
function storeSession(id: string) {
  localStorage.setItem(AI_SESSION_ID_KEY, id);
  localStorage.setItem(AI_SESSION_CREATED_KEY, JSON.stringify({ id, ...CREATED_AT }));
}

/** The stored session's doc: opened for `openProductId`, last heartbeat `heartbeatAgoMs` ago. */
function storedSession(openProductId: string, opts: { lastSeq?: number; heartbeatAgoMs?: number } = {}) {
  const beat = opts.heartbeatAgoMs === undefined ? null : new Date(Date.now() - opts.heartbeatAgoMs);
  return {
    exists: () => true,
    data: () => ({
      createdAt: CREATED_AT,
      consentRead: true,
      openProductId,
      expiresAt: { toDate: () => new Date(Date.now() + 1_000_000) },
      lastSeq: opts.lastSeq ?? 0,
      browserConnectedAt: beat ? { toDate: () => beat } : undefined,
    }),
  };
}

async function start(params = makeParams()) {
  const hook = renderHook(() => useAiConnectivity(params));
  let ok: boolean | undefined;
  await act(async () => {
    ok = await hook.result.current.startSession(true);
  });
  return { ...hook, ok };
}

const ENDED =
  "Your earlier Connect AI session was for “Alpha”, so this is a new session for “Beta”. Give your AI the new code and tell it you are now in “Beta”.";
const WAITING = " Changes your AI sent for “Alpha” were not applied.";
const IN_USE =
  "Your Connect AI session for “Alpha” is still open in another tab, so this is a new session for “Beta”. Give your AI the new code.";

const release = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  fs.getDocFromServer.mockReset();
  fs.updateDoc.mockReset().mockResolvedValue(undefined);
  fs.setDoc.mockReset().mockResolvedValue(undefined);
  fs.deleteDoc.mockReset().mockResolvedValue(undefined);
  fs.onSnapshot.mockReset().mockReturnValue(() => {});
  teardownMock.endEarlierAiSession.mockClear();
  lockMock.queryLockedNames.mockReset().mockResolvedValue(new Set());
  release.mockReset();
  lockMock.holdSessionLock.mockReset().mockReturnValue(release);
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("ending the earlier project's session (v0.91.0)", () => {
  it("ends a stored session for another project that no tab holds, and names both projects", async () => {
    storeSession("sess-P2");
    fs.getDocFromServer.mockResolvedValue(storedSession("P2"));

    const { result, ok } = await start();

    expect(ok).toBe(true);
    expect(teardownMock.endEarlierAiSession).toHaveBeenCalledTimes(1);
    expect(teardownMock.endEarlierAiSession).toHaveBeenCalledWith("sess-P2");
    expect(result.current.sessionState.notice).toBe(ENDED);
    // The new session is a different one, bound to the open project.
    expect(localStorage.getItem(AI_SESSION_ID_KEY)).not.toBe("sess-P2");
    expect(fs.setDoc).toHaveBeenCalled();
  });

  it("says the AI's unapplied changes are lost when the relay's counter is past this browser's cursor", async () => {
    storeSession("sess-P2");
    localStorage.setItem(AI_LAST_SEQ_PREFIX + "sess-P2", "1");
    fs.getDocFromServer.mockResolvedValue(storedSession("P2", { lastSeq: 3 }));

    const { result } = await start();

    expect(teardownMock.endEarlierAiSession).toHaveBeenCalledWith("sess-P2");
    expect(result.current.sessionState.notice).toBe(ENDED + WAITING);
  });

  it("leaves a session another tab still holds, and says it is still open there", async () => {
    storeSession("sess-P2");
    lockMock.queryLockedNames.mockResolvedValue(new Set(["spert-scheduler-ai:sess-P2"]));
    fs.getDocFromServer.mockResolvedValue(storedSession("P2", { lastSeq: 3 }));

    const { result } = await start();

    expect(teardownMock.endEarlierAiSession).not.toHaveBeenCalled();
    expect(result.current.sessionState.notice).toBe(IN_USE);
  });

  it("ends it when Web Locks work and the heartbeat is fresh: this tab left the project seconds ago", async () => {
    storeSession("sess-P2");
    fs.getDocFromServer.mockResolvedValue(storedSession("P2", { heartbeatAgoMs: 5_000 }));

    await start();

    expect(teardownMock.endEarlierAiSession).toHaveBeenCalledWith("sess-P2");
  });

  it("without Web Locks, a heartbeat under 90 s means another tab: left running", async () => {
    storeSession("sess-P2");
    lockMock.queryLockedNames.mockResolvedValue(null);
    fs.getDocFromServer.mockResolvedValue(storedSession("P2", { heartbeatAgoMs: 30_000 }));

    const { result } = await start();

    expect(teardownMock.endEarlierAiSession).not.toHaveBeenCalled();
    expect(result.current.sessionState.notice).toBe(IN_USE);
  });

  it("without Web Locks, a heartbeat 90 s old or more means no tab: ended", async () => {
    storeSession("sess-P2");
    lockMock.queryLockedNames.mockResolvedValue(null);
    fs.getDocFromServer.mockResolvedValue(storedSession("P2", { heartbeatAgoMs: 120_000 }));

    const { result } = await start();

    expect(teardownMock.endEarlierAiSession).toHaveBeenCalledWith("sess-P2");
    expect(result.current.sessionState.notice).toBe(ENDED);
  });

  it("ends the session of a project that no longer exists, with no line (it cannot be named)", async () => {
    storeSession("sess-gone");
    fs.getDocFromServer.mockResolvedValue(storedSession("P9"));

    const { result } = await start(makeParams(() => undefined));

    expect(teardownMock.endEarlierAiSession).toHaveBeenCalledWith("sess-gone");
    expect(result.current.sessionState.notice).toBeNull();
  });

  it("resumes a stored session for THIS project untouched: nothing ended, no line (control)", async () => {
    storeSession("sess-P1");
    fs.getDocFromServer.mockResolvedValue(storedSession("P1"));

    const { result, ok } = await start();

    expect(ok).toBe(true);
    expect(teardownMock.endEarlierAiSession).not.toHaveBeenCalled();
    expect(lockMock.queryLockedNames).not.toHaveBeenCalled();
    expect(result.current.sessionState.notice).toBeNull();
    expect(localStorage.getItem(AI_SESSION_ID_KEY)).toBe("sess-P1");
  });

  it("starts with no stored session: nothing to end, no line (control)", async () => {
    const { result, ok } = await start();

    expect(ok).toBe(true);
    expect(teardownMock.endEarlierAiSession).not.toHaveBeenCalled();
    expect(result.current.sessionState.notice).toBeNull();
  });
});

describe("the live session's Web Lock and the panel's line (v0.91.0)", () => {
  it("holds the new session's lock while it is live and releases it at Disconnect", async () => {
    storeSession("sess-P2");
    fs.getDocFromServer.mockResolvedValue(storedSession("P2"));

    const { result } = await start();
    const live = result.current.sessionState.sessionId;

    expect(lockMock.holdSessionLock).toHaveBeenCalledWith(live);
    expect(release).not.toHaveBeenCalled();
    await act(async () => {
      await result.current.stopSession();
    });
    expect(release).toHaveBeenCalledTimes(1);
    expect(result.current.sessionState.notice).toBeNull();
  });

  it("releases the lock when the project page unmounts (leaving the project)", async () => {
    const { unmount } = await start();
    expect(lockMock.holdSessionLock).toHaveBeenCalledTimes(1);
    unmount();
    expect(release).toHaveBeenCalledTimes(1);
  });

  it("clearNotice forgets the line (the panel closed) and leaves the session live", async () => {
    storeSession("sess-P2");
    fs.getDocFromServer.mockResolvedValue(storedSession("P2"));

    const { result } = await start();
    expect(result.current.sessionState.notice).toBe(ENDED);
    act(() => result.current.clearNotice());
    expect(result.current.sessionState.notice).toBeNull();
    expect(result.current.sessionState.sessionActive).toBe(true);
  });
});
