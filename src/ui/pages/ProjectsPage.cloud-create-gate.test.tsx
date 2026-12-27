// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// v0.93.0 (ACCT26 WP4c): the tests marked "Retired" below pinned the storage-mode model; the gate is now "restoring, or signed in with the first load (list AND settings) not ready" (1d §3.8): no list is on show while it holds, there is no storage switch, a failed load is `unreachable` and keeps it shut, and a re-fetch before ready is the first load again; replaced by T15-account-load.test.tsx (pending, unreachable, restoring) and T5-X2-account.test.tsx.

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, act, fireEvent, waitFor, within, cleanup } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useLocation, useNavigate } from "react-router-dom";
import type { Project, UserPreferences } from "@domain/models/types";
import type { LoadError } from "@infrastructure/persistence/local-storage-repository";
import type { ProjectRole } from "@infrastructure/firebase/firestore-driver";

/**
 * WI-112: a project created while the FIRST cloud load of a sign-in runs never reached the cloud.
 * The sync handler sends nothing until that load ends, and the load then replaces the project list —
 * so the project vanished at once, or (when the cloud had none, or the load failed) at the next visit.
 * Measured in jsdom with the real providers before this release, for New Project, Load Sample, a
 * tile's Clone and Settings' Import Activities into a new project.
 *
 * These tests run the page's REAL AuthProvider, StorageProvider, useCloudSync (as Layout runs it) and
 * project store, with only the Firebase edges replaced: the auth listener (driven by hand), the
 * invitation claim (held, so the re-fetch it triggers can be made to end FIRST), the app's Firestore
 * driver (whose loads each test ends by hand, and which records every project it is asked to create),
 * and the sample's build (held, so it can land after the load has begun).
 *
 * ⚠️ The gate is the sync handler's own: in cloud storage, until the first load ends — on success or
 * failure. NOT `cloudDataLoaded`: that one waits for the invitation re-fetch too (WI-113), which can still
 * run after the first load has ended; before WI-113 the re-fetch could set it true while the first load ran.
 * And NOT before the sign-in is recognised: the app is in local storage then,
 * and that moment is left as it was (A11).
 *
 * Added after review: the sample's check when its build lands reads the gate from the store, so
 * it answers the same on any page — A15 leaves the Dashboard before the sign-in is recognised, A16 after
 * the gate is on — and a refusal says why in a toast (A8, A15). While New Project is greyed out, a Delete
 * that would send focus to it sends it to the note, and on to New Project when the load ends (A17, A18);
 * Settings' Import Activities is greyed out for every project it can import into (A12, A19).
 */

interface FakeFirebaseUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  providerData: { providerId: string }[];
}
type CloudProject = Project & { _owner: string; _members: Record<string, ProjectRole> };
interface CloudLoad {
  projects: CloudProject[];
  errors: LoadError[];
}
interface Pending<T> {
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
}
interface ClaimResult {
  data: { claimed: { appId: string; modelId: string; modelName: string }[] }; // the real ClaimPendingInvitationsResult (v0.91.1)
}
interface HeldBuild {
  name: string;
  resolve: (project: Project) => void;
}
interface FirebaseEdges {
  emit: ((user: FakeFirebaseUser | null) => Promise<void>) | null;
  loads: Pending<CloudLoad>[];
  prefLoads: Pending<Partial<UserPreferences>>[];
  holdPrefs: boolean;
  claims: Pending<ClaimResult>[];
  claimEnabled: boolean;
  builds: HeldBuild[];
  created: string[];
  saved: string[];
}

const edges = vi.hoisted(() => {
  const e: FirebaseEdges = {
    emit: null,
    loads: [],
    prefLoads: [],
    holdPrefs: false,
    claims: [],
    claimEnabled: false,
    builds: [],
    created: [],
    saved: [],
  };
  return e;
});

