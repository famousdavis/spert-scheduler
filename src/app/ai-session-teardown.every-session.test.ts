// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// Signing out ends every Connect AI session of this browser. Each has a key of its own (`AI_OPEN_PREFIX`), which goes only
// when the server has confirmed the end. The real teardown and key modules; the callable and Firestore are fakes. A
// "load" is what the app does on every page load (`AiTeardownBanner`): `retryPendingAiTeardown`.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({ call: vi.fn<(arg: { sessionId: string }) => Promise<unknown>>() }));
vi.mock("@infrastructure/firebase/firebase", () => ({
  db: { __fake: "db" },
  isFirebaseAvailable: true,
  getTeardownAiSession: () => fake.call,
}));
vi.mock("firebase/firestore", () => ({
  doc: (_db: unknown, ...segs: string[]) => ({ path: segs.join("/") }),
  deleteDoc: async () => {},
}));

import {
  discardAiSession, endAiSessionForSignOut, endEarlierAiSession, endStoredAiSession, getPendingAiTeardownSessionId,
  retryPendingAiTeardown,
} from "./ai-session-teardown";
import { dropMissingSession, markSessionLive, noteSession, openSessionIds, openSessionState } from "./ai-open-sessions";
import {
  AI_CONSENT_KEY, AI_END_LIST_KEY, AI_LAST_SEQ_PREFIX, AI_OPEN_PREFIX, AI_SESSION_CREATED_KEY, AI_SESSION_ID_KEY,
  AI_TEARDOWN_PENDING_KEY,
} from "./ai-connectivity-constants";

const calledIds = () => fake.call.mock.calls.map(([arg]) => arg.sessionId).sort();
const setKey = (id: string, state: string) => localStorage.setItem(AI_OPEN_PREFIX + id, state);
const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};
const never = () => new Promise<never>(() => {});
const failFor = (...ids: string[]) =>
  fake.call.mockImplementation(async ({ sessionId }) => {
    if (ids.includes(sessionId)) throw new Error("unavailable");
    return {};
  });

beforeEach(() => {
  localStorage.clear();
  fake.call.mockReset().mockResolvedValue({});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("a sign-out", () => {
  it("ends the sessions in every state, each once, the stored one included", async () => {
    setKey("s1", "open");
    setKey("s2", "starting");
    setKey("s3", "ending");
    localStorage.setItem(AI_SESSION_ID_KEY, "s1");
    expect(await endAiSessionForSignOut()).toEqual({ attempted: true, serverOk: true });
    await flush();
    expect(calledIds()).toEqual(["s1", "s2", "s3"]);
  });

  it("stores the intent to end before any call, and names the stored id before it is cleared", async () => {
    setKey("s1", "open");
    localStorage.setItem(AI_SESSION_ID_KEY, "from-v0.93.3");
    localStorage.setItem(AI_SESSION_CREATED_KEY, JSON.stringify({ id: "from-v0.93.3", seconds: 1, nanoseconds: 2 }));
    const atRemoval: Array<string | null> = [];
    const removeItem = Storage.prototype.removeItem;
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(function (this: Storage, key: string) {
      if (key === AI_SESSION_ID_KEY) atRemoval.push(openSessionState("from-v0.93.3"), openSessionState("s1"));
      return removeItem.call(this, key);
    });
    fake.call.mockImplementation(never);
    vi.useFakeTimers();
    const out = endAiSessionForSignOut();
    expect(atRemoval).toEqual(["ending", "ending"]);
    expect(localStorage.getItem(AI_SESSION_ID_KEY)).toBeNull();
    await vi.advanceTimersByTimeAsync(10_000);
    await out;
  });

  it.each(["v0.93.3's keys", "this version's"])("the page closes during the call: the next load ends the session, signed in or not (%s)", async (which) => {
    localStorage.setItem(AI_SESSION_ID_KEY, "s1");
    if (which !== "v0.93.3's keys") setKey("s1", "open");
    fake.call.mockImplementationOnce(never);
    void endAiSessionForSignOut();
    await flush();
    expect(openSessionState("s1")).toBe("ending");
    fake.call.mockClear();
    expect(await retryPendingAiTeardown()).toBe(true);
    expect(calledIds()).toEqual(["s1"]);
    expect(openSessionIds()).toEqual([]);
  });

  it("sessions whose calls never answer are waited for together: 10 s for three of them", async () => {
    vi.useFakeTimers();
    for (const id of ["s1", "s2", "s3"]) setKey(id, "open");
    fake.call.mockImplementation(never);
    const done = vi.fn();
    const waiting = endAiSessionForSignOut().then(done);
    await vi.advanceTimersByTimeAsync(9_999);
    expect(done).not.toHaveBeenCalled();
    expect(calledIds()).toEqual(["s1", "s2", "s3"]);
    await vi.advanceTimersByTimeAsync(1);
    await waiting;
    expect(done).toHaveBeenCalledWith({ attempted: true, serverOk: false });
    expect(openSessionIds().map(openSessionState)).toEqual(["ending", "ending", "ending"]);
  });

  it("one another tab is already ending is tried again, and not waited for", async () => {
    setKey("s1", "ending");
    fake.call.mockImplementation(never);
    expect(await endAiSessionForSignOut()).toEqual({ attempted: false, serverOk: true });
    expect(calledIds()).toEqual(["s1"]);
  });

  it("an id on the silent list with a key too gets one call, and both go when it answers", async () => {
    setKey("s1", "open");
    discardAiSession("s1");
    await flush();
    expect(openSessionState("s1")).toBeNull();
    setKey("s2", "ending");
    localStorage.setItem(AI_END_LIST_KEY, JSON.stringify(["s2"]));
    localStorage.setItem(AI_SESSION_ID_KEY, "s2");
    fake.call.mockClear();
    await endAiSessionForSignOut();
    await flush();
    expect(calledIds()).toEqual(["s2"]);
    expect(localStorage.getItem(AI_END_LIST_KEY)).toBeNull();
    expect(openSessionIds()).toEqual([]);
  });

  it("a session given up whose call fails is `ending`, and the next load ends it with one call", async () => {
    setKey("s1", "open");
    failFor("s1");
    discardAiSession("s1");
    await flush();
    expect(openSessionState("s1")).toBe("ending");
    failFor();
    fake.call.mockClear();
    expect(await retryPendingAiTeardown()).toBe(true);
    await flush();
    expect(calledIds()).toEqual(["s1"]);
    expect(localStorage.getItem(AI_END_LIST_KEY)).toBeNull();
    expect(openSessionIds()).toEqual([]);
  });

  it("where the browser refuses the key, the stored session is still ended, and a failure still shows the banner", async () => {
    localStorage.setItem(AI_SESSION_ID_KEY, "s1");
    failFor("s1");
    const setItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (key.startsWith(AI_OPEN_PREFIX)) throw new DOMException("full", "QuotaExceededError");
      return setItem.call(this, key, value);
    });
    expect(await endAiSessionForSignOut()).toEqual({ attempted: true, serverOk: false });
    expect(calledIds()).toEqual(["s1"]);
    expect(getPendingAiTeardownSessionId()).toBe("s1");
  });
});

