// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, within, cleanup, act, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";

/**
 * C-01 and F2-1 (v0.93.0 fix rounds; ACCOUNT-CONTRACT §7.4's marker bullet, as Story Map's, Forecaster's and AHP's
 * project lists show it): signed out, a project this browser kept as a copy after a move into an account carries the
 * module's marker, "Copy · changes here don't reach your account", verbatim, for as long as the item and its `kept`
 * record exist: edited, recoloured, archived or unarchived. Candidacy is §7.4's next bullet: an edited copy is a
 * candidate again (and still marked). Never while a session restores (FC-08), never signed in.
 *
 * The real page, tile, store and account core; the providers are stand-ins (signed out, local storage).
 *
 * Falsifiers (each run once alone; see the fix-round reports):
 * - F-F21 (round 2): round 1's content condition put back (`records.ts` and `kept-copies.ts` as at `53b4fb8`) → "still
 *   shown after an edit", "… a tile colour, an archive, an archive then unarchive" red.
 * - F-C01a: the tile never gets the marker (the prop dropped at ProjectsPage) → every case that expects it red.
 * - F-C01c: the marker shown whatever the session (no signed-out check) → "not shown signed in" red.
 * - F-FC08 (round 2, the C re-check's FC-OWN-2): shown unless signed in (`status !== "signedIn"`) → "never shown while a
 *   session restores" red.
 */

vi.mock("@ui/providers/AuthProvider", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("@ui/providers/StorageProvider", () => ({
  useStorage: () => ({ mode: "local", storageReady: true }),
}));

import { ProjectsPage } from "./ProjectsPage";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { createProject } from "@app/api/project-service";
import { LocalStorageRepository } from "@infrastructure/persistence/local-storage-repository";
import { KEPT_COPY_MARKER } from "@ui/helpers/spert-account";
import { fingerprint } from "@ui/account/core/content-form";
import { runAccountPhase } from "@ui/account/core/phase";
import { markKept, markMoved, readBrowserItem, writePending } from "@ui/account/core/records";
import {
  _resetSessionForTests, setRestoringForChange, setSessionStatus,
} from "@ui/account/session/session-store";
import { fakeLock } from "@ui/account/tests/support";

const U = "uid-ulla";
const repo = new LocalStorageRepository();
const MARKER_WORDS = "Copy · changes here don't reach your account";

/** Two projects stored as the app stores them signed out; the first kept for U after a move, as Close leaves it. */
async function seedKeptAndPlain(): Promise<{ keptId: string; plainId: string }> {
  const kept = { ...createProject("Kept plan", "2026-12-12"), owner: null };
  const plain = { ...createProject("Plain plan", "2026-12-12"), owner: null };
  repo.save(kept);
  repo.save(plain);
  const item = readBrowserItem(localStorage, U, "local", kept.id)!;
  writePending(localStorage, U, "local", kept.id, { fp: await fingerprint(item), name: item.name, at: 1 }, () => "acct-1");
  expect(markMoved(localStorage, U, "local", kept.id)).toBe(true);
  expect(markKept(localStorage, U, "local", kept.id)).toBe(true);
  return { keptId: kept.id, plainId: plain.id };
}

function renderDashboard() {
  return render(
    <MemoryRouter initialEntries={["/projects"]}>
      <Routes>
        <Route path="/projects" element={<ProjectsPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

/** A tile: the nearest ancestor of the project's name button that holds its Delete. */
function tileOf(name: string): HTMLElement {
  let node: HTMLElement | null = screen.getByRole("button", { name });
  while (node && !node.querySelector('[aria-label="Delete project"]')) node = node.parentElement;
  if (!node) throw new Error(`no tile holds "${name}"`);
  return node;
}

/** The marker on `name`'s tile, and that it is the document's only one. */
async function expectMarkedOnly(name: string): Promise<void> {
  await waitFor(() => expect(within(tileOf(name)).getByText(KEPT_COPY_MARKER).textContent).toBe(MARKER_WORDS));
  expect(screen.getAllByText(KEPT_COPY_MARKER)).toHaveLength(1);
}

const candidateNames = async () =>
  (await runAccountPhase({ storage: localStorage, uid: U, liveUid: null, rows: [], lock: fakeLock().lock })).candidates
    .map((c) => c.name)
    .sort();

beforeEach(() => {
  localStorage.clear();
  _resetSessionForTests("signedOut");
  useProjectStore.setState({ projects: [], loadError: false, loadErrors: [], cloudDataLoaded: true });
});

afterEach(() => {
  cleanup();
});

describe("C-01, F2-1: the kept-copy marker on the signed-out project list (§7.4)", () => {
  it("shown for a kept copy, verbatim, on its own tile only; unchanged, it is not a candidate for that account", async () => {
    await seedKeptAndPlain();
    renderDashboard();
    await expectMarkedOnly("Kept plan");
    expect(within(tileOf("Plain plan")).queryByText(KEPT_COPY_MARKER)).toBeNull();
    expect(await candidateNames()).toEqual(["Plain plan"]);
  });

  it("still shown after an edit, when the edited copy is a candidate again", async () => {
    const { keptId } = await seedKeptAndPlain();
    renderDashboard();
    await expectMarkedOnly("Kept plan");
    act(() => useProjectStore.getState().renameProject(keptId, "Kept plan, edited"));
    await expectMarkedOnly("Kept plan, edited");
    expect(await candidateNames()).toEqual(["Kept plan, edited", "Plain plan"]);
  });

  it("still shown after a tile colour, an archive, and an archive then unarchive", async () => {
    const { keptId } = await seedKeptAndPlain();
    renderDashboard();
    await expectMarkedOnly("Kept plan");
    act(() => useProjectStore.getState().updateProjectField(keptId, { tileColor: "#86b49a" }));
    await expectMarkedOnly("Kept plan");
    act(() => useProjectStore.getState().archiveProject(keptId));
    fireEvent.click(screen.getByRole("checkbox", { name: /show archived/i }));
    await expectMarkedOnly("Kept plan");
    act(() => useProjectStore.getState().unarchiveProject(keptId));
    await expectMarkedOnly("Kept plan");
    expect(await candidateNames()).toEqual(["Kept plan", "Plain plan"]);
  });

  it("never shown while a session restores (FC-08); shown again once signed out", async () => {
    await seedKeptAndPlain();
    renderDashboard();
    await expectMarkedOnly("Kept plan");
    act(() => setRestoringForChange());
    await waitFor(() => expect(screen.queryByText(KEPT_COPY_MARKER)).toBeNull());
    act(() => setSessionStatus("signedOut", null));
    await expectMarkedOnly("Kept plan");
  });

  it("not shown signed in (the list is then the account's)", async () => {
    await seedKeptAndPlain();
    renderDashboard();
    await expectMarkedOnly("Kept plan");
    act(() => setSessionStatus("signedIn", { uid: U, displayName: null, email: null, photoURL: null }));
    await waitFor(() => expect(screen.queryByText(KEPT_COPY_MARKER)).toBeNull());
  });
});
