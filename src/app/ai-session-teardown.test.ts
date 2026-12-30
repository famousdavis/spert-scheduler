// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// B-04 — the React-free Connect AI teardown used by sign-out. Proves it calls
// the server teardownAiSession Cloud Function with the stored session id and
// clears the local session, and that a failed/offline server call parks a retry
// marker (the state AiTeardownBanner reads) instead of silently dropping — and
// that a second call with no session id does NOT erase that marker.

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

const { callableMock, getTeardownMock, deleteDocMock } = vi.hoisted(() => ({
  callableMock: vi.fn((_arg?: unknown) => Promise.resolve({ data: { success: true } })),
  getTeardownMock: vi.fn(),
  deleteDocMock: vi.fn((_ref?: unknown) => Promise.resolve()),
}));

vi.mock("@infrastructure/firebase/firebase", () => ({
  db: { __fake: "db" },
  isFirebaseAvailable: true,
  getTeardownAiSession: getTeardownMock,
}));

vi.mock("firebase/firestore", () => ({
  doc: (_db: unknown, ...segs: string[]) => ({ path: segs.join("/") }),
  // A promise of its own: `vi.fn` handles the rejection of the one it returns, and would hide one nobody handles.
  deleteDoc: (ref: unknown) => deleteDocMock(ref).then((v) => v),
}));

import {
  endAiSessionForSignOut,
  endEarlierAiSession,
  retryPendingAiTeardown,
  getPendingAiTeardownSessionId,
  clearPendingAiTeardown,
} from "./ai-session-teardown";
import { openSessionState } from "./ai-open-sessions";
import {
  AI_SESSION_ID_KEY,
  AI_CONSENT_KEY,
  AI_LAST_SEQ_PREFIX,
  AI_OPEN_PREFIX,
  AI_TEARDOWN_PENDING_KEY,
} from "./ai-connectivity-constants";

const SID = "123e4567-e89b-42d3-a456-426614174000";

/** A teardown never rejects. If one did, the test would go red: the result it expects never comes. */
const unexpected = (e: unknown) => console.error("a teardown rejected:", e);

function setOnline(value: boolean) {
  Object.defineProperty(navigator, "onLine", { configurable: true, value });
}

function seedSession() {
  localStorage.setItem(AI_SESSION_ID_KEY, SID);
  localStorage.setItem(AI_CONSENT_KEY, JSON.stringify({ version: 1, read: true }));
  localStorage.setItem(AI_LAST_SEQ_PREFIX + SID, "7");
}

beforeEach(() => {
  localStorage.clear();
  callableMock.mockReset().mockResolvedValue({ data: { success: true } });
  getTeardownMock.mockReset().mockReturnValue(callableMock);
  deleteDocMock.mockReset().mockResolvedValue(undefined);
  setOnline(true);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  setOnline(true);
});

describe("endAiSessionForSignOut", () => {
  it("calls teardownAiSession with the stored session id and clears local keys", async () => {
    seedSession();

    const result = await endAiSessionForSignOut();

    expect(callableMock).toHaveBeenCalledWith({ sessionId: SID });
    expect(deleteDocMock.mock.calls[0]?.[0]).toEqual({
      path: `anonymous_sessions/${SID}/snapshot/current`,
    });
    expect(localStorage.getItem(AI_SESSION_ID_KEY)).toBeNull();
    expect(localStorage.getItem(AI_CONSENT_KEY)).toBeNull();
    expect(localStorage.getItem(AI_LAST_SEQ_PREFIX + SID)).toBeNull();
    expect(result).toEqual({ attempted: true, serverOk: true });
    expect(getPendingAiTeardownSessionId()).toBeNull();
  });

  it("parks a retry marker when the server call fails, but still clears local keys", async () => {
    seedSession();
    callableMock.mockRejectedValue(new Error("unavailable"));

    const result = await endAiSessionForSignOut();

    expect(result).toEqual({ attempted: true, serverOk: false });
    expect(localStorage.getItem(AI_SESSION_ID_KEY)).toBeNull();
    expect(getPendingAiTeardownSessionId()).toBe(SID);
  });

  it("fails fast and parks a marker when offline (no server call)", async () => {
    seedSession();
    setOnline(false);

    const result = await endAiSessionForSignOut();

    expect(result).toEqual({ attempted: true, serverOk: false });
    expect(callableMock).not.toHaveBeenCalled();
    expect(deleteDocMock).not.toHaveBeenCalled();
    expect(getPendingAiTeardownSessionId()).toBe(SID);
  });

  it("is a no-op with no stored session and PRESERVES a parked marker", async () => {
    localStorage.setItem(AI_TEARDOWN_PENDING_KEY, "sid-parked");

    const result = await endAiSessionForSignOut();

    expect(result).toEqual({ attempted: false, serverOk: true });
    expect(callableMock).not.toHaveBeenCalled();
    expect(getPendingAiTeardownSessionId()).toBe("sid-parked");
  });

  it("keeps the failure marker on the second call with no session id (double-call)", async () => {
    seedSession();
    callableMock.mockRejectedValue(new Error("offline"));
    const first = await endAiSessionForSignOut();
    expect(first.serverOk).toBe(false);
    expect(getPendingAiTeardownSessionId()).toBe(SID);
    expect(localStorage.getItem(AI_SESSION_ID_KEY)).toBeNull();

    // The registered cleanup runs again after firebaseSignOut fires
    // onAuthStateChanged(null); another tab shares localStorage. No id now.
    const second = await endAiSessionForSignOut();

    expect(second).toEqual({ attempted: false, serverOk: true });
    expect(getPendingAiTeardownSessionId()).toBe(SID);
  });

  it("does not hang when the server call is never answered; parks the marker at the 10 s limit, not before", async () => {
    seedSession();
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => {});
    callableMock.mockReturnValue(new Promise<never>(() => { /* never answered */ }));
    let result: unknown = null;
    endAiSessionForSignOut().then((r) => { result = r; }).catch(unexpected);
    await vi.advanceTimersByTimeAsync(9_999);
    expect([result, getPendingAiTeardownSessionId()]).toEqual([null, null]);
    await vi.advanceTimersByTimeAsync(1);
    expect(result).toEqual({ attempted: true, serverOk: false });
    expect(getPendingAiTeardownSessionId()).toBe(SID);
  });
});