vi.mock("firebase/auth", () => ({
  onAuthStateChanged: (_auth: unknown, listener: (user: FakeFirebaseUser | null) => Promise<void>) => {
    edges.emit = listener;
    return () => {
      edges.emit = null;
    };
  },
  getRedirectResult: () => Promise.resolve(null),
  signInWithPopup: () => Promise.resolve(),
  signInWithRedirect: () => Promise.resolve(),
  // The user's sign-out as Firebase orders it: the call settles, then the auth listener hears null.
  signOut: () => {
    queueMicrotask(() => {
      edges.emit?.(null).catch(() => {});
    });
    return Promise.resolve();
  },
  GoogleAuthProvider: class {},
  OAuthProvider: class {},
}));

// Firebase "configured", with no Firestore handle: AuthProvider's profile write and ToS read return
// early, so a sign-in publishes the user at once. The invitation claim is held when a test asks.
vi.mock("@infrastructure/firebase/firebase", () => ({
  auth: {},
  db: null,
  isFirebaseAvailable: true,
  replaceFirestore: () => Promise.resolve(), // v0.93.0 (WP4b): a sign-out ends the instance
  getClaimPendingInvitations: () =>
    edges.claimEnabled
      ? () =>
          new Promise<ClaimResult>((resolve, reject) => {
            edges.claims.push({ resolve, reject });
          })
      : null,
  getSendInvitationEmail: () => null,
  getRevokeInvite: () => null,
  getResendInvite: () => null,
  getTeardownAiSession: () => null,
  getGeneratePairingCode: () => null,
}));

vi.mock("@infrastructure/firebase/firestore-driver", () => ({
  FirestoreDriver: class {
    uid = "";
    onSaveError() {}
    // v0.93.0 (WP4c): a list load also says which rows the server confirmed (K7); every row here is confirmed.
    loadAll() {
      return this.rawLoadAll().then((l: { projects: { id: string }[] }) => ({
        ...l, confirmed: new Map(l.projects.map((p) => [p.id, true] as const)),
      }));
    }
    rawLoadAll() {
      return new Promise<CloudLoad>((resolve, reject) => {
        edges.loads.push({ resolve, reject });
      });
    }
    loadPreferences() {
      if (edges.holdPrefs) {
        return new Promise<Partial<UserPreferences>>((resolve, reject) => {
          edges.prefLoads.push({ resolve, reject });
        });
      }
      const none: Partial<UserPreferences> = {};
      return Promise.resolve(none);
    }
    subscribeToProject() {
      return () => {};
    }
    save(project: Project) {
      edges.saved.push(project.name);
    }
    create(project: Project) {
      edges.created.push(project.name);
      return Promise.resolve();
    }
    remove() {
      return Promise.resolve();
    }
    cancelPendingSave() {}
    cancelPendingSaves() {}
    // v0.93.0 (WP4b): the session's steps flush the driver, hold from its registry and drop it at a sign-out.
    flush() {
      return Promise.resolve({ unsettled: [] });
    }
    unsettledForHold() {
      return [];
    }
    // v0.93.1: a list load keeps this page's unlanded edits and skips a creating project's listener.
    unsentChangeIds() {
      return new Set<string>();
    }
    creatingIds() {
      return new Set<string>();
    }
    dropRegistry() {}
    flushPendingSaves() {}
    savePreferences() {
      return Promise.resolve();
    }

    // v0.93.0 (ACCT26 WP4a): the first load's settings read in three states, and the account writes, over this
    // fake's own `loadPreferences` / `savePreferences` (the hook no longer calls those two).
    readSettings() {
      return this.loadPreferences().then(
        (values: Partial<UserPreferences>) => ({ state: "ready" as const, values }),
        (error: unknown) => ({ state: "unreachable" as const, error }),
      );
    }
    mergeSettings() {
      return Promise.resolve(this.savePreferences());
    }
    resetSettings() {
      return Promise.resolve(this.savePreferences());
    }
    appendProjectOrder() {
      return Promise.resolve();
    }
    removeFromProjectOrder() {
      return Promise.resolve();
    }
    writeProjectOrder() {
      return Promise.resolve();
    }    dispose() {}
  },
}));

