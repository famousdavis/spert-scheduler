// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * T4: the move into the account (v0.93.0, ACCT26 WP4c; BUILD-PLAN §1.6; design 1d §3.5, 1e §7.1 case h; ACCOUNT-CONTRACT
 * §7.1, §7.3, §7.4), through the REAL frame (`Layout`, the candidates line, the upload dialog and its result screen),
 * the real per-account phase and move (`session/account-phase.ts`), the REAL `FirestoreDriver` over WP2's rules fake —
 * which refuses a `get` of a missing document exactly as the rules do (ruling 11), so the server read of an id this
 * account minted reads `absent` only as the contract says.
 *
 * Each case names its falsifier; each was run once (WP4c report). F19 and F22 (1e: h1–h4) are here too.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";

vi.mock("firebase/auth", async () => (await import("./fakes/auth")).fakeAuth.module);
vi.mock("firebase/firestore", async () => (await import("./fakes/firestore")).fakeFirestore.module);
vi.mock("@infrastructure/firebase/firebase", async () => (await import("./fakes/firebase-module")).firebaseModule);

import type { Project } from "@domain/models/types";
import {
  BOOT_KEY, FIRST_REPORT_KEY, MOVED_LINE_KEY, holdPrefix, projectKey, uploadKey, uploadPrefix,
} from "../core/keys";
import { fingerprint } from "../core/content-form";
import { listHolds } from "../core/holds";
import { getRecord, type UploadRecord } from "../core/records";
import { _setAccountLockForTests, moveTicked } from "../session/account-phase";
import { openUpload, useAccountStateStore } from "../session/account-state";
import { signOutByChoice } from "../session/controller";
import { keepCopyMixedLine, settingsLine } from "../words";
import { fakeFirestore, projectPath, settingsPath } from "./fakes/firestore";
import { fakeLock, makeProject, put } from "./support";
import { A, settle } from "./session-support";
import { freshPage, names, restoreAt, seedOwn, serverDoc } from "./frame-support";

const V = "uid-v";

/** The account's project documents, by name: what the move made. */
function accountDocs(): { path: string; doc: Record<string, unknown> }[] {
  return [...fakeFirestore.server.entries()]
    .filter(([p]) => p.startsWith("spertscheduler_projects/"))
    .map(([path, doc]) => ({ path, doc: doc as Record<string, unknown> }));
}
const docsNamed = (name: string) => accountDocs().filter((d) => d.doc.name === name);
const creates = (): number => fakeFirestore.writes.filter((w) => w.kind === "set" && w.path.startsWith("spertscheduler_projects/") && w.outcome === "committed").length;

/** A page with A's session restored, after `seed` (local items, held items, server rows); the phase has run. */
async function signedIn(seed: () => unknown = () => undefined): Promise<void> {
  freshPage();
  await seed();
  await restoreAt();
  await act(async () => settle());
}

/** Review… on the candidates line; the dialog's rows. */
async function review(): Promise<HTMLElement> {
  const line = await screen.findByTestId("account-notice-candidates");
  fireEvent.click(within(line).getByRole("button", { name: "Review…" }));
  return screen.findByRole("dialog");
}

async function moveRows(dialog: HTMLElement, rowNames: readonly RegExp[]): Promise<void> {
  for (const n of rowNames) fireEvent.click(within(dialog).getByRole("checkbox", { name: n }));
  const move = within(dialog).getByRole("button", { name: /^Move \d+ project/ });
  await act(async () => {
    fireEvent.click(move);
    await settle();
  });
}

const closeButton = (dialog: HTMLElement) => within(dialog).getAllByRole("button", { name: "Close" }).at(-1)!;

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  _setAccountLockForTests(null);
  vi.restoreAllMocks();
});

