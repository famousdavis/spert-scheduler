// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * T9: no page reload, anywhere (ACCOUNT-CONTRACT §6.2 "No page reload, anywhere in this contract"; I10). `window.location`
 * is replaced by an object that records every reload, assign, replace and `href` write, and every session flow runs
 * through the REAL `AccountProvider` and controller: an interactive sign-in, a sign-out by choice (with the question
 * and "Stay"), a restore, a change of person, a sign-out from elsewhere, a Terms sign-out, "Continue without signing
 * in".
 *
 * Falsifier (run once; `wp4b/REPORT.md`): T9-F1 inject `window.location.reload()` into `settleSignedOut` → red.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";

vi.mock("firebase/auth", async () => (await import("./fakes/auth")).fakeAuth.module);
vi.mock("firebase/firestore", async () => (await import("./fakes/firestore")).fakeFirestore.module);
vi.mock("@infrastructure/firebase/firebase", async () => (await import("./fakes/firebase-module")).firebaseModule);

import { AccountProvider } from "../AccountProvider";
import { continueWithoutSigningIn, popupSignIn, resolveUnsent, signOutByChoice } from "../session/controller";
import { storeAcceptance } from "../session/terms";
import { useSessionStore } from "../session/session-store";
import { fakeAuth } from "./fakes/auth";
import { makeProject } from "./support";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { A, B, fakeDriver, newPage, recordOnServer, registerFakeSync, settle } from "./session-support";

const nav = { reload: vi.fn(), assign: vi.fn(), replace: vi.fn(), hrefWrites: [] as string[] };
const original = window.location;

function replaceLocation(): void {
  const keys = ["origin", "protocol", "host", "hostname", "port", "pathname", "search", "hash"];
  const fake = {
    ...Object.fromEntries(keys.map((k) => [k, (original as unknown as Record<string, string>)[k]])),
    reload: nav.reload,
    assign: nav.assign,
    replace: nav.replace,
    get href() {
      return original.href;
    },
    set href(v: string) {
      nav.hrefWrites.push(v);
    },
    toString: () => original.href,
  };
  Object.defineProperty(window, "location", { configurable: true, value: fake });
}

const navigations = () => [nav.reload.mock.calls.length, nav.assign.mock.calls.length, nav.replace.mock.calls.length, nav.hrefWrites.length];

beforeEach(() => {
  nav.reload.mockReset();
  nav.assign.mockReset();
  nav.replace.mockReset();
  nav.hrefWrites.length = 0;
  replaceLocation();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  Object.defineProperty(window, "location", { configurable: true, value: original });
  vi.restoreAllMocks();
});

async function mount(): Promise<void> {
  render(<AccountProvider>{null}</AccountProvider>);
  await act(async () => {
    await Promise.resolve();
  });
}

describe("T9: no session flow reloads the page", () => {
  it("sign in, the question and Stay, sign out by choice, a change of person, signed out elsewhere", async () => {
    newPage({ status: "signedOut", listen: false });
    await mount();
    fakeAuth.report(null);
    await act(() => settle());
    storeAcceptance();
    fakeAuth.ctl.popup = A;
    await act(async () => {
      await popupSignIn("google");
    });
    await act(() => settle());
    expect(useSessionStore.getState().status).toBe("signedIn");

    const d = fakeDriver();
    registerFakeSync(d);
    const p = makeProject("Unsent", 1, A.uid);
    useProjectStore.getState().setProjects([p]);
    d.unsettled = [{ projectId: p.id, project: p }];
    await act(async () => {
      await signOutByChoice();
    });
    await act(async () => {
      await resolveUnsent("stay");
    });
    d.unsettled = [];
    await act(async () => {
      await signOutByChoice();
    });
    await act(() => settle());
    expect(useSessionStore.getState().status).toBe("signedOut");

    recordOnServer(A.uid);
    recordOnServer(B.uid);
    fakeAuth.report(A);
    await act(() => settle());
    fakeAuth.report(B);
    await act(() => settle());
    expect(useSessionStore.getState().user?.uid).toBe(B.uid);
    fakeAuth.report(null);
    await act(() => settle());
    expect(useSessionStore.getState().status).toBe("signedOut");
    expect(navigations()).toEqual([0, 0, 0, 0]);
  });

  it("a restore, a Terms sign-out, and \"Continue without signing in\"", async () => {
    newPage({ status: "restoring", listen: false });
    await mount();
    recordOnServer(A.uid, "01-01-2020");
    fakeAuth.report(A);
    await act(() => settle());
    expect(useSessionStore.getState().status).toBe("signedOut");

    newPage({ status: "restoring", listen: false });
    cleanup();
    await mount();
    fakeAuth.auth.currentUser = A;
    await act(async () => {
      await continueWithoutSigningIn();
    });
    await act(() => settle());
    expect(useSessionStore.getState().status).toBe("signedOut");
    expect(navigations()).toEqual([0, 0, 0, 0]);
  });
});
