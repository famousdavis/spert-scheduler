// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { useEffect } from "react";
import { render, screen, act, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import type { Project, UserPreferences } from "@domain/models/types";
import type { LoadError } from "@infrastructure/persistence/local-storage-repository";
import type { ProjectRole } from "@infrastructure/firebase/firestore-driver";

/**
 * ACCT26 hotfix (v0.92.2): projects saved while signed in with LOCAL storage are never deleted by signing out or by
 * switching to Cloud.
 *
 * While anyone is signed in, this browser keeps their work under their uid, in either storage mode. In local storage
 * that namespace is the only copy of what they made there. Before this release:
 *   - Path A: every sign-out cleared the uid namespace, local storage included, though the confirmation said the
 *     projects were safe in cloud storage;
 *   - Path B: the switch to Cloud uploaded only the signed-out namespace ("local"), and the first cloud answer then
 *     swept every uid-namespace project the cloud did not name.
 *
 * These tests run the real AuthProvider, StorageProvider, cloud sync, mode switch, Dashboard, stores and the real
 * localStorage repository over jsdom. Only the Firebase edges are replaced: the auth listener (driven by hand), the
 * Firestore document reads and writes (a fake cloud, per test), and the app's Firestore driver (whose loads each test
 * ends by hand, from that fake cloud).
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
type CloudDoc = Record<string, unknown> & { owner: string; members: Record<string, ProjectRole>; name: string };
interface FirebaseEdges {
  emit: ((user: FakeFirebaseUser | null) => Promise<void>) | null;
  current: FakeFirebaseUser | null;
  loads: Pending<CloudLoad>[];
  /** The fake cloud's project documents, by id. */
  cloud: Map<string, CloudDoc>;
  /** Every project document the app wrote, in order: [id, the document]. */
  projectWrites: [string, CloudDoc][];
  /**
   * How a read of a project document the user cannot see is answered: as absent, or refused. Which one production's
   * rules give is an open question recorded on `migrateLocalToCloud`, so the upload must be right under both.
   */
  unreadable: "absent" | "denied";
  /** The terms version on the user's acceptance record. */
  acceptedOnRecord: string;
}

const edges = vi.hoisted(() => {
  const e: FirebaseEdges = {
    emit: null,
    current: null,
    loads: [],
    cloud: new Map(),
    projectWrites: [],
    unreadable: "absent",
    acceptedOnRecord: "",
  };
  return e;
});

vi.mock("firebase/auth", () => ({
  onAuthStateChanged: (_auth: unknown, listener: (user: FakeFirebaseUser | null) => Promise<void>) => {
    edges.emit = (user) => {
      edges.current = user;
      return listener(user);
    };
    return () => {
      edges.emit = null;
    };
  },
  getRedirectResult: () => Promise.resolve(null),
  signInWithPopup: () => Promise.resolve(),
  signInWithRedirect: () => Promise.resolve(),
  signOut: () => {
    const userChanges = edges.current !== null;
    edges.current = null;
    if (userChanges) {
      queueMicrotask(() => {
        edges.emit?.(null).catch(() => {});
      });
    }
    return Promise.resolve();
  },
  GoogleAuthProvider: class {},
  OAuthProvider: class {},
}));

const PROJECTS = "spertscheduler_projects/";

