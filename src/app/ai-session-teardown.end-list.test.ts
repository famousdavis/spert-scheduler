// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// The silent list (`AI_END_LIST_KEY`): sessions Connect AI will not carry on with, ended by the Cloud Function alone and
// retried until that call has succeeded. The real teardown and record modules; the callable and Firestore are fakes.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({
  call: vi.fn<(arg: { sessionId: string }) => Promise<unknown>>(),
  getCallable: vi.fn<() => unknown>(),
  deleteDoc: vi.fn<(ref: unknown) => Promise<void>>(),
}));

vi.mock("@infrastructure/firebase/firebase", () => ({
  db: { __fake: "db" },
  isFirebaseAvailable: true,
  getTeardownAiSession: fake.getCallable,
}));
vi.mock("firebase/firestore", () => ({
  doc: (_db: unknown, ...segs: string[]) => ({ path: segs.join("/") }),
  deleteDoc: fake.deleteDoc,
}));

import {
  AI_TEARDOWN_CHANGED_EVENT,
  discardAiSession,
  endAiSessionForSignOut,
  getPendingAiTeardownSessionId,
  retryPendingAiTeardown,
} from "./ai-session-teardown";
import {
  AI_END_LIST_KEY,
  AI_LAST_SEQ_PREFIX,
  AI_SESSION_CREATED_KEY,
  AI_SESSION_ID_KEY,
  AI_TEARDOWN_PENDING_KEY,
} from "./ai-connectivity-constants";

const list = (): unknown => JSON.parse(localStorage.getItem(AI_END_LIST_KEY) ?? "[]");
const setList = (...ids: string[]) => localStorage.setItem(AI_END_LIST_KEY, JSON.stringify(ids));
const calledIds = () => fake.call.mock.calls.map(([arg]) => arg.sessionId);
/** Every queued promise job, without moving any timer. */
const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};
const never = () => new Promise<never>(() => {});

function setOnline(value: boolean) {
  Object.defineProperty(navigator, "onLine", { configurable: true, value });
}

beforeEach(() => {
  localStorage.clear();
  fake.call.mockReset().mockResolvedValue({ data: { success: true } });
  fake.getCallable.mockReset().mockReturnValue(fake.call);
  fake.deleteDoc.mockReset().mockResolvedValue(undefined);
  setOnline(true);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  setOnline(true);
});

describe("discarding a session", () => {
  it("lists the id before the call goes out, and forgets its own record and cursor only", () => {
    localStorage.setItem(AI_SESSION_CREATED_KEY, JSON.stringify({ id: "s1", seconds: 5, nanoseconds: 6 }));
    localStorage.setItem(AI_LAST_SEQ_PREFIX + "s1", "3");
    localStorage.setItem(AI_LAST_SEQ_PREFIX + "s2", "4");
    let listedAtCall: unknown;
    fake.call.mockImplementation(() => {
      listedAtCall = list();
      return never();
    });

    discardAiSession("s1");

    expect(listedAtCall).toEqual(["s1"]);
    expect(localStorage.getItem(AI_SESSION_CREATED_KEY)).toBeNull();
    expect(localStorage.getItem(AI_LAST_SEQ_PREFIX + "s1")).toBeNull();
    expect(localStorage.getItem(AI_LAST_SEQ_PREFIX + "s2")).toBe("4");
  });

  it("leaves another session's record alone", () => {
    const other = JSON.stringify({ id: "s2", seconds: 5, nanoseconds: 6 });
    localStorage.setItem(AI_SESSION_CREATED_KEY, other);
    discardAiSession("s1");
    expect(localStorage.getItem(AI_SESSION_CREATED_KEY)).toBe(other);
  });

  it("takes the id off once the call succeeded, and keeps it, once, while the call fails", async () => {
    fake.call.mockRejectedValue(new Error("unavailable"));
    discardAiSession("s1");
    discardAiSession("s1");
    await flush();
    expect(list()).toEqual(["s1"]);

    fake.call.mockResolvedValue({ data: { success: true } });
    discardAiSession("s1");
    await flush();
    expect(localStorage.getItem(AI_END_LIST_KEY)).toBeNull();
  });

  it("makes no call offline, or with no Cloud Functions, and keeps the id", async () => {
    setOnline(false);
    discardAiSession("s1");
    await flush();
    expect(calledIds()).toEqual([]);
    setOnline(true);
    fake.getCallable.mockReturnValue(null);
    discardAiSession("s2");
    await flush();
    expect(calledIds()).toEqual([]);
    expect(list()).toEqual(["s1", "s2"]);
  });
});

