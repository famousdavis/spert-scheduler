// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * Signing out while the server's answer to a sharing change is still out, through the real session controller, its steps
 * and the REAL `firebase.ts`, over the auth and Firestore fakes. Every kind of sign-out, and a change of person,
 * finishes without that answer; "answered" is each one's control. The rules undone one at a time are in
 * `scripts/falsify-spec-session-ended.mjs`.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const relay = vi.hoisted(() => {
  vi.stubEnv("VITE_FIREBASE_API_KEY", "test-key-not-a-secret");
  return { answer: async (): Promise<unknown> => ({ data: {} }) };
});
vi.mock("firebase/app", () => ({ initializeApp: () => ({ name: "app" }), getApps: () => [] }));
vi.mock("firebase/auth", async () => {
  const { fakeAuth } = await import("./fakes/auth");
  return { ...fakeAuth.module, getAuth: () => fakeAuth.auth };
});
vi.mock("firebase/functions", () => ({ getFunctions: () => ({}), httpsCallable: () => () => relay.answer() }));
vi.mock("firebase/firestore", async () => (await import("./fakes/firestore")).fakeFirestore.module);

import type { User as FirebaseUser } from "firebase/auth";
import { AI_SESSION_ID_KEY } from "@app/ai-connectivity-constants";
import { TOS_VERSION } from "@app/legal-constants";
import * as firebase from "@infrastructure/firebase/firebase";
import { FirestoreDriver } from "@infrastructure/firebase/firestore-driver";
import { readPendingAcceptance, writePendingAcceptance } from "../core/boot";
import { TOS_ACCEPTED_KEY } from "../core/keys";
import { continueWithoutSigningIn, popupSignIn, signOutByChoice } from "../session/controller";
import { endSession } from "../session/session-end";
import { useSessionStore } from "../session/session-store";
import { storeAcceptance, writeOwedRecord } from "../session/terms";
import { fakeAuth, type FakeUser } from "./fakes/auth";
import { fakeFirestore, flushTasks, projectPath, ABORT_DELAY_MS, type FakeInstance } from "./fakes/firestore";
import { A, B, acceptHere, fakeDriver, hint, log, newPage, recordOnServer, registerFakeSync, restore, settle } from "./session-support";

const fs = fakeFirestore.module;
const db = () => firebase.db as unknown as FakeInstance;
const session = () => {
  const s = useSessionStore.getState();
  return { status: s.status, uid: s.user?.uid ?? null, signingOut: s.signingOut };
};
const SIGNED_OUT = { status: "signedOut", uid: null, signingOut: false };

/** A page on a working instance of the real module (the fakes' reset ended the last one). */
function openPage(opts: Parameters<typeof newPage>[0] = {}): void {
  newPage(opts);
  firebase.replaceFirestore();
}

/** A leaves a shared project, through the real driver. The answer is out until the returned function gives it. */
async function sharingChange(answered: boolean): Promise<() => Promise<void>> {
  let give = () => {};
  fakeFirestore.ctl.uid = A.uid;
  fakeFirestore.seed(projectPath("shared"), {
    name: "Shared plan", owner: "uid-c", members: { "uid-c": "owner", [A.uid]: "editor" }, schemaVersion: 1,
  });
  if (!answered) {
    fakeFirestore.ctl.commitAnswer = new Promise<void>((r) => {
      give = r;
    });
  }
  const left = new FirestoreDriver(A.uid).leaveProject("shared");
  await flushTasks(3);
  fakeFirestore.ctl.commitAnswer = null;
  return async () => {
    give();
    await settle();
    expect(await left).toEqual({ ok: true }); // the server's answer reaches the page all the same
  };
}

async function signedInAsA(): Promise<void> {
  acceptHere();
  await restore(A);
  registerFakeSync(fakeDriver());
  expect(session()).toEqual({ status: "signedIn", uid: A.uid, signingOut: false });
}

async function signIn(u: FakeUser): Promise<void> {
  storeAcceptance();
  fakeAuth.ctl.popup = u;
  await popupSignIn("google");
  await settle();
}

const errors = () => vi.mocked(console.error).mock.calls.map((c) => c.map(String).join(" "));

