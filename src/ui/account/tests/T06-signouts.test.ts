// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * T6: the four sign-outs, by a call log, in design 1d §3.7's order (the four-path table, rows 1–13; ruling 31), through
 * the REAL session controller and steps. The edges are fakes (`./fakes/`, `wp4b/FAKES.md`): the auth fake's `signOut`
 * notifies `null` BEFORE it resolves, as the SDK does; the Firestore fake ends an instance at `terminate()`; the cloud
 * sync is a fake driver registered as the frame's hook registers its own.
 *
 * Falsifiers (each run once alone; `wp4b/REPORT.md`):
 * - T6-F1 flush after the drain → swap rows 2 and 4 in `signOutByChoice` (the drain stopped after the flush): "by
 *   choice: the table's order" red.
 * - T6-F2 no AI stop → drop `stopAiOpDrain()` from `signOutByChoice`: "by choice: the table's order" red.
 * - T6-F3 no restart on Stay → drop `restartAiOpDrain` from `resolveUnsent`: "Stay signed in" red.
 * - T6-F4 record "by choice" at row 1 → `reason = "choice"` at the start of `signOutByChoice`: "a null event during the
 *   by-choice flush runs §8.3" red.
 * - T6-F5 remove the hint at a change of person → `changeOfPerson: false` in `changeOfPerson`'s shared steps: "change
 *   of person" red.
 * - T6-F6 run the end step at row 7 → `runEndStepAfterSettle(null)` inside `captureAndRemove`: "by choice: the table's
 *   order" red (the end step before `signOut`).
 * - T6-F7 stay on the item URL at a change of person → drop `goToCollection()` from `changeOfPerson`: "change of
 *   person" red.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase/auth", async () => (await import("./fakes/auth")).fakeAuth.module);
vi.mock("firebase/firestore", async () => (await import("./fakes/firestore")).fakeFirestore.module);
vi.mock("@infrastructure/firebase/firebase", async () => (await import("./fakes/firebase-module")).firebaseModule);
vi.mock("@infrastructure/simulation/simulation-cancellation", async (orig) => {
  const real = await orig<typeof import("@infrastructure/simulation/simulation-cancellation")>();
  const { fakeAuth } = await import("./fakes/auth");
  return {
    ...real,
    bumpSimulationGeneration: () => {
      fakeAuth.log.push("bump");
      real.bumpSimulationGeneration();
    },
  };
});
vi.mock("@infrastructure/persistence/write-target", async (orig) => {
  const real = await orig<typeof import("@infrastructure/persistence/write-target")>();
  const { fakeAuth } = await import("./fakes/auth");
  return {
    ...real,
    setStoreWriteTarget: (t: "local" | "signedIn") => {
      fakeAuth.log.push(`target:${t}`);
      real.setStoreWriteTarget(t);
    },
  };
});
vi.mock("@app/ai-session-teardown", async (orig) => {
  const real = await orig<typeof import("@app/ai-session-teardown")>();
  const { fakeAuth } = await import("./fakes/auth");
  return {
    ...real,
    endAiSessionForSignOut: async () => {
      fakeAuth.log.push("endAi");
      return real.endAiSessionForSignOut();
    },
  };
});
vi.mock("../core/end-step", async (orig) => {
  const real = await orig<typeof import("../core/end-step")>();
  const { fakeAuth } = await import("./fakes/auth");
  return {
    ...real,
    runEndStep: (input: Parameters<typeof real.runEndStep>[0]) => {
      fakeAuth.log.push(`endStep:${input.liveUid}:${input.captured ? "captured" : "none"}`);
      return real.runEndStep(input);
    },
  };
});