vi.mock("firebase/firestore", async (importOriginal) => {
  const actual = await importOriginal<typeof import("firebase/firestore")>();
  return {
    ...actual,
    doc: (_db: unknown, ...segments: string[]) => ({ path: segments.join("/") }),
    setDoc: (ref: { path: string }, data: CloudDoc) => {
      if (ref.path.startsWith(PROJECTS)) {
        const id = ref.path.slice(PROJECTS.length);
        edges.projectWrites.push([id, data]);
        edges.cloud.set(id, data);
      }
      return Promise.resolve();
    },
    getDoc: (ref: { path: string }) => {
      if (!ref.path.startsWith(PROJECTS)) {
        // The user's terms acceptance on record.
        return Promise.resolve({ exists: () => true, data: () => ({ tosVersion: edges.acceptedOnRecord }) });
      }
      const data = edges.cloud.get(ref.path.slice(PROJECTS.length));
      const uid = edges.current?.uid ?? "";
      if (data && data.members[uid]) return Promise.resolve({ exists: () => true, data: () => data });
      if (data || edges.unreadable === "denied") {
        return Promise.reject(Object.assign(new Error("Missing or insufficient permissions."), { code: "permission-denied" }));
      }
      return Promise.resolve({ exists: () => false, data: () => undefined });
    },
    serverTimestamp: () => ({ serverTimestamp: true }),
  };
});

vi.mock("@infrastructure/firebase/firebase", () => ({
  auth: {},
  db: {},
  isFirebaseAvailable: true,
  getClaimPendingInvitations: () => null,
  getSendInvitationEmail: () => null,
  getRevokeInvite: () => null,
  getResendInvite: () => null,
  getTeardownAiSession: () => null,
  getGeneratePairingCode: () => null,
}));

