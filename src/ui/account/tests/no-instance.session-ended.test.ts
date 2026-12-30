// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * The session ends and no new Firestore instance can be made: the failure is logged, the sign-out finishes, and until a
 * reload the page has no instance (`db` is null). Then what needs one fails, and nothing counts as done: a Terms record
 * stays owed, and no acceptance is stored on the strength of a read that never ran. Every case loads the modules anew,
 * because `firebase.ts` makes its first instance as it loads.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FakeUser } from "./fakes/auth";

vi.hoisted(() => {
  vi.stubEnv("VITE_FIREBASE_API_KEY", "test-key-not-a-secret");
});
vi.mock("firebase/app", () => ({ initializeApp: () => ({ name: "app" }), getApps: () => [] }));
vi.mock("firebase/functions", () => ({ getFunctions: () => ({}), httpsCallable: () => async () => ({ data: {} }) }));

async function load() {
  vi.resetModules();
  // `resetModules` keeps what a `vi.mock` factory returned, so each load names its own fakes.
  const auth = await import("./fakes/auth");
  const firestore = await import("./fakes/firestore");
  vi.doMock("firebase/auth", () => ({ ...auth.fakeAuth.module, getAuth: () => auth.fakeAuth.auth }));
  vi.doMock("firebase/firestore", () => firestore.fakeFirestore.module);
  const firebase = await import("@infrastructure/firebase/firebase");
  const [controller, store, boot, keys, terms, support, legal] = await Promise.all([
    import("../session/controller"), import("../session/session-store"), import("../core/boot"), import("../core/keys"),
    import("../session/terms"), import("./session-support"), import("@app/legal-constants"),
  ]);
  return {
    firebase, ...controller, ...boot, ...keys, ...terms, ...auth, ...firestore, ...support, ...legal,
    session: () => {
      const s = store.useSessionStore.getState();
      return { status: s.status, uid: s.user?.uid ?? null, signingOut: s.signingOut };
    },
    setupFailed: () => store.useSessionStore.getState().setupFailed,
  };
}
type Page = Awaited<ReturnType<typeof load>>;
let p: Page;

const SIGNED_OUT = { status: "signedOut", uid: null, signingOut: false };
const LOGGED = "[account] a new Firestore instance could not be made: no instance (test)";
const errors = () => vi.mocked(console.error).mock.calls.map((c) => c.map(String).join(" "));

function openPage(status: "signedOut" | "restoring" = "signedOut"): void {
  p.newPage({ status });
  p.firebase.replaceFirestore(); // the fakes' reset ended the instance made at the load
}

/** From here on, no instance can be made. The premise: the page has a working one now. */
function noNewInstance(): void {
  expect((p.firebase.db as unknown as { ended: boolean }).ended).toBe(false);
  vi.spyOn(p.fakeFirestore.module, "initializeFirestore").mockImplementation(() => {
    throw new Error("no instance (test)");
  });
}

async function signedInAsA(): Promise<void> {
  p.acceptHere();
  await p.restore(p.A);
  p.registerFakeSync(p.fakeDriver());
  expect(p.session().uid).toBe(p.A.uid);
}

async function signIn(u: FakeUser): Promise<void> {
  p.storeAcceptance();
  p.fakeAuth.ctl.popup = u;
  await p.popupSignIn("google");
  await p.settle();
}

beforeEach(async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
  p = await load();
  openPage();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("no new Firestore instance can be made", () => {
  it("signing out by choice finishes", async () => {
    await signedInAsA();
    noNewInstance();
    await p.signOutByChoice();
    await p.settle();
    expect(p.session()).toEqual(SIGNED_OUT);
    expect(p.log).toContain("signOut:resolved");
    expect(p.hint()).toBeNull();
    expect(p.firebase.db).toBeNull();
    expect(errors()).toContain(LOGGED);
  });

  it("a sign-out from another tab finishes", async () => {
    await signedInAsA();
    noNewInstance();
    p.fakeAuth.report(null);
    await p.settle();
    expect(p.session()).toEqual(SIGNED_OUT);
    expect(errors()).toContain(LOGGED);
  });

  it("a sign-out for changed Terms finishes", async () => {
    openPage("restoring");
    p.recordOnServer(p.A.uid, "01-01-2020");
    noNewInstance();
    await p.restore(p.A);
    expect(p.session()).toEqual(SIGNED_OUT);
    expect(errors()).toContain(LOGGED);
  });

  it("a change of person finishes, and nothing is stored as accepted without a read", async () => {
    await signedInAsA();
    localStorage.removeItem(p.TOS_ACCEPTED_KEY); // the second person's record has to be read
    noNewInstance();
    p.fakeAuth.report(p.B);
    await p.settle();
    // As with any read that fails, the person is let in and asked again at the next load.
    expect(p.session()).toEqual({ status: "signedIn", uid: p.B.uid, signingOut: false });
    expect(localStorage.getItem(p.TOS_ACCEPTED_KEY)).toBeNull();
    expect(errors()).toContain(LOGGED);
  });

  it("a sign-in after it keeps the Terms record owed, and says that it could not be recorded", async () => {
    await signedInAsA();
    noNewInstance();
    await p.signOutByChoice();
    await signIn(p.A);
    expect(p.session()).toEqual({ status: "signedIn", uid: p.A.uid, signingOut: false });
    expect(p.readPendingAcceptance(localStorage)).toEqual({ uid: p.A.uid, version: p.TOS_VERSION });
    expect(p.setupFailed()).toBe(true);
  });

  it("a second sign-out, with no instance to end, finishes too", async () => {
    await signedInAsA();
    noNewInstance();
    await p.signOutByChoice();
    await signIn(p.A);
    expect(p.session().uid).toBe(p.A.uid);
    expect(p.firebase.db).toBeNull();
    await p.signOutByChoice();
    await p.settle();
    expect(p.session()).toEqual(SIGNED_OUT);
    expect(p.firebase.db).toBeNull();
    expect(errors().filter((e) => e === LOGGED)).toHaveLength(1); // the second had nothing to end or to make
  });
});