describe("T4: a ticked move", () => {
  // Falsifiers: T4-F1 account-phase.ts `createIfMatching` · `createdAt: new Date().toISOString()` (a fresh createdAt) →
  // red; T4-F2 · `markMoved` called before `completeRecord`'s create (record ordering) → red (the record says moved
  // before anything is in the account, see "the server read fails" below too).
  it("none ticked at first; a ticked local row becomes a NEW account project with its own createdAt and name", async () => {
    const local = makeProject("Local work", 2);
    await signedIn(() => put(localStorage, "local", local));
    const dialog = await review();
    const box = within(dialog).getByRole("checkbox", { name: /Local work/ });
    expect(box).not.toBeChecked();
    expect(within(dialog).getByRole("button", { name: /^Move 0 projects/ })).toBeDisabled();
    await moveRows(dialog, [/Local work/]);

    const made = docsNamed("Local work");
    expect(made).toHaveLength(1);
    const accountId = made[0]!.path.split("/")[1]!;
    expect(accountId).not.toBe(local.id);
    expect(made[0]!.doc).toMatchObject({ owner: A.uid, members: { [A.uid]: "owner" }, createdAt: local.createdAt });
    const rec = getRecord(localStorage, A.uid, "local", local.id);
    expect(rec).toMatchObject({ state: "moved", accountId });
    expect(fakeFirestore.stored(settingsPath(A.uid))?.projectOrder).toEqual([accountId]);
    // The result: the moved line, the settings line (#1), Keep a copy offered (a moved local row), no #15.
    expect(within(dialog).getByTestId("upload-result")).toHaveTextContent(`Moved 1 project into ${A.email}.`);
    expect(within(dialog).getByTestId("upload-settings-line")).toHaveTextContent(settingsLine(1));
    expect(within(dialog).getByTestId("upload-keep")).toBeInTheDocument();
    expect(within(dialog).queryByTestId("upload-keep-mixed")).toBeNull();
    // The list shows the new account project.
    await waitFor(() => expect(names()).toContain("Local work"));

    await act(async () => {
      fireEvent.click(closeButton(dialog));
      await settle();
    });
    expect(localStorage.getItem(projectKey("local", local.id))).toBeNull();
    expect(getRecord(localStorage, A.uid, "local", local.id)).toBeNull();
    expect(JSON.parse(localStorage.getItem(MOVED_LINE_KEY)!)).toMatchObject({ n: 1 });
    expect(screen.queryByTestId("account-notice-candidates")).toBeNull();
  });

  // Falsifier T4-F3: records.ts `closeMove` · keep every moved row when Keep is ticked (`m.src === "local"` dropped) →
  // red (the held row stays). Also WP5's F-UR1 for the UI side.
  it("a mixed move: #15 under Keep a copy; Close keeps only the local row (kept), the held row leaves on its fp match", async () => {
    const local = makeProject("Local one", 1);
    const held = makeProject("Held one", 1);
    await signedIn(() => {
      put(localStorage, "local", local);
      put(localStorage, A.uid, held); // a held namespace of A (A is not the live uid: no boot record)
    });
    const dialog = await review();
    await moveRows(dialog, [/Local one/, /Held one/]);
    expect(within(dialog).getByTestId("upload-keep-mixed")).toHaveTextContent(keepCopyMixedLine(1));
    fireEvent.click(within(dialog).getByRole("checkbox", { name: /Keep a copy in this browser/ }));
    await act(async () => {
      fireEvent.click(closeButton(dialog));
      await settle();
    });
    expect(localStorage.getItem(projectKey("local", local.id))).not.toBeNull();
    expect(getRecord(localStorage, A.uid, "local", local.id)?.state).toBe("kept");
    expect(localStorage.getItem(projectKey(A.uid, held.id))).toBeNull();
    expect(getRecord(localStorage, A.uid, "held", held.id)).toBeNull();
    // Close itself removed the held row (the moved line counts it): not the next phase's recogniser alone.
    expect(JSON.parse(localStorage.getItem(MOVED_LINE_KEY)!)).toMatchObject({ n: 1 });
    // A kept copy with unchanged content is no candidate again.
    expect(useAccountStateStore.getState().candidates.map((c) => c.name)).toEqual([]);
  });

  // Falsifier: UploadResult.tsx (WP5) · Keep a copy on `s.moved > 0` → red.
  it("i: a move of held rows only offers no Keep a copy, and the row leaves at Close", async () => {
    const held = makeProject("Held only", 1);
    await signedIn(() => put(localStorage, A.uid, held));
    const dialog = await review();
    await moveRows(dialog, [/Held only/]);
    expect(within(dialog).queryByTestId("upload-keep")).toBeNull();
    expect(within(dialog).getByTestId("upload-settings-line")).toHaveTextContent(settingsLine(1));
    await act(async () => {
      fireEvent.click(closeButton(dialog));
      await settle();
    });
    expect(localStorage.getItem(projectKey(A.uid, held.id))).toBeNull();
  });

  // Falsifier T4-F6 (run; SURVIVED, recorded): account-phase.ts `moveTicked` · drop the `upload.moving` guard. The second
  // call then waits on the account lock and re-reads the record (K3): `moved`, so it creates nothing. Either layer alone
  // keeps one create; this case pins the outcome.
  it("a double click moves once", async () => {
    const local = makeProject("Once", 1);
    await signedIn(() => put(localStorage, "local", local));
    const c = useAccountStateStore.getState().candidates.find((x) => x.name === "Once")!;
    await act(async () => {
      await Promise.all([moveTicked([c]), moveTicked([c])]);
      await settle();
    });
    expect(docsNamed("Once")).toHaveLength(1);
  });

  // Falsifier T4-F4: account-phase.ts `completeRecord` · treat `other-error` as `absent` → red (a create while the
  // server cannot answer; the outcome reads moved).
  it("the server read fails: 'couldn't reach your account', the record stays pending, the item stays; the next settle creates once, no result screen", async () => {
    const local = makeProject("Offline item", 1);
    await signedIn(() => put(localStorage, "local", local));
    const c = useAccountStateStore.getState().candidates.find((x) => x.name === "Offline item")!;
    fakeFirestore.ctl.failRead = (kind) => (kind === "getDocFromServer" ? "unavailable" : null);
    await act(async () => {
      await moveTicked([c]);
      await settle();
    });
    expect(useAccountStateStore.getState().upload.result).toEqual([
      { key: c.key, name: "Offline item", source: "local", outcome: "unreachable" },
    ]);
    expect(getRecord(localStorage, A.uid, "local", local.id)?.state).toBe("pending");
    expect(docsNamed("Offline item")).toHaveLength(0);
    // A new page: the phase retries the pending record (D21).
    fakeFirestore.ctl.failRead = null;
    const keep = new Map(Object.entries({ ...localStorage }));
    cleanup();
    freshPage();
    for (const [k, v] of keep) localStorage.setItem(k, v);
    await restoreAt();
    await act(async () => settle());
    expect(docsNamed("Offline item")).toHaveLength(1);
    expect(localStorage.getItem(projectKey("local", local.id))).toBeNull();
    expect(getRecord(localStorage, A.uid, "local", local.id)).toBeNull();
    expect(useAccountStateStore.getState().upload.open).toBe(false);
  });
});