import { INVITE_SESSION_KEY } from "@app/constants";
import { TOS_VERSION } from "@app/legal-constants";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { getStoreWriteTarget } from "@infrastructure/persistence/write-target";
import { HINT_KEY, PENDING_ACCEPTANCE_KEY, TOS_ACCEPTED_KEY, holdPrefix } from "../core/keys";
import { listHolds } from "../core/holds";
import { readPendingAcceptance, writePendingAcceptance } from "../core/boot";
import { resolveUnsent, signOutByChoice } from "../session/controller";
import { useSessionStore } from "../session/session-store";
import { useAccountNoticesStore } from "../session/notices";
import { captureRows } from "../session/captured-rows";
import { fakeAuth } from "./fakes/auth";
import { fakeFirestore } from "./fakes/firestore";
import { asRow, makeProject } from "./support";
import {
  A, B, acceptHere, at, fakeDriver, hint, inOrder, liveCacheOf, log, newPage, recordOnServer, registerFakeSync, restore,
  settle, type FakeDriver,
} from "./session-support";

let stopStatusLog: () => void = () => {};
let restoreClear: () => void = () => {};

function watch(): void {
  const realClear = useProjectStore.getState().clearAllData;
  restoreClear = () => useProjectStore.setState({ clearAllData: realClear });
  useProjectStore.setState({
    clearAllData: () => {
      log.push("reset");
      realClear();
    },
  });
  stopStatusLog = useSessionStore.subscribe((s, prev) => {
    if (s.status !== prev.status) log.push(`status:${s.status}`);
  });
  const removeItem = Storage.prototype.removeItem;
  vi.spyOn(Storage.prototype, "removeItem").mockImplementation(function (this: Storage, key: string) {
    if (key === HINT_KEY) log.push("removeHint");
    if (key === TOS_ACCEPTED_KEY) log.push("removeAcceptance");
    if (key === PENDING_ACCEPTANCE_KEY) log.push("removePending");
    return removeItem.call(this, key);
  });
  const setItem = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
    if (key.startsWith("spert-scheduler:acct:hold:")) log.push(`hold:${key.split(":")[3]}`);
    return setItem.call(this, key, value);
  });
}

/** A restored session of A, settled, with its cloud sync registered. */
async function signedInAsA(): Promise<FakeDriver> {
  acceptHere();
  await restore(A);
  expect(useSessionStore.getState().status).toBe("signedIn");
  const d = fakeDriver();
  registerFakeSync(d);
  return d;
}

beforeEach(() => {
  newPage();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});

afterEach(() => {
  stopStatusLog();
  restoreClear();
  restoreClear = () => {};
  vi.restoreAllMocks();
});

