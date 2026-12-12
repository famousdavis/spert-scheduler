// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * The October 26, 2026 editions of the Terms of Service and Privacy Policy, re-pointed at the v0.93.0 session (it
 * lived in `AuthProvider.terms-edition.test.tsx`). A returning user whose acceptance names the October 5 editions is
 * asked to accept again (a Terms sign-out); one whose acceptance names the October 26 editions is let through. Both are
 * checked from this browser's stored acceptance and from the record; an owed acceptance records the October 26 editions.
 *
 * The version strings are written out on purpose: importing TOS_VERSION would make every case pass whatever the
 * constant said.
 *
 * Falsifier (run once; `wp4b/REPORT.md`): TE-F1 pass the check on a stored acceptance of ANY version
 * (`storedAcceptanceCurrent` reads "present") → the first case red.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";

vi.mock("firebase/auth", async () => (await import("./fakes/auth")).fakeAuth.module);
vi.mock("firebase/firestore", async () => (await import("./fakes/firestore")).fakeFirestore.module);
vi.mock("@infrastructure/firebase/firebase", async () => (await import("./fakes/firebase-module")).firebaseModule);

import { AccountProvider } from "../AccountProvider";
import { writePendingAcceptance } from "../core/boot";
import { TOS_ACCEPTED_KEY } from "../core/keys";
import { useSessionStore } from "../session/session-store";
import { fakeAuth } from "./fakes/auth";
import { fakeFirestore } from "./fakes/firestore";
import { A, newPage, recordOnServer, settle } from "./session-support";

const OCTOBER_5 = "10-05-2026";
const OCTOBER_26 = "10-26-2026";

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

describe("Terms and Privacy Policy 1.4 (October 26, 2026): who is asked to accept again", () => {
  it("a stored acceptance and a record of the October 5 editions: signed out, to accept again", async () => {
    localStorage.setItem(TOS_ACCEPTED_KEY, OCTOBER_5);
    recordOnServer(A.uid, OCTOBER_5);
    await restoreA();
    expect(signedOut()).toBe(true);
    expect(localStorage.getItem(TOS_ACCEPTED_KEY)).toBeNull();
  });

  it("no stored acceptance and a record of the October 5 editions: signed out", async () => {
    recordOnServer(A.uid, OCTOBER_5);
    await restoreA();
    expect(signedOut()).toBe(true);
  });

  it("a stored acceptance of the October 26 editions: let through", async () => {
    localStorage.setItem(TOS_ACCEPTED_KEY, OCTOBER_26);
    recordOnServer(A.uid, OCTOBER_5);
    await restoreA();
    expect(useSessionStore.getState().status).toBe("signedIn");
  });

  it("no stored acceptance and a record of the October 26 editions: let through, and stored", async () => {
    recordOnServer(A.uid, OCTOBER_26);
    await restoreA();
    expect(useSessionStore.getState().status).toBe("signedIn");
    expect(localStorage.getItem(TOS_ACCEPTED_KEY)).toBe(OCTOBER_26);
  });

  it("an acceptance owed over an October 5 record records the October 26 editions", async () => {
    recordOnServer(A.uid, OCTOBER_5);
    writePendingAcceptance(localStorage, A.uid, OCTOBER_26);
    await restoreA();
    expect(useSessionStore.getState().status).toBe("signedIn");
    expect(fakeFirestore.stored(`users/${A.uid}`)).toMatchObject({ tosVersion: OCTOBER_26, privacyPolicyVersion: OCTOBER_26 });
  });
});
