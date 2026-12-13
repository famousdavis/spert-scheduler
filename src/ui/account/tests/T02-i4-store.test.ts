// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * T2, the store's half (v0.93.0, ACCT26; design 1c §3.2 "Every call", 1d §3.6 "Writes", ruling 25, 1f ruling 49, E7;
 * 1d §7.1 T2). Signed in (`setStoreWriteTarget("signedIn")`), the real project and preferences stores run through
 * add, edit, delete, reorder, import, a simulation result, a scenario switch and a section collapse, and this
 * browser's `local` keys, `spert:user-preferences:local` and the `:local` view-state keys stay byte-for-byte as they
 * were — and no key is written anywhere else. A per-device setting signed in changes that one key of `:local` alone.
 *
 * Falsifiers, each run alone against this file (WP4a report):
 *   F1 `deleteProject` writes to a `LocalStorageRepository("local")` → "same id" goes red;
 *   F2 the per-device write goes through `readStoredPreferences` → "a partial object" goes red;
 *   F3 the theme goes through `savePreferences` → "a partial object" and "absent" go red;
 *   F4 `saveCloudMirror` put back in `setProjects`, into `local` → "same id" and "everything" go red.
 */

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Project, UserPreferences } from "@domain/models/types";
import { DEFAULT_USER_PREFERENCES } from "@domain/models/types";
import { useProjectStore, setStoreWriteTarget } from "@ui/hooks/use-project-store";
import { usePreferencesStore } from "@ui/hooks/use-preferences-store";
import { LocalStorageRepository } from "@infrastructure/persistence/local-storage-repository";
import { getLastScenarioId, setLastScenarioId } from "@infrastructure/persistence/scenario-memory";
import { isSectionCollapsed, setSectionCollapsed } from "@infrastructure/persistence/section-collapse-memory";
import { clearSessionViewState } from "@infrastructure/persistence/session-view-state";
import { installAccountSettingsSink, installProjectOrderSink } from "../sinks";
import { makeProject, edited, withResults } from "./support";

const U = "uid-T2";
const PREFS_KEY = "spert:user-preferences:local";
const SCENARIOS_KEY = "spert-scheduler:active-scenarios:local";
const COLLAPSED_KEY = "spert-scheduler:collapsed-sections:local";

interface Sent {
  order: string[];
  settings: Array<{ kind: "merge" | "reset"; values: Partial<UserPreferences> }>;
}

let sent: Sent;

/** Every key and value in this browser's storage. */
function everyKey(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of Object.keys(localStorage).sort()) out[key] = localStorage.getItem(key)!;
  return out;
}

/** This browser's signed-out work: two projects (X and L), its settings and its view state. */
function seedLocal(x: Project, l: Project): void {
  const repo = new LocalStorageRepository("local");
  repo.save(x);
  repo.save(l);
  localStorage.setItem(PREFS_KEY, JSON.stringify({ theme: "light", dateFormat: "YYYY/MM/DD" }));
  localStorage.setItem(SCENARIOS_KEY, JSON.stringify({ [x.id]: x.scenarios[0]!.id }));
  localStorage.setItem(COLLAPSED_KEY, JSON.stringify({ [x.id]: ["milestones"] }));
}

/** A sign-in as the account layer does it: the target, the sinks, the settings `ready` with `values`. */
function signIn(values: Partial<UserPreferences> = {}): void {
  setStoreWriteTarget("signedIn");
  clearSessionViewState();
  useProjectStore.getState().clearAllData();
  installProjectOrderSink({
    append: (id) => sent.order.push(`append ${id}`),
    remove: (id) => sent.order.push(`remove ${id}`),
    writeWhole: (ids) => sent.order.push(`whole ${ids.join(",")}`),
  });
  installAccountSettingsSink({
    merge: (changed) => sent.settings.push({ kind: "merge", values: changed }),
    reset: (defaults) => sent.settings.push({ kind: "reset", values: defaults }),
  });
  usePreferencesStore.getState().beginAccountSettings();
  usePreferencesStore.getState().applyAccountSettings({ state: "ready", values });
}

