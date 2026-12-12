// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * T2, the session's half (design 1d §7.1 T2; ACCOUNT-CONTRACT §8 step 5, I4): in, out, in, out (from elsewhere, with a
 * late write), restore, out, through the REAL `AccountProvider`, controller, steps and stores, leaves this browser's
 * `local` keys, `spert:user-preferences:local` and the `:local` view-state keys byte-for-byte as they were. While
 * signed in the person edits, simulates nothing to disk, switches scenario, collapses a section and changes an
 * account-held setting. An extra auth listener reads the page at the moment the SDK fake gives `null`: memory already
 * reset and the target already `local` for this page's own sign-outs.
 *
 * Falsifiers (each run once alone; `wp4b/REPORT.md`):
 * - T2s-F1 a reset that persists: `resetInMemory` puts the settings to `signedOut` and saves (`clearInMemory()` then
 *   `updatePreferences({})`) → "in, out, …" red (`:local` rewritten with the defaults).
 * - T2s-F2 `signOut` before the reset (in `runSharedSteps`, `firebaseSignOut` moved above `resetInMemory`) → "in, out,
 *   …" red (the memory at the null still holds the account's projects).
 * - T2s-F3 the target switched on the auth event (`setStoreWriteTarget("local")` at a null report in `onAuthReport`,
 *   and not in `runSharedSteps`) → "in, out, …" red (the late write on §8.3 lands in `spert:project:local:*`).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";

vi.mock("firebase/auth", async () => (await import("./fakes/auth")).fakeAuth.module);
vi.mock("firebase/firestore", async () => (await import("./fakes/firestore")).fakeFirestore.module);
vi.mock("@infrastructure/firebase/firebase", async () => (await import("./fakes/firebase-module")).firebaseModule);

import { LocalStorageRepository } from "@infrastructure/persistence/local-storage-repository";
import { getStoreWriteTarget } from "@infrastructure/persistence/write-target";
import { setLastScenarioId } from "@infrastructure/persistence/scenario-memory";
import { setSectionCollapsed } from "@infrastructure/persistence/section-collapse-memory";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { usePreferencesStore } from "@ui/hooks/use-preferences-store";
import { AccountProvider } from "../AccountProvider";
import { HINT_KEY } from "../core/keys";
import { popupSignIn, signOutByChoice } from "../session/controller";
import { storeAcceptance } from "../session/terms";
import { useSessionStore } from "../session/session-store";
import { fakeAuth } from "./fakes/auth";
import { makeProject } from "./support";
import { A, fakeDriver, newPage, recordOnServer, registerFakeSync, settle } from "./session-support";

const PREFS_KEY = "spert:user-preferences:local";
const SCENARIOS_KEY = "spert-scheduler:active-scenarios:local";
const COLLAPSED_KEY = "spert-scheduler:collapsed-sections:local";

/** Every `local` key: projects, the index, the settings, the view state. */
function localKeys(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of Object.keys(localStorage).sort()) {
    if (key.includes(":local")) out[key] = localStorage.getItem(key)!;
  }
  return out;
}

/** The page at each `null` the SDK fake gives: what memory holds then. */
const atNull: { projects: number; target: string }[] = [];

beforeEach(() => {
  atNull.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function mount(): Promise<void> {
  render(<AccountProvider>{null}</AccountProvider>);
  fakeAuth.module.onAuthStateChanged(null, (u) => {
    if (u === null) atNull.push({ projects: useProjectStore.getState().projects.length, target: getStoreWriteTarget() });
  });
  await act(async () => {
    await Promise.resolve();
  });
}

/** Work while signed in: an account project edited, a scenario switch, a collapsed section, an account setting. */
function workSignedIn(): string {
  const acct = makeProject("Account plan", 2, A.uid);
  useProjectStore.getState().setProjects([acct]);
  useProjectStore.getState().renameProject(acct.id, "Account plan, edited");
  setLastScenarioId(acct.id, acct.scenarios[0]!.id);
  setSectionCollapsed(acct.id, "milestones", true);
  usePreferencesStore.getState().updatePreferences({ defaultTrialCount: 777 });
  return acct.id;
}

async function signIn(): Promise<void> {
  storeAcceptance();
  fakeAuth.ctl.popup = A;
  await act(async () => {
    await popupSignIn("google");
  });
  await act(() => settle());
  expect(useSessionStore.getState().status).toBe("signedIn");
  registerFakeSync(fakeDriver());
}

describe("T2 (session): this browser's own keys survive every session", () => {
  it("in, out, in, out from elsewhere with a late write, restore, out: `local`, `:local` settings and view state byte-unchanged", async () => {
    newPage({ status: "signedOut", listen: false });
    const x = makeProject("Browser X", 2);
    new LocalStorageRepository("local").save(x);
    localStorage.setItem(PREFS_KEY, JSON.stringify({ theme: "light", dateFormat: "YYYY/MM/DD", defaultTrialCount: 5000 }));
    localStorage.setItem(SCENARIOS_KEY, JSON.stringify({ [x.id]: x.scenarios[0]!.id }));
    localStorage.setItem(COLLAPSED_KEY, JSON.stringify({ [x.id]: ["milestones"] }));
    const before = localKeys();
    await mount();
    fakeAuth.report(null);
    await act(() => settle());
    useProjectStore.getState().loadProjects();
    usePreferencesStore.getState().loadPreferences();

    // In, then out by choice.
    await signIn();
    workSignedIn();
    expect(localKeys()).toEqual(before);
    await act(async () => {
      await signOutByChoice();
    });
    await act(() => settle());
    expect(localKeys()).toEqual(before);
    expect(useProjectStore.getState().projects.map((p) => p.name)).toEqual(["Browser X"]);
    expect(usePreferencesStore.getState().preferences.defaultTrialCount).toBe(5000);

    // In again, then out from elsewhere, with a write landing between the null event and the reset (§8.3).
    await signIn();
    const acctId = workSignedIn();
    fakeAuth.report(null);
    useProjectStore.getState().renameProject(acctId, "A late write after the null");
    await act(() => settle());
    expect(useSessionStore.getState().status).toBe("signedOut");
    expect(localKeys()).toEqual(before);

    // A restore (a new page with the hint), then out by choice.
    recordOnServer(A.uid);
    const saved = { ...localStorage };
    cleanup();
    newPage({ status: "restoring", listen: false });
    for (const [k, v] of Object.entries(saved)) localStorage.setItem(k, v);
    localStorage.setItem(HINT_KEY, "1");
    recordOnServer(A.uid);
    await mount();
    fakeAuth.report(A);
    await act(() => settle());
    expect(useSessionStore.getState().status).toBe("signedIn");
    registerFakeSync(fakeDriver());
    workSignedIn();
    await act(async () => {
      await signOutByChoice();
    });
    await act(() => settle());
    expect(localKeys()).toEqual(before);

    // At each null the SDK fake gave: the load's first report; this page's sign-out by choice (memory already reset,
    // the target already `local`); the null from elsewhere (memory still the account's, the target still inert); the
    // restored page's sign-out by choice.
    expect(atNull).toEqual([
      { projects: 0, target: "local" },
      { projects: 0, target: "local" },
      { projects: 1, target: "signedIn" },
      { projects: 0, target: "local" },
    ]);
  });
});