/** What a teardown does with the snapshot's own delete: it is asked for first, and nothing waits for its answer. */
describe("the snapshot's delete is not waited for", () => {
  const unhandled = vi.fn();
  beforeEach(() => {
    vi.useFakeTimers(); // no time passes here: whatever waits for the 10 s limit is not done
    unhandled.mockReset();
    process.on("unhandledRejection", unhandled);
  });
  afterEach(() => {
    process.off("unhandledRejection", unhandled);
  });

  const ANSWERS: [string, () => Promise<void>][] = [
    ["never answered", () => new Promise<void>(() => {})],
    ["refused", () => Promise.reject(new Error("permission-denied"))],
    ["throws at once", () => { throw new Error("failed-precondition"); }],
  ];
  /** Every use of the server call: what starts it, and whether it reports a confirmed end. */
  const USES: [string, () => Promise<boolean>][] = [
    ["a sign-out", async () => {
      seedSession();
      localStorage.setItem(AI_OPEN_PREFIX + SID, "open"); // it went live, so its key goes with its end
      return (await endAiSessionForSignOut()).serverOk;
    }],
    ["Connect AI starting in another project", () => endEarlierAiSession(SID)],
    ["a later try", () => {
      localStorage.setItem(AI_TEARDOWN_PENDING_KEY, SID);
      return retryPendingAiTeardown();
    }],
  ];

  describe.each(USES)("%s", (_use, start) => {
    it.each(ANSWERS)("%s: the server is called at once, and the session ends", async (_how, answer) => {
      const order: string[] = [];
      deleteDocMock.mockImplementation(() => {
        order.push("delete");
        return answer();
      });
      callableMock.mockImplementation(async () => {
        order.push("call");
        return { data: { success: true } };
      });
      let ended: boolean | null = null;
      start().then((ok) => { ended = ok; }).catch(unexpected);
      await vi.advanceTimersByTimeAsync(0);
      expect(order).toEqual(["delete", "call"]);
      expect(ended).toBe(true);
      expect(getPendingAiTeardownSessionId()).toBeNull();
      expect(openSessionState(SID)).toBeNull();
      vi.useRealTimers();
      await new Promise((r) => setTimeout(r, 0)); // a rejection nobody handles is reported by now
      expect(unhandled).not.toHaveBeenCalled();
    });
  });

  it("a sign-out, the server call fails: it is reported at once, and the marker is set, with the delete unanswered", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    seedSession();
    deleteDocMock.mockReturnValue(new Promise<void>(() => {}));
    callableMock.mockRejectedValue(new Error("unavailable"));
    let result: unknown = null;
    endAiSessionForSignOut().then((r) => { result = r; }).catch(unexpected);
    await vi.advanceTimersByTimeAsync(0);
    expect(deleteDocMock).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ attempted: true, serverOk: false });
    expect(getPendingAiTeardownSessionId()).toBe(SID);
  });
});

describe("retryPendingAiTeardown", () => {
  it("clears the marker when the retried server call succeeds", async () => {
    localStorage.setItem(AI_TEARDOWN_PENDING_KEY, SID);

    const ok = await retryPendingAiTeardown();

    expect(ok).toBe(true);
    expect(callableMock).toHaveBeenCalledWith({ sessionId: SID });
    expect(getPendingAiTeardownSessionId()).toBeNull();
  });

  it("keeps the marker when the retry still fails", async () => {
    localStorage.setItem(AI_TEARDOWN_PENDING_KEY, SID);
    callableMock.mockRejectedValue(new Error("still offline"));

    const ok = await retryPendingAiTeardown();

    expect(ok).toBe(false);
    expect(getPendingAiTeardownSessionId()).toBe(SID);
  });

  it("is a no-op with nothing pending", async () => {
    const ok = await retryPendingAiTeardown();
    expect(ok).toBe(true);
    expect(callableMock).not.toHaveBeenCalled();
  });
});

describe("clearPendingAiTeardown", () => {
  it("removes the marker", () => {
    localStorage.setItem(AI_TEARDOWN_PENDING_KEY, SID);
    clearPendingAiTeardown();
    expect(getPendingAiTeardownSessionId()).toBeNull();
  });
});
