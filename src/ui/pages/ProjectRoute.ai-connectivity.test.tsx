// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * Going straight from one project to another, as a jump in the browser's history does. The app's REAL router, frame,
 * project page and Connect AI hook run here; only the database, sign-in and the simulation are stand-ins. A direct move
 * does what going through the project list does: the page starts afresh, and a Connect AI session stays with its project.
 * Falsified by `scripts/falsify-spec-ai-session-project.mjs`.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { RouterProvider } from "react-router-dom";

vi.mock("firebase/firestore", async () => (await import("@ui/hooks/tests/connect-ai-relay")).relayFirestore);
vi.mock("@infrastructure/firebase/firebase", async (importOriginal) => {
  const { endOnRelay, relayDb } = await import("@ui/hooks/tests/connect-ai-relay");
  return {
    ...(await importOriginal<typeof import("@infrastructure/firebase/firebase")>()),
    get db() {
      return relayDb();
    },
    isFirebaseAvailable: true,
    getTeardownAiSession: () => endOnRelay,
    getGeneratePairingCode: () => () => Promise.resolve({ data: { code: "ABCDE-1234" } }),
  };
});
vi.mock("@ui/hooks/use-cloud-sync", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@ui/hooks/use-cloud-sync")>()),
  useCloudSync: () => {},
}));
vi.mock("@ui/hooks/useInvitationLanding", () => ({
  useInvitationLanding: () => ({ state: "idle", claimedNames: [], dismiss: () => {} }),
}));
vi.mock("@ui/providers/AuthProvider", () => ({
  useAuth: () => ({ user: null, loading: false, firebaseAvailable: false }),
}));
vi.mock("@ui/providers/StorageProvider", () => ({ useStorage: () => ({ mode: "local", storageReady: true }) }));
vi.mock("@ui/hooks/use-simulation", () => ({
  useSimulation: () => ({ isRunning: false, progress: null, error: null, elapsedMs: null, run: vi.fn(), cancel: vi.fn() }),
}));

import { router } from "@app/router";
import { createProject } from "@app/api/project-service";
import { AI_CONSENT_KEY, AI_CONSENT_VERSION, AI_SESSION_ID_KEY } from "@app/ai-connectivity-constants";
import { DEFAULT_USER_PREFERENCES, type Project } from "@domain/models/types";
import { LocalStorageRepository } from "@infrastructure/persistence/local-storage-repository";
import { setStoreWriteTarget } from "@infrastructure/persistence/write-target";
import { usePreferencesStore } from "@ui/hooks/use-preferences-store";
import { useProjectStore } from "@ui/hooks/use-project-store";
import {
  copiesWrittenTo, removeWebLocks, resetRelay, sendChange, sessionOnRelay,
} from "@ui/hooks/tests/connect-ai-relay";

const PANEL = "AI session active";
const CONSENT = "Connect an AI assistant";
const HEARTBEAT = 31_000;

let alder: Project;
let birch: Project;

const pass = (ms: number) => act(async () => {
  await vi.advanceTimersByTimeAsync(ms);
});
const go = async (to: string) => {
  await act(async () => {
    await router.navigate(to);
  });
  await pass(100);
};
/** The browser moves through its history on its own clock, which the fake timers do not drive. */
const browserTurn = ((later) => () => new Promise<void>((done) => { later(done, 1); }))(globalThis.setTimeout);
/** A jump in the browser's history: `steps` entries at once. */
const jump = async (steps: number) => {
  await act(async () => {
    let there = false;
    router.navigate(steps).then(() => { there = true; }, () => {});
    for (let i = 0; i < 200 && !there; i++) {
      await browserTurn();
      await vi.advanceTimersByTimeAsync(1);
    }
    expect(there, "the browser moved").toBe(true);
  });
  await pass(100);
};

const heading = () => screen.getAllByRole("heading", { level: 1, hidden: true })[0]!.textContent;
const row = () => document.querySelector('[data-sf="nav-app"]')!.firstElementChild as HTMLButtonElement;
const dialog = (name: string) => screen.queryByRole("dialog", { name });
const press = async () => {
  fireEvent.click(row());
  await pass(200);
};
const activities = (p: Project) => useProjectStore.getState().projects.find((x) => x.id === p.id)!
  .scenarios.flatMap((s) => s.activities.map((a) => a.name));
const storedSession = () => localStorage.getItem(AI_SESSION_ID_KEY)!;

