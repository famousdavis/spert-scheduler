// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * T1 and T15: the account's first load, through the real frame (v0.93.0, ACCT26 WP4c; design 1d §3.6 "The first load",
 * §3.7 "Loads"; ACCOUNT-CONTRACT §9.4, I11). The REAL `Layout` (so the real `useCloudSync`, the notices, the bodies and
 * the dialogs), the real pages, the real `FirestoreDriver` over WP2's rules-aware Firestore fake, and the session driven
 * by WP4b's auth fake (`session-support`). Nothing of the load is mocked.
 *
 * - T1: the account's list after one sign-in, in the account's `projectOrder` (sanitised), other people's projects
 *   absent.
 * - T15: the list OR the settings read refused gives ONE `unreachable` (#14 with "Try again"; no `{}`, no empty list
 *   shown as the account's); every account-held writer disabled and the per-device ones editable; one retry (the button,
 *   the 15 s timer, `online`) retries BOTH reads; `pending` shows #8 and holds the create gate (#7); `ready` keeps an
 *   extra settings key and `projectOrder` across a one-setting change (a merge).
 * - The create gate holds while restoring (WP4b item 4) and the restoring body shows.
 * - A later list load (the invitation re-fetch) reads the list only, from the server; an answer of an ended session
 *   changes nothing.
 * - X2: a reload inside a project, then the Dashboard.
 *
 * Every falsifier named below was run once (WP4c report).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";

vi.mock("firebase/auth", async () => (await import("./fakes/auth")).fakeAuth.module);
vi.mock("firebase/firestore", async () => (await import("./fakes/firestore")).fakeFirestore.module);
vi.mock("@infrastructure/firebase/firebase", async () => (await import("./fakes/firebase-module")).firebaseModule);

import { useProjectStore } from "@ui/hooks/use-project-store";
import { usePreferencesStore } from "@ui/hooks/use-preferences-store";
import { isCloudCreateBlocked } from "@ui/hooks/use-cloud-create-blocked";
import { ACCOUNT_RETRY_MS } from "../session/account-load";
import { signOutByChoice } from "../session/controller";
import { useSessionStore } from "../session/session-store";
import {
  ACCOUNT_LOADING_LINE, ACCOUNT_SETTINGS_WAIT_LINE, CREATE_WAITS_FOR_ACCOUNT, PROJECT_IMPORT_WAITS_FOR_ACCOUNT,
} from "../words";
import { fakeFirestore, settingsPath, PROJECTS, SETTINGS } from "./fakes/firestore";
import { makeProject } from "./support";
import { A, newPage, settle } from "./session-support";
import { freshPage, go, mount, names, readsOf, restoreAt, seedOwn } from "./frame-support";

const V = "uid-v";
const UNREACHABLE = "Couldn't reach your account. SPERT® Scheduler will keep trying.";
/** #14's body (its ® is the frame's inline mark, an element of its own). */
const unreachableBody = async (): Promise<HTMLElement> => {
  const body = await screen.findByTestId("account-unreachable");
  expect(body).toHaveTextContent(UNREACHABLE);
  return body;
};

const restoreA = (at = "/projects"): Promise<void> => restoreAt(at);
const navigateTo = go;

const newProject = (): HTMLElement => screen.getAllByRole("button", { name: /New Project/ })[0]!;

const listFails = (kind: string, path: string): string | null =>
  kind === "getDocsFromServer" && path === PROJECTS ? "unavailable" : null;
const settingsFail = (kind: string, path: string): string | null =>
  kind === "getDocFromServer" && path.startsWith(`${SETTINGS}/`) ? "unavailable" : null;

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("T1: the account's list after one sign-in", () => {
  // Falsifier T1-F1: use-cloud-sync.ts `showList` · drop `store.setProjects(…)` → red (the list stays empty).
  it("lists the account's projects (own and shared), in projectOrder, and nothing of anyone else's", async () => {
    freshPage();
    const p1 = makeProject("Alpha", 1);
    const p2 = makeProject("Bravo", 1);
    const shared = makeProject("Shared by V", 1);
    const other = makeProject("Not shared", 1);
    seedOwn(p1);
    seedOwn(p2);
    seedOwn(shared, V, { [V]: "owner", [A.uid]: "editor" });
    seedOwn(other, V, { [V]: "owner" });
    fakeFirestore.seed(settingsPath(A.uid), { projectOrder: [p2.id, "not-listed", p1.id] });
    await restoreA();
    await waitFor(() => expect(names()).toEqual(["Bravo", "Alpha", "Shared by V"]));
    expect(screen.getByRole("button", { name: "Bravo" })).toBeInTheDocument();
    expect(screen.queryByText("Not shared")).toBeNull();
    expect(usePreferencesStore.getState().settingsState).toBe("ready");
    expect(isCloudCreateBlocked()).toBe(false);
  });
});