describe("an end that fails", () => {
  it("two at one sign-out: both kept, the banner shown until both have ended at a later load", async () => {
    setKey("s1", "open");
    setKey("s2", "open");
    failFor("s1", "s2");
    expect((await endAiSessionForSignOut()).serverOk).toBe(false);
    expect(openSessionIds().sort()).toEqual(["s1", "s2"]);
    failFor("s2");
    expect(await retryPendingAiTeardown()).toBe(false);
    expect(openSessionIds()).toEqual(["s2"]);
    expect(getPendingAiTeardownSessionId()).toBe("s2");
    failFor();
    expect(await retryPendingAiTeardown()).toBe(true);
    expect(openSessionIds()).toEqual([]);
    expect(getPendingAiTeardownSessionId()).toBeNull();
  });

  it("a second failed sign-out keeps the first one's session", async () => {
    setKey("s1", "open");
    failFor("s1", "s2");
    await endAiSessionForSignOut();
    setKey("s2", "open");
    await endAiSessionForSignOut();
    await flush();
    expect(openSessionIds().sort()).toEqual(["s1", "s2"]);
    failFor();
    fake.call.mockClear();
    expect(await retryPendingAiTeardown()).toBe(true);
    expect(calledIds()).toEqual(["s1", "s2"]);
    expect(openSessionIds()).toEqual([]);
  });

  it("an older version's tab writes its own id over the marker: the two before it are still ended", async () => {
    setKey("s1", "open");
    setKey("s2", "open");
    failFor("s1", "s2");
    await endAiSessionForSignOut();
    localStorage.setItem(AI_TEARDOWN_PENDING_KEY, "s-old");
    failFor();
    fake.call.mockClear();
    expect(await retryPendingAiTeardown()).toBe(true);
    expect(calledIds()).toEqual(["s-old", "s1", "s2"]);
    expect(openSessionIds()).toEqual([]);
  });

  it("the marker of an older version is all that names its session: a page closed during the retry does not lose it", async () => {
    localStorage.setItem(AI_TEARDOWN_PENDING_KEY, "s-old");
    fake.call.mockImplementation(never);
    void retryPendingAiTeardown();
    expect(openSessionState("s-old")).toBe("ending");
  });

  it("two tabs call for the same session, one succeeds first and the other fails: no banner", async () => {
    setKey("s1", "open");
    let fail: (e: unknown) => void = () => {};
    fake.call.mockImplementationOnce(() => new Promise((_, reject) => { fail = reject; }));
    const first = endAiSessionForSignOut();
    await flush();
    await endAiSessionForSignOut();
    await flush();
    expect(openSessionState("s1")).toBeNull();
    fail(new Error("unavailable"));
    expect(await first).toEqual({ attempted: true, serverOk: true });
    expect(getPendingAiTeardownSessionId()).toBeNull();
  });

  it("two tabs call for the same session, one fails first and the other succeeds: the banner goes", async () => {
    setKey("s1", "open");
    failFor("s1");
    await endAiSessionForSignOut();
    expect(getPendingAiTeardownSessionId()).toBe("s1");
    failFor();
    await endAiSessionForSignOut();
    await flush();
    expect(getPendingAiTeardownSessionId()).toBeNull();
  });

  it("the earlier project's session, at a start in another project: ended at the next load, with no banner", async () => {
    setKey("s1", "open");
    failFor("s1");
    expect(await endEarlierAiSession("s1")).toBe(false);
    expect(openSessionState("s1")).toBe("ending");
    expect(getPendingAiTeardownSessionId()).toBeNull();
    failFor();
    expect(await retryPendingAiTeardown()).toBe(true);
    expect(openSessionIds()).toEqual([]);
  });

  it("the earlier project's session, the page closed during the call: ended at the next load", async () => {
    setKey("s1", "open");
    fake.call.mockImplementationOnce(never);
    void endEarlierAiSession("s1");
    await flush();
    await retryPendingAiTeardown();
    expect(calledIds()).toEqual(["s1", "s1"]);
    expect(openSessionIds()).toEqual([]);
  });
});

