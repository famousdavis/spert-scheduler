// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * The sign-in half of the session (ACCOUNT-CONTRACT §6.1–§6.3, §9.1; design 1b §3.7 "Sign-in", K6, O8, D22), through
 * the REAL `AccountProvider` and controller over the auth and Firestore fakes.
 *
 * Falsifiers (each run once; `wp4b/REPORT.md`):
 * - SI-F1 no `prompt: 'select_account'` for Google (`providerFor` sets it only for Microsoft) → "both providers" red.
 * - SI-F2 D22 undone (the catch in `popupSignIn` keeps the stored acceptance) → "a closed popup" red.
 * - SI-F3 await the acceptance-record write before settling → "the settle never awaits the record" red.
 * - SI-F4 read `users/{uid}` even with a pending acceptance for this uid (drop the `pending` pass) → "a pending
 *   acceptance passes with no read" red.
 * - SI-F5 forget nothing at a signed-in settle (drop `forgetTouched()` from `settleSignedIn`) → "touched" red.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";

vi.mock("firebase/auth", async () => (await import("./fakes/auth")).fakeAuth.module);
vi.mock("firebase/firestore", async () => (await import("./fakes/firestore")).fakeFirestore.module);
vi.mock("@infrastructure/firebase/firebase", async () => (await import("./fakes/firebase-module")).firebaseModule);

import { APP_ID, TOS_VERSION } from "@app/legal-constants";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { AccountProvider } from "../AccountProvider";
import { readPendingAcceptance, writePendingAcceptance } from "../core/boot";
import { TOS_ACCEPTED_KEY } from "../core/keys";
import { popupSignIn, signOutByChoice } from "../session/controller";
import { storeAcceptance } from "../session/terms";
import { useSessionStore } from "../session/session-store";
import { touchedIds } from "../session/touched";
import { fakeAuth } from "./fakes/auth";
import { fakeFirestore } from "./fakes/firestore";
import { A, hint, newPage, recordOnServer, settle } from "./session-support";

async function page(status: "signedOut" | "restoring" = "signedOut"): Promise<void> {
  newPage({ status, listen: false });
  render(<AccountProvider>{null}</AccountProvider>);
  await act(async () => {
    await Promise.resolve();
  });
}

