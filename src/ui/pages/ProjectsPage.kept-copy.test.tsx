// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, within, cleanup, act, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";

/**
 * C-01 (v0.93.0 fix round; ACCOUNT-CONTRACT §7.4, as Story Map's, Forecaster's and AHP's project lists show it): signed
 * out, a project this browser kept as a copy after a move into an account carries the module's marker, "Copy · changes
 * here don't reach your account", verbatim, while its content still matches the record's fingerprint. Once edited it
 * is a candidate again, and the marker goes.
 *
 * The real page, tile, store and account core; the providers are stand-ins (signed out, local storage).
 *
 * Falsifiers (each run once alone; see the fix-round report):
 * - F-C01a: the tile never renders the marker (the prop dropped at ProjectsPage) → "shown for an unchanged kept copy" red.
 * - F-C01b: `keptCopyIds` marks any `kept` record, its fingerprint unchecked → "not shown once edited" red.
 * - F-C01c: the marker shown whatever the session (no signed-out check) → "not shown signed in" red.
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
import { _resetKeptCopiesForTests } from "@ui/account/kept-copies";
import { _resetSessionForTests, setSessionStatus } from "@ui/account/session/session-store";
import { fakeLock } from "@ui/account/tests/support";

const U = "uid-ulla";
const repo = new LocalStorageRepository();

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

const candidateNames = async () =>
  (await runAccountPhase({ storage: localStorage, uid: U, liveUid: null, rows: [], lock: fakeLock().lock })).candidates.map(
    (c) => c.name,
  );

beforeEach(() => {
  localStorage.clear();
  _resetSessionForTests("signedOut");
  _resetKeptCopiesForTests();
  useProjectStore.setState({ projects: [], loadError: false, loadErrors: [], cloudDataLoaded: true });
});

afterEach(() => {
  cleanup();
});

describe("C-01: the kept-copy marker on the signed-out project list (§7.4)", () => {
  it("shown for an unchanged kept copy, verbatim, on its own tile only; it is not a candidate for that account", async () => {
    await seedKeptAndPlain();
    renderDashboard();
    await waitFor(() => expect(within(tileOf("Kept plan")).getByText(KEPT_COPY_MARKER)).toBeTruthy());
    expect(within(tileOf("Kept plan")).getByText(KEPT_COPY_MARKER).textContent).toBe("Copy · changes here don't reach your account");
    expect(within(tileOf("Plain plan")).queryByText(KEPT_COPY_MARKER)).toBeNull();
    expect(screen.getAllByText(KEPT_COPY_MARKER)).toHaveLength(1);
    expect(await candidateNames()).toEqual(["Plain plan"]);
  });

  it("not shown once edited, when it is a candidate again", async () => {
    const { keptId } = await seedKeptAndPlain();
    renderDashboard();
    await waitFor(() => expect(within(tileOf("Kept plan")).getByText(KEPT_COPY_MARKER)).toBeTruthy());
    act(() => useProjectStore.getState().renameProject(keptId, "Kept plan, edited"));
    await waitFor(() => expect(screen.queryByText(KEPT_COPY_MARKER)).toBeNull());
    expect(screen.getByRole("button", { name: "Kept plan, edited" })).toBeTruthy();
    expect((await candidateNames()).sort()).toEqual(["Kept plan, edited", "Plain plan"]);
  });

  it("not shown signed in (the list is then the account's)", async () => {
    await seedKeptAndPlain();
    renderDashboard();
    await waitFor(() => expect(screen.getByText(KEPT_COPY_MARKER)).toBeTruthy());
    act(() => setSessionStatus("signedIn", { uid: U, displayName: null, email: null, photoURL: null }));
    await waitFor(() => expect(screen.queryByText(KEPT_COPY_MARKER)).toBeNull());
  });
});