describe("T15: one unreachable, one retry of both reads, the writers", () => {
  // Falsifier T15-F1: account-load.ts `firstAccountLoad` · a settings read that failed read as `ready` with `{}` →
  // red (settingsState `ready`, the list shown).
  it.each([
    ["the list read", listFails],
    ["the settings read", settingsFail],
  ])("%s refused: ONE unreachable — #14 with Try again, the list empty, every account-held writer disabled", async (_w, fail) => {
    freshPage();
    seedOwn(makeProject("Alpha", 1));
    fakeFirestore.ctl.failRead = fail;
    await restoreA();
    await unreachableBody();
    expect(screen.getAllByTestId("account-unreachable")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(useProjectStore.getState().projects).toEqual([]);
    expect(usePreferencesStore.getState().settingsState).toBe("unreachable");
    expect(screen.queryByText(ACCOUNT_LOADING_LINE)).toBeNull();
    expect(screen.queryByText(/No projects yet/)).toBeNull();
    // The create gate holds: New Project greyed with #7, Import with #9.
    expect(newProject()).toBeDisabled();
    expect(screen.getByText(CREATE_WAITS_FOR_ACCOUNT)).toBeInTheDocument();
    expect(screen.getByText(PROJECT_IMPORT_WAITS_FOR_ACCOUNT)).toBeInTheDocument();
    expect(isCloudCreateBlocked()).toBe(true);
    // Settings: the account-held controls disabled under #10; the per-device ones editable.
    navigateTo("/settings");
    expect(await screen.findByText(ACCOUNT_SETTINGS_WAIT_LINE)).toBeInTheDocument();
    expect(screen.getByLabelText(/Date Format/i)).toBeDisabled();
    expect(screen.getByRole("combobox", { name: /^Theme/i })).toBeEnabled();
    expect(screen.getByRole("checkbox", { name: /Store full simulation data/i })).toBeEnabled();
  });

  // Falsifier T15-F2: use-cloud-sync.ts `attempt` · read the settings again only when the list failed (a retry of the
  // list alone) → red (the settings read count does not rise).
  it("'Try again' retries BOTH reads, and the answer is ready", async () => {
    freshPage();
    seedOwn(makeProject("Alpha", 1));
    fakeFirestore.ctl.failRead = listFails;
    await restoreA();
    await unreachableBody();
    const [lists, settings] = [readsOf("getDocsFromServer"), readsOf("getDocFromServer")];
    fakeFirestore.ctl.failRead = null;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(names()).toEqual(["Alpha"]));
    expect(readsOf("getDocsFromServer")).toBe(lists + 1);
    expect(readsOf("getDocFromServer")).toBeGreaterThanOrEqual(settings + 1);
    expect(usePreferencesStore.getState().settingsState).toBe("ready");
    expect(screen.queryByTestId("account-unreachable")).toBeNull();
  });

  // Falsifier T15-F3: use-cloud-sync.ts · drop `retryTimer = setTimeout(attempt, ACCOUNT_RETRY_MS)` → red.
  it("it keeps trying by itself: every 15 s, and on `online` (R3)", async () => {
    freshPage();
    const timers = vi.spyOn(window, "setTimeout");
    fakeFirestore.ctl.failRead = settingsFail;
    await restoreA();
    await unreachableBody();
    const retry = timers.mock.calls.find((c) => c[1] === ACCOUNT_RETRY_MS);
    expect(retry).toBeDefined();
    const before = readsOf("getDocsFromServer");
    await act(async () => {
      (retry![0] as () => void)();
      await settle(5);
    });
    expect(readsOf("getDocsFromServer")).toBe(before + 1);
    fakeFirestore.ctl.failRead = null;
    await act(async () => {
      window.dispatchEvent(new Event("online"));
      await settle(5);
    });
    await waitFor(() => expect(usePreferencesStore.getState().settingsState).toBe("ready"));
  });

  // Falsifier T15-F4: use-cloud-create-blocked.ts · `status === "signedIn" && notReady` read as `false` while pending →
  // red (New Project enabled while the first load runs).
  it("pending: #8 on the Dashboard, the create gate (#7) and the account-held writers disabled; per-device editable", async () => {
    freshPage();
    fakeFirestore.ctl.hangReads = true;
    await restoreA();
    expect(useSessionStore.getState().status).toBe("signedIn");
    expect(screen.getByText(ACCOUNT_LOADING_LINE)).toBeInTheDocument();
    expect(newProject()).toBeDisabled();
    expect(screen.getByText(CREATE_WAITS_FOR_ACCOUNT)).toBeInTheDocument();
    expect(usePreferencesStore.getState().settingsState).toBe("pending");
    navigateTo("/settings");
    expect(await screen.findByText(ACCOUNT_SETTINGS_WAIT_LINE)).toBeInTheDocument();
    expect(screen.getByLabelText(/Date Format/i)).toBeDisabled();
    expect(screen.getByRole("combobox", { name: /^Theme/i })).toBeEnabled();
  });

  // The extra key is `theme`, a per-device key v0.92.3 synced to the account: this version never reads it from the
  // account and must never write over it. (A key outside the rules' allowlist would refuse every merge: WP2's residual.)
  // Falsifier T15-F5: firestore-settings `mergeSettings` written as a whole-document `setDoc` without merge → red.
  it("ready: a one-setting change keeps an extra key and projectOrder (a merge of the changed key)", async () => {
    freshPage();
    const p1 = makeProject("Alpha", 1);
    seedOwn(p1);
    fakeFirestore.seed(settingsPath(A.uid), { projectOrder: [p1.id], theme: "dark", defaultTrialCount: 10000 });
    await restoreA();
    await waitFor(() => expect(usePreferencesStore.getState().settingsState).toBe("ready"));
    act(() => usePreferencesStore.getState().updatePreferences({ defaultTrialCount: 50000 }));
    await act(async () => settle(5));
    expect(fakeFirestore.stored(settingsPath(A.uid))).toEqual({
      projectOrder: [p1.id], theme: "dark", defaultTrialCount: 50000,
    });
  });
});