describe("a session that may still be on its way to the server", () => {
  it("keeps its key through a confirmed end, and the next load ends it once more", async () => {
    noteSession("s1");
    expect(openSessionState("s1")).toBe("starting");
    expect(await endAiSessionForSignOut()).toEqual({ attempted: true, serverOk: true });
    expect(openSessionState("s1")).toBe("ending");
    await retryPendingAiTeardown();
    expect(calledIds()).toEqual(["s1", "s1"]);
    expect(openSessionIds()).toEqual([]);
  });

  it("keeps its key when the server has no document; a live one does not", () => {
    noteSession("s1");
    dropMissingSession("s1");
    expect(openSessionState("s1")).toBe("starting");
    expect(markSessionLive("s1")).toBe(true);
    dropMissingSession("s1");
    expect(openSessionState("s1")).toBeNull();
  });

  it("does not go live once it is being ended, or once its key is gone; noting it again changes no state", () => {
    setKey("s1", "ending");
    expect(noteSession("s1")).toBe(true);
    expect(markSessionLive("s1")).toBe(false);
    expect(openSessionState("s1")).toBe("ending");
    expect(markSessionLive("s2")).toBe(false);
  });

  it("a key with a value this version does not know is ended too", async () => {
    setKey("s1", "something later");
    await endAiSessionForSignOut();
    expect(calledIds()).toEqual(["s1"]);
  });
});

describe("ending the stored session only", () => {
  it("leaves the other sessions, their keys and their cursors as they are", async () => {
    setKey("s1", "open");
    setKey("s2", "open");
    localStorage.setItem(AI_SESSION_ID_KEY, "s2");
    localStorage.setItem(AI_CONSENT_KEY, "{}");
    localStorage.setItem(AI_LAST_SEQ_PREFIX + "s1", "4");
    localStorage.setItem(AI_LAST_SEQ_PREFIX + "s2", "5");
    expect(await endStoredAiSession()).toEqual({ attempted: true, serverOk: true });
    expect(calledIds()).toEqual(["s2"]);
    expect({ ...localStorage }).toEqual({ [AI_OPEN_PREFIX + "s1"]: "open", [AI_LAST_SEQ_PREFIX + "s1"]: "4" });
  });

  it("with none stored ends none", async () => {
    setKey("s1", "open");
    localStorage.setItem(AI_LAST_SEQ_PREFIX + "s1", "4");
    expect(await endStoredAiSession()).toEqual({ attempted: false, serverOk: true });
    expect(calledIds()).toEqual([]);
    expect({ ...localStorage }).toEqual({ [AI_OPEN_PREFIX + "s1"]: "open", [AI_LAST_SEQ_PREFIX + "s1"]: "4" });
  });

  it("the page closes during the call: ended at the next load", async () => {
    localStorage.setItem(AI_SESSION_ID_KEY, "s2");
    fake.call.mockImplementationOnce(never);
    void endStoredAiSession();
    await flush();
    await retryPendingAiTeardown();
    expect(calledIds()).toEqual(["s2", "s2"]);
    expect(openSessionIds()).toEqual([]);
  });
});