vi.mock("@infrastructure/firebase/firestore-driver", () => ({
  FirestoreDriver: class {
    onSaveError() {}
    loadAll() {
      return new Promise<CloudLoad>((resolve, reject) => {
        edges.loads.push({ resolve, reject });
      });
    }
    loadPreferences() {
      const none: Partial<UserPreferences> = {};
      return Promise.resolve(none);
    }
    subscribeToProject() {
      return () => {};
    }
    save() {}
    create() {
      return Promise.resolve();
    }
    remove() {
      return Promise.resolve();
    }
    cancelPendingSave() {}
    cancelPendingSaves() {}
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

import { AuthProvider, useAuth, _resetSignOutFlagsForTests } from "@ui/providers/AuthProvider";
import { StorageProvider, useStorage } from "@ui/providers/StorageProvider";
import { useCloudSync } from "@ui/hooks/use-cloud-sync";
import { useStorageModeSwitch } from "@ui/hooks/use-storage-mode-switch";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { usePreferencesStore } from "@ui/hooks/use-preferences-store";
import { useNotificationStore } from "@ui/hooks/use-notification-store";
import { useConfirmStore } from "@ui/hooks/use-confirm-store";
import { LocalStorageRepository } from "@infrastructure/persistence/local-storage-repository";
import { setStoreWriteTarget } from "@infrastructure/persistence/write-target";
import { createProject } from "@app/api/project-service";
import { DEFAULT_USER_PREFERENCES } from "@domain/models/types";
import { TOS_VERSION, LS_TOS_ACCEPTED_VERSION } from "@app/legal-constants";
import { ProjectsPage } from "@ui/pages/ProjectsPage";
import { StorageLoginModal } from "@ui/components/StorageLoginModal";

/** The owner's words (2026-12-06, ACCT26 D5), literals, never the app's constants. */
const SESSION_ENDED_LOCAL =
  "Your session ended on this device. The projects you saved here while signed in are kept in this browser — sign in again to see them.";
const SESSION_ENDED_CLOUD =
  "Your session ended on this device, and locally-cached projects were removed. Your projects are safe in cloud storage — sign in again to restore them.";

const ARTHUR: FakeFirebaseUser = {
  uid: "uid-arthur",
  email: "arthur@example.com",
  displayName: "Arthur Dent",
  photoURL: null,
  emailVerified: false,
  providerData: [{ providerId: "google.com" }],
};
const FORD: FakeFirebaseUser = { ...ARTHUR, uid: "uid-ford", email: "ford@example.com", displayName: "Ford Prefect" };

function CloudSync() {
  useCloudSync();
  return null;
}

function PreferencesAtStart() {
  const loadPreferences = usePreferencesStore((s) => s.loadPreferences);
  useEffect(() => {
    loadPreferences();
  }, [loadPreferences]);
  return null;
}

function Readout() {
  const { user, signOut } = useAuth();
  const { mode } = useStorage();
  const { handleModeChange, migrationResult, handleKeepLocalCopy, handleDiscardLocalCopy } = useStorageModeSwitch();
  return (
    <div>
      <p data-testid="state">{`${user ? "signed in" : "signed out"}, ${mode} storage`}</p>
      <p data-testid="migration">
        {migrationResult
          ? `${migrationResult.uploaded} uploaded, ${migrationResult.skipped} skipped, ${migrationResult.failed} failed`
          : ""}
      </p>
      <button type="button" onClick={() => void signOut()}>
        test: sign out
      </button>
      <button type="button" onClick={() => void handleModeChange("cloud")}>
        test: switch to Cloud
      </button>
      <button type="button" onClick={() => void handleModeChange("local")}>
        test: switch to Local
      </button>
      <button type="button" onClick={handleKeepLocalCopy}>
        test: keep local copy
      </button>
      <button type="button" onClick={handleDiscardLocalCopy}>
        test: discard
      </button>
    </div>
  );
}

function renderApp(chosenStorage: "local" | "cloud", accountWindow = false) {
  localStorage.setItem("spert:storage-mode", chosenStorage);
  localStorage.setItem(LS_TOS_ACCEPTED_VERSION, TOS_VERSION);
  return render(
    <AuthProvider>
      <StorageProvider>
        <MemoryRouter initialEntries={["/projects"]}>
          <CloudSync />
          <PreferencesAtStart />
          <Readout />
          {accountWindow && <StorageLoginModal open onOpenChange={() => {}} />}
          <Routes>
            <Route path="/projects" element={<ProjectsPage />} />
          </Routes>
        </MemoryRouter>
      </StorageProvider>
    </AuthProvider>,
  );
}

// -- this browser's storage ---------------------------------------------------------------------------

/** Store projects under a namespace, each with the given owner (null: made in local storage). */
function seedProjects(namespace: string, projects: { name: string; owner?: string | null; id?: string }[]): void {
  const repo = new LocalStorageRepository(namespace);
  for (const { name, owner = null, id } of projects) {
    const project = { ...createProject(name, "2026-10-05"), owner };
    repo.save(id ? { ...project, id } : project);
  }
}

/** A namespace's settings, last-opened scenario and collapsed sections. */
function seedSettings(namespace: string, trialCount: number): void {
  localStorage.setItem(
    `spert:user-preferences:${namespace}`,
    JSON.stringify({ ...DEFAULT_USER_PREFERENCES, defaultTrialCount: trialCount }),
  );
  localStorage.setItem(`spert-scheduler:active-scenarios:${namespace}`, JSON.stringify({ p: "s" }));
  localStorage.setItem(`spert-scheduler:collapsed-sections:${namespace}`, JSON.stringify({ p: ["grid"] }));
}

/** The names of the projects a namespace stores (whether or not its index names them), sorted. */
function storedNames(namespace: string): string[] {
  const prefix = `spert:project:${namespace}:`;
  return Object.keys(localStorage)
    .filter((key) => key.startsWith(prefix))
    .map((key) => (JSON.parse(localStorage.getItem(key) ?? "{}") as { name: string }).name)
    .sort();
}

/** The names a namespace's index lists, sorted, each read from its stored project. */
function listedNames(namespace: string): string[] {
  const repo = new LocalStorageRepository(namespace);
  return repo
    .list()
    .map((id) => repo.load(id)?.name ?? `(missing ${id})`)
    .sort();
}

function settingsKeptIn(namespace: string): number {
  return [
    `spert:user-preferences:${namespace}`,
    `spert-scheduler:active-scenarios:${namespace}`,
    `spert-scheduler:collapsed-sections:${namespace}`,
  ].filter((key) => localStorage.getItem(key) !== null).length;
}

/** The cloud's documents by name, sorted, each with its owner. */
function cloudNames(): string[] {
  return [...edges.cloud.values()].map((d) => `${d.name} (${d.owner})`).sort();
}

// -- driving --------------------------------------------------------------------------------------------

async function settle() {
  await act(async () => {
    await new Promise<void>((r) => setTimeout(r, 0));
  });
}

async function authReports(user: FakeFirebaseUser | null) {
  const emit = edges.emit;
  if (!emit) throw new Error("AuthProvider has not subscribed to the auth state");
  await act(async () => {
    await emit(user);
  });
  await settle();
}

async function press(name: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
  await settle();
}

async function signedOut() {
  await waitFor(() => expect(screen.getByTestId("state").textContent).toMatch(/^signed out/));
  await settle();
}

/** The first cloud load ends, answering with every cloud document the signed-in user is a member of. */
async function firstCloudAnswer(uid: string) {
  await waitFor(() => expect(edges.loads.length).toBeGreaterThan(0));
  const load = edges.loads.shift();
  if (!load) throw new Error("no cloud load is pending");
  const projects: CloudProject[] = [...edges.cloud.entries()]
    .filter(([, d]) => d.members[uid])
    .map(([id, d]) => {
      const { owner, members, ...rest } = d;
      const project = { ...(rest as unknown as Project), id, owner };
      return { ...project, _owner: owner, _members: members };
    });
  await act(async () => {
    load.resolve({ projects, errors: [] });
  });
  await settle();
}

function cloudDoc(name: string, owner: string, members: Record<string, ProjectRole>): CloudDoc {
  const project: Partial<Project> = { ...createProject(name, "2026-10-05"), owner };
  delete project.id; // a cloud document carries its id in its path, never in its fields
  return { ...project, owner, members } as CloudDoc;
}

const toastMessages = () => useNotificationStore.getState().notifications.map((n) => n.message);

const storeNames = () =>
  useProjectStore
    .getState()
    .projects.map((p) => p.name)
    .sort();

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  setStoreWriteTarget("local");
  _resetSignOutFlagsForTests();
  edges.emit = null;
  edges.current = null;
  edges.loads.length = 0;
  edges.cloud.clear();
  edges.projectWrites.length = 0;
  edges.unreadable = "absent";
  edges.acceptedOnRecord = TOS_VERSION;
  useProjectStore.setState(useProjectStore.getInitialState(), true);
  usePreferencesStore.setState(usePreferencesStore.getInitialState(), true);
  useNotificationStore.setState({ notifications: [] });
  useConfirmStore.setState({ pending: null });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// -- Path A: signing out with local storage chosen ----------------------------------------------------

describe("ACCT26 Path A: signing out with local storage chosen deletes nothing saved while signed in", () => {
  it("the user's own Sign out keeps the projects and settings saved while signed in, and shows this browser's signed-out projects", async () => {
    seedProjects("local", [{ name: "Local Alpha" }]);
    seedProjects(ARTHUR.uid, [{ name: "Signed-in One" }, { name: "Signed-in Two" }, { name: "Signed-in Three" }]);
    seedSettings(ARTHUR.uid, 777);
    renderApp("local");
    await settle();
    await authReports(ARTHUR);
    expect(screen.getByTestId("state").textContent).toBe("signed in, local storage");

    await press("test: sign out");
    await signedOut();

    expect(listedNames(ARTHUR.uid)).toEqual(["Signed-in One", "Signed-in Three", "Signed-in Two"]);
    expect(settingsKeptIn(ARTHUR.uid)).toBe(3);
    // Never shown to the next person: what is on show is this browser's signed-out storage.
    expect(storeNames()).toEqual(["Local Alpha"]);
    expect(listedNames("local")).toEqual(["Local Alpha"]);
  });

  it("a session ended from outside the app keeps the projects saved while signed in", async () => {
    seedProjects(ARTHUR.uid, [{ name: "Signed-in One" }, { name: "Signed-in Two" }]);
    renderApp("local");
    await settle();
    await authReports(ARTHUR);

    await authReports(null);
    await signedOut();

    expect(listedNames(ARTHUR.uid)).toEqual(["Signed-in One", "Signed-in Two"]);
    expect(storeNames()).toEqual([]);
    expect(toastMessages()).toEqual([SESSION_ENDED_LOCAL]);
  });

  it("control: a session ended from outside the app with cloud storage chosen says what it said before", async () => {
    edges.cloud.set("p-cloud", cloudDoc("Heart of Gold Refit", ARTHUR.uid, { [ARTHUR.uid]: "owner" }));
    renderApp("cloud");
    await settle();
    await authReports(ARTHUR);
    await firstCloudAnswer(ARTHUR.uid);

    await authReports(null);
    await signedOut();

    expect(storedNames(ARTHUR.uid)).toEqual([]);
    expect(toastMessages()).toEqual([SESSION_ENDED_CLOUD]);
  });

  it.each([
    ["local", "Sign out?"],
    ["cloud", "Sign out of cloud storage?"],
  ] as const)("the account window's Sign out, with %s storage chosen, asks %j", async (chosen, title) => {
    renderApp(chosen, true);
    await settle();
    await authReports(ARTHUR);

    await press("Sign out");

    expect(screen.getByRole("dialog", { name: title })).toBeInTheDocument();
  });

  it("a different user signing in with no sign-out between keeps the first user's projects saved while signed in, and never shows them", async () => {
    seedProjects(ARTHUR.uid, [{ name: "Arthur's Local Work" }]);
    seedSettings(ARTHUR.uid, 777);
    renderApp("local");
    await settle();
    await authReports(ARTHUR);

    await authReports(FORD);

    expect(listedNames(ARTHUR.uid)).toEqual(["Arthur's Local Work"]);
    expect(settingsKeptIn(ARTHUR.uid)).toBe(3);
    expect(storeNames()).not.toContain("Arthur's Local Work");
  });

  it("the mixture: copies kept from an earlier cloud session stay hidden in the user's own storage, never moved to this browser's signed-out storage", async () => {
    seedProjects(ARTHUR.uid, [
      { name: "Made Locally" },
      { name: "Kept Own Copy", owner: ARTHUR.uid },
      { name: "Kept Shared Copy", owner: FORD.uid },
    ]);
    renderApp("local");
    await settle();
    await authReports(ARTHUR);

    await press("test: sign out");
    await signedOut();

    expect(storedNames(ARTHUR.uid)).toEqual(["Kept Own Copy", "Kept Shared Copy", "Made Locally"]);
    expect(storedNames("local")).toEqual([]);
    expect(storeNames()).toEqual([]);
  });

  it("signing in again, with local storage, finds the projects where they were", async () => {
    seedProjects(ARTHUR.uid, [{ name: "Signed-in One" }]);
    renderApp("local");
    await settle();
    await authReports(ARTHUR);
    await press("test: sign out");
    await signedOut();

    await authReports(ARTHUR);
    act(() => useProjectStore.getState().loadProjects());

    expect(storeNames()).toEqual(["Signed-in One"]);
  });

  it("control: signing out with cloud storage still clears this browser's copy of the user's cloud projects", async () => {
    seedProjects("local", [{ name: "Local Alpha" }]);
    edges.cloud.set("p-cloud", cloudDoc("Heart of Gold Refit", ARTHUR.uid, { [ARTHUR.uid]: "owner" }));
    renderApp("cloud");
    await settle();
    await authReports(ARTHUR);
    await firstCloudAnswer(ARTHUR.uid);
    expect(storedNames(ARTHUR.uid)).toEqual(["Heart of Gold Refit"]);

    await press("test: sign out");
    await signedOut();

    expect(storedNames(ARTHUR.uid)).toEqual([]);
    expect(settingsKeptIn(ARTHUR.uid)).toBe(0);
    expect(listedNames("local")).toEqual(["Local Alpha"]);
  });
});

// -- Path B: switching from local storage to Cloud ----------------------------------------------------

describe("ACCT26 Path B: switching to Cloud uploads the projects saved while signed in, and they survive the first cloud answer", () => {
  it("uploads every project in the user's own storage to an empty cloud, and keeps them after the first cloud answer", async () => {
    seedProjects(ARTHUR.uid, [{ name: "Signed-in One" }, { name: "Signed-in Two" }, { name: "Signed-in Three" }]);
    renderApp("local");
    await settle();
    await authReports(ARTHUR);

    await press("test: switch to Cloud");
    await waitFor(() => expect(screen.getByTestId("state").textContent).toBe("signed in, cloud storage"));
    expect(screen.getByTestId("migration").textContent).toBe("3 uploaded, 0 skipped, 0 failed");
    expect(cloudNames()).toEqual([
      "Signed-in One (uid-arthur)",
      "Signed-in Three (uid-arthur)",
      "Signed-in Two (uid-arthur)",
    ]);

    await firstCloudAnswer(ARTHUR.uid);

    expect(listedNames(ARTHUR.uid)).toEqual(["Signed-in One", "Signed-in Three", "Signed-in Two"]);
    expect(storedNames(ARTHUR.uid)).toEqual(["Signed-in One", "Signed-in Three", "Signed-in Two"]);
    expect(storeNames()).toEqual(["Signed-in One", "Signed-in Three", "Signed-in Two"]);
  });

  it("uploads this browser's signed-out projects too, once confirmed, as before", async () => {
    seedProjects("local", [{ name: "Local Alpha" }]);
    seedProjects(ARTHUR.uid, [{ name: "Signed-in One" }]);
    renderApp("local");
    await settle();
    await authReports(ARTHUR);

    await press("test: switch to Cloud");
    await waitFor(() => expect(useConfirmStore.getState().pending?.kind).toBe("confirm"));
    await act(async () => useConfirmStore.getState().settleConfirm(true));
    await waitFor(() => expect(screen.getByTestId("state").textContent).toBe("signed in, cloud storage"));
    await firstCloudAnswer(ARTHUR.uid);

    expect(cloudNames()).toEqual(["Local Alpha (uid-arthur)", "Signed-in One (uid-arthur)"]);
    expect(storeNames()).toEqual(["Local Alpha", "Signed-in One"]);
    expect(listedNames("local")).toEqual(["Local Alpha"]);
  });

  it("uploads a project once when both namespaces hold it, even where a read of a missing document is refused", async () => {
    edges.unreadable = "denied";
    seedProjects("local", [{ name: "Twin (signed out)", id: "twin" }]);
    seedProjects(ARTHUR.uid, [{ name: "Twin (signed in)", id: "twin" }]);
    renderApp("local");
    await settle();
    await authReports(ARTHUR);

    await press("test: switch to Cloud");
    await waitFor(() => expect(useConfirmStore.getState().pending?.kind).toBe("confirm"));
    await act(async () => useConfirmStore.getState().settleConfirm(true));
    await waitFor(() => expect(screen.getByTestId("state").textContent).toBe("signed in, cloud storage"));

    // The signed-in copy is the one at risk: the signed-out namespace is never swept, so its copy stays in any case.
    expect(cloudNames()).toEqual(["Twin (signed in) (uid-arthur)"]);
    await firstCloudAnswer(ARTHUR.uid);
    expect(storeNames()).toEqual(["Twin (signed in)"]);
    expect(storedNames("local")).toEqual(["Twin (signed out)"]);
  });

  it("the mixture: uploads what the user made in local storage, skips their own cloud project, and never uploads another person's", async () => {
    edges.cloud.set("own-cloud", cloudDoc("Kept Own Copy", ARTHUR.uid, { [ARTHUR.uid]: "owner" }));
    edges.cloud.set("shared-view", cloudDoc("Ford's Shared (viewer)", FORD.uid, { [FORD.uid]: "owner", [ARTHUR.uid]: "viewer" }));
    edges.cloud.set("shared-edit", cloudDoc("Ford's Shared (editor)", FORD.uid, { [FORD.uid]: "owner", [ARTHUR.uid]: "editor" }));
    edges.cloud.set("revoked", cloudDoc("Ford's Revoked", FORD.uid, { [FORD.uid]: "owner" }));
    seedProjects(ARTHUR.uid, [
      { name: "Made Locally" },
      { name: "Kept Own Copy", owner: ARTHUR.uid, id: "own-cloud" },
      { name: "Ford's Shared (viewer)", owner: FORD.uid, id: "shared-view" },
      { name: "Ford's Shared (editor)", owner: FORD.uid, id: "shared-edit" },
      { name: "Ford's Revoked", owner: FORD.uid, id: "revoked" },
    ]);
    renderApp("local");
    await settle();
    await authReports(ARTHUR);

    await press("test: switch to Cloud");
    await waitFor(() => expect(screen.getByTestId("state").textContent).toBe("signed in, cloud storage"));

    expect(edges.projectWrites.map(([, d]) => `${d.name} (${d.owner})`)).toEqual(["Made Locally (uid-arthur)"]);
    expect(screen.getByTestId("migration").textContent).toBe("1 uploaded, 1 skipped, 0 failed");

    await firstCloudAnswer(ARTHUR.uid);

    // The revoked copy goes, as SD-3 intends; nothing of Ford's became Arthur's.
    expect(storeNames()).toEqual(["Ford's Shared (editor)", "Ford's Shared (viewer)", "Kept Own Copy", "Made Locally"]);
    expect(storedNames(ARTHUR.uid)).not.toContain("Ford's Revoked");
  });
});

// -- Path C (v0.92.3): with cloud storage already chosen on this browser -------------------------------------------

/**
 * ACCT26 hotfix 2 (v0.92.3). The storage mode is this browser's, not the person's: another person here may have chosen
 * Cloud, or an invitation link switched it. Arthur then signs in, and his own storage still holds what he made while
 * signed in with local storage (kept, hidden, by v0.92.2's D5), beside copies from an earlier cloud session. Until
 * v0.92.3 the cloud's answer swept what it did not name, and a cloud-mode sign-out, a change of user and Discard each
 * cleared the whole namespace: his local work went with the copies. Now only a proven cloud copy (a stored project
 * with an owner) is removed; what he made stays stored, out of the list, until a later release shows it again.
 */
describe("ACCT26 Path C: with cloud storage already chosen, nothing made while signed in with local storage is deleted", () => {
  function seedArthursStorage(): void {
    seedProjects(ARTHUR.uid, [
      { name: "Made Locally" },
      { name: "Kept Own Copy", owner: ARTHUR.uid, id: "own-cloud" },
      { name: "Ford's Revoked", owner: FORD.uid, id: "revoked" },
    ]);
  }

  async function arthurSignsInToCloud(cloudHoldsHisProject: boolean): Promise<void> {
    if (cloudHoldsHisProject) {
      edges.cloud.set("own-cloud", cloudDoc("Kept Own Copy", ARTHUR.uid, { [ARTHUR.uid]: "owner" }));
    }
    edges.cloud.set("revoked", cloudDoc("Ford's Revoked", FORD.uid, { [FORD.uid]: "owner" }));
    seedArthursStorage();
    renderApp("cloud");
    await settle();
    await authReports(ARTHUR);
    await firstCloudAnswer(ARTHUR.uid);
  }

  it("C1 the first cloud answer keeps what he made in local storage, out of the list, and still sweeps the revoked copy", async () => {
    await arthurSignsInToCloud(true);

    expect(storedNames(ARTHUR.uid)).toEqual(["Kept Own Copy", "Made Locally"]);
    expect(listedNames(ARTHUR.uid)).toEqual(["Kept Own Copy"]);
    expect(storeNames()).toEqual(["Kept Own Copy"]);
  });

  it("C2 a first cloud answer with no projects keeps what he made in local storage, and still sweeps every cloud copy", async () => {
    await arthurSignsInToCloud(false);

    expect(storedNames(ARTHUR.uid)).toEqual(["Made Locally"]);
    expect(listedNames(ARTHUR.uid)).toEqual([]);
    expect(storeNames()).toEqual([]);
  });

  it("C3 an invitation's re-fetch keeps it too, and still sweeps a copy the cloud no longer names", async () => {
    await arthurSignsInToCloud(true);
    edges.cloud.delete("own-cloud"); // deleted on another device
    // The invitation just claimed: the answer names a project, so the re-fetch replaces the list (an empty answer would
    // keep it, by the data-loss guard, and test nothing here).
    edges.cloud.set("claimed", cloudDoc("Ford's Invitation", FORD.uid, { [FORD.uid]: "owner", [ARTHUR.uid]: "editor" }));

    act(() => {
      window.dispatchEvent(new Event("spert:models-changed"));
    });
    await firstCloudAnswer(ARTHUR.uid);

    expect(storedNames(ARTHUR.uid)).toEqual(["Ford's Invitation", "Made Locally"]);
    expect(listedNames(ARTHUR.uid)).toEqual(["Ford's Invitation"]);
    expect(storeNames()).toEqual(["Ford's Invitation"]);
  });

  it("C4 signing out with cloud storage chosen keeps it, and still clears every cloud copy", async () => {
    await arthurSignsInToCloud(true);

    await press("test: sign out");
    await signedOut();

    expect(storedNames(ARTHUR.uid)).toEqual(["Made Locally"]);
    expect(localStorage.getItem(`spert:project-index:${ARTHUR.uid}`)).toBeNull();
    expect(storeNames()).toEqual([]);
  });

  it("C5 a different user signing in with no sign-out between keeps it, never shows it, and still clears the first user's cloud copies", async () => {
    await arthurSignsInToCloud(true);

    await authReports(FORD);
    await firstCloudAnswer(FORD.uid);

    expect(storedNames(ARTHUR.uid)).toEqual(["Made Locally"]);
    expect(storeNames()).toEqual(["Ford's Revoked"]);
  });

  it("C6 Discard on the switch to local storage keeps it, and still removes the cloud copies", async () => {
    await arthurSignsInToCloud(true);

    await press("test: switch to Local");
    await press("test: discard");
    act(() => useProjectStore.getState().loadProjects());

    expect(storedNames(ARTHUR.uid)).toEqual(["Made Locally"]);
    expect(localStorage.getItem(`spert:project-index:${ARTHUR.uid}`)).toBeNull();
    expect(storeNames()).toEqual([]);
  });

  it("C7 Keep on the switch to local storage keeps it stored and lists the cloud's copies only, so it stays out of sight", async () => {
    await arthurSignsInToCloud(true);

    await press("test: switch to Local");
    await press("test: keep local copy");
    act(() => useProjectStore.getState().loadProjects());

    expect(storeNames()).toEqual(["Kept Own Copy"]);
    expect(storedNames(ARTHUR.uid)).toEqual(["Kept Own Copy", "Made Locally"]);
  });

  it("C8 a later switch to Cloud does not upload it (it is not in the list), and it stays stored", async () => {
    await arthurSignsInToCloud(true);
    await press("test: switch to Local");
    await press("test: keep local copy");
    edges.projectWrites.length = 0;

    await press("test: switch to Cloud");
    await waitFor(() => expect(screen.getByTestId("state").textContent).toBe("signed in, cloud storage"));
    expect(screen.getByTestId("migration").textContent).toBe("0 uploaded, 1 skipped, 0 failed");
    expect(edges.projectWrites).toEqual([]);
    await firstCloudAnswer(ARTHUR.uid);

    expect(storedNames(ARTHUR.uid)).toEqual(["Kept Own Copy", "Made Locally"]);
    expect(storeNames()).toEqual(["Kept Own Copy"]);
  });
});
