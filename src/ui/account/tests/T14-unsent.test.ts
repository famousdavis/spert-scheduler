// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * T14: writes that never settle (design 1d §7.1 T14 cases a–h, as amended by 1e §7.1: none of T14's rows changed after
 * 1d), through the REAL session controller and the REAL `FirestoreDriver` over the Firestore fake, whose `hang` makes a
 * write that never settles, as an offline or ended instance's write does (WP2's A1, A10). The store's save events reach
 * the driver as the frame's cloud sync sends them (`driver.save`), through a two-line bridge in this file. Case c's and
 * h's "next sign-in" is the REAL per-account phase (`runAccountPhase`, WP1). Case d's account half (exactly one account
 * item after the D21 retry) belongs to the upload (WP4c); its session half is here.
 *
 * The flush's bound is shortened to 300 ms (`_setFlushBoundForTests`); every case's write would still be unsettled at
 * 5 s.
 *
 * Falsifiers (each run once alone; `wp4b/REPORT.md`):
 * - T14-Fa restore `cancelPendingSaves` on the by-choice path (the flush replaced by `driver.dropRegistry()`) → a red.
 * - T14-Fb remove the registry (`InFlightRegistry.track` records nothing) → b red.
 * - T14-Fc1 drop creates from the registry (`create` not tracked) → c red.
 * - T14-Fc2 uncount unsent holds (`unsentLabel` counted false) → c red.
 * - T14-Fd register the upload's create (`createForUpload` tracked `create`) → d red.
 * - T14-Fe key holds by project id (`writeHold` keys by `project.id`) → e red.
 * - T14-Fg keep only `{kind, projectId}` (a hold of a project that left the store is dropped) → g red.
 * - T14-Fh remove an unsent shared hold that differs (`holdGoes`: any shared unsent hold) → h red.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase/auth", async () => (await import("./fakes/auth")).fakeAuth.module);
vi.mock("firebase/firestore", async () => (await import("./fakes/firestore")).fakeFirestore.module);
vi.mock("@infrastructure/firebase/firebase", async () => (await import("./fakes/firebase-module")).firebaseModule);

import type { Project } from "@domain/models/types";
import { createScenario } from "@app/api/project-service";
import { FirestoreDriver } from "@infrastructure/firebase/firestore-driver";
import { cloudSyncBus } from "@infrastructure/persistence/sync-bus";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { listHolds } from "../core/holds";
import { runAccountPhase } from "../core/phase";
import { _setFlushBoundForTests, resolveUnsent, signOutByChoice } from "../session/controller";
import { registerSessionSync } from "../session/sync-handle";
import { useSessionStore } from "../session/session-store";
import { fakeAuth } from "./fakes/auth";
import { fakeFirestore, projectPath } from "./fakes/firestore";
import { asRow, fakeLock, makeProject } from "./support";
import { A, acceptHere, newPage, restore, settle } from "./session-support";

const V = "uid-v";
let driver: FirestoreDriver;
let unbridge: () => void = () => {};