describe("the create gate while restoring (WP4b item 4), and the restoring body", () => {
  // Falsifier: use-cloud-create-blocked.ts · drop `if (status === "restoring") return true;` → red.
  it("restoring: the frame's loading state, and every create refused", () => {
    newPage({ hint: true });
    mount();
    expect(useSessionStore.getState().status).toBe("restoring");
    expect(screen.getByTestId("account-restoring")).toBeInTheDocument();
    expect(isCloudCreateBlocked()).toBe(true);
    expect(screen.queryByRole("button", { name: /New Project/ })).toBeNull();
  });
});

describe("later list loads read the list only; an ended session's answer changes nothing", () => {
  // Falsifier: use-cloud-sync.ts `reload` · call `attempt` (both reads) instead of the list load → red (a settings read).
  it("an invitation re-fetch reads the list only, from the server, and lists the new project", async () => {
    freshPage();
    seedOwn(makeProject("Alpha", 1));
    await restoreA();
    await waitFor(() => expect(names()).toEqual(["Alpha"]));
    const settings = readsOf("getDocFromServer");
    const invited = makeProject("Invited", 1);
    seedOwn(invited, V, { [V]: "owner", [A.uid]: "editor" });
    await act(async () => {
      window.dispatchEvent(new Event("spert:models-changed"));
      await settle(5);
    });
    await waitFor(() => expect(names()).toEqual(["Alpha", "Invited"]));
    expect(readsOf("getDocFromServer")).toBe(settings);
  });

  // Falsifier T15-F8 (run; SURVIVED, recorded): use-cloud-sync.ts `reload` · drop `if (ended || slot !== mine) return;`.
  // A read in flight on an ended instance rejects `aborted` (WP2 F2), so no late SUCCESS reaches the check here; the
  // check stays as the load slot's guard. What this case pins is the outcome: nothing of the account is listed.
  it("a re-fetch answering after a sign-out puts nothing of the account in the list", async () => {
    freshPage();
    seedOwn(makeProject("Alpha", 1));
    await restoreA();
    await waitFor(() => expect(names()).toEqual(["Alpha"]));
    fakeFirestore.ctl.hangReads = true;
    await act(async () => {
      window.dispatchEvent(new Event("spert:models-changed"));
      await settle(2);
    });
    await act(async () => {
      await signOutByChoice();
      await settle();
    });
    expect(useSessionStore.getState().status).toBe("signedOut");
    fakeFirestore.ctl.hangReads = false;
    await act(async () => settle());
    expect(names()).toEqual([]);
  });
});

describe("X2: a reload inside a project, then the Dashboard", () => {
  // Falsifier: ProjectPage.tsx · show the loading line only when `!storageReady` (not while the account is pending) → red.
  it("the project's page waits with #8, then shows the project; the Dashboard then lists the account", async () => {
    freshPage();
    const p1 = makeProject("Alpha", 1);
    seedOwn(p1);
    fakeFirestore.ctl.hangReads = true;
    await restoreA(`/project/${p1.id}`);
    expect(screen.getByText(ACCOUNT_LOADING_LINE)).toBeInTheDocument();
    fakeFirestore.ctl.hangReads = false;
    await act(async () => {
      window.dispatchEvent(new Event("online"));
      await settle();
    });
    await waitFor(() => expect(screen.getAllByText("Alpha").length).toBeGreaterThan(0));
    navigateTo("/projects");
    expect(await screen.findByRole("button", { name: "Alpha" })).toBeInTheDocument();
  });
});
