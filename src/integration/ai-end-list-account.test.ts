// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// Connect AI's silent list and the account session, through the real session controller: a session still to be ended is
// tried again at a sign-in and at a sign-out, and a call that never answers holds up neither of them, nor a restore. The
// account tests' own fakes; only the Cloud Function is replaced.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase/auth", async () => (await import("@ui/account/tests/fakes/auth")).fakeAuth.module);
vi.mock("firebase/firestore", async () => (await import("@ui/account/tests/fakes/firestore")).fakeFirestore.module);
vi.mock("@infrastructure/firebase/firebase", async () =>
  (await import("@ui/account/tests/fakes/firebase-module")).firebaseModule);

import { AI_END_LIST_KEY, AI_SESSION_ID_KEY, AI_TEARDOWN_PENDING_KEY } from "@app/ai-connectivity-constants";
import { retryPendingAiTeardown } from "@app/ai-session-teardown";
import { popupSignIn, signOutByChoice } from "@ui/account/session/controller";
import { useSessionStore } from "@ui/account/session/session-store";
import { storeAcceptance } from "@ui/account/session/terms";
import { fakeAuth } from "@ui/account/tests/fakes/auth";
import { firebaseModule } from "@ui/account/tests/fakes/firebase-module";
import { A, acceptHere, fakeDriver, newPage, registerFakeSync, restore, settle } from "@ui/account/tests/session-support";

const call = vi.fn<(arg: { sessionId: string }) => Promise<unknown>>();
const calledIds = () => call.mock.calls.map(([arg]) => arg.sessionId);
const setList = (...ids: string[]) => localStorage.setItem(AI_END_LIST_KEY, JSON.stringify(ids));
const status = () => useSessionStore.getState().status;

async function signedIn(): Promise<void> {
  acceptHere();
  await restore(A);
  expect(status()).toBe("signedIn");
  registerFakeSync(fakeDriver());
}

async function signInHere(): Promise<void> {
  fakeAuth.report(null);
  await settle();
  storeAcceptance();
  fakeAuth.ctl.popup = A;
  await popupSignIn("google");
  await settle();
}

beforeEach(() => {
  newPage();
  call.mockReset().mockResolvedValue({});
  vi.spyOn(firebaseModule, "getTeardownAiSession").mockReturnValue(call as never);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("the silent list at a sign-in and a sign-out", () => {
  it("is tried again at a sign-in, and the id leaves it", async () => {
    setList("s1");
    await signInHere();
    expect(status()).toBe("signedIn");
    expect(calledIds()).toEqual(["s1"]);
    expect(localStorage.getItem(AI_END_LIST_KEY)).toBeNull();
  });

  it("is tried again at a sign-out, and the id leaves it", async () => {
    await signedIn();
    setList("s1");
    await signOutByChoice();
    await settle();
    expect(status()).toBe("signedOut");
    expect(calledIds()).toEqual(["s1"]);
    expect(localStorage.getItem(AI_END_LIST_KEY)).toBeNull();
  });
});

describe("a call that never answers", () => {
  beforeEach(() => {
    call.mockImplementation(({ sessionId }) => (sessionId === "s1" ? new Promise(() => {}) : Promise.resolve({})));
  });

  it("holds up no sign-in", async () => {
    setList("s1");
    await signInHere();
    expect(status()).toBe("signedIn");
    expect(calledIds()).toEqual(["s1"]);
  });

  it("holds up no restore, begun at the same load", async () => {
    newPage({ hint: true });
    acceptHere();
    setList("s1");
    void retryPendingAiTeardown();
    await restore(A);
    expect(status()).toBe("signedIn");
    expect(calledIds()).toEqual(["s1"]);
  });

  it.each([null, "stored"])("holds up no sign-out (stored session: %s)", async (stored) => {
    await signedIn();
    setList("s1");
    if (stored) localStorage.setItem(AI_SESSION_ID_KEY, stored);
    await signOutByChoice();
    await settle();
    expect(status()).toBe("signedOut");
    expect(calledIds()).toEqual(stored ? ["s1", stored] : ["s1"]);
    expect(localStorage.getItem(AI_END_LIST_KEY)).toBe(JSON.stringify(["s1"]));
    expect(localStorage.getItem(AI_TEARDOWN_PENDING_KEY)).toBeNull();
  });
});

it("an answer that arrives after signOut changes the list's key and nothing else", async () => {
  let answer: (v: unknown) => void = () => {};
  call.mockImplementation(() => new Promise((resolve) => { answer = resolve; }));
  await signedIn();
  setList("s1");
  await signOutByChoice();
  await settle();
  expect(status()).toBe("signedOut");
  const before = { ...localStorage };
  const session = useSessionStore.getState();
  expect(before[AI_END_LIST_KEY]).toBe(JSON.stringify(["s1"]));
  answer({});
  await settle();
  delete before[AI_END_LIST_KEY];
  expect({ ...localStorage }).toEqual(before);
  expect(useSessionStore.getState()).toBe(session);
});