// The sample's real build is a dynamic import that resolves on its own; held here so a test decides
// when it lands. What it returns is an ordinary project under the name the store asked for.
vi.mock("@app/api/sample-project-service", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@app/api/sample-project-service")>();
  return {
    ...actual,
    buildSampleProject: (name: string) =>
      new Promise<Project>((resolve) => {
        edges.builds.push({ name, resolve });
      }),
  };
});

import { AuthProvider, useAuth, _resetSignOutFlagsForTests } from "@ui/providers/AuthProvider";
import { StorageProvider, useStorage } from "@ui/providers/StorageProvider";
import { useCloudSync } from "@ui/hooks/use-cloud-sync";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { useNotificationStore } from "@ui/hooks/use-notification-store";
import { useConfirmStore } from "@ui/hooks/use-confirm-store";
import { ConfirmHost } from "@ui/components/ConfirmHost";
import { setStoreWriteTarget } from "@infrastructure/persistence/write-target";
import { createProject } from "@app/api/project-service";
import { ProjectsPage } from "./ProjectsPage";
import { SettingsPage } from "./SettingsPage";

const CONTROLS_NOTE = "New Project, Load Sample and Clone are unavailable until your account's projects load.";
const IMPORT_WAIT_NOTE = "Activities can't be imported until your account's projects load.";
const WINDOW_NOTE = "A new project can't be created until your account's projects load.";
const SAMPLE_NOT_ADDED =
  "The sample wasn't added because your account's projects hadn't loaded. Press Load Sample again when they have.";
const SAMPLE = "Sample: Cloud ERP Solution";
const IMPORT_WAITING = "Projects can't be imported until your account's projects load.";

const ARTHUR: FakeFirebaseUser = {
  uid: "uid-arthur",
  email: "arthur@example.com",
  displayName: "Arthur Dent",
  photoURL: null,
  emailVerified: false, // as every microsoft.com sign-in is; the invitation claim runs only while edges.claimEnabled is on (since v0.91.1 an unverified email no longer skips it)
  providerData: [],
};

/** Layout's call, without the rest of Layout. */
function CloudSync() {
  useCloudSync();
  return null;
}

/** Where auth, storage and the route have got to, the two storage switches, the sign-out and a way off the Dashboard. */
function Readout() {
  const { user, signOut } = useAuth();
  const { mode } = useStorage();
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <div>
      <p data-testid="state">{`${user ? "signed in" : "signed out"}, ${mode} storage`}</p>
      <p data-testid="route">{location.pathname}</p>
      <button type="button" onClick={() => void signOut()}>
        test: sign out
      </button>
      <button type="button" onClick={() => void navigate("/settings")}>
        test: open Settings
      </button>
    </div>
  );
}

function renderApp(chosenStorage: "local" | "cloud", at = "/projects") {
  // v0.93.0 (WP4c): there is no storage mode. "cloud" means a remembered session (the hint), restored when auth
  // reports its user; "local" means none (a sign-in then is a late settle, §9.1).
  if (chosenStorage === "cloud") localStorage.setItem("spert-scheduler:acct:hint", "1");
  _resetSignOutFlagsForTests();
  return render(
    <AuthProvider>
      <StorageProvider>
        <MemoryRouter initialEntries={[at]}>
          <CloudSync />
          <Readout />
          <Routes>
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/project/:id" element={<p>Project page</p>} />
          </Routes>
          {/* Layout mounts this once; a damaged project's Delete asks through it. */}
          <ConfirmHost />
        </MemoryRouter>
      </StorageProvider>
    </AuthProvider>,
  );
}

// -- the cloud's answers --------------------------------------------------------------------------

async function authResolves(user: FakeFirebaseUser | null) {
  const emit = edges.emit;
  if (!emit) throw new Error("AuthProvider has not subscribed to the auth state");
  await act(async () => {
    await emit(user);
  });
}

