// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * T8: restoring a session (ACCOUNT-CONTRACT §9.1, §9.3; design 1d §3.7 "Restore"; 1e §3.1, ruling 40), through the
 * REAL `AccountProvider` and session controller. The Terms check is ASYNCHRONOUS here: with no current acceptance in
 * this browser it reads `users/{uid}` from the Firestore fake, which answers a task later (or never, `hangReads`), and
 * a read in flight at `terminate()` rejects `aborted` a few ms after it (WP2's B2, B3).
 *
 * Falsifiers (each run once alone; `wp4b/REPORT.md`):
 * - T8-F1 write auth's first report at the settle, not at the first call of the callback (`writeFirstReport` moved
 *   from `onAuthReport` into `settleSignedIn` and `settleSignedOut`) → both ruling-40 cases red (they write `null`).
 * - T8-F2 drop the generation check after the Terms check (`if (sessionGeneration() !== gen) return;` in
 *   `handleAuth`) → "a read in flight at terminate()" red: the ended session settles.
 * - T8-F3 no restoring state with the hint (`initialStatus` ignores the hint) → "with the hint, nothing of the
 *   browser's" red.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";

vi.mock("firebase/auth", async () => (await import("./fakes/auth")).fakeAuth.module);
vi.mock("firebase/firestore", async () => (await import("./fakes/firestore")).fakeFirestore.module);
vi.mock("@infrastructure/firebase/firebase", async () => (await import("./fakes/firebase-module")).firebaseModule);

import { TOS_VERSION } from "@app/legal-constants";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { getStoreWriteTarget } from "@infrastructure/persistence/write-target";
import { AccountProvider, RESTORE_TIMEOUT_MS } from "../AccountProvider";
import { _resetBootLoadForTests, liveUid, readFirstReport, readPendingAcceptance, runBootPhase, writePendingAcceptance } from "../core/boot";
import { TOS_ACCEPTED_KEY, projectKey } from "../core/keys";
import { continueWithoutSigningIn } from "../session/controller";
import { useSessionStore } from "../session/session-store";
import { useAccountNoticesStore } from "../session/notices";
import { fakeAuth } from "./fakes/auth";
import { fakeFirestore } from "./fakes/firestore";
import { makeProject, put } from "./support";
import { A, hint, log, newPage, recordOnServer, settle } from "./session-support";

function Probe() {
  const status = useSessionStore((s) => s.status);
  const projects = useProjectStore((s) => s.projects);
  return <p data-testid="probe">{`${status}:${projects.map((p) => p.name).join(",")}`}</p>;
}

const probe = () => document.querySelector("[data-testid=probe]")?.textContent;

async function mount(): Promise<void> {
  render(
    <AccountProvider>
      <Probe />
    </AccountProvider>,
  );
  await act(async () => {
    await Promise.resolve();
  });
}

/** A browser with its own project and the hint: a session lives here. */
function browserWithHint(): void {
  newPage({ hint: true, listen: false });
  put(localStorage, "local", makeProject("Browser plan", 1));
}

