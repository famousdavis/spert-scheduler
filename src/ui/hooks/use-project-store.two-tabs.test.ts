// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// WI-130 through the store: two tabs, each its own copy of the app's modules — its own store, its own list in memory —
// over this browser's one storage, as two browser tabs are. A "reload" is a third copy that loads from storage. The
// browser reproduction this follows (main, 2026-10-23): tab A lists Alpha and Bravo, tab B makes Charlie, tab A drags
// Bravo before Alpha — and every tab then listed Bravo and Alpha only, Charlie's data still stored.

import { describe, it, expect, beforeEach, vi } from "vitest";
import type { Project } from "@domain/models/types";
import { SCHEMA_VERSION } from "@domain/models/types";
import { createProject } from "@app/api/project-service";

type ProjectStore = (typeof import("./use-project-store"))["useProjectStore"];

interface Tab {
  readonly store: ProjectStore;
  names(): string[];
}

/**
 * A new tab: fresh modules, so its own store and repository, over the one `localStorage`. v0.93.0: a tab is signed out
 * (`local`) or signed in (`signedIn`, the store's writes inert); `setStorageNamespace` is retired.
 */
async function openTab(target: "local" | "signedIn" = "local"): Promise<Tab> {
  vi.resetModules();
  const { setStoreWriteTarget } = await import("@infrastructure/persistence/write-target");
  setStoreWriteTarget(target);
  const { useProjectStore } = await import("./use-project-store");
  return {
    store: useProjectStore,
    names: () => useProjectStore.getState().projects.map((p) => p.name),
  };
}

const keyOf = (namespace: string, id: string) => `spert:project:${namespace}:${id}`;

function storedIndex(namespace = "local"): unknown {
  const raw = localStorage.getItem(`spert:project-index:${namespace}`);
  return raw === null ? null : JSON.parse(raw);
}

beforeEach(() => {
  localStorage.clear();
});

describe("WI-130 — a Dashboard drag in one tab, another tab's project, this browser's one storage", () => {
  it("T1 tab A's drag, its list older than tab B's new project, keeps that project: a reload lists all three", async () => {
    const tabA = await openTab();
    tabA.store.getState().loadProjects();
    const alpha = tabA.store.getState().addProject("Alpha", null);
    const bravo = tabA.store.getState().addProject("Bravo", null);

    const tabB = await openTab();
    tabB.store.getState().loadProjects();
    expect(tabB.names()).toEqual(["Alpha", "Bravo"]);
    const charlie = tabB.store.getState().addProject("Charlie", null);
    expect(storedIndex()).toEqual([alpha.id, bravo.id, charlie.id]);
    expect(tabA.names()).toEqual(["Alpha", "Bravo"]);

    tabA.store.getState().reorderProjects(1, 0);
    expect(tabA.names()).toEqual(["Bravo", "Alpha"]);
    expect(storedIndex()).toEqual([bravo.id, alpha.id, charlie.id]);

    const reloaded = await openTab();
    reloaded.store.getState().loadProjects();
    expect(reloaded.names()).toEqual(["Bravo", "Alpha", "Charlie"]);
    expect(reloaded.store.getState().loadErrors).toEqual([]);
  });

  it("T2 a list a drag before WI-130 left damaged is repaired at the next load, and stored so", async () => {
    const maker = await openTab();
    maker.store.getState().loadProjects();
    const alpha = maker.store.getState().addProject("Alpha", null);
    const bravo = maker.store.getState().addProject("Bravo", null);
    const charlie = maker.store.getState().addProject("Charlie", null);
    // What main's drag left in the browser (READINGS, part 1): the index names two of the three stored projects.
    localStorage.setItem("spert:project-index:local", JSON.stringify([bravo.id, alpha.id]));
    expect(localStorage.getItem(keyOf("local", charlie.id))).not.toBeNull();

    const tab = await openTab();
    tab.store.getState().loadProjects();

    expect(tab.names()).toEqual(["Bravo", "Alpha", "Charlie"]);
    expect(tab.store.getState().loadErrors).toEqual([]);
    expect(storedIndex()).toEqual([bravo.id, alpha.id, charlie.id]);
  });

  it("T3 a newer version's project keeps its notice and is never listed as a project, through this tab's drag and a reload", async () => {
    const maker = await openTab();
    maker.store.getState().loadProjects();
    const alpha = maker.store.getState().addProject("Alpha", null);
    const bravo = maker.store.getState().addProject("Bravo", null);
    const zulu: Project = { ...createProject("Zulu", "2026-11-02"), id: "zulu", schemaVersion: SCHEMA_VERSION + 1 };
    localStorage.setItem(keyOf("local", "zulu"), JSON.stringify(zulu));
    localStorage.setItem("spert:project-index:local", JSON.stringify([alpha.id, "zulu", bravo.id]));

    const tab = await openTab();
    tab.store.getState().loadProjects();
    expect(tab.names()).toEqual(["Alpha", "Bravo"]);
    expect(tab.store.getState().loadErrors.map((e) => [e.projectId, e.type])).toEqual([["zulu", "future_version"]]);

    tab.store.getState().reorderProjects(1, 0);
    expect(storedIndex()).toEqual([bravo.id, "zulu", alpha.id]);

    const reloaded = await openTab();
    reloaded.store.getState().loadProjects();
    expect(reloaded.names()).toEqual(["Bravo", "Alpha"]);
    expect(reloaded.store.getState().loadErrors.map((e) => [e.projectId, e.type])).toEqual([["zulu", "future_version"]]);
  });

  // v0.93.0 (WP4b): the store module runs the boot phase at its load (1d §3.1), which writes the browser's own boot
  // record (`spert-scheduler:acct:boot`) once; that record is no write for the person.
  const personKeys = () => Object.keys(localStorage).filter((k) => !k.startsWith("spert-scheduler:acct:"));

  // T4 (SD-3: the cloud's answer swept a uid namespace's mirror copies) is retired with the mirror in v0.93.0
  // (design 1c §3.2, D92-5): signed in, the cloud's answer is written to no key at all. Falsifiers (WP4a report): the
  // mirror put back into `setProjects` → T4 red; the drag ordering `local` whatever the target → T5 red.
  it("T4 signed in (v0.93.0), the account's answer is held in memory only: no key, no index", async () => {
    const tab = await openTab("signedIn");
    const one = { ...createProject("Cloud One", "2026-11-02"), owner: "uid-A" };
    const two = { ...createProject("Cloud Two", "2026-11-02"), owner: "uid-B" };
    tab.store.getState().setProjects([one, two]);
    tab.store.getState().setProjects([one]);
    expect(tab.names()).toEqual(["Cloud One"]);
    expect(personKeys()).toEqual([]);
    expect(localStorage.getItem(keyOf("uid-A", one.id))).toBeNull();
  });

  it("T5 signed in (v0.93.0), a drag writes no browser index: the account's order is `projectOrder`", async () => {
    const tabA = await openTab("signedIn");
    tabA.store.getState().setProjects([
      { ...createProject("One", "2026-11-02"), owner: "uid-A" },
      { ...createProject("Two", "2026-11-02"), owner: "uid-A" },
    ]);

    tabA.store.getState().reorderProjects(1, 0);
    expect(tabA.names()).toEqual(["Two", "One"]);
    expect(personKeys()).toEqual([]);
  });
});
