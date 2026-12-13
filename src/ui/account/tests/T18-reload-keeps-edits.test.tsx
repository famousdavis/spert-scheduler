// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * T18: a later list load keeps this page's edits that have not landed (v0.93.1 hotfix, ACCT26). Through the real frame
 * (the real `useCloudSync` and `FirestoreDriver`) over WP2's rules-aware Firestore fake, in real time: the driver's
 * 200 ms save debounce runs as it does in the app.
 *
 * Until v0.93.1 a list load (an invitation claim's `spert:models-changed`, or a finished move's `reloadAccountList`)
 * read the list from the server and replaced the store with it. An edit still in its debounce is in no read, so the
 * page showed the pre-edit project; the save then landed, its confirmation raised no snapshot, and the person's next
 * edit to that project wrote the pre-edit value back: the first edit was gone. Measured with the real SDK against the
 * emulator and the deployed rules at 201734c (the hotfix's Step 0); these cases are that probe in the fake.
 *
 * Each falsifier named below was run with the fix removed (v0.93.1 report).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, waitFor } from "@testing-library/react";

vi.mock("firebase/auth", async () => (await import("./fakes/auth")).fakeAuth.module);
// The fake answers a listen on a document this instance has a pending write for. The real SDK does not when the server
// does not hold it yet: the server's `get` rule is refused on a missing document, so the listener errors
// `permission-denied` after its first (pending) raise. Measured in the hotfix's Step 0 (case 4b, real SDK, emulator,
// deployed rules 642f434). This file alone adds that: a document listener errors so when the server lacks the document.
vi.mock("firebase/firestore", async () => {
  const { fakeFirestore } = await import("./fakes/firestore");
  type Next = (s: unknown) => void;
  type Fail = (e: unknown) => void;
  const listen = fakeFirestore.module.onSnapshot as (t: { type: string; path: string }, n: Next, e?: Fail) => () => void;
  return {
    ...fakeFirestore.module,
    onSnapshot: (target: { type: string; path: string }, next: Next, error?: Fail) => {
      const unsub = listen(target, next, error);
      let live = true;
      const stop = (): void => {
        live = false;
        unsub();
      };
      if (target.type === "document") {
        setTimeout(() => {
          if (!live || fakeFirestore.stored(target.path) !== undefined) return;
          stop();
          error?.(Object.assign(new Error("Missing or insufficient permissions."), { code: "permission-denied" }));
        }, 5);
      }
      return stop;
    },
  };
});
vi.mock("@infrastructure/firebase/firebase", async () => (await import("./fakes/firebase-module")).firebaseModule);

import type { Project } from "@domain/models/types";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { useNotificationStore } from "@ui/hooks/use-notification-store";
import { reloadAccountList } from "../session/account-load";
import { moveTicked } from "../session/account-phase";
import { useAccountStateStore } from "../session/account-state";
import { fakeFirestore, projectPath } from "./fakes/firestore";
import { makeProject, put } from "./support";
import { A } from "./session-support";
import { freshPage, names, restoreAt, seedOwn, serverDoc } from "./frame-support";

const V = "uid-v";
const ACCESS_LOST = "A project was removed because you no longer have access.";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const alpha = makeProject("Alpha", 1);
const act0 = alpha.scenarios[0]!.activities[0]!;
const ML0 = act0.mostLikely;
const ML1 = ML0 + 4;

const inStore = (id = alpha.id): Project | undefined => useProjectStore.getState().projects.find((p) => p.id === id);
const mlOf = (p: { scenarios?: unknown } | undefined): unknown =>
  (p?.scenarios as Project["scenarios"] | undefined)?.[0]?.activities[0]?.mostLikely;
const onServer = (id = alpha.id) => fakeFirestore.stored(projectPath(id));

/** Edit 1: Alpha's first estimate, as the grid writes it. */
const editEstimate = (): void => {
  act(() => {
    useProjectStore.getState().updateActivityField(alpha.id, alpha.scenarios[0]!.id, act0.id, { mostLikely: ML1 });
  });
};

/** The invitation claim's answer: a project shared with A appears on the server, then the page's event. */
const claimAnswers = (): void => {
  seedOwn(makeProject("Invited", 1), V, { [V]: "owner", [A.uid]: "editor" });
  window.dispatchEvent(new Event("spert:models-changed"));
};

