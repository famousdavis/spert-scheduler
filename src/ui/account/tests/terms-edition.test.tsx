// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * The December 31, 2026 editions of the Terms of Service and Privacy Policy. (The October editions' cases lived here
 * until v0.94.2, and in `AuthProvider.terms-edition.test.tsx` before v0.93.0.) A returning user whose acceptance names
 * the October 26 editions is asked to accept again (a Terms sign-out); one whose acceptance names the December 31
 * editions is let through. Both are checked from this browser's stored acceptance and from the record.
 *
 * The record, `users/{uid}`, is one document for all seven SPERT® Suite apps. So a person who has already accepted the
 * December 31 editions in ANOTHER app is not asked here, and that app's record is left exactly as it was.
 *
 * The version strings are written out on purpose: importing TOS_VERSION would make every case pass whatever the
 * constant said. OCTOBER_26 means "an old edition" here, DECEMBER_31 "the current one".
 *
 * Falsified by `scripts/falsify-spec-terms-edition.mjs`.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";

vi.mock("firebase/auth", async () => (await import("./fakes/auth")).fakeAuth.module);
vi.mock("firebase/firestore", async () => (await import("./fakes/firestore")).fakeFirestore.module);
vi.mock("@infrastructure/firebase/firebase", async () => (await import("./fakes/firebase-module")).firebaseModule);

import { AccountProvider } from "../AccountProvider";
import { writePendingAcceptance } from "../core/boot";
import { TOS_ACCEPTED_KEY } from "../core/keys";
import { popupSignIn } from "../session/controller";
import { useSessionStore } from "../session/session-store";
import { storeAcceptance } from "../session/terms";
import { fakeAuth } from "./fakes/auth";
import { fakeFirestore } from "./fakes/firestore";
import { A, newPage, recordOnServer, settle } from "./session-support";

const OCTOBER_26 = "10-26-2026";
const DECEMBER_31 = "12-31-2026";

/** The record as another app of the suite wrote it. */
const FROM_ANOTHER_APP = {
  acceptedAt: "when the other app wrote it",
  tosVersion: DECEMBER_31,
  privacyPolicyVersion: DECEMBER_31,
  authProvider: "google.com",
  appId: "spert-story-map",
};

const RECORD = `users/${A.uid}`;
const recordWrites = () => fakeFirestore.writes.filter((w) => w.path === RECORD);

async function restoreA(): Promise<void> {
  render(<AccountProvider>{null}</AccountProvider>);
  fakeAuth.report(A);
  await act(() => settle());
}

const signedOut = () => fakeAuth.log.includes("signOut:called") && useSessionStore.getState().status === "signedOut";

beforeEach(() => {
  newPage({ status: "restoring", listen: false });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Accepts in the Terms dialog, then signs in through the popup. */
async function acceptAndSignIn(): Promise<void> {
  storeAcceptance();
  fakeAuth.ctl.popup = A;
  await act(async () => {
    await popupSignIn("google");
  });
  await act(() => settle());
}

describe("Terms and Privacy Policy, December 31, 2026: who is asked to accept again", () => {
  it("a stored acceptance and a record of the October 26 editions: signed out, to accept again", async () => {
    localStorage.setItem(TOS_ACCEPTED_KEY, OCTOBER_26);
    recordOnServer(A.uid, OCTOBER_26);
    await restoreA();
    expect(signedOut()).toBe(true);
    expect(localStorage.getItem(TOS_ACCEPTED_KEY)).toBeNull();
    expect(recordWrites()).toEqual([]);
  });

  it("no stored acceptance and a record of the October 26 editions: signed out", async () => {
    recordOnServer(A.uid, OCTOBER_26);
    await restoreA();
    expect(signedOut()).toBe(true);
  });

  it("an acceptance of the October 26 editions still owed to the record: signed out, and never written as December 31", async () => {
    recordOnServer(A.uid, OCTOBER_26);
    writePendingAcceptance(localStorage, A.uid, OCTOBER_26);
    await restoreA();
    expect(signedOut()).toBe(true);
    expect(recordWrites()).toEqual([]);
  });

  it("a stored acceptance of the December 31 editions: let through", async () => {
    localStorage.setItem(TOS_ACCEPTED_KEY, DECEMBER_31);
    recordOnServer(A.uid, OCTOBER_26);
    await restoreA();
    expect(useSessionStore.getState().status).toBe("signedIn");
  });

  it("the December 31 editions already accepted in another app: let through, stored here, and that record untouched", async () => {
    localStorage.setItem(TOS_ACCEPTED_KEY, OCTOBER_26);
    fakeFirestore.seed(RECORD, FROM_ANOTHER_APP);
    await restoreA();
    expect(fakeAuth.log).not.toContain("signOut:called");
    expect(useSessionStore.getState().status).toBe("signedIn");
    expect(localStorage.getItem(TOS_ACCEPTED_KEY)).toBe(DECEMBER_31);
    expect(recordWrites()).toEqual([]);
    expect(fakeFirestore.stored(RECORD)).toEqual(FROM_ANOTHER_APP);
  });
});

describe("Terms and Privacy Policy, December 31, 2026: what an acceptance records", () => {
  it("signed out over an October 26 record, then accepted at the next sign-in: the record names the December 31 editions", async () => {
    recordOnServer(A.uid, OCTOBER_26);
    await restoreA();
    expect(signedOut()).toBe(true);
    await acceptAndSignIn();
    expect(useSessionStore.getState().status).toBe("signedIn");
    expect(fakeFirestore.stored(RECORD)).toMatchObject({ tosVersion: DECEMBER_31, privacyPolicyVersion: DECEMBER_31 });
    expect(localStorage.getItem(TOS_ACCEPTED_KEY)).toBe(DECEMBER_31);
  });

  it("an acceptance owed over an October 26 record records the December 31 editions", async () => {
    recordOnServer(A.uid, OCTOBER_26);
    writePendingAcceptance(localStorage, A.uid, DECEMBER_31);
    await restoreA();
    expect(useSessionStore.getState().status).toBe("signedIn");
    expect(fakeFirestore.stored(RECORD)).toMatchObject({ tosVersion: DECEMBER_31, privacyPolicyVersion: DECEMBER_31 });
  });

  it("a sign-in here after accepting the December 31 editions in another app: that record untouched", async () => {
    fakeFirestore.seed(RECORD, FROM_ANOTHER_APP);
    render(<AccountProvider>{null}</AccountProvider>);
    fakeAuth.report(null);
    await act(() => settle());
    await acceptAndSignIn();
    expect(useSessionStore.getState().status).toBe("signedIn");
    expect(recordWrites()).toEqual([]);
    expect(fakeFirestore.stored(RECORD)).toEqual(FROM_ANOTHER_APP);
  });
});