describe("T6: a sign-out by choice (§8.1)", () => {
  it("by choice: the table's order — the drain stopped before the flush, the reset before signOut, the end step after the settle", async () => {
    liveCacheOf(A.uid);
    const d = await signedInAsA();
    sessionStorage.setItem(INVITE_SESSION_KEY, "token-1");
    log.length = 0;
    watch();
    await signOutByChoice();
    await settle();
    const order = inOrder([
      "bump", "aiStop", "flush:start", "flush:end", "stopSync", "endAi", "dropRegistry", "replaceFirestore",
      "removeHint", "removeAcceptance", "reset", "target:local", "signOut:called", "notify:null", "signOut:resolved",
      "status:signedOut", "nav:/projects", `endStep:${A.uid}:captured`,
    ]);
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((x, y) => x - y)).toEqual(order);
    // Ruling 21: the end step only after the settle — never inside the sign-out's own steps, with or without rows.
    expect(at("endStep*")).toBeGreaterThan(at("status:signedOut"));
    expect(d.unsettled).toEqual([]);
    // §8.1: the invite token is cleared; the session is over; the target is `local`.
    expect(sessionStorage.getItem(INVITE_SESSION_KEY)).toBeNull();
    expect(useSessionStore.getState().status).toBe("signedOut");
    expect(getStoreWriteTarget()).toBe("local");
    expect(hint()).toBeNull();
  });

  it("anything unsettled asks; \"Stay signed in\" restarts the drain with resubscribeOps and stays signed in (ruling 31)", async () => {
    const d = await signedInAsA();
    const p = makeProject("Unsent plan", 1, A.uid);
    useProjectStore.getState().setProjects([p]);
    d.unsettled = [{ projectId: p.id, project: p }];
    log.length = 0;
    expect(await signOutByChoice()).toBe("unsent");
    expect(useSessionStore.getState().unsent).toEqual({ canKeep: true, lost: false });
    await resolveUnsent("stay");
    expect(log).toContain("aiRestart:ai-1");
    expect(log).not.toContain("signOut:called");
    expect(useSessionStore.getState().status).toBe("signedIn");
    expect(useSessionStore.getState().unsent).toBeNull();
    expect(hint()).toBe("1");
  });

  it("\"Keep them in this browser\" holds the store's current project for the account, then signs out", async () => {
    const d = await signedInAsA();
    const p = makeProject("Unsent plan", 1, A.uid);
    const newer = { ...p, name: "Unsent plan, renamed in the store" };
    useProjectStore.getState().setProjects([newer]);
    d.unsettled = [{ projectId: p.id, project: p }];
    await signOutByChoice();
    log.length = 0;
    watch();
    await resolveUnsent("keep");
    await settle();
    const holds = listHolds(localStorage, A.uid).holds;
    expect(holds.map((h) => [h.hold.kind, h.hold.name])).toEqual([["unsent", "Unsent plan, renamed in the store"]]);
    const order = inOrder(["hold:" + A.uid, "stopSync", "replaceFirestore", "reset", "signOut:called"]);
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((x, y) => x - y)).toEqual(order);
  });

  it("a null event during the by-choice flush runs §8.3 from row 5: held with no question, the notice, no signOut", async () => {
    const d = await signedInAsA();
    const p = makeProject("Edited while the other tab signed out", 1, A.uid);
    useProjectStore.getState().setProjects([p]);
    d.unsettled = [{ projectId: p.id, project: p }];
    let release: () => void = () => {};
    d.flushGate = new Promise<void>((r) => {
      release = r;
    });
    log.length = 0;
    const out = signOutByChoice();
    await settle(3);
    fakeAuth.report(null); // another tab signed out
    await settle();
    release();
    expect(await out).toBe("done");
    await settle();
    expect(useSessionStore.getState().unsent).toBeNull();
    expect(useSessionStore.getState().status).toBe("signedOut");
    expect(useAccountNoticesStore.getState().elsewhere).toEqual({ held: true, lost: false });
    expect(listHolds(localStorage, A.uid).holds.map((h) => h.hold.id)).toEqual([p.id]);
    expect(log).not.toContain("signOut:called");
    expect(log).toContain("nav:/projects");
  });
});