/** The FIRST load still pending — always the oldest. */
async function cloudLoadEnds(projects: CloudProject[]) {
  const load = edges.loads.shift();
  if (!load) throw new Error("no cloud load is pending");
  await act(async () => {
    load.resolve({ projects, errors: [] });
  });
}

/** The OLDEST settings read still pending answers. */
async function settingsEnd() {
  const read = edges.prefLoads.shift();
  if (!read) throw new Error("no settings read is pending");
  await act(async () => {
    read.resolve({});
  });
}

/** The sample's build lands: an ordinary project under the name the store asked for. */
async function buildLands(index: number) {
  const build = edges.builds[index];
  if (!build) throw new Error(`no sample build ${index}`);
  await act(async () => {
    build.resolve(createProject(build.name));
  });
}

async function flush() {
  await act(async () => {
    await new Promise<void>((r) => setTimeout(r, 0));
  });
}

// -- what the page shows --------------------------------------------------------------------------

function firstOf(elements: HTMLElement[], what: string): HTMLElement {
  const [first] = elements;
  if (!first) throw new Error(`no ${what}`);
  return first;
}

/** The header's New Project — always the first; the empty Dashboard has its own below it. */
const headerNewProject = () => firstOf(screen.getAllByRole("button", { name: "New Project" }), "New Project button");
const loadSample = () => screen.getByRole("button", { name: "Load Sample" });
/** The Dashboard toolbar's Import: since v0.86.1 it opens the file picker itself, where the Import Projects panel's
 * Choose File did, and it is greyed out with the note under the toolbar on the same condition. */
const dashboardImport = () => screen.getByRole("button", { name: "Import projects from JSON" });
const storageState = () => screen.getByTestId("state").textContent;
const route = () => screen.getByTestId("route").textContent;
const toastMessages = () => useNotificationStore.getState().notifications.map((n) => n.message);
const newProjectWindow = () => screen.getByRole("dialog", { name: "New Project" });
const projectNames = () => useProjectStore.getState().projects.map((p) => p.name);

function expectUnavailable(button: HTMLElement) {
  expect(button).toBeDisabled();
  expect(button).toHaveAccessibleDescription(CONTROLS_NOTE);
}

function expectAvailable(button: HTMLElement) {
  expect(button).toBeEnabled();
  expect(button).not.toHaveAccessibleDescription(CONTROLS_NOTE);
}

beforeEach(() => {
  localStorage.clear();
  setStoreWriteTarget("local");
  _resetSignOutFlagsForTests();
  edges.emit = null;
  edges.loads.length = 0;
  edges.prefLoads.length = 0;
  edges.holdPrefs = false;
  edges.claims.length = 0;
  edges.claimEnabled = false;
  edges.builds.length = 0;
  edges.created.length = 0;
  edges.saved.length = 0;
  // Every field back to how a fresh page starts — whatever fields this version of the store has.
  useProjectStore.setState(useProjectStore.getInitialState(), true);
  useNotificationStore.setState({ notifications: [] });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  // Module singleton: a question left pending by one test still shows in the next.
  useConfirmStore.setState({ pending: null });
});

// -- the Dashboard ----------------------------------------------------------------------------------