/** Waits `ms` from `t0`, then lets the reload's read and its answer run. */
async function at(t0: number, ms: number, fire: () => void): Promise<void> {
  await act(async () => {
    await sleep(Math.max(0, ms - (Date.now() - t0)));
    fire();
    await sleep(30);
  });
}

/** Past the debounce and the write: the save has landed. */
const afterSave = () => act(async () => sleep(400));

beforeEach(async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
  freshPage();
  seedOwn(alpha);
  await restoreAt();
  await waitFor(() => expect(names()).toEqual(["Alpha"]));
  await act(async () => sleep(20)); // the listener's first raise
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("T18: a list load inside the save's debounce keeps the edit, on screen and in the account", () => {
  // Falsifier T18-F1: use-cloud-sync.ts `showList` · `withUnsentKept(ctx.driver, forStore(result))` → `forStore(result)`
  // → red (the store shows the pre-edit estimate after the reload, and edit 2 writes it back).
  // Falsifier T18-F2: firestore-driver.ts `unsentChangeIds` · drop the `pendingSaves` ids → red (in the debounce, nothing
  // is in flight yet, so only the timer says the edit is unsent).
  for (const ms of [20, 100, 170]) {
    it(`the claim's answer ${ms} ms after the edit: kept through the next edit; the claimed project listed`, async () => {
      const t0 = Date.now();
      editEstimate();
      await at(t0, ms, claimAnswers);
      await waitFor(() => expect(names()).toEqual(["Alpha", "Invited"]));
      expect(mlOf(inStore())).toBe(ML1);
      await afterSave();
      expect(mlOf(onServer())).toBe(ML1);
      expect(mlOf(inStore())).toBe(ML1);
      act(() => useProjectStore.getState().renameProject(alpha.id, "Alpha renamed"));
      await afterSave();
      expect(onServer()?.name).toBe("Alpha renamed");
      expect(mlOf(onServer())).toBe(ML1);
      expect(mlOf(inStore())).toBe(ML1);
    });
  }

  // The upload-finish caller (account-phase.ts `moveTicked`) makes the same call: `reloadAccountList()`.
  // Falsifier: T18-F1 → red.
  it("a finished move's list load (reloadAccountList) 20 ms after the edit keeps it too", async () => {
    const t0 = Date.now();
    editEstimate();
    await at(t0, 20, () => void reloadAccountList());
    expect(mlOf(inStore())).toBe(ML1);
    await afterSave();
    act(() => useProjectStore.getState().renameProject(alpha.id, "Alpha renamed"));
    await afterSave();
    expect(mlOf(onServer())).toBe(ML1);
    expect(onServer()?.name).toBe("Alpha renamed");
  });

  // The same through the move's own path: `moveTicked` (account-phase.ts) moves a browser item into the account, then
  // makes the list load itself. The move ends inside the edit's debounce (asserted: the account still holds the
  // pre-edit estimate when the moved project is listed), so its list load is the one that would have lost the edit.
  // Falsifier: T18-F1 → red.
  it("a real move (moveTicked) finishing inside the edit's debounce keeps the edit through the next edit", async () => {
    cleanup();
    freshPage();
    seedOwn(alpha);
    put(localStorage, "local", makeProject("From this browser", 1));
    await restoreAt();
    await waitFor(() => expect(names()).toEqual(["Alpha"]));
    await waitFor(() => expect(useAccountStateStore.getState().candidates.length).toBe(1));
    await act(async () => sleep(20));
    const c = useAccountStateStore.getState().candidates[0]!;
    editEstimate();
    await act(async () => {
      await moveTicked([c]);
      await sleep(20);
    });
    await waitFor(() => expect(names()).toContain("From this browser"));
    expect(mlOf(onServer())).toBe(ML0); // the move's list load answered inside the debounce
    expect(mlOf(inStore())).toBe(ML1);
    await afterSave();
    act(() => useProjectStore.getState().renameProject(alpha.id, "Alpha renamed"));
    await afterSave();
    expect(mlOf(onServer())).toBe(ML1);
    expect(onServer()?.name).toBe("Alpha renamed");
  });

  // Controls: pass with and without the fix.
  it("control: no list load; both edits kept", async () => {
    editEstimate();
    await afterSave();
    act(() => useProjectStore.getState().renameProject(alpha.id, "Alpha renamed"));
    await afterSave();
    expect(mlOf(onServer())).toBe(ML1);
    expect(onServer()?.name).toBe("Alpha renamed");
  });

  it("control: the claim's answer 450 ms after the edit (the save landed); both edits kept; Undo cleared as before", async () => {
    const t0 = Date.now();
    editEstimate();
    expect(useProjectStore.getState().undoStack.length).toBe(1);
    await at(t0, 450, claimAnswers);
    await waitFor(() => expect(names()).toEqual(["Alpha", "Invited"]));
    expect(mlOf(inStore())).toBe(ML1);
    expect(useProjectStore.getState().undoStack.length).toBe(0);
    act(() => useProjectStore.getState().renameProject(alpha.id, "Alpha renamed"));
    await afterSave();
    expect(mlOf(onServer())).toBe(ML1);
    expect(onServer()?.name).toBe("Alpha renamed");
  });
});

describe("T18: what a list load still takes from the account", () => {
  // A collaborator's change to a project with no unsent edit reaches the store through the list load (put on the server
  // with no listener told, so the load is the only way it can arrive): that half passes with and without the fix. The
  // unsent edit's half is the fix's: red under T18-F1 and T18-F2.
  it("a collaborator's change to another project arrives; this page's unsent edit stays", async () => {
    const beta = makeProject("Beta", 1);
    seedOwn(beta, V, { [V]: "owner", [A.uid]: "editor" });
    await act(async () => {
      await reloadAccountList();
      await sleep(20);
    });
    await waitFor(() => expect(names()).toEqual(["Alpha", "Beta"]));
    const t0 = Date.now();
    editEstimate();
    fakeFirestore.seed(projectPath(beta.id), serverDoc({ ...beta, name: "Beta by V" }, V, { [V]: "owner", [A.uid]: "editor" }));
    await at(t0, 20, () => void reloadAccountList());
    expect(inStore(beta.id)?.name).toBe("Beta by V");
    expect(mlOf(inStore())).toBe(ML1);
  });

  // Control: after a refused save the account's copy is shown, as before. Passes with and without the fix.
  // Falsifier T18-F4 (run; SURVIVED, recorded): firestore-driver.ts `unsentChangeIds` · count a failed entry too. The
  // refused write's rollback raises a confirmed snapshot, so the listener has already put the account's copy in the
  // store before the list load; keeping "the store's copy" keeps that. The `!entry.failed` check stays as the rule.
  it("a refused save: the list load shows the account's copy", async () => {
    fakeFirestore.ctl.fail = (w) => w.path === projectPath(alpha.id);
    fakeFirestore.ctl.failCode = "permission-denied";
    editEstimate();
    await afterSave();
    expect(mlOf(onServer())).toBe(ML0);
    fakeFirestore.ctl.fail = false;
    await act(async () => {
      await reloadAccountList();
      await sleep(20);
    });
    expect(mlOf(inStore())).toBe(ML0);
  });
});

describe("T18: a project whose create is in flight when a list load answers", () => {
  // Step 0 case 4b: the load attached a listener to the new project before its create landed; the server refused it,
  // and the listener's handler evicted the project with "A project was removed because you no longer have access."
  // The create is held in flight here (the fake's `hang`), so the server never holds the document.
  // Falsifier T18-F3: use-cloud-sync.ts `showList` · attach a listener to every listed project → red (the project is
  // evicted and the false toast shows).
  it("stays listed, no false loss-of-access toast, and no listener until its create answers", async () => {
    useNotificationStore.setState({ notifications: [] });
    fakeFirestore.ctl.hang = (w) => w.kind === "set" && w.path.startsWith(projectPath("")) && w.path !== projectPath(alpha.id);
    let id = "";
    act(() => {
      id = useProjectStore.getState().addProject("Brand new", A.uid).id;
    });
    await act(async () => {
      claimAnswers();
      await sleep(60);
    });
    await waitFor(() => expect(names()).toContain("Invited"));
    expect(names()).toContain("Brand new");
    expect(useNotificationStore.getState().notifications.map((n) => n.message)).not.toContain(ACCESS_LOST);
    const live = fakeFirestore.instances.find((i) => !i.ended)!;
    const paths = [...live.listeners].map((l) => (l as unknown as { path: string }).path);
    expect(paths).not.toContain(projectPath(id));
    expect(paths).toContain(projectPath(alpha.id));
  });
});