describe("T6: the kinds the app or another tab starts", () => {
  it("signed out elsewhere (§8.3): rows 1–12 with no signOut, the invite token kept, the end step after the settle", async () => {
    liveCacheOf(A.uid);
    await signedInAsA();
    sessionStorage.setItem(INVITE_SESSION_KEY, "token-1");
    log.length = 0;
    watch();
    fakeAuth.report(null);
    await settle();
    const order = inOrder([
      "bump", "aiStop", "stopSync", "endAi", "dropRegistry", "replaceFirestore", "removeHint", "reset",
      "target:local", "status:signedOut", "nav:/projects", `endStep:${A.uid}:captured`,
    ]);
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((x, y) => x - y)).toEqual(order);
    expect(log).not.toContain("signOut:called");
    expect(sessionStorage.getItem(INVITE_SESSION_KEY)).toBe("token-1");
    expect(useAccountNoticesStore.getState().elsewhere).toEqual({ held: false, lost: false });
  });

  it("the Terms (§8.2): an outdated record signs out with the notice, the reset before signOut, the invite token kept", async () => {
    newPage({ status: "restoring" });
    recordOnServer(A.uid, "01-01-2020");
    sessionStorage.setItem(INVITE_SESSION_KEY, "token-1");
    watch();
    await restore(A);
    const order = inOrder([
      "bump", "aiStop", "replaceFirestore", "removeHint", "reset", "target:local", "signOut:called", "notify:null",
      "status:signedOut", "nav:/projects",
    ]);
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((x, y) => x - y)).toEqual(order);
    expect(useAccountNoticesStore.getState().terms).toEqual({ lost: false });
    expect(sessionStorage.getItem(INVITE_SESSION_KEY)).toBe("token-1");
    expect(useSessionStore.getState().status).toBe("signedOut");
  });

  it("change of person: with B's acceptance write pending, the hint and the stored acceptance stay, B is signed in, A's unsent edit is held for A", async () => {
    liveCacheOf(A.uid);
    const d = await signedInAsA();
    const p = makeProject("A's unsent edit", 1, A.uid);
    useProjectStore.getState().setProjects([p]);
    d.unsettled = [{ projectId: p.id, project: p }];
    captureRows.loaded(A.uid, [asRow(p, A.uid)]);
    // B's acceptance is owed (B accepted in another tab), and B's record write never settles.
    writePendingAcceptance(localStorage, B.uid, TOS_VERSION);
    fakeFirestore.ctl.hang = (w) => w.path === `users/${B.uid}`;
    sessionStorage.setItem(INVITE_SESSION_KEY, "token-a");
    log.length = 0;
    watch();
    fakeAuth.report(B);
    await settle();
    expect(useSessionStore.getState().status).toBe("signedIn");
    expect(useSessionStore.getState().user?.uid).toBe(B.uid);
    expect(hint()).toBe("1");
    expect(localStorage.getItem(TOS_ACCEPTED_KEY)).toBe(TOS_VERSION);
    expect(readPendingAcceptance(localStorage)).toEqual({ uid: B.uid, version: TOS_VERSION });
    const holdsOfA = listHolds(localStorage, A.uid).holds;
    expect(holdsOfA.filter((h) => h.hold.kind === "unsent").map((h) => h.hold.name)).toEqual(["A's unsent edit"]);
    // The end step at B's settle rescued A's live entry, which no captured row covers (1e §3.3b step 2 f).
    expect(holdsOfA.filter((h) => h.hold.kind === "rescued").map((h) => h.hold.name)).toEqual(["Live cache entry"]);
    expect(log).not.toContain("removeHint");
    expect(log).not.toContain("removeAcceptance");
    expect(log).not.toContain("signOut:called");
    expect(sessionStorage.getItem(INVITE_SESSION_KEY)).toBeNull();
    // The collection screen, the frame's loading state (restoring) before B's settle, and the end step after it.
    const order = inOrder([
      "bump", "aiStop", `hold:${A.uid}`, "stopSync", "replaceFirestore", "reset", "status:restoring", "nav:/projects",
      "status:signedIn", `endStep:${A.uid}:captured`,
    ]);
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((x, y) => x - y)).toEqual(order);
    expect(log).not.toContain("target:local");
    expect(getStoreWriteTarget()).toBe("signedIn");
  });

  it("change of person: A's pending acceptance goes only when its uid is A", async () => {
    await signedInAsA();
    writePendingAcceptance(localStorage, A.uid, TOS_VERSION);
    recordOnServer(B.uid);
    fakeAuth.report(B);
    await settle();
    expect(readPendingAcceptance(localStorage)).toBeNull();

    newPage();
    acceptHere();
    await restore(A);
    writePendingAcceptance(localStorage, "uid-c", TOS_VERSION);
    recordOnServer(B.uid);
    fakeAuth.report(B);
    await settle();
    expect(useSessionStore.getState().user?.uid).toBe(B.uid);
    expect(readPendingAcceptance(localStorage)).toEqual({ uid: "uid-c", version: TOS_VERSION });
  });
});

describe("T6: holds never overwrite", () => {
  it("each hold takes a fresh key under the account's prefix", async () => {
    const d = await signedInAsA();
    const p = makeProject("Twice", 1, A.uid);
    useProjectStore.getState().setProjects([p]);
    d.unsettled = [{ projectId: p.id, project: p }];
    await signOutByChoice();
    await resolveUnsent("keep");
    await settle();
    const keys = Object.keys(localStorage).filter((k) => k.startsWith(holdPrefix(A.uid)));
    expect(keys).toHaveLength(1);
  });
});