/** Birch, then the list, then Alder: so that two steps back is a direct move from Alder to Birch. */
async function openAlderAfterBirch(): Promise<void> {
  render(<RouterProvider router={router} />);
  await go("/projects");
  await go(`/project/${birch.id}`);
  await go("/projects");
  await go(`/project/${alder.id}`);
  expect(heading()).toContain("Alder Causeway");
}
const straightToBirch = async () => {
  await jump(-2);
  expect(heading()).toContain("Birch Causeway");
};
const straightBackToAlder = async () => {
  await jump(2);
  expect(heading()).toContain("Alder Causeway");
};

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  resetRelay();
  setStoreWriteTarget("local");
  alder = createProject("Alder Causeway", "2026-04-06");
  birch = createProject("Birch Causeway", "2026-04-06");
  // In the browser's storage too: the project list reads it again.
  for (const p of [alder, birch]) new LocalStorageRepository("local").save(p);
  useProjectStore.setState({ projects: [alder, birch], loadError: false, undoStack: [], redoStack: [] });
  usePreferencesStore.setState({ preferences: { ...DEFAULT_USER_PREFERENCES } });
  // Consent already given in this browser, with Read Mode, and an earlier session that is no longer there.
  localStorage.setItem(AI_CONSENT_KEY, JSON.stringify({ version: AI_CONSENT_VERSION, read: true, write: true }));
  localStorage.setItem(AI_SESSION_ID_KEY, "gone");
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(async () => {
  await act(async () => {
    await router.navigate("/projects");
  });
  cleanup();
  removeWebLocks();
  setStoreWriteTarget("local");
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("going straight from a project with a Connect AI session to another project", () => {
  it("shows no session there, and leaves the session with its own project", async () => {
    await openAlderAfterBirch();
    await press();
    const session = storedSession();
    expect(dialog(PANEL)).not.toBeNull();
    await pass(3_000);
    expect(copiesWrittenTo(session)).toEqual([alder.id]);

    await straightToBirch();
    expect(dialog(PANEL)).toBeNull();
    expect(row()).toHaveTextContent(/^Connect AI$/);
    await pass(HEARTBEAT);
    expect(copiesWrittenTo(session)).toEqual([alder.id]);
    expect(sessionOnRelay(session)?.openProductId).toBe(alder.id);
  });

  it("back in its own project, Connect AI carries on with it and applies every change that waited", async () => {
    await openAlderAfterBirch();
    await press();
    const session = storedSession();
    await straightToBirch();
    act(() => sendChange(session, 1, "First change"));
    await pass(1_000);
    await straightBackToAlder();
    act(() => sendChange(session, 2, "Second change"));
    await pass(1_000);
    await press();
    expect(storedSession()).toBe(session);
    expect(activities(alder)).toEqual(["First change", "Second change"]);
    expect(activities(birch)).toEqual([]);
  });

  it("Connect AI there starts that project's own session, with none of the first one's activity in its panel", async () => {
    await openAlderAfterBirch();
    await press();
    const session = storedSession();
    act(() => sendChange(session, 1, "First change"));
    await pass(1_000);
    expect(activities(alder)).toEqual(["First change"]);
    expect(dialog(PANEL)).toHaveTextContent("Create activity");

    await straightToBirch();
    await press();
    expect(storedSession()).not.toBe(session);
    expect(sessionOnRelay(session)).toBeUndefined();
    expect(sessionOnRelay(storedSession())?.openProductId).toBe(birch.id);
    expect(dialog(PANEL)).toHaveTextContent("Your earlier Connect AI session was for “Alder Causeway”");
    expect(dialog(PANEL)).not.toHaveTextContent("Create activity");
    expect(dialog(PANEL)).toHaveTextContent("No AI activity yet.");
    expect(activities(birch)).toEqual([]);
  });

  it("closes the consent window that was open for the first project", async () => {
    localStorage.removeItem(AI_CONSENT_KEY);
    await openAlderAfterBirch();
    await press();
    expect(dialog(CONSENT)).toHaveTextContent("Alder Causeway");
    await straightToBirch();
    expect(dialog(CONSENT)).toBeNull();
  });
});

describe("staying in the project (control)", () => {
  it("another address of the same project keeps the page, and the session goes on", async () => {
    await openAlderAfterBirch();
    await press();
    await go(`/project/${alder.id}?again=1`);
    expect(row()).toHaveTextContent(/^AI$/);
    expect(dialog(PANEL)).not.toBeNull();
  });
});