describe("WI-112: while the first cloud load runs, the controls that create a project are greyed out", () => {
  it("New Project and Load Sample are greyed out and a note says why; when the load ends they come back and the note goes", async () => {
    renderApp("cloud");
    await authResolves(ARTHUR);
    expect(storageState()).toBe("signed in, cloud storage");
    expect(edges.loads).toHaveLength(1);

    expectUnavailable(headerNewProject());
    expectUnavailable(loadSample());
    // Since v0.86.1 the toolbar's Import is greyed out too, with its own note, under this one.
    expect(screen.getAllByRole("note").map((note) => note.textContent)).toEqual([CONTROLS_NOTE, IMPORT_WAITING]);
    expect(dashboardImport()).toBeDisabled();
    expect(dashboardImport()).toHaveAccessibleDescription(IMPORT_WAITING);

    await cloudLoadEnds([]);
    await waitFor(() => expect(headerNewProject()).toBeEnabled());
    expectAvailable(headerNewProject());
    expectAvailable(loadSample());
    expect(screen.queryByText(CONTROLS_NOTE)).toBeNull();
  });

  // Retired at v0.93.0 (ACCT26 WP4c): "with tiles on screen before the load ends, each tile's Clone is greyed out too, and the note shows above them".

  // Retired at v0.93.0 (ACCT26 WP4c): "the invitation re-fetch ending first does not end it: the controls stay greyed until the first load ends".

  // Retired at v0.93.0 (ACCT26 WP4c): "an empty re-fetch ending first: the Dashboard says it is loading, with New Project and Load Sample greyed, until the first load ends".

  // Retired at v0.93.0 (ACCT26 WP4c): "a failed first load ends it too".

  // Retired at v0.93.0 (ACCT26 WP4c): "switching to local storage and back greys them again until that load ends".

  // Retired at v0.93.0 (ACCT26 WP4c): "control: in local storage nothing is greyed and there is no note, signed in or not".

  // Retired at v0.93.0 (ACCT26 WP4c): "control: while a remembered sign-in is still being restored nothing is greyed \u2014 the gate starts when the sign-in is recognised".
});

// -- a create that began before the load and commits inside it ------------------------------------

// Retired at v0.93.0 and written again for its model: the page starts signed out, where nothing waits, and the sign-in
// arrives while the window is open or the sample is being prepared (from another tab, say).