async function interactiveSignIn(provider: "google" | "microsoft" = "google") {
  storeAcceptance();
  fakeAuth.ctl.popup = A;
  let failure: Awaited<ReturnType<typeof popupSignIn>> = null;
  await act(async () => {
    failure = await popupSignIn(provider);
  });
  await act(() => settle());
  return failure;
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("the popup", () => {
  it("both providers set prompt: 'select_account'", async () => {
    await page();
    await interactiveSignIn("google");
    await act(async () => {
      await signOutByChoice();
    });
    await interactiveSignIn("microsoft");
    expect(fakeAuth.providers.map((p) => [p.providerId, p.params.prompt])).toEqual([
      ["google.com", "select_account"],
      ["microsoft.com", "select_account"],
    ]);
  });

  it("a closed popup removes the stored acceptance (D22) and returns the code with its provider", async () => {
    await page();
    storeAcceptance();
    fakeAuth.ctl.popupError = "auth/popup-closed-by-user";
    let failure: Awaited<ReturnType<typeof popupSignIn>> = null;
    await act(async () => {
      failure = await popupSignIn("microsoft");
    });
    expect(failure).toEqual({ code: "auth/popup-closed-by-user", provider: "microsoft" });
    expect(localStorage.getItem(TOS_ACCEPTED_KEY)).toBeNull();
    expect(useSessionStore.getState().signingIn).toBeNull();
  });
});

describe("settling an interactive sign-in", () => {
  it("writes the hint, owes the record (pending acceptance), writes it after settling, then forgets the debt", async () => {
    await page();
    expect(await interactiveSignIn()).toBeNull();
    expect(useSessionStore.getState().status).toBe("signedIn");
    expect(useSessionStore.getState().interactiveSignIns).toBe(1);
    expect(hint()).toBe("1");
    expect(fakeFirestore.stored(`users/${A.uid}`)).toMatchObject({ tosVersion: TOS_VERSION, appId: APP_ID });
    expect(readPendingAcceptance(localStorage)).toBeNull();
    expect(fakeFirestore.stored(`spertscheduler_profiles/${A.uid}`)).toMatchObject({ email: A.email });
    expect(fakeFirestore.stored(`spertsuite_profiles/${A.uid}`)).toMatchObject({ email: A.email });
  });

  it("the settle never awaits the record; a failed record write shows setup-failed and stays owed, retried after the next settle", async () => {
    await page();
    fakeFirestore.ctl.hang = (w) => w.path === `users/${A.uid}`;
    await interactiveSignIn();
    expect(useSessionStore.getState().status).toBe("signedIn");
    expect(readPendingAcceptance(localStorage)).toEqual({ uid: A.uid, version: TOS_VERSION });

    fakeFirestore.ctl.hang = false;
    fakeFirestore.ctl.fail = (w) => w.path === `users/${A.uid}`;
    fakeFirestore.ctl.failCode = "permission-denied";
    await act(async () => {
      await signOutByChoice();
    });
    // A new sign-in of A with the record still owed: the retry fails, setup-failed shows, the debt stays.
    await interactiveSignIn();
    expect(useSessionStore.getState().setupFailed).toBe(true);
    expect(readPendingAcceptance(localStorage)).toEqual({ uid: A.uid, version: TOS_VERSION });

    // The next settle (a reload of the page, the debt still in this browser) retries, and it goes through.
    fakeFirestore.ctl.fail = false;
    const owed = localStorage.getItem("spert-scheduler:acct:pending-acceptance");
    cleanup();
    await page("restoring");
    localStorage.setItem("spert-scheduler:acct:pending-acceptance", owed!);
    fakeAuth.report(A);
    await act(() => settle());
    expect(useSessionStore.getState().status).toBe("signedIn");
    expect(readPendingAcceptance(localStorage)).toBeNull();
    expect(fakeFirestore.stored(`users/${A.uid}`)).toMatchObject({ tosVersion: TOS_VERSION });
  });
});

describe("the Terms check", () => {
  it("a pending acceptance for this uid passes with no read", async () => {
    await page("restoring");
    writePendingAcceptance(localStorage, A.uid, TOS_VERSION);
    fakeAuth.report(A);
    await act(() => settle());
    expect(useSessionStore.getState().status).toBe("signedIn");
    expect(fakeFirestore.reads.filter((r) => r.path === `users/${A.uid}` && r.kind === "getDocFromServer")).toHaveLength(1);
  });

  it("the boot's '*' is consumed at the first settle and the record verified once by reading", async () => {
    await page("restoring");
    storeAcceptance();
    writePendingAcceptance(localStorage, "*", TOS_VERSION);
    fakeAuth.report(A);
    await act(() => settle());
    expect(useSessionStore.getState().status).toBe("signedIn");
    expect(readPendingAcceptance(localStorage)).toBeNull();
    expect(fakeFirestore.stored(`users/${A.uid}`)).toMatchObject({ tosVersion: TOS_VERSION });
  });

  it("a read that fails lets the person through (O8)", async () => {
    await page("restoring");
    fakeFirestore.ctl.offline = true;
    fakeAuth.report(A);
    await act(() => settle());
    expect(useSessionStore.getState().status).toBe("signedIn");
  });

  it("no record at all (and nothing owed) is a Terms sign-out", async () => {
    await page("restoring");
    fakeAuth.report(A);
    await act(() => settle());
    expect(useSessionStore.getState().status).toBe("signedOut");
  });

  it("a current record on the server passes", async () => {
    await page("restoring");
    recordOnServer(A.uid);
    fakeAuth.report(A);
    await act(() => settle());
    expect(useSessionStore.getState().status).toBe("signedIn");
    expect(localStorage.getItem(TOS_ACCEPTED_KEY)).toBe(TOS_VERSION);
  });
});

describe("touched while signed out", () => {
  it("this browser's items created or edited while signed out are marked; a signed-in settle forgets them", async () => {
    await page();
    fakeAuth.report(null);
    await act(() => settle());
    const p = useProjectStore.getState().addProject("Made signed out", null);
    expect([...touchedIds()]).toEqual([p.id]);
    await interactiveSignIn();
    expect([...touchedIds()]).toEqual([]);
  });
});
