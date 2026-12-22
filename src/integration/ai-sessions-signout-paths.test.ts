// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// Every way out of an account, and into one, through the real session controller: each ends every Connect AI session this
// browser has recorded, whichever tab holds it. A refused project URL, which signs nobody out, ends the stored one only.
// The account tests' own fakes; only the Cloud Function is replaced.

import { createElement } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("firebase/auth", async () => (await import("@ui/account/tests/fakes/auth")).fakeAuth.module);
vi.mock("firebase/firestore", async () => (await import("@ui/account/tests/fakes/firestore")).fakeFirestore.module);
vi.mock("@infrastructure/firebase/firebase", async () =>
  (await import("@ui/account/tests/fakes/firebase-module")).firebaseModule);

import { AI_OPEN_PREFIX, AI_SESSION_ID_KEY } from "@app/ai-connectivity-constants";
import { openSessionIds, openSessionState } from "@app/ai-open-sessions";
import { projectKey } from "@ui/account/core/keys";
import { continueWithoutSigningIn, popupSignIn, signOutByChoice } from "@ui/account/session/controller";
import { useAccountNavigation } from "@ui/account/session/navigation";
import { leaveRefusedBrowserItem } from "@ui/account/session/refused-url";
import { useSessionStore } from "@ui/account/session/session-store";
import { storeAcceptance } from "@ui/account/session/terms";
import { fakeAuth } from "@ui/account/tests/fakes/auth";
import { firebaseModule } from "@ui/account/tests/fakes/firebase-module";
import {
  A, B, acceptHere, fakeDriver, newPage, recordOnServer, registerFakeSync, restore, settle,
} from "@ui/account/tests/session-support";

const call = vi.fn<(arg: { sessionId: string }) => Promise<unknown>>();
const calledIds = () => call.mock.calls.map(([arg]) => arg.sessionId).sort();
const status = () => useSessionStore.getState().status;

/** Two sessions, in two other tabs' keeping; the stored id is the second's. */
function twoSessions(): void {
  localStorage.setItem(AI_OPEN_PREFIX + "s1", "open");
  localStorage.setItem(AI_OPEN_PREFIX + "s2", "open");
  localStorage.setItem(AI_SESSION_ID_KEY, "s2");
}

async function signedIn(): Promise<void> {
  acceptHere();
  await restore(A);
  expect(status()).toBe("signedIn");
  registerFakeSync(fakeDriver());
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
  cleanup();
});

const PATHS: Array<[string, () => Promise<void>, string]> = [
  ["signing out", async () => {
    await signedIn();
    twoSessions();
    await signOutByChoice();
  }, "signedOut"],
  ["signed out in another tab", async () => {
    await signedIn();
    twoSessions();
    fakeAuth.report(null);
  }, "signedOut"],
  ["the Terms", async () => {
    newPage({ status: "restoring" });
    recordOnServer(A.uid, "01-01-2020");
    twoSessions();
    await restore(A);
  }, "signedOut"],
  ["a change of person", async () => {
    await signedIn();
    twoSessions();
    recordOnServer(B.uid);
    fakeAuth.report(B);
  }, "signedIn"],
  ["\"Continue without signing in\"", async () => {
    newPage({ status: "restoring", hint: true });
    twoSessions();
    fakeAuth.auth.currentUser = A; // remembered, and not reported yet
    await continueWithoutSigningIn();
  }, "signedOut"],
  ["signing in", async () => {
    fakeAuth.report(null);
    await settle();
    twoSessions();
    storeAcceptance();
    fakeAuth.ctl.popup = A;
    await popupSignIn("google");
  }, "signedIn"],
];
it.each(PATHS)("%s ends every recorded session", async (_name, run, after) => {
  await run();
  await settle();
  expect(status()).toBe(after);
  expect(calledIds()).toEqual(["s1", "s2"]);
  expect(openSessionIds()).toEqual([]);
});

it("a refused project URL ends the stored session only: another tab's goes on, and stays recorded for a sign-out", async () => {
  await signedIn();
  twoSessions();
  localStorage.setItem(projectKey("local", "p-here"), "{}");
  renderHook(() => useAccountNavigation(), {
    wrapper: ({ children }) => createElement(MemoryRouter, { initialEntries: ["/project/p-here"] }, children),
  });
  expect(leaveRefusedBrowserItem(A.uid, { projects: [], errors: [], confirmed: new Map() })).toBe(true);
  await settle();
  expect(calledIds()).toEqual(["s2"]);
  expect(openSessionState("s1")).toBe("open");
  expect(openSessionState("s2")).toBeNull();
  await signOutByChoice();
  await settle();
  expect(calledIds()).toEqual(["s1", "s2"]);
});