/** A settled session of A, with the real driver as its cloud sync and the store's saves sent to it. */
async function signedIn(): Promise<void> {
  acceptHere();
  await restore(A);
  expect(useSessionStore.getState().status).toBe("signedIn");
  fakeFirestore.ctl.uid = A.uid;
  driver = new FirestoreDriver(A.uid);
  registerSessionSync({ driver, stop: () => {} });
  unbridge = cloudSyncBus.subscribe((e) => {
    const p = useProjectStore.getState().projects.find((x) => x.id === e.projectId);
    if (e.type === "save" && p) driver.save(p);
  });
  _setFlushBoundForTests(300);
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const unsentHolds = (uid = A.uid) => listHolds(localStorage, uid).holds.filter((h) => h.hold.kind === "unsent");

/** The phase at A's next settle, with these confirmed rows. */
async function nextSettle(rows: ReturnType<typeof asRow>[]) {
  return runAccountPhase({ storage: localStorage, uid: A.uid, liveUid: null, rows, lock: fakeLock().lock });
}

beforeEach(() => {
  newPage();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});

afterEach(() => {
  unbridge();
  unbridge = () => {};
  vi.restoreAllMocks();
});

describe("T14: unsent writes at a sign-out by choice", () => {
  it("a: an edit, a sign-out by choice 50 ms later (inside the debounce), the write never settles: asked, and Keep holds it", async () => {
    await signedIn();
    const p = makeProject("Plan", 1, A.uid);
    useProjectStore.getState().setProjects([p]);
    fakeFirestore.ctl.hang = true;
    useProjectStore.getState().renameProject(p.id, "Plan, renamed offline");
    await wait(50);
    expect(await signOutByChoice()).toBe("unsent");
    expect(useSessionStore.getState().unsent).toEqual({ canKeep: true, lost: false });
    await resolveUnsent("keep");
    await settle();
    expect(unsentHolds().map((h) => h.hold.name)).toEqual(["Plan, renamed offline"]);
    expect(useSessionStore.getState().status).toBe("signedOut");
  });

  it("b: an edit, 250 ms (handed to the SDK), the write never settles: asked, and held", async () => {
    await signedIn();
    const p = makeProject("Plan", 1, A.uid);
    useProjectStore.getState().setProjects([p]);
    fakeFirestore.ctl.hang = true;
    useProjectStore.getState().renameProject(p.id, "Plan, sent and unanswered");
    await wait(250);
    expect(fakeFirestore.writes.some((w) => w.path === projectPath(p.id) && w.outcome === "pending")).toBe(true);
    expect(await signOutByChoice()).toBe("unsent");
    await resolveUnsent("keep");
    await settle();
    expect(unsentHolds().map((h) => h.hold.name)).toEqual(["Plan, sent and unanswered"]);
  });

  it("c: New Project offline, the create never settles: held; the next sign-in lists \"Unsent changes to ‹name›\", counted (ruling 27)", async () => {
    await signedIn();
    fakeFirestore.ctl.hang = true;
    const created = useProjectStore.getState().addProject("Made offline", A.uid);
    driver.create(created).catch(() => {});
    expect(await signOutByChoice()).toBe("unsent");
    await resolveUnsent("keep");
    await settle();
    expect(unsentHolds().map((h) => h.hold.id)).toEqual([created.id]);
    const phase = await nextSettle([]);
    const c = phase.candidates.filter((x) => x.label === "unsent");
    expect(c.map((x) => [x.name, x.counted])).toEqual([["Made offline", true]]);
  });

  it("e: a hold of P exists; a second unsent sign-out of P: two holds, the first byte-unchanged", async () => {
    await signedIn();
    const p = makeProject("Plan", 1, A.uid);
    useProjectStore.getState().setProjects([p]);
    fakeFirestore.ctl.hang = true;
    useProjectStore.getState().renameProject(p.id, "First unsent");
    await signOutByChoice();
    await resolveUnsent("keep");
    await settle();
    const [first] = unsentHolds();
    const firstValue = localStorage.getItem(first!.key);

    newPageKeepingStorage();
    await signedIn();
    useProjectStore.getState().setProjects([p]);
    fakeFirestore.ctl.hang = true;
    useProjectStore.getState().renameProject(p.id, "Second unsent");
    await signOutByChoice();
    await resolveUnsent("keep");
    await settle();
    const holds = unsentHolds();
    expect(holds.map((h) => h.hold.name).sort()).toEqual(["First unsent", "Second unsent"]);
    expect(localStorage.getItem(first!.key)).toBe(firstValue);
  });

  it("f: only a write-forward unsettled: no question, no hold", async () => {
    await signedIn();
    const old = {
      name: "Old schema", createdAt: "2026-10-01T09:00:00.000Z", schemaVersion: 24,
      scenarios: JSON.parse(JSON.stringify([createScenario("Baseline", "2026-11-02")])),
      owner: A.uid, members: { [A.uid]: "owner" }, updatedAt: "2026-10-18T03:21:02.840Z",
    };
    fakeFirestore.seed(projectPath("old-1"), old);
    fakeFirestore.ctl.hang = true;
    const loaded = await driver.loadAll();
    expect(loaded.projects.map((p) => p.id)).toEqual(["old-1"]);
    expect(driver.inFlightEntries().map((e) => e.kind)).toEqual(["forward"]);
    expect(await signOutByChoice()).toBe("done");
    await settle();
    expect(listHolds(localStorage, A.uid).holds).toEqual([]);
    expect(useSessionStore.getState().status).toBe("signedOut");
  });

  it("g: an offline edit of P, then P's listener revoked (removeProjectLocally), then a sign-out by choice: asked, and the hold carries the edited P from the registry", async () => {
    await signedIn();
    const p = makeProject("Shared and revoked", 1, A.uid);
    useProjectStore.getState().setProjects([p]);
    fakeFirestore.ctl.hang = true;
    useProjectStore.getState().renameProject(p.id, "Edited before the revocation");
    await wait(250);
    useProjectStore.getState().removeProjectLocally(p.id);
    expect(await signOutByChoice()).toBe("unsent");
    await resolveUnsent("keep");
    await settle();
    expect(unsentHolds().map((h) => h.hold.name)).toEqual(["Edited before the revocation"]);
  });
});

describe("T14: the other kinds and the next settle", () => {
  it("d: signed out elsewhere while the upload's create never settles: the upload's item is never held (its record covers it)", async () => {
    await signedIn();
    const item = makeProject("Being moved", 1, null);
    fakeFirestore.ctl.hang = true;
    driver.createForUpload({ ...item, id: "acct-1" }, {
      accountId: "acct-1", createdAt: item.createdAt, name: item.name,
    }).catch(() => {});
    await wait(20);
    fakeAuth.report(null);
    await settle();
    expect(useSessionStore.getState().status).toBe("signedOut");
    expect(listHolds(localStorage, A.uid).holds).toEqual([]);
  });

  it("h: an unsent hold of a shared P equal to V's readable row goes at the next settle; one that differs stays, counted", async () => {
    await signedIn();
    const shared: Project = makeProject("Shared by V", 1, V);
    const differs: Project = makeProject("Shared and changed", 1, V);
    useProjectStore.getState().setProjects([shared, differs]);
    fakeFirestore.ctl.hang = true;
    useProjectStore.getState().renameProject(differs.id, "Shared and changed here");
    await wait(250);
    // `shared` is unsettled too, unchanged (a save of it was sent and never answered).
    driver.save(shared);
    await signOutByChoice();
    await resolveUnsent("keep");
    await settle();
    expect(unsentHolds().map((h) => h.hold.name).sort()).toEqual(["Shared and changed here", "Shared by V"]);
    const phase = await nextSettle([asRow(shared, V), asRow(differs, V)]);
    expect(unsentHolds().map((h) => h.hold.name)).toEqual(["Shared and changed here"]);
    const c = phase.candidates.filter((x) => x.label === "unsent");
    expect(c.map((x) => [x.name, x.counted, x.sharedAlso])).toEqual([["Shared and changed here", true, true]]);
  });
});

/** A new page in the same browser: the fakes and memory reset, localStorage kept. */
function newPageKeepingStorage(): void {
  const saved = { ...localStorage };
  unbridge();
  newPage();
  for (const [k, v] of Object.entries(saved)) localStorage.setItem(k, v);
}