describe("T4: records found at a settle (a reload mid-move, a moved item still present)", () => {
  // Falsifier T4-F5: account-phase.ts `completeRecord` · create on `found` too → red (a second account item, I7).
  it("a pending record whose account item exists is never created again; the browser copy goes on its fp match", async () => {
    const local = makeProject("Half moved", 1);
    const accountId = "minted-1";
    await signedIn(async () => {
      put(localStorage, "local", local);
      const rec: UploadRecord = { accountId, at: 1, fp: await fingerprint(local), state: "pending", name: local.name };
      localStorage.setItem(uploadKey(A.uid, "local", local.id), JSON.stringify(rec));
      seedOwn({ ...local, id: accountId });
    });
    expect(docsNamed("Half moved")).toHaveLength(1);
    expect(creates()).toBe(0);
  });

  it("a pending record whose item changed is dropped and the item is a candidate again (no account item made)", async () => {
    const local = makeProject("Edited since", 1);
    await signedIn(() => {
      put(localStorage, "local", local);
      localStorage.setItem(
        uploadKey(A.uid, "local", local.id),
        JSON.stringify({ accountId: "minted-2", at: 1, fp: "not-its-fingerprint", state: "pending", name: local.name }),
      );
    });
    expect(docsNamed("Edited since")).toHaveLength(0);
    expect(getRecord(localStorage, A.uid, "local", local.id)).toBeNull();
    expect(useAccountStateStore.getState().candidates.map((c) => c.name)).toEqual(["Edited since"]);
  });
});

describe("T4: two tabs (K3)", () => {
  // Falsifier: account-phase.ts `moveTicked` · run without the account lock → red (it moves while another tab holds it).
  it("a move waits for the account lock another tab holds, and resumes that tab's pending record instead of minting", async () => {
    const { locks, lock } = fakeLock();
    _setAccountLockForTests(lock);
    const local = makeProject("Two tabs", 1);
    await signedIn(() => put(localStorage, "local", local));
    const c = useAccountStateStore.getState().candidates.find((x) => x.name === "Two tabs")!;
    // The other tab holds the lock, and writes its pending record for this item while it does.
    let release: () => void = () => {};
    const held = locks.request(`spert-scheduler:account:${A.uid}`, {}, () => new Promise<void>((r) => (release = r)));
    let done = false;
    const moving = moveTicked([c]).then(() => (done = true));
    await act(async () => settle(5));
    expect(done).toBe(false);
    expect(creates()).toBe(0);
    const theirs: UploadRecord = {
      accountId: "their-id", at: 1, fp: await fingerprint(local), state: "pending", name: local.name,
    };
    localStorage.setItem(uploadKey(A.uid, "local", local.id), JSON.stringify(theirs));
    release();
    await held;
    await act(async () => {
      await moving;
      await settle();
    });
    expect(accountDocs().map((d) => d.path)).toEqual([projectPath("their-id")]);
    expect(getRecord(localStorage, A.uid, "local", local.id)?.accountId).toBe("their-id");
  });
});