describe("WI-112: each create is checked again as it commits, and refused until the account's first load is ready", () => {
  it("a New Project window opened signed out: once a sign-in arrives, Create adds nothing, the window says why and keeps the name; after the load the same Create adds the project to the account", async () => {
    renderApp("local");
    await authResolves(null);
    fireEvent.click(headerNewProject());
    fireEvent.change(await screen.findByLabelText("Project Name"), { target: { value: "Probe Window Project" } });
    expect(within(newProjectWindow()).queryByRole("note")).toBeNull();

    await authResolves(ARTHUR);
    expect(edges.loads).toHaveLength(1);
    fireEvent.click(within(newProjectWindow()).getByRole("button", { name: "Create" }));
    await flush();

    expect(projectNames()).toEqual([]);
    expect(edges.created).toEqual([]);
    expect(route()).toBe("/projects");
    expect(within(newProjectWindow()).getByLabelText("Project Name")).toHaveValue("Probe Window Project");
    expect(within(newProjectWindow()).getByRole("note")).toHaveTextContent(WINDOW_NOTE);
    expect(within(newProjectWindow()).getByRole("button", { name: "Create" })).toHaveAccessibleDescription(WINDOW_NOTE);

    await cloudLoadEnds([]);
    await waitFor(() => expect(within(newProjectWindow()).queryByRole("note")).toBeNull());
    fireEvent.click(within(newProjectWindow()).getByRole("button", { name: "Create" }));
    await waitFor(() => expect(projectNames()).toEqual(["Probe Window Project"]));
    await waitFor(() => expect(edges.created).toEqual(["Probe Window Project"]));
    expect(route()).toMatch(/^\/project\//);
  });

  it("Load Sample pressed signed out and landing inside the load adds nothing, and a message says why; pressed after the load, it adds the sample to the account", async () => {
    renderApp("local");
    await authResolves(null);
    fireEvent.click(loadSample());
    await waitFor(() => expect(edges.builds).toHaveLength(1));
    await authResolves(ARTHUR);
    expect(edges.loads).toHaveLength(1);

    await buildLands(0);
    await flush();
    expect(projectNames()).toEqual([]);
    expect(toastMessages()).toEqual([SAMPLE_NOT_ADDED]);
    expect(route()).toBe("/projects");

    await cloudLoadEnds([]);
    await waitFor(() => expect(loadSample()).toBeEnabled());
    expect(edges.created).toEqual([]);
    fireEvent.click(loadSample());
    await waitFor(() => expect(edges.builds).toHaveLength(2));
    await buildLands(1);
    await waitFor(() => expect(projectNames()).toEqual([SAMPLE]));
    await waitFor(() => expect(edges.created).toEqual([SAMPLE]));
  });
});

// Retired at v0.93.0 (ACCT26 WP4c): "Import: while a cloud load runs nothing is imported \u2014 a file picked between the invitation re-fetch and the end of the first load is refused, and so is one confirmed while a later re-fetch runs".

// -- Settings ---------------------------------------------------------------------------------------

describe("WI-112: Settings' Import Activities", () => {
  const PASTE = [
    [
      "Activity ID",
      "Activity Name",
      "Optimistic (Min)",
      "Most Likely",
      "Pessimistic (Max)",
      "Distribution",
      "Confidence Level",
      "Status",
      "Predecessors",
    ].join("\t"),
    "P1\tProbe Pasted Activity\t1\t2\t4\ttriangular\t\tplanned\t",
  ].join("\n");

  it("is greyed out with a note while the first cloud load runs, Ctrl+Enter adds nothing, and after the load it imports", async () => {
    renderApp("cloud", "/settings");
    await authResolves(ARTHUR);
    expect(edges.loads).toHaveLength(1);
    fireEvent.change(screen.getByLabelText("Paste spreadsheet data"), { target: { value: PASTE } });
    const importButton = await screen.findByRole("button", { name: "Import Activities" });
    fireEvent.change(screen.getByLabelText("Scenario Name"), { target: { value: "Probe Pasted Plan" } });

    expect(importButton).toBeDisabled();
    expect(importButton).toHaveAccessibleDescription(IMPORT_WAIT_NOTE);
    expect(screen.getByText(IMPORT_WAIT_NOTE)).toBeInTheDocument();
    fireEvent.keyDown(screen.getByLabelText("Paste spreadsheet data"), { key: "Enter", ctrlKey: true });
    await flush();
    expect(projectNames()).toEqual([]);

    await cloudLoadEnds([]);
    await waitFor(() => expect(screen.getByRole("button", { name: "Import Activities" })).toBeEnabled());
    expect(screen.queryByText(IMPORT_WAIT_NOTE)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Import Activities" }));
    await waitFor(() => expect(projectNames()).toEqual(["Probe Pasted Plan"]));
    await waitFor(() => expect(edges.created).toEqual(["Probe Pasted Plan"]));
  });

  // Retired at v0.93.0 (ACCT26 WP4c): "into an existing project too: greyed out with a note while the first cloud load runs, Ctrl+Enter adds nothing, and after the load it imports".
});

// -- the sample, landing on another page -------------------------------------------------------------

// Retired at v0.93.0 and written again for its model.

describe("WI-112: the sample's check when it is ready reads the gate as it is then, on any page", () => {
  it("pressed signed out, with the Dashboard left before the sign-in: landing inside the load it adds nothing, and a message says why", async () => {
    renderApp("local");
    await authResolves(null);
    fireEvent.click(loadSample());
    await waitFor(() => expect(edges.builds).toHaveLength(1));
    fireEvent.click(screen.getByRole("button", { name: "test: open Settings" }));
    expect(route()).toBe("/settings");

    await authResolves(ARTHUR);
    expect(edges.loads).toHaveLength(1);
    await buildLands(0);
    await flush();
    expect(projectNames()).toEqual([]);
    expect(toastMessages()).toEqual([SAMPLE_NOT_ADDED]);

    await cloudLoadEnds([]);
    await flush();
    expect(projectNames()).toEqual([]);
    expect(edges.created).toEqual([]);
  });

  it("pressed signed out, with the Dashboard left during the load: landing after the load ends, it adds the sample to the account", async () => {
    renderApp("local");
    await authResolves(null);
    fireEvent.click(loadSample());
    await waitFor(() => expect(edges.builds).toHaveLength(1));
    await authResolves(ARTHUR);
    // The gate is shut while the Dashboard is still on screen; then the Dashboard leaves it.
    expectUnavailable(loadSample());
    fireEvent.click(screen.getByRole("button", { name: "test: open Settings" }));

    await cloudLoadEnds([]);
    await buildLands(0);
    await waitFor(() => expect(projectNames()).toEqual([SAMPLE]));
    await waitFor(() => expect(edges.created).toEqual([SAMPLE]));
    expect(toastMessages()).not.toContain(SAMPLE_NOT_ADDED);
  });
});

// -- focus after a Delete, while New Project is greyed out -----------------------------------------

// Retired at v0.93.0 (ACCT26 WP4c), the whole group "WI-112: while New Project is greyed out, a Delete that would send focus to it sends it to the note — and on to New Project when the load ends":
// Retired at v0.93.0 (ACCT26 WP4c): "while New Project is greyed out, deleting the last tile moves focus to the note, which says why, and on to New Project when the load ends".

// Retired at v0.93.0 (ACCT26 WP4c): "while New Project is greyed out, deleting a project that could not be loaded moves focus to the note, and on to New Project when the load ends".

// -- a sign-in's late answer, after a sign-out ------------------------------------------------------

// Retired at v0.93.0 and written again for its model.

describe("WI-112: a second sign-in in the same page shuts the gate again", () => {
  it("after a finished load, a sign-out opens it and a new sign-in greys New Project and Load Sample out again until its own load ends", async () => {
    renderApp("cloud");
    await authResolves(ARTHUR);
    await cloudLoadEnds([]);
    await waitFor(() => expect(headerNewProject()).toBeEnabled());

    fireEvent.click(screen.getByRole("button", { name: "test: sign out" }));
    await waitFor(() => expect(storageState()).toBe("signed out, local storage"));
    expectAvailable(headerNewProject());
    await authResolves(ARTHUR);
    await waitFor(() => expect(edges.loads).toHaveLength(1));
    expectUnavailable(headerNewProject());
    expectUnavailable(loadSample());

    await cloudLoadEnds([]);
    await waitFor(() => expect(headerNewProject()).toBeEnabled());
  });
});

describe("WI-112: a sign-in's late answer, landing after a sign-out and a new sign-in, does not end the new sign-in's load", () => {
  it.each(["arriving", "failing"])("the first sign-in's settings, %s while the second sign-in's load runs, leave New Project and Load Sample greyed out until that load ends", async (how) => {
    edges.holdPrefs = true;
    renderApp("cloud");
    await authResolves(ARTHUR);
    await cloudLoadEnds([]);
    await waitFor(() => expect(edges.prefLoads).toHaveLength(1));

    // Signed out while that sign-in's settings are still loading, then signed in again.
    fireEvent.click(screen.getByRole("button", { name: "test: sign out" }));
    await waitFor(() => expect(storageState()).toBe("signed out, local storage"));
    await authResolves(ARTHUR);
    expect(storageState()).toBe("signed in, cloud storage");
    await waitFor(() => expect(edges.loads).toHaveLength(1));

    // The FIRST sign-in's settings answer lands now, inside the second sign-in's load.
    const first = edges.prefLoads.shift();
    if (!first) throw new Error("the first sign-in's settings read is not pending");
    await act(async () => {
      if (how === "arriving") first.resolve({});
      else first.reject(new Error("unavailable"));
    });
    await flush();
    expectUnavailable(headerNewProject());
    expectUnavailable(loadSample());

    await cloudLoadEnds([]);
    await settingsEnd();
    await waitFor(() => expect(headerNewProject()).toBeEnabled());
    expectAvailable(loadSample());
  });
});