/** The release load: the boot record is written by THIS load, from a v0.92 cloud-mode, signed-in browser. */
function releaseLoad(): void {
  newPage({ status: "restoring", listen: false });
  localStorage.setItem("spert:storage-mode", "cloud");
  localStorage.setItem(TOS_ACCEPTED_KEY, "01-01-2020");
  _resetBootLoadForTests();
  runBootPhase(localStorage);
  expect(hint()).toBe("1");
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("T8: with the hint", () => {
  it("with the hint, nothing of the browser's renders before the person is settled; the Terms check is asynchronous", async () => {
    browserWithHint();
    recordOnServer(A.uid);
    await mount();
    expect(probe()).toBe("restoring:");
    expect(getStoreWriteTarget()).toBe("signedIn");
    useProjectStore.getState().loadProjects(); // a page's own load while restoring reads nothing
    fakeAuth.report(A);
    await act(async () => {
      await Promise.resolve();
    });
    expect(probe()).toBe("restoring:"); // the Terms read has not answered yet
    expect(fakeFirestore.reads.some((r) => r.path === `users/${A.uid}`)).toBe(true);
    await act(() => settle());
    expect(probe()).toBe("signedIn:");
  });

  it("the wait is bounded at 8 s: then \"Couldn't check your sign-in.\" (restoreTimedOut), and Try again starts it again", async () => {
    vi.useFakeTimers();
    browserWithHint();
    await mount();
    expect(useSessionStore.getState().restoreTimedOut).toBe(false);
    await act(async () => {
      vi.advanceTimersByTime(RESTORE_TIMEOUT_MS);
    });
    expect(useSessionStore.getState().restoreTimedOut).toBe(true);
  });

  it("a read in flight at terminate() rejects a few ms later and never settles the ended session (C1)", async () => {
    browserWithHint();
    await mount();
    fakeFirestore.ctl.hangReads = true;
    fakeAuth.report(A);
    await act(() => settle(3));
    expect(probe()).toBe("restoring:");
    await act(async () => {
      await continueWithoutSigningIn();
    });
    await act(() => settle(50));
    expect(log).toContain("replaceFirestore");
    // The Terms read was in flight on the ended instance: it rejected `aborted`, and nothing of the ended session ran
    // after it — no settle, no §6.2 step (the collection screen, the target, the list).
    expect(fakeFirestore.reads.filter((r) => r.path === `users/${A.uid}`)).toHaveLength(1);
    expect(probe()).toBe("signedOut:Browser plan");
    expect(getStoreWriteTarget()).toBe("local");
    expect(log.filter((l) => l.startsWith("nav:"))).toEqual(["nav:/projects"]);
    expect(hint()).toBeNull();
    expect(localStorage.getItem(TOS_ACCEPTED_KEY)).toBeNull();
    expect(useSessionStore.getState().user).toBeNull();
  });
});

describe("T8: ruling 40 — auth's first report at the release load", () => {
  it("a restore whose Terms check signs U out writes first-report = U, and U's namespace is live", async () => {
    releaseLoad();
    recordOnServer(A.uid, "01-01-2020");
    await mount();
    fakeAuth.report(A);
    await act(() => settle());
    expect(useAccountNoticesStore.getState().terms).toEqual({ lost: false });
    expect(readFirstReport(localStorage)).toBe(A.uid);
    expect(liveUid(localStorage)).toBe(A.uid);
  });

  it("a restore ended by \"Continue without signing in\" before settling writes first-report = U", async () => {
    releaseLoad();
    await mount();
    fakeFirestore.ctl.hangReads = true;
    fakeAuth.report(A);
    await act(() => settle(3));
    await act(async () => {
      await continueWithoutSigningIn();
    });
    await act(() => settle());
    expect(useSessionStore.getState().status).toBe("signedOut");
    expect(readFirstReport(localStorage)).toBe(A.uid);
    expect(liveUid(localStorage)).toBe(A.uid);
  });
});

describe("T8: no hint, and §9.3", () => {
  it("no hint: this browser's items at once; a late settle runs §6.2 (collection screen, the list empties for the account)", async () => {
    newPage({ status: "signedOut", listen: false });
    const p = makeProject("Browser plan", 1);
    put(localStorage, "local", p);
    localStorage.setItem(TOS_ACCEPTED_KEY, TOS_VERSION);
    useProjectStore.getState().loadProjects();
    await mount();
    expect(probe()).toBe("signedOut:Browser plan");
    fakeAuth.report(A);
    await act(() => settle());
    expect(probe()).toBe("signedIn:");
    expect(log).toContain("nav:/projects");
    expect(getStoreWriteTarget()).toBe("signedIn");
    expect(localStorage.getItem(projectKey("local", p.id))).not.toBeNull();
    expect(hint()).toBe("1");
  });

  it("§9.3: a load that settles signed out removes the hint, the stored acceptance and the pending acceptance", async () => {
    browserWithHint();
    localStorage.setItem(TOS_ACCEPTED_KEY, TOS_VERSION);
    writePendingAcceptance(localStorage, A.uid, TOS_VERSION);
    await mount();
    fakeAuth.report(null);
    await act(() => settle());
    expect(probe()).toBe("signedOut:Browser plan");
    expect(hint()).toBeNull();
    expect(localStorage.getItem(TOS_ACCEPTED_KEY)).toBeNull();
    expect(readPendingAcceptance(localStorage)).toBeNull();
    expect(getStoreWriteTarget()).toBe("local");
  });
});