/** The account's copy of X: the same id, other content, owned by U. */
const accountCopyOf = (x: Project): Project => ({ ...edited(x, "in the account"), owner: U });

beforeEach(() => {
  localStorage.clear();
  sent = { order: [], settings: [] };
  setStoreWriteTarget("local");
  clearSessionViewState();
  useProjectStore.getState().clearAllData();
  usePreferencesStore.getState().clearInMemory();
});

afterEach(() => {
  installProjectOrderSink(null);
  installAccountSettingsSink(null);
  setStoreWriteTarget("local");
  usePreferencesStore.getState().clearInMemory();
});

describe("T2 (store): signed in, nothing is written to this browser", () => {
  // Falsifiers F1 and F4 (header).
  it("same id: `local` holds X and the account holds X — editing and deleting the account's X leaves `local`'s X as it was", () => {
    const x = makeProject("Xylophone Survey");
    const l = makeProject("Lantern Audit");
    seedLocal(x, l);
    const before = everyKey();
    signIn();

    const ax = accountCopyOf(x);
    useProjectStore.getState().setProjects([ax]);
    useProjectStore.getState().renameProject(ax.id, "Xylophone Survey, renamed in the account");
    useProjectStore.getState().mergeProject({ ...ax, name: "Xylophone Survey, edited elsewhere" });
    useProjectStore.getState().deleteProject(ax.id);

    expect(everyKey()).toEqual(before);
    expect(sent.order).toEqual([`remove ${ax.id}`]);
  });

  // Falsifier F4 (header); and any store write that reaches the inert target's place in `local`.
  it("everything: add, edit, delete, reorder, import, a result, a scenario switch and a section collapse", () => {
    const x = makeProject("Xylophone Survey");
    const l = makeProject("Lantern Audit");
    seedLocal(x, l);
    const before = everyKey();
    signIn();

    const ax = accountCopyOf(x);
    const other = { ...makeProject("Orchard Rollout"), owner: U };
    const store = useProjectStore.getState();
    store.setProjects([ax, other]);

    const added = store.addProject("Quasar Migration", U);
    store.cloneProject(other.id, U);
    store.renameProject(other.id, "Orchard Rollout, renamed");
    store.addActivity(ax.id, ax.scenarios[0]!.id, "One more task");
    store.reorderProjects(0, 2);
    // An import whose id is `local`'s L: signed in, conflicts are against the account list only, so it is added — and
    // `local`'s L is never written over.
    const imported = { ...makeProject("Lantern Audit, from a file"), id: l.id, owner: U };
    const outcome = store.importProjects({ importedProjects: [imported], decisions: [] });
    expect(outcome.added).toBe(1);
    const run = withResults(useProjectStore.getState().getProject(ax.id)!).scenarios[0]!.simulationResults!;
    store.setSimulationResults(ax.id, ax.scenarios[0]!.id, run);
    setLastScenarioId(ax.id, "scenario-switched-to");
    setSectionCollapsed(ax.id, "grid", true);
    store.deleteProject(added.id);
    store.removeProjectLocally(other.id);
    store.removeCorruptedProject(l.id);
    store.loadProjects();

    expect(everyKey()).toEqual(before);
    // The session's view state is in memory, the store's list from the account only, the result in memory.
    expect(getLastScenarioId(ax.id)).toBe("scenario-switched-to");
    expect(isSectionCollapsed(ax.id, "grid")).toBe(true);
    expect(isSectionCollapsed(x.id, "milestones")).toBe(false);
    expect(useProjectStore.getState().getProject(ax.id)!.scenarios[0]!.simulationResults).toBeDefined();
    expect(useProjectStore.getState().projects.map((p) => p.name)).not.toContain("Lantern Audit");
    expect(store.getCorruptedProjectRawData(l.id)).toBeNull();
    // `projectOrder` (1c §3.9): add, clone and the import's add append; the drag writes the whole; delete removes.
    expect(sent.order.filter((s) => s.startsWith("append")).length).toBe(3);
    expect(sent.order.some((s) => s.startsWith("whole "))).toBe(true);
    expect(sent.order).toContain(`remove ${added.id}`);
    expect(sent.order).not.toContain(`remove ${other.id}`);
  });

  // Falsifier: the drag writes `projectOrder` whatever the settings state.
  it("a drag writes the account's order only while its settings are `ready`", () => {
    signIn();
    usePreferencesStore.getState().beginAccountSettings();
    const a = { ...makeProject("Alpha Line"), owner: U };
    const b = { ...makeProject("Bravo Line"), owner: U };
    useProjectStore.getState().setProjects([a, b]);
    useProjectStore.getState().reorderProjects(0, 1);
    expect(sent.order).toEqual([]);
    usePreferencesStore.getState().applyAccountSettings({ state: "ready", values: {} });
    useProjectStore.getState().reorderProjects(0, 1);
    expect(sent.order).toEqual([`whole ${a.id},${b.id}`]);
  });

  it("control: signed out, the same edits write `local` (so the cases above can fail)", () => {
    const x = makeProject("Xylophone Survey");
    const l = makeProject("Lantern Audit");
    seedLocal(x, l);
    const before = everyKey();
    useProjectStore.getState().loadProjects();
    useProjectStore.getState().renameProject(x.id, "Renamed signed out");
    setLastScenarioId(x.id, "s-2");
    expect(everyKey()).not.toEqual(before);
    expect(sent.order).toEqual([]);
  });
});