describe("retrying the list", () => {
  it("runs from the load and back-online retry, for every listed id, and does not change that retry's own answer", async () => {
    setList("s1", "s2");
    fake.call.mockRejectedValue(new Error("unavailable"));
    expect(await retryPendingAiTeardown()).toBe(true);
    await flush();
    expect(calledIds()).toEqual(["s1", "s2"]);
    expect(list()).toEqual(["s1", "s2"]);

    fake.call.mockResolvedValue({ data: { success: true } });
    expect(await retryPendingAiTeardown()).toBe(true);
    await flush();
    expect(list()).toEqual([]);
  });

  it("runs from the sign-in and sign-out function with no stored session", async () => {
    setList("s1");
    expect(await endAiSessionForSignOut()).toEqual({ attempted: false, serverOk: true });
    await flush();
    expect(calledIds()).toEqual(["s1"]);
    expect(list()).toEqual([]);
  });

  it("a failed end parks nothing and announces nothing", async () => {
    const changed = vi.fn();
    window.addEventListener(AI_TEARDOWN_CHANGED_EVENT, changed);
    fake.call.mockRejectedValue(new Error("unavailable"));
    discardAiSession("s1");
    await retryPendingAiTeardown();
    await endAiSessionForSignOut();
    await flush();
    window.removeEventListener(AI_TEARDOWN_CHANGED_EVENT, changed);
    expect(calledIds()).toEqual(["s1", "s1", "s1"]);
    expect(getPendingAiTeardownSessionId()).toBeNull();
    expect(changed).not.toHaveBeenCalled();
  });

  it("a stored id that is listed is left to the list: one call, never parked, not spoken of", async () => {
    setList("s1");
    localStorage.setItem(AI_SESSION_ID_KEY, "s1");
    fake.call.mockRejectedValue(new Error("unavailable"));
    expect(await endAiSessionForSignOut()).toEqual({ attempted: false, serverOk: true });
    await flush();
    expect(calledIds()).toEqual(["s1"]);
    expect(getPendingAiTeardownSessionId()).toBeNull();
    expect(localStorage.getItem(AI_SESSION_ID_KEY)).toBeNull();
    expect(list()).toEqual(["s1"]);
  });

  it.each([null, "stored"])("a call that never answers holds up no sign-out (stored session: %s)", async (stored) => {
    setList("s1");
    if (stored) localStorage.setItem(AI_SESSION_ID_KEY, stored);
    fake.call.mockImplementation(({ sessionId }) => (sessionId === "s1" ? never() : Promise.resolve({})));
    const done = vi.fn();
    const answered = endAiSessionForSignOut().then(done);
    await flush();
    expect(done).toHaveBeenCalledWith({ attempted: stored !== null, serverOk: true });
    await answered;
    expect(calledIds()).toEqual(stored ? ["s1", stored] : ["s1"]);
    expect(list()).toEqual(["s1"]);
  });

  it("a call that never answers holds up no load, and is given up after 10 s with the id still listed", async () => {
    vi.useFakeTimers();
    setList("s1");
    fake.call.mockImplementation(never);
    const done = vi.fn();
    const answered = retryPendingAiTeardown().then(done);
    await flush();
    expect(done).toHaveBeenCalledWith(true);
    await answered;
    expect(console.warn).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(list()).toEqual(["s1"]);
  });

  it("makes no Firestore call, so a delete that never settles stops nothing", async () => {
    fake.deleteDoc.mockImplementation(never);
    discardAiSession("s1");
    await flush();
    expect(calledIds()).toEqual(["s1"]);
    expect(fake.deleteDoc).not.toHaveBeenCalled();
    expect(list()).toEqual([]);
  });

  it("never rejects or throws, whatever the callable does", async () => {
    setList("s1");
    fake.getCallable.mockImplementation(() => {
      throw new Error("no functions");
    });
    expect(() => discardAiSession("s2")).not.toThrow();
    fake.getCallable.mockReturnValue(() => {
      throw new Error("sync");
    });
    expect(() => discardAiSession("s2")).not.toThrow();
    expect(await retryPendingAiTeardown()).toBe(true);
    await flush();
    expect(list()).toEqual(["s1", "s2"]);
  });

  it("reads an unreadable list as empty", async () => {
    for (const raw of ["{", "7", "null"]) {
      localStorage.setItem(AI_END_LIST_KEY, raw);
      expect(await retryPendingAiTeardown()).toBe(true);
    }
    expect(calledIds()).toEqual([]);
    discardAiSession("s1");
    expect(calledIds()).toEqual(["s1"]);
  });
});

describe("an answer that arrives late", () => {
  it.each([["s1", "s2"], ["s2", "s1"]])("answers in the order %s, %s take off only the ended ids, not one added meanwhile", async (first, second) => {
    const answer: Record<string, (v: unknown) => void> = {};
    fake.call.mockImplementation(({ sessionId }) => new Promise((resolve) => { answer[sessionId] = resolve; }));
    discardAiSession("s1");
    discardAiSession("s2");
    fake.call.mockImplementation(never);
    discardAiSession("s3");
    answer[first!]!({});
    await flush();
    expect(list()).toEqual([second, "s3"]);
    answer[second!]!({});
    await flush();
    expect(list()).toEqual(["s3"]);
  });

  it("changes the list's key and nothing else, and sends no event", async () => {
    let answer: (v: unknown) => void = () => {};
    fake.call.mockImplementation(() => new Promise((resolve) => { answer = resolve; }));
    setList("s1");
    await endAiSessionForSignOut();
    localStorage.setItem(AI_SESSION_ID_KEY, "someone-elses");
    localStorage.setItem(AI_TEARDOWN_PENDING_KEY, "parked");
    localStorage.setItem("spert:unrelated", "1");
    const before = { ...localStorage };
    const dispatched = vi.spyOn(window, "dispatchEvent");
    answer({});
    await flush();
    delete before[AI_END_LIST_KEY];
    expect({ ...localStorage }).toEqual(before);
    expect(dispatched).not.toHaveBeenCalled();
  });
});
