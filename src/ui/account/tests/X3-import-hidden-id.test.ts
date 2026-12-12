// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * X3 (v0.93.0, ACCT26; design 1c §8 D92-1, ruling 12): an import file's project whose id is stored in this browser but
 * not shown — a key under `spert:project:local:` that the list leaves out — is imported as a copy with a fresh id,
 * with no question and no Replace, and the preview says so in one line (APPROVED-WORDS #12). The stored key is never
 * written over. The apply-time drift check reads the same set. Signed in, conflicts are against the account list only,
 * and nothing in this browser changes.
 *
 * Falsifiers, each run alone against this file (WP4a report):
 *   X3-F1 `validateImport` is called without `storedIds` in `use-import-state.ts` → "the preview" goes red;
 *   X3-F2 `planNoDecision` drops its hidden-id check → "after the preview opened" goes red (the key is written over);
 *   X3-F3 the preview's line counts every file project, not the hidden ones → "the preview" goes red.
 */

import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("@ui/providers/StorageProvider", () => ({
  useStorage: vi.fn(() => ({ mode: "local", storageReady: true })),
}));
vi.mock("@ui/providers/AuthProvider", () => ({
  useAuth: vi.fn(() => ({ user: null })),
}));

import { ImportSection } from "@ui/components/ImportSection";
import { useProjectStore, setStoreWriteTarget } from "@ui/hooks/use-project-store";
import { serializeExport, validateImport } from "@app/api/export-import-service";
import type { Project } from "@domain/models/types";
import { LocalStorageRepository } from "@infrastructure/persistence/local-storage-repository";
import { importAsCopiesLine } from "../words";
import { makeProject } from "./support";

const FILE_INPUT_LABEL = "Project import JSON file";
/** A value the list leaves out (it does not parse), under the id the file's project carries. */
const HIDDEN_RAW = '{"id":"hidden-1","name":"Half-written';

function hide(id: string, ns = "local"): string {
  const key = `spert:project:${ns}:${id}`;
  localStorage.setItem(key, HIDDEN_RAW);
  return key;
}

function fileOf(projects: Project[]): string {
  return serializeExport(projects);
}

function everyKey(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of Object.keys(localStorage).sort()) out[key] = localStorage.getItem(key)!;
  return out;
}

beforeEach(() => {
  localStorage.clear();
  setStoreWriteTarget("local");
  useProjectStore.getState().clearAllData();
});

afterEach(() => {
  setStoreWriteTarget("local");
});

describe("X3: a file project whose id is stored here but not shown", () => {
  it("the preview: listed to import, with the line once; confirmed, a copy with a new id, the stored key as it was", async () => {
    const listed = makeProject("Granary Upgrade");
    new LocalStorageRepository("local").save(listed);
    const hiddenA = { ...makeProject("Quillwort Pilot"), id: "hidden-1" };
    const hiddenB = { ...makeProject("Bramble Pilot"), id: "hidden-2" };
    const fresh = makeProject("Tamarind Survey");
    const keyA = hide(hiddenA.id);
    const keyB = hide(hiddenB.id);
    useProjectStore.getState().loadProjects();
    expect(useProjectStore.getState().projects.map((p) => p.name)).toEqual(["Granary Upgrade"]);

    render(createElement(ImportSection, { projects: useProjectStore.getState().projects }));
    const file = new File([fileOf([hiddenA, hiddenB, fresh])], "spert-export.json", { type: "application/json" });
    fireEvent.change(screen.getByLabelText(FILE_INPUT_LABEL), { target: { files: [file] } });
    await waitFor(() => expect(screen.queryByRole("region")).not.toBeNull());

    expect(screen.getAllByText(importAsCopiesLine(2))).toHaveLength(1);
    expect(screen.getByText(/Quillwort Pilot/)).toBeTruthy();
    expect(screen.queryByRole("radiogroup")).toBeNull(); // no question, no Replace

    fireEvent.click(screen.getByRole("button", { name: "Confirm Import" }));
    await waitFor(() => expect(useProjectStore.getState().projects.length).toBe(4));

    expect(localStorage.getItem(keyA)).toBe(HIDDEN_RAW);
    expect(localStorage.getItem(keyB)).toBe(HIDDEN_RAW);
    const names = useProjectStore.getState().projects.map((p) => p.name);
    expect(names).toEqual(expect.arrayContaining(["Granary Upgrade", "Tamarind Survey"]));
    const copies = useProjectStore.getState().projects.filter((p) => /Quillwort|Bramble/.test(p.name));
    expect(copies).toHaveLength(2);
    for (const copy of copies) expect(["hidden-1", "hidden-2"]).not.toContain(copy.id);
    // The fresh project keeps its id (an add); each copy is stored under its new id.
    expect(useProjectStore.getState().getProject(fresh.id)?.name).toBe("Tamarind Survey");
    for (const copy of copies) expect(localStorage.getItem(`spert:project:local:${copy.id}`)).not.toBeNull();
  });

  it("one hidden project: the line's singular form", () => {
    const hidden = { ...makeProject("Quillwort Pilot"), id: "hidden-1" };
    hide(hidden.id);
    const result = validateImport(fileOf([hidden]), [], new LocalStorageRepository("local").storedIds());
    expect(result.success && result.hiddenIds).toEqual(["hidden-1"]);
    expect(importAsCopiesLine(1)).toBe(
      "1 project will be imported as a copy, because a project with the same ID is already stored in this browser.",
    );
  });

  it("after the preview opened: an id that becomes stored is imported as a copy, never written over, never drift", () => {
    const later = { ...makeProject("Juniper Rollout"), id: "hidden-1" };
    // The preview found no conflict (nothing was stored then), so the confirm carries no decision for it.
    const preview = validateImport(fileOf([later]), [], new LocalStorageRepository("local").storedIds());
    expect(preview.success && preview.hiddenIds).toEqual([]);
    const key = hide(later.id);

    const outcome = useProjectStore.getState().importProjects({ importedProjects: [later], decisions: [] });

    expect(outcome).toMatchObject({ added: 0, copied: 1, driftSkipped: [] });
    expect(localStorage.getItem(key)).toBe(HIDDEN_RAW);
    expect(useProjectStore.getState().projects.map((p) => p.id)).not.toContain(later.id);
  });

  it("signed in: an id equal to a held key changes nothing in this browser; conflicts are against the account list only", () => {
    hide("hidden-1", "uid-H");
    hide("hidden-1");
    const before = everyKey();
    setStoreWriteTarget("signedIn");
    const imported = { ...makeProject("Juniper Rollout"), id: "hidden-1", owner: "uid-H" };

    const preview = validateImport(fileOf([imported]), [], new Set());
    expect(preview.success && preview.hiddenIds).toEqual([]);
    const outcome = useProjectStore.getState().importProjects({ importedProjects: [imported], decisions: [] });

    expect(outcome.added).toBe(1);
    expect(useProjectStore.getState().getProject("hidden-1")?.name).toBe("Juniper Rollout");
    expect(everyKey()).toEqual(before);
  });
});