describe("T2 (settings): a per-device setting signed in changes only that key of `:local` (ruling 25, 49; E7)", () => {
  const PARTIAL = { theme: "light", defaultDistributionType: "someFutureDistribution", dateFormat: "YYYY/MM/DD" };

  // Falsifiers F2 and F3 (header).
  it("a partial object with an unreadable value: the theme changes, every other key and value stays as stored", () => {
    localStorage.setItem(PREFS_KEY, JSON.stringify(PARTIAL));
    signIn({ dateFormat: "DD/MM/YYYY", defaultTrialCount: 25000 });

    usePreferencesStore.getState().updatePreferences({ theme: "dark" });
    expect(localStorage.getItem(PREFS_KEY)).toBe(JSON.stringify({ ...PARTIAL, theme: "dark" }));

    usePreferencesStore.getState().updatePreferences({ storeFullSimulationData: true });
    expect(localStorage.getItem(PREFS_KEY)).toBe(
      JSON.stringify({ ...PARTIAL, theme: "dark", storeFullSimulationData: true }),
    );
    expect(sent.settings).toEqual([]);
    expect(usePreferencesStore.getState().preferences.theme).toBe("dark");
    expect(usePreferencesStore.getState().preferences.storeFullSimulationData).toBe(true);
  });

  // Falsifier F3 (header).
  it("`:local` absent: it writes `{theme}` alone", () => {
    signIn();
    usePreferencesStore.getState().updatePreferences({ theme: "dark" });
    expect(localStorage.getItem(PREFS_KEY)).toBe(JSON.stringify({ theme: "dark" }));
  });

  // Falsifier: write `{ [key]: value }` over a value that is not an object.
  it("`:local` is `[1,2]`: it writes nothing, and the change applies in memory for the session", () => {
    localStorage.setItem(PREFS_KEY, "[1,2]");
    signIn();
    usePreferencesStore.getState().updatePreferences({ theme: "dark" });
    expect(localStorage.getItem(PREFS_KEY)).toBe("[1,2]");
    expect(usePreferencesStore.getState().preferences.theme).toBe("dark");
  });

  // Falsifier: send the toggle with the account settings (1f ruling 49).
  it("Store full simulation data is per-device: never sent to the account", () => {
    signIn();
    usePreferencesStore.getState().updatePreferences({ storeFullSimulationData: true, dateFormat: "DD/MM/YYYY" });
    expect(sent.settings).toEqual([{ kind: "merge", values: { dateFormat: "DD/MM/YYYY" } }]);
    expect(localStorage.getItem(PREFS_KEY)).toBe(JSON.stringify({ storeFullSimulationData: true }));
  });

  // Falsifier: an account key written to `:local` signed in.
  it("an account key: sent through the settings sink only in `ready`, `:local` untouched", () => {
    localStorage.setItem(PREFS_KEY, JSON.stringify(PARTIAL));
    const before = localStorage.getItem(PREFS_KEY);
    signIn();
    usePreferencesStore.getState().beginAccountSettings();
    usePreferencesStore.getState().updatePreferences({ defaultTrialCount: 40000 });
    expect(sent.settings).toEqual([]);
    expect(usePreferencesStore.getState().preferences.defaultTrialCount).toBe(DEFAULT_USER_PREFERENCES.defaultTrialCount);

    usePreferencesStore.getState().applyAccountSettings({ state: "ready", values: {} });
    usePreferencesStore.getState().updatePreferences({ defaultTrialCount: 40000 });
    expect(sent.settings).toEqual([{ kind: "merge", values: { defaultTrialCount: 40000 } }]);
    expect(usePreferencesStore.getState().preferences.defaultTrialCount).toBe(40000);
    expect(localStorage.getItem(PREFS_KEY)).toBe(before);
  });

  // Falsifier: E7's formula without dropping the account's per-device keys (`{ ...DEFAULT, ...device, ...account }`)
  // → the theme is the account's "dark".
  it("E7: the account's per-device keys are ignored; the rest of the account's values win over `:local`", () => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ theme: "light", dateFormat: "YYYY/MM/DD" }));
    signIn({ theme: "dark", dateFormat: "DD/MM/YYYY" } as Partial<UserPreferences>);
    const prefs = usePreferencesStore.getState().preferences;
    expect(prefs.theme).toBe("light");
    expect(prefs.dateFormat).toBe("DD/MM/YYYY");
    expect(prefs.defaultTrialCount).toBe(DEFAULT_USER_PREFERENCES.defaultTrialCount);

    // With nothing in `:local`, the account's theme is still not used: the default is.
    localStorage.clear();
    signIn({ theme: "dark" } as Partial<UserPreferences>);
    expect(usePreferencesStore.getState().preferences.theme).toBe(DEFAULT_USER_PREFERENCES.theme);
  });

  // Falsifier: the signed-in reset writes the defaults to `:local` (or sends a per-device key).
  it("Reset signed in: the account's defaults through the sink; `:local` and the per-device values untouched", () => {
    localStorage.setItem(PREFS_KEY, JSON.stringify(PARTIAL));
    const before = localStorage.getItem(PREFS_KEY);
    signIn({ defaultTrialCount: 25000 });
    usePreferencesStore.getState().resetPreferences();
    expect(sent.settings.map((s) => s.kind)).toEqual(["reset"]);
    expect(localStorage.getItem(PREFS_KEY)).toBe(before);
    expect(usePreferencesStore.getState().preferences.theme).toBe("light");
    expect(usePreferencesStore.getState().preferences.defaultTrialCount).toBe(DEFAULT_USER_PREFERENCES.defaultTrialCount);
  });

  // Falsifier: `loadPreferences` (the reload Layout and Settings call) reads `:local` while signed in.
  it("the reload does nothing while signed in", () => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ dateFormat: "YYYY/MM/DD" }));
    signIn({ dateFormat: "DD/MM/YYYY" });
    usePreferencesStore.getState().loadPreferences();
    expect(usePreferencesStore.getState().preferences.dateFormat).toBe("DD/MM/YYYY");
  });
});