describe("F19: a local copy of V's project (owner = V), equal to V's readable row", () => {
  // Falsifier: account-phase.ts `createIfMatching` · pass the item with its own `owner` to `createForUpload` and keep it
  // (the driver writes owner = U whatever the item says; a mutation of `createForUpload`'s `owner: this.uid` → red).
  it("is offered 'From a project shared with you', uncounted; a ticked move makes a NEW project owned by A", async () => {
    const theirs = makeProject("V's plan", 1, V);
    await signedIn(() => {
      put(localStorage, "local", theirs);
      fakeFirestore.seed(projectPath(theirs.id), serverDoc(theirs, V, { [V]: "owner", [A.uid]: "viewer" }));
    });
    const c = useAccountStateStore.getState().candidates.find((x) => x.name === "V's plan")!;
    expect(c).toMatchObject({ label: "shared", counted: false });
    expect(screen.queryByTestId("account-notice-candidates")).toBeNull(); // uncounted: no line
    await act(async () => {
      await moveTicked([c]);
      await settle();
    });
    const mine = docsNamed("V's plan").filter((d) => d.doc.owner === A.uid);
    expect(mine).toHaveLength(1);
    expect(mine[0]!.path).not.toBe(projectPath(theirs.id));
    expect(fakeFirestore.stored(projectPath(theirs.id))?.owner).toBe(V);
  });
});

describe("F22 / T4 h (rulings 23, 37): a rescued live entry, moved, is never offered or held again", () => {
  async function rescuedAndMoved(): Promise<{ entry: Project; accountPath: string }> {
    const entry = makeProject("Deleted on another computer", 1, A.uid);
    await signedIn(() => {
      localStorage.setItem(BOOT_KEY, JSON.stringify({ oldMode: "cloud", liveSignal: true, sameLoad: "earlier" }));
      localStorage.setItem(FIRST_REPORT_KEY, JSON.stringify(A.uid));
      put(localStorage, A.uid, entry);
    });
    const holds = listHolds(localStorage, A.uid).holds;
    expect(holds.map((h) => h.hold.kind)).toEqual(["rescued"]);
    const c = useAccountStateStore.getState().candidates.find((x) => x.source === "hold")!;
    expect(c).toMatchObject({ label: "savedWhileSignedIn", counted: false });
    act(() => openUpload());
    await act(async () => {
      await moveTicked([c]);
      await settle();
    });
    const dialog = await screen.findByRole("dialog");
    await act(async () => {
      fireEvent.click(closeButton(dialog));
      await settle();
    });
    expect(listHolds(localStorage, A.uid).holds).toEqual([]);
    return { entry, accountPath: docsNamed(entry.name)[0]!.path };
  }

  async function nextSettleAndSignOut(): Promise<void> {
    await act(async () => {
      window.dispatchEvent(new Event("spert:models-changed")); // the list again, as a later load reads it
      await settle();
    });
    expect(useAccountStateStore.getState().candidates).toEqual([]);
    expect(listHolds(localStorage, A.uid).holds).toEqual([]);
    await act(async () => {
      await signOutByChoice();
      await settle();
    });
  }

  // Falsifier: account-phase.ts `createIfMatching` · a fresh `createdAt` → red (h1: the moved copy is no counterpart).
  it("h1: settle again — no candidate, no new hold; the original goes at the end step", async () => {
    const { entry, accountPath } = await rescuedAndMoved();
    expect(fakeFirestore.stored(accountPath)?.createdAt).toBe(entry.createdAt);
    await nextSettleAndSignOut();
    expect(localStorage.getItem(projectKey(A.uid, entry.id))).toBeNull();
  });

  it("h3: renamed in the account, then settle and sign out — no candidate, no new hold, the original removed", async () => {
    const { entry, accountPath } = await rescuedAndMoved();
    fakeFirestore.serverWrite(accountPath, { ...fakeFirestore.stored(accountPath)!, name: "Renamed" });
    await nextSettleAndSignOut();
    expect(localStorage.getItem(projectKey(A.uid, entry.id))).toBeNull();
  });

  it("h4: deleted in the account, then settle and sign out — no candidate, no new hold, the original removed", async () => {
    const { entry, accountPath } = await rescuedAndMoved();
    fakeFirestore.serverWrite(accountPath, null);
    await nextSettleAndSignOut();
    expect(localStorage.getItem(projectKey(A.uid, entry.id))).toBeNull();
    expect(Object.keys({ ...localStorage }).filter((k) => k.startsWith(holdPrefix(A.uid)))).toEqual([]);
    expect(Object.keys({ ...localStorage }).filter((k) => k.startsWith(uploadPrefix(A.uid)))).toEqual([]);
  });
});