beforeEach(() => {
  relay.answer = async () => ({ data: {} });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
  openPage();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe.each([["answered", true], ["not answered", false]])("a sharing change %s", (_what, answered) => {
  it("signing out by choice finishes", async () => {
    await signedInAsA();
    const before = db();
    const give = await sharingChange(answered);
    log.length = 0;
    void signOutByChoice();
    await settle();
    expect(session()).toEqual(SIGNED_OUT);
    expect(log).toContain("signOut:resolved");
    expect(hint()).toBeNull();
    expect(localStorage.getItem(TOS_ACCEPTED_KEY)).toBeNull();
    expect(before.ended).toBe(true);
    expect(db().ended).toBe(false);
    await give();
    expect(session()).toEqual(SIGNED_OUT);
  });

  it("a sign-out from another tab finishes, and the next sign-in settles", async () => {
    await signedInAsA();
    const give = await sharingChange(answered);
    fakeAuth.report(null);
    await settle();
    expect(session()).toEqual(SIGNED_OUT);
    await signIn(B);
    expect(session()).toEqual({ status: "signedIn", uid: B.uid, signingOut: false });
    await give();
    expect(session()).toEqual({ status: "signedIn", uid: B.uid, signingOut: false });
  });

  it("a change of person finishes", async () => {
    await signedInAsA();
    recordOnServer(B.uid);
    const give = await sharingChange(answered);
    fakeAuth.report(B);
    await settle();
    expect(session()).toEqual({ status: "signedIn", uid: B.uid, signingOut: false });
    await give();
    expect(session()).toEqual({ status: "signedIn", uid: B.uid, signingOut: false });
  });

  it("a sign-out for changed Terms finishes", async () => {
    openPage({ status: "restoring" });
    recordOnServer(A.uid, "01-01-2020");
    const give = await sharingChange(answered);
    await restore(A);
    expect(session()).toEqual(SIGNED_OUT);
    await give();
  });

  it("\"Continue without signing in\" finishes", async () => {
    openPage({ status: "restoring" });
    const give = await sharingChange(answered);
    fakeAuth.auth.currentUser = A;
    void continueWithoutSigningIn();
    await settle();
    expect(session()).toEqual(SIGNED_OUT);
    await give();
  });
});

describe("ending the old instance", () => {
  it("comes after the Connect AI session's end, which the sign-out waits for", async () => {
    await signedInAsA();
    localStorage.setItem(AI_SESSION_ID_KEY, "ai-session");
    const before = db();
    let ended = () => {};
    relay.answer = () => new Promise((r) => {
      ended = () => r({ data: { success: true } });
    });
    void signOutByChoice();
    await settle();
    expect(session()).toEqual({ status: "signedIn", uid: A.uid, signingOut: true });
    expect(before.ended).toBe(false);
    ended();
    await settle();
    expect(before.ended).toBe(true);
    expect(session()).toEqual(SIGNED_OUT);
  });

  it("a failure is logged, and the sign-out finishes", async () => {
    await signedInAsA();
    vi.spyOn(fs, "terminate").mockRejectedValueOnce(new Error("could not shut down"));
    await signOutByChoice();
    await settle();
    expect(session()).toEqual(SIGNED_OUT);
    expect(errors()).toContain("[account] ending the Firestore instance failed: could not shut down");
  });
});

describe("the Terms record, answered after its session has ended", () => {
  it("a read that ends with the old instance sets nothing on the page", async () => {
    fakeFirestore.ctl.hangReads = true;
    await signIn(A); // the record is owed, and its read is in flight
    registerFakeSync(fakeDriver());
    const give = await sharingChange(false);
    void signOutByChoice();
    await settle();
    expect(session()).toEqual(SIGNED_OUT);
    fakeFirestore.ctl.hangReads = false;
    await signIn(B);
    expect(session().uid).toBe(B.uid);
    await give(); // the old instance ends now, and the read is refused
    await new Promise((r) => setTimeout(r, ABORT_DELAY_MS + 5));
    expect(useSessionStore.getState().setupFailed).toBe(false);
  });

  it("a success leaves a record owed since then", async () => {
    writeOwedRecord(A as unknown as FirebaseUser, () => {});
    endSession();
    writePendingAcceptance(localStorage, A.uid, TOS_VERSION);
    await settle();
    expect(fakeFirestore.stored(`users/${A.uid}`)?.tosVersion).toBe(TOS_VERSION);
    expect(readPendingAcceptance(localStorage)).toEqual({ uid: A.uid, version: TOS_VERSION });
  });

  it("control: answered in its own session, a success pays the debt and a refusal sets the flag", async () => {
    writePendingAcceptance(localStorage, A.uid, TOS_VERSION);
    const onFailed = vi.fn();
    writeOwedRecord(A as unknown as FirebaseUser, onFailed);
    await settle();
    expect(readPendingAcceptance(localStorage)).toBeNull();
    expect(onFailed).not.toHaveBeenCalled();
    fakeFirestore.ctl.failRead = () => "permission-denied";
    writeOwedRecord(A as unknown as FirebaseUser, onFailed);
    await settle();
    expect(onFailed).toHaveBeenCalledTimes(1);
  });
});
