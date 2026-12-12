// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { create } from "zustand";
import type {
  Project,
  Scenario,
  Activity,
  ActivityBand,
  Calendar,
  ChecklistItem,
  DeliverableItem,
  DependencyType,
  GanttAppearanceSettings,
  Milestone,
  ScenarioSettings,
  SimulationRun,
} from "@domain/models/types";
import { MAX_SCENARIOS_PER_PROJECT, SCHEMA_VERSION, SECTION_CAP } from "@domain/models/types";
import { ProjectSchema } from "@domain/schemas/project.schema";
import { toast } from "@ui/hooks/use-notification-store";
import { sampleProjectName } from "@domain/data/sample-project-meta";
import { buildSampleProject } from "@app/api/sample-project-service";
import {
  createProject,
  cloneProject as cloneProjectFn,
  nextCloneName,
  createScenario,
  addScenarioToProject,
  removeScenarioFromProject,
  updateScenario,
  cloneScenario,
  createActivity,
  addActivityToScenario,
  insertActivityAfter as insertActivityAfterSvc,
  insertActivityAfterBand as insertActivityAfterBandSvc,
  removeActivityFromScenario,
  updateActivity,
  reorderActivities,
  reorderScenarios,
  setGlobalCalendar,
  updateProjectFields as updateProjectFieldsFn,
  setScenarioTargetFinishDate as setScenarioTargetFinishDateFn,
  renameProject as renameProjectFn,
  renameScenario as renameScenarioFn,
  addDependency as addDependencyFn,
  removeDependency as removeDependencyFn,
  updateDependencyLag as updateDependencyLagFn,
  updateDependencyType as updateDependencyTypeFn,
  removeActivitiesDeps,
  addMilestone as addMilestoneFn,
  removeMilestone as removeMilestoneFn,
  updateMilestone as updateMilestoneFn,
  assignActivityToMilestone as assignActivityToMilestoneFn,
  setActivityStartsAtMilestone as setActivityStartsAtMilestoneFn,
} from "@app/api/project-service";
import {
  addBand as addBandSvc,
  removeBand as removeBandSvc,
  updateBand as updateBandSvc,
  reorderBands as reorderBandsSvc,
  reanchorBandsAfterRemovals,
} from "@app/api/band-service";
import type { CloneOptions } from "@app/api/project-service";
import { generateId } from "@app/api/id";
import {
  applyAiOpsToProject,
  type AiOp,
  type AiBatchContext,
  type AiOpResult,
} from "@app/api/ai-batch-service";
import {
  LocalStorageRepository,
  type LoadError,
  stripSimulationSamples,
} from "@infrastructure/persistence/local-storage-repository";
import { SignedInRepository, type StoreRepository } from "@infrastructure/persistence/signed-in-repository";
import {
  getStoreWriteTarget,
  setStoreWriteTarget,
  writesAreInert,
  type StoreWriteTarget,
} from "@infrastructure/persistence/write-target";
import { usePreferencesStore } from "@ui/hooks/use-preferences-store";
import { projectOrderSink } from "@ui/account/sinks";
import { STORAGE_FULL_WITH_HOLDS } from "@ui/account/words";
import { setHeldStorageFullWords } from "@infrastructure/persistence/local-storage-repository";
import { runBootPhase } from "@ui/account/core/boot";
import { cloudSyncBus } from "@infrastructure/persistence/sync-bus";
import { removeLastScenarioId } from "@infrastructure/persistence/scenario-memory";
import {
  planImportDecisions,
  type ConflictDecision,
  type ImportOutcome,
} from "@app/api/export-import-service";
import { UNDO_STACK_LIMIT } from "@ui/constants";

/**
 * Arguments for the decision-based importProjects store action.
 *
 * Pattern A (decision-based): callers provide imported projects PLUS decisions
 * for any conflicting projects detected at preview time. The store re-detects
 * conflicts at write time (Layer 2) against `state.projects` for drift defense.
 *
 * Pattern B (unconditional add): callers that construct genuinely-new projects
 * with fresh IDs (e.g., ActivityImportSection) pass `skipConflictDetection: true`
 * to bypass the Layer 2 drift guards in the no-decision branch. Pitfall #82.
 *
 * Callers passing both `decisions[]` and `skipConflictDetection: true`
 * simultaneously is unsupported.
 */
export interface ImportApplyParams {
  importedProjects: Project[];
  decisions: ConflictDecision[];
  skipConflictDetection?: boolean;
}

/**
 * The store's write target (v0.93.0, ACCT26; design 1c §3.2, "Every call"). Signed out, this browser's signed-out
 * storage, fixed at `local`; signed in, an inert repository whose writes do nothing and whose reads return nothing.
 * The account layer sets it (`setStoreWriteTarget`); every call below asks for it at the moment it runs, so a write
 * that lands after a sign-in, or between a sign-out's auth event and its reset, goes where the target says then.
 */
const LOCAL_REPO = new LocalStorageRepository("local");
const SIGNED_IN_REPO = new SignedInRepository();

function storeRepo(): StoreRepository {
  return writesAreInert() ? SIGNED_IN_REPO : LOCAL_REPO;
}

export { setStoreWriteTarget, getStoreWriteTarget, type StoreWriteTarget };

// APPROVED-WORDS #13: the storage-full line while projects are held for an account (the repository cannot import it).
setHeldStorageFullWords(STORAGE_FULL_WITH_HOLDS);

// v0.93.0 (ACCT26; 1d §3.1, BUILD-PLAN §1.2): the boot phase, once per page load, at the persistence layer's load —
// beside the repository's legacy-key migration, which runs at ITS module load just above (the repository cannot import
// the UI layer, so the call lives here). It never throws. Auth's first report is written by the session controller in
// this same module instance of `boot.ts`.
if (typeof localStorage !== "undefined") runBootPhase(localStorage);

/**
 * D92-1 (v0.93.0, ruling 12): the ids an import must treat as taken although the store may not show them — signed out,
 * every id with a key under `spert:project:local:`, listed or not; signed in, none (conflicts are against the account
 * list only).
 */
export function storedProjectIdsForImport(): Set<string> {
  return storeRepo().storedIds();
}

/** The settings the store reads synchronously: the preferences store's, in memory (1d §3.6). */
function currentPreferences() {
  return usePreferencesStore.getState().preferences;
}

/** 1c §3.9: an account id joins `projectOrder` (signed out, the sink does nothing). */
function appendToOrder(ids: readonly string[]): void {
  if (!writesAreInert()) return;
  for (const id of ids) projectOrderSink().append(id);
}

export type { LoadError };

interface UndoEntry {
  projectId: string;
  snapshot: Project;
}

// Module-scoped commit-based undo grouping. While a group is active for a given
// projectId, repeated pushUndo calls for the same project collapse into one
// snapshot — letting per-keystroke notes edits become a single undo entry.
// Intentionally outside the Zustand store: focus/blur should not trigger
// React re-renders, and group state has no reactive consumers.
let activeUndoGroup: { projectId: string } | null = null;

/**
 * Run a storage side-effect, recording any failure into an ImportOutcome's error
 * list instead of throwing. Used for the post-`set()` cleanup in importProjects,
 * where the state transition has already committed — throwing there would abort
 * the remaining cleanup AND deny the caller the outcome it needs to report.
 */
function recordStorageFailure(
  errors: ImportOutcome["errors"],
  projectName: string,
  effect: () => void
): void {
  try {
    effect();
  } catch (err) {
    errors.push({
      projectName,
      reason: err instanceof Error ? err.message : "Storage error",
    });
  }
}

/**
 * Save each planned project, counting only actual successes — never intent
 * (pitfall #41). A failure is recorded against that project and the rest continue.
 */
function saveEach<T>(
  items: T[],
  projectOf: (item: T) => Project,
  onSaved: () => void,
  errors: ImportOutcome["errors"]
): void {
  for (const item of items) {
    const project = projectOf(item);
    try {
      storeRepo().save(project);
      onSaved();
    } catch (err) {
      errors.push({
        projectName: project.name,
        reason: err instanceof Error ? err.message : "Storage error",
      });
    }
  }
}

/**
 * Helper to find a scenario within the project store.
 * Returns undefined if project or scenario not found.
 */
function findScenario(
  projects: Project[],
  projectId: string,
  scenarioId: string
): Scenario | undefined {
  return projects
    .find((p) => p.id === projectId)
    ?.scenarios.find((s) => s.id === scenarioId);
}

/**
 * Does this scenario still hold this activity? The pre-check `updateActivityField` makes before
 * it mutates anything (WI-54, v0.69.0).
 *
 * Without it a write for an id the scenario no longer holds — a commit racing the row's removal
 * by a collaborator or an AI op — pushed an undo frame, emptied the Redo stack, rewrote
 * localStorage, emitted a cloud save and discarded the scenario's simulation results, all for an
 * activity that no longer exists: `updateActivity` clears the results whether or not anything
 * matched. It must run BEFORE `mutateScenario`, because `pushUndo` runs before the `set`.
 * Module-level, not an inline `.some` callback: this file is at its nested-function ceiling.
 */
function scenarioHasActivity(
  projects: Project[],
  projectId: string,
  scenarioId: string,
  activityId: string
): boolean {
  const scenario = findScenario(projects, projectId, scenarioId);
  return scenario !== undefined && scenario.activities.some((a) => a.id === activityId);
}

/** WI-164: does this scenario hold all the Sections it can? */
function sectionsAtCap(projects: Project[], projectId: string, scenarioId: string): boolean {
  return (findScenario(projects, projectId, scenarioId)?.bands ?? []).length >= SECTION_CAP;
}

/**
 * Check if a scenario is locked. Used as a guard before mutations.
 * Returns true if the scenario is locked or doesn't exist.
 */
function isLocked(
  projects: Project[],
  projectId: string,
  scenarioId: string
): boolean {
  const scenario = findScenario(projects, projectId, scenarioId);
  return scenario?.locked ?? false;
}

/**
 * A copy of `project` with every scenario's `simulationResults` dropped.
 *
 * Two callers, for two different reasons. Undo snapshots use it to keep the
 * stack small — its original purpose, and its original name. `persist` uses it
 * to INVALIDATE when a mutation declares `"invalidate-all-scenarios"`: the work
 * calendar lives on the Project, so a calendar edit stales every scenario in it
 * at once.
 *
 * It sat here, unused for the second purpose, while nine work-calendar
 * mutations left results computed against the old calendar standing as live
 * ones (WI-35). Renamed from `snapshotProject` deliberately: a name that
 * describes one caller is a large part of why the other never found it.
 */
function withoutSimulationResults(project: Project): Project {
  return {
    ...project,
    scenarios: project.scenarios.map((s) => ({
      ...s,
      simulationResults: undefined,
    })),
  };
}

/**
 * Build a merged project where each incoming scenario carries over the
 * current in-memory `simulationResults` (matched by scenario ID). Used by
 * `mergeProject` to defend against the cloud-echo race (v0.46.4): Firestore
 * strips simulation results on every write, so every server-ack snapshot
 * delivers `simulationResults: undefined` and would otherwise wipe freshly-
 * computed runs. Pulled out as a module-level helper to keep `mergeProject`'s
 * nested-function depth within lint limits.
 */
function mergeWithLocalSimulationResults(
  incoming: Project,
  current: Project
): Project {
  const priorById = new Map(current.scenarios.map((s) => [s.id, s]));
  return {
    ...incoming,
    scenarios: incoming.scenarios.map((s) => {
      const prior = priorById.get(s.id);
      return prior
        ? { ...s, simulationResults: prior.simulationResults }
        : s;
    }),
  };
}

/**
 * CI-4 (v0.79.x audit): strip simulation results from a cloud-delivered project.
 * Results are local-only — stripped before every cloud save — so any present on
 * an incoming Firestore doc are anomalous (a collaborator writing the doc
 * directly through the API), and a crafted/oversized percentiles map crashes the
 * project page on render and bloats the localStorage mirror. The cloud is never
 * trusted to have stripped them; local values are re-applied by
 * mergeWithLocalSimulationResults.
 */
function dropCloudSimulationResults(project: Project): Project {
  return {
    ...project,
    scenarios: project.scenarios.map((s) =>
      s.simulationResults === undefined ? s : { ...s, simulationResults: undefined }
    ),
  };
}

/** Map over a project list, transforming only the project whose id matches `projectId`. */
function updateProjectInList(
  projects: Project[],
  projectId: string,
  transform: (p: Project) => Project
): Project[] {
  return projects.map((p) => (p.id === projectId ? transform(p) : p));
}

/** Map over a project list, applying a scenario mutation to the matching scenario in the matching project. */
function updateScenarioInList(
  projects: Project[],
  projectId: string,
  scenarioId: string,
  mutation: (s: Scenario) => Scenario
): Project[] {
  return updateProjectInList(projects, projectId, (p) =>
    updateScenario(p, scenarioId, mutation)
  );
}

/** Patch a single activity (by id) within an activities array. */
function patchActivityInList(
  activities: Activity[],
  activityId: string,
  patch: Partial<Activity>
): Activity[] {
  return activities.map((a) => (a.id === activityId ? { ...a, ...patch } : a));
}

/** Remove every occurrence of `value` from an array (undefined → []). */
function filterOut<T>(arr: T[] | undefined, value: T): T[] {
  return (arr ?? []).filter((v) => v !== value);
}

export interface ProjectStore {
  // State
  projects: Project[];
  loadError: boolean;
  loadErrors: LoadError[];

  // Undo/Redo
  undoStack: UndoEntry[];
  redoStack: UndoEntry[];
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  beginUndoGroup: (projectId: string) => void;
  endUndoGroup: () => void;
  /**
   * Apply a batch of AI-connectivity operations to a project (§4.4). Routes ops
   * to their target scenario, groups the pairing session's batches into one
   * coarse undo frame, and persists (cloud sync fires via persist). Returns a
   * per-op result list for the provenance feed.
   */
  /** WI-150 release C: `ctx` — the draining browser's today and the project's work calendar. */
  applyAiBatch: (projectId: string, ops: AiOp[], openScenarioId: string | null, ctx?: AiBatchContext) => AiOpResult[];
  /** Clear the active AI undo frame if it targets this project (hook teardown). */
  clearAiUndoFrame: (projectId: string) => void;

  // Project CRUD
  loadProjects: () => void;
  /**
   * Create a new project and add it to the store.
   *
   * @param name    Display name.
   * @param owner   Cloud-mode owner uid (current user) or `null` for local
   *                mode. Required so callers must make the local/cloud
   *                decision explicitly — Lesson 38.
   */
  addProject: (name: string, owner: string | null) => Project;
  /**
   * Clone an existing project by id, returning the new project (or undefined
   * if the source id is not found). The new project's `owner` is the
   * caller-supplied value — never copied from source — so a clone in cloud
   * mode is owned by the current user, regardless of who owned the source.
   */
  cloneProject: (sourceId: string, owner: string | null) => Project | undefined;
  /**
   * Add the built-in "Cloud ERP Solution" sample project, returning it. Every
   * call mints entirely fresh ids, so loading the sample repeatedly yields
   * independent projects rather than colliding. `owner` follows the same
   * caller-decides rule as `addProject`/`cloneProject` — Lesson 38.
   *
   * Async because the ~65 KB fixture is dynamically imported to keep it out of
   * the main bundle.
   *
   * WI-112: `isRefused` is asked once the build lands, and when it answers true
   * nothing is added and the result is null. The build is async, so the first
   * cloud load can begin after the press — and a project added inside that load
   * would never reach the cloud. Pass `isCloudCreateBlocked`, which reads this
   * store: by the time the build lands the Dashboard may have left the screen, and
   * a copy the Dashboard kept stopped updating then (a review measured a sample
   * added inside the load that way).
   */
  loadSampleProject: (owner: string | null, isRefused?: () => boolean) => Promise<Project | null>;
  deleteProject: (id: string) => void;
  reorderProjects: (fromIndex: number, toIndex: number) => void;
  getProject: (id: string) => Project | undefined;

  // Project fields
  updateProjectField: (
    projectId: string,
    updates: Partial<Pick<Project, "showTargetOnGantt" | "showActivityIds" | "tileColor">>
  ) => void;
  updateGanttAppearance: (projectId: string, appearance: GanttAppearanceSettings) => void;

  // Rename
  renameProject: (projectId: string, name: string) => void;
  renameScenario: (
    projectId: string,
    scenarioId: string,
    name: string
  ) => void;

  // Bulk
  bulkUpdateActivities: (
    projectId: string,
    scenarioId: string,
    activityIds: string[],
    updates: Partial<Activity>
  ) => void;
  /**
   * WI-137: a different update for each row, in ONE write — one undo step and one save, however
   * many rows. The grid's bulk Apply sends its whole plan here (a Status change per row by the one
   * rule), so undo takes every row back at once.
   */
  bulkUpdateActivitiesEach: (
    projectId: string,
    scenarioId: string,
    updatesById: Map<string, Partial<Activity>>
  ) => void;
  bulkDeleteActivities: (
    projectId: string,
    scenarioId: string,
    activityIds: string[]
  ) => void;

  // Scenario CRUD
  addScenario: (
    projectId: string,
    name: string,
    startDate: string,
    settingsOverrides?: Partial<ScenarioSettings>
  ) => void;
  deleteScenario: (projectId: string, scenarioId: string) => void;
  reorderScenarios: (projectId: string, fromIndex: number, toIndex: number) => void;
  duplicateScenario: (
    projectId: string,
    scenarioId: string,
    newName: string,
    options?: CloneOptions
  ) => string | undefined;
  updateScenarioStartDate: (
    projectId: string,
    scenarioId: string,
    startDate: string
  ) => void;
  updateScenarioTargetFinishDate: (
    projectId: string,
    scenarioId: string,
    targetFinishDate: string | null
  ) => void;
  updateScenarioSettings: (
    projectId: string,
    scenarioId: string,
    settings: Partial<ScenarioSettings>
  ) => void;

  // Activity CRUD
  addActivity: (projectId: string, scenarioId: string, name: string) => void;
  insertActivityAfterActivity: (
    projectId: string,
    scenarioId: string,
    afterActivityId: string
  ) => string | null;
  insertActivityAfterBand: (
    projectId: string,
    scenarioId: string,
    bandId: string
  ) => string | null;
  duplicateActivity: (
    projectId: string,
    scenarioId: string,
    activityId: string
  ) => void;
  deleteActivity: (
    projectId: string,
    scenarioId: string,
    activityId: string
  ) => void;
  updateActivityField: (
    projectId: string,
    scenarioId: string,
    activityId: string,
    updates: Partial<Activity>
  ) => void;
  updateActivityChecklist: (
    projectId: string,
    scenarioId: string,
    activityId: string,
    checklist: ChecklistItem[] | undefined
  ) => void;
  updateActivityDeliverables: (
    projectId: string,
    scenarioId: string,
    activityId: string,
    deliverables: DeliverableItem[] | undefined
  ) => void;
  updateActivityNotes: (
    projectId: string,
    scenarioId: string,
    activityId: string,
    notes: string | undefined
  ) => void;
  updateScenarioNotes: (
    projectId: string,
    scenarioId: string,
    notes: string | undefined
  ) => void;
  moveActivity: (
    projectId: string,
    scenarioId: string,
    fromIndex: number,
    toIndex: number
  ) => void;

  // Bands (Activity Bands / Section Headers)
  addBand: (projectId: string, scenarioId: string) => void;
  deleteBand: (projectId: string, scenarioId: string, bandId: string) => void;
  updateBand: (
    projectId: string,
    scenarioId: string,
    bandId: string,
    updates: Partial<ActivityBand>
  ) => void;
  reorderWithBands: (
    projectId: string,
    scenarioId: string,
    activities: Activity[],
    bands: ActivityBand[]
  ) => void;

  // Simulation
  setSimulationResults: (
    projectId: string,
    scenarioId: string,
    results: SimulationRun
  ) => void;

  // Calendar
  setProjectCalendar: (
    projectId: string,
    calendar: Calendar | undefined
  ) => void;

  // Converted Work Days
  setConvertedWorkDays: (projectId: string, dates: string[]) => void;
  addConvertedWorkDay: (projectId: string, date: string) => void;
  removeConvertedWorkDay: (projectId: string, date: string) => void;

  // Forced Work Days (global-holiday overrides)
  setForcedWorkDays: (projectId: string, dates: string[]) => void;
  addForcedWorkDay: (projectId: string, date: string) => void;
  removeForcedWorkDay: (projectId: string, date: string) => void;
  removeWorkDayOverride: (projectId: string, date: string) => void;
  upgradeToForcedWorkDay: (projectId: string, date: string) => void;

  // Import
  importProjects: (params: ImportApplyParams) => ImportOutcome;
  importScenarioToProject: (projectId: string, scenario: Scenario) => void;

  // Cloud-data readiness (v0.43.0).
  // True once every cloud load of the session has ended (WI-113: the first
  // load, with the user's settings, and any invitation re-fetch, counted
  // together) — distinct from auth-only
  // storageReady. Gates the import file picker and confirm-time check.
  // Pitfalls #88, #89.
  cloudDataLoaded: boolean;
  setCloudDataLoaded: (loaded: boolean) => void;

  /**
   * WI-112 (v0.76.10) — true once the FIRST cloud load of a sign-in has ended, on
   * success or failure: exactly when `useCloudSync` starts sending store changes
   * to Firestore. It mirrors that hook's `initialLoadDoneRef` — set false where
   * the ref is set false (a new cloud driver; local storage or signed out), true
   * where it is set true (after the preferences load; the load's failure).
   * While it is false and cloud sync runs (`cloudSyncActive`), a project created
   * here would never reach the cloud, so the controls that create one are greyed
   * out (`useCloudCreateBlocked`).
   * ⚠️ NOT `cloudDataLoaded`: that one waits for every cloud load, the
   * invitation re-fetch included (WI-113), which can still run after the first
   * load has ended — see use-cloud-create-blocked.ts.
   * In-memory only — never persisted, never synced.
   */
  cloudSyncReady: boolean;
  setCloudSyncReady: (ready: boolean) => void;

  /**
   * WI-112 (v0.76.10) — true while cloud sync runs: in cloud storage, signed in
   * (`useCloudSync`'s `isCloudActive`). It is written in a LAYOUT effect, so it
   * changes in the same commit as the storage mode. With `cloudSyncReady` it makes
   * the one create gate (`use-cloud-create-blocked.ts`), which code outside React
   * reads too: the sample's build asks it when it lands, on whatever page the user
   * is on by then. In-memory only — never persisted, never synced.
   */
  cloudSyncActive: boolean;
  setCloudSyncActive: (active: boolean) => void;

  /**
   * WI-113 — true from the moment a cloud load of the running session fails (its first load, or a re-fetch after an
   * invitation is claimed) until a later re-fetch of the session answers, or the session ends; the Dashboard then
   * says so (owner ruling, 2026-10-16). Written only by `useCloudSync`, for the session it is running.
   * In-memory only — never persisted, never synced.
   */
  cloudLoadFailed: boolean;
  setCloudLoadFailed: (failed: boolean) => void;

  // Archive
  archiveProject: (id: string) => void;
  unarchiveProject: (id: string) => void;

  // Dependencies
  addDependency: (
    projectId: string,
    scenarioId: string,
    fromActivityId: string,
    toActivityId: string,
    type?: DependencyType,
    lagDays?: number
  ) => void;
  removeDependency: (
    projectId: string,
    scenarioId: string,
    fromActivityId: string,
    toActivityId: string
  ) => void;
  updateDependencyLag: (
    projectId: string,
    scenarioId: string,
    fromActivityId: string,
    toActivityId: string,
    lagDays: number
  ) => void;
  updateDependencyType: (
    projectId: string,
    scenarioId: string,
    fromActivityId: string,
    toActivityId: string,
    type: DependencyType
  ) => void;

  // Milestones
  addMilestone: (
    projectId: string,
    scenarioId: string,
    name: string,
    targetDate: string
  ) => void;
  removeMilestone: (
    projectId: string,
    scenarioId: string,
    milestoneId: string
  ) => void;
  updateMilestone: (
    projectId: string,
    scenarioId: string,
    milestoneId: string,
    updates: Partial<Omit<Milestone, "id">>
  ) => void;
  assignActivityToMilestone: (
    projectId: string,
    scenarioId: string,
    activityId: string,
    milestoneId: string | null
  ) => void;
  setActivityStartsAtMilestone: (
    projectId: string,
    scenarioId: string,
    activityId: string,
    milestoneId: string | null
  ) => void;

  // Scenario Lock
  toggleScenarioLock: (projectId: string, scenarioId: string) => void;
  isScenarioLocked: (projectId: string, scenarioId: string) => boolean;

  // Cloud sync
  setProjects: (projects: Project[]) => void;
  mergeProject: (project: Project) => void;
  /**
   * Remove a project from the in-memory store and local cache WITHOUT
   * emitting a cloud-sync delete. Used when a Firestore snapshot listener
   * fails with `permission-denied` — the user has lost access on the
   * server side, so we evict the local mirror without trying to write the
   * delete back (which would itself be denied). Strictly analogous to
   * `deleteProject` minus `cloudSyncBus.emitDelete`. (v0.45.3)
   */
  removeProjectLocally: (id: string) => void;
  clearAllData: () => void;

  // Error recovery
  getCorruptedProjectRawData: (id: string) => string | null;
  removeCorruptedProject: (id: string) => void;

  // Cloud load errors (future-version guard, v0.50.1)
  /**
   * Replace the cloud-sourced subset of `loadErrors`, preserving local-sourced
   * entries. Called after every cloud loadAll() resolution — so a project that
   * stops erroring drops out on the next refresh — and with [] on cloud-sync
   * teardown. Must run AFTER setProjects on any path that calls both:
   * setProjects resets loadErrors wholesale as a side effect of its write.
   */
  setCloudLoadErrors: (errors: LoadError[]) => void;
  /**
   * Add or replace a single cloud-sourced load error by projectId. The filter
   * is source-aware so a same-id local-sourced entry is never displaced.
   * Used by the mid-session future-version subscription path.
   */
  upsertCloudLoadError: (error: LoadError) => void;
}

/**
 * What a mutation does to `simulationResults`.
 *
 * Declaring this is REQUIRED at every `persist` call, and that requirement IS
 * the feature: nine work-calendar mutations once reached `persist` without
 * anyone having been asked the question, and left stale numbers on screen
 * presented as live ones (WI-35). A tenth written the same way no longer
 * compiles.
 *
 * ⚠️ The compiler forces the answer to be GIVEN. It cannot check that the
 * answer is TRUE — that still needs a reader.
 */
type ResultsIntent =
  /**
   * A PROJECT-WIDE simulation input changed — the calendar override, a
   * converted work day, a forced work day. The calendar reaches the engine as
   * constraint and milestone offsets, so every scenario in the project is now
   * stale. `persist` clears them all and returns the cleared array, which the
   * caller must commit. This is the ONLY value that changes the array.
   */
  | "invalidate-all-scenarios"
  /**
   * The mutation, or the `/app/api` service it delegates to, has already set
   * `simulationResults: undefined` on the scenario it touched. `persist`
   * returns the array untouched.
   */
  | "already-invalidated"
  /**
   * Nothing the simulation engine reads changed, so existing results stay
   * valid. `persist` returns the array untouched. Say why at the call site.
   */
  | "results-unaffected";

/**
 * The scenario-level subset. `mutateScenario` edits exactly one scenario, so
 * the project-wide value is not a legal answer there — a scenario mutation that
 * needs it is really a project mutation.
 */
type ScenarioResultsIntent = Exclude<ResultsIntent, "invalidate-all-scenarios">;

/**
 * CI-6 (v0.79.x audit): validate the save-shaped project against ProjectSchema.
 * On failure it queues a toast and returns false so persist() skips the write,
 * keeping a value the loader would reject out of localStorage and the cloud.
 * schemaVersion is supplied as it is at save time; ProjectSchema strips the
 * in-memory _owner/_members extras, so valid projects (cloud ones included) pass.
 * Extracted from persist() to keep that function under the complexity baseline.
 */
function persistableOrWarn(project: Project): boolean {
  const check = ProjectSchema.safeParse({ ...project, schemaVersion: SCHEMA_VERSION });
  if (check.success) return true;
  const issue = check.error.issues[0];
  const where = issue && issue.path.length > 0 ? issue.path.join(".") : "project";
  const detail = issue?.message ?? "invalid value";
  queueMicrotask(() =>
    toast.error(
      `Couldn't save your last change (${where}: ${detail}). It will be undone when you reload.`
    )
  );
  return false;
}

function persist(
  projects: Project[],
  projectId: string | undefined,
  results: ResultsIntent
): Project[] {
  const next =
    results === "invalidate-all-scenarios" && projectId
      ? updateProjectInList(projects, projectId, withoutSimulationResults)
      : projects;
  if (projectId) {
    let project = next.find((p) => p.id === projectId);
    if (project) {
      // Check if we should strip samples to save storage
      const prefs = currentPreferences();
      if (!prefs.storeFullSimulationData) {
        project = stripSimulationSamples(project);
      }
      // CI-6 (v0.79.x audit): validate before persisting. A mutation can leave a
      // value in memory that the schema rejects on the NEXT load (a cleared date,
      // an out-of-range estimate) — "persist then fail to load", which in cloud
      // mode makes the project silently vanish for every member. Validate the
      // exact shape that will be written (schemaVersion is added at save time;
      // ProjectSchema strips the in-memory _owner/_members extras) and refuse the
      // write on failure, so the bad value never reaches localStorage or the
      // cloud. It stays in memory (the user keeps seeing their edit) and a toast
      // warns it was not saved — gone on reload, not a brick. (Validating each
      // field at input is the fuller fix and a larger follow-up.)
      if (!persistableOrWarn(project)) return next;
      storeRepo().save(project);
      // Defer the cloud emit until after the surrounding Zustand `set()`
      // updater returns and commits state. This is load-bearing: the bus
      // subscriber in `use-cloud-sync.ts` reads the project back via
      // `getProject(event.projectId)` → `useProjectStore.getState()` →
      // the CURRENTLY COMMITTED snapshot. If the emit fires synchronously
      // (as it did pre-v0.45.9), it runs while the updater is still
      // executing, so the bus handler reads the PRE-update project and
      // hands that stale snapshot to `driver.save()`. The 200 ms debounce
      // then writes the stale state to Firestore, and the onSnapshot
      // listener echoes that stale state back into local store — silently
      // dropping whatever the user just changed.
      //
      // `queueMicrotask` defers to after the current synchronous run, by
      // which time Zustand has committed; the imperceptible extra tick is
      // immediately consumed by the existing debounce window. `storeRepo().save`
      // above receives `project` by argument, so localStorage stays
      // correct regardless — this is why local-mode never showed the bug.
      queueMicrotask(() => cloudSyncBus.emitSave(projectId));
    }
  }
  return next;
}

export const useProjectStore = create<ProjectStore>((set, get) => {
  // -- AI-batch undo frame (§4.4) -----------------------------------------
  // Collapses an AI pairing session's batches into one coarse undo frame.
  // Store-singleton lifetime; cleared on the human-edit path (pushUndo's first
  // line, which fires even at the open of a beginUndoGroup) and at the
  // teardown/replacement sites (undo/redo/setProjects/clearAllData/
  // importProjects + the hook's own teardown via clearAiUndoFrame). endUndoGroup
  // deliberately gets no clear: the group's first edit already ran pushUndo.
  let activeAiUndoFrame: { projectId: string; lastActivityAt: number } | null = null;
  const AI_SESSION_IDLE_MS = 5 * 60 * 1000;

  /**
   * Undo push for an AI batch. Like pushUndo but omits both the group
   * suppression check and the activeAiUndoFrame clear — pushOrExtendAiUndoFrame
   * owns that frame's lifecycle.
   */
  function pushUndoForAiBatch(projectId: string) {
    const project = get().projects.find((p) => p.id === projectId);
    if (!project) return;
    set((state) => ({
      undoStack: [
        ...state.undoStack.slice(-(UNDO_STACK_LIMIT - 1)),
        { projectId, snapshot: withoutSimulationResults(project) },
      ],
      redoStack: [],
    }));
  }

  /**
   * Open a fresh AI undo frame, or extend the current one when it targets the
   * same project within the idle window (so a burst of AI batches collapses to
   * a single undo entry).
   */
  function pushOrExtendAiUndoFrame(projectId: string) {
    const now = Date.now();
    if (
      activeAiUndoFrame?.projectId === projectId &&
      now - activeAiUndoFrame.lastActivityAt < AI_SESSION_IDLE_MS
    ) {
      activeAiUndoFrame.lastActivityAt = now;
      return;
    }
    pushUndoForAiBatch(projectId);
    activeAiUndoFrame = { projectId, lastActivityAt: now };
  }

  /** Push current project state to undo stack before mutating */
  function pushUndo(projectId: string) {
    // Any human edit ends an AI undo frame for this project so the next AI batch
    // opens a fresh frame rather than silently extending an invalidated one.
    if (activeAiUndoFrame?.projectId === projectId) activeAiUndoFrame = null;
    // Suppress repeated pushes from the same project while a commit-based
    // group is active — collapses a notes-editing session into one entry.
    if (activeUndoGroup?.projectId === projectId) return;
    const project = get().projects.find((p) => p.id === projectId);
    if (!project) return;
    set((state) => ({
      undoStack: [
        ...state.undoStack.slice(-(UNDO_STACK_LIMIT - 1)),
        { projectId, snapshot: withoutSimulationResults(project) },
      ],
      redoStack: [],
    }));
  }

  /**
   * Lock-guard + undo + set + persist in one call. Used by most scenario
   * mutations. `results` is forwarded to `persist`; see `ResultsIntent`.
   */
  function mutateScenario(
    projectId: string,
    scenarioId: string,
    results: ScenarioResultsIntent,
    mutation: (s: Scenario) => Scenario
  ) {
    if (isLocked(get().projects, projectId, scenarioId)) return;
    pushUndo(projectId);
    set((state) => {
      const projects = state.projects.map((p) =>
        p.id === projectId
          ? updateScenario(p, scenarioId, mutation)
          : p
      );
      return { projects: persist(projects, projectId, results) };
    });
  }

  return {
  projects: [],
  loadError: false,
  loadErrors: [],
  undoStack: [],
  redoStack: [],
  // In-memory only — must reset to false on every page load. Driven by
  // use-cloud-sync.ts; never persisted to localStorage. (Pitfall #88/#89)
  cloudDataLoaded: false,

  setCloudDataLoaded: (loaded) => set({ cloudDataLoaded: loaded }),

  // In-memory only, like cloudDataLoaded. Driven by use-cloud-sync.ts (WI-112).
  cloudSyncReady: false,

  setCloudSyncReady: (ready) => set({ cloudSyncReady: ready }),

  // In-memory only. Written by use-cloud-sync.ts in a layout effect (WI-112).
  cloudSyncActive: false,

  setCloudSyncActive: (active) => set({ cloudSyncActive: active }),

  // In-memory only. Written by use-cloud-sync.ts (WI-113).
  cloudLoadFailed: false,

  setCloudLoadFailed: (failed) => set({ cloudLoadFailed: failed }),

  undo: () => {
    // Close any active group before popping so subsequent edits in the same
    // textarea start a fresh group via the defensive onChange wiring.
    activeUndoGroup = null;
    activeAiUndoFrame = null;
    const { undoStack, projects } = get();
    if (undoStack.length === 0) return;
    const entry = undoStack[undoStack.length - 1]!;
    const currentProject = projects.find((p) => p.id === entry.projectId);
    if (!currentProject) return;

    set((state) => ({
      undoStack: state.undoStack.slice(0, -1),
      redoStack: [
        ...state.redoStack,
        { projectId: entry.projectId, snapshot: withoutSimulationResults(currentProject) },
      ],
      projects: state.projects.map((p) =>
        p.id === entry.projectId ? entry.snapshot : p
      ),
    }));
    // The snapshot being committed was built by `withoutSimulationResults`,
    // so its results are already gone — undo/redo do not restore a prior run.
    persist(get().projects, entry.projectId, "already-invalidated");
  },

  redo: () => {
    activeUndoGroup = null;
    activeAiUndoFrame = null;
    const { redoStack, projects } = get();
    if (redoStack.length === 0) return;
    const entry = redoStack[redoStack.length - 1]!;
    const currentProject = projects.find((p) => p.id === entry.projectId);
    if (!currentProject) return;

    set((state) => ({
      redoStack: state.redoStack.slice(0, -1),
      undoStack: [
        ...state.undoStack,
        { projectId: entry.projectId, snapshot: withoutSimulationResults(currentProject) },
      ],
      projects: state.projects.map((p) =>
        p.id === entry.projectId ? entry.snapshot : p
      ),
    }));
    // The snapshot being committed was built by `withoutSimulationResults`,
    // so its results are already gone — undo/redo do not restore a prior run.
    persist(get().projects, entry.projectId, "already-invalidated");
  },

  canUndo: () => get().undoStack.length > 0,
  canRedo: () => get().redoStack.length > 0,

  beginUndoGroup: (projectId: string) => {
    if (activeUndoGroup) return;
    pushUndo(projectId);
    activeUndoGroup = { projectId };
  },

  endUndoGroup: () => {
    activeUndoGroup = null;
  },

  applyAiBatch: (projectId, ops, openScenarioId, ctx) => {
    const project = get().projects.find((p) => p.id === projectId);
    if (!project) {
      return ops.map((op): AiOpResult => ({
        op,
        outcome: { status: "skipped", reason: "not_found" },
      }));
    }
    const { project: next, results } = applyAiOpsToProject(project, ops, openScenarioId, ctx);
    if (next !== project) {
      pushOrExtendAiUndoFrame(projectId);
      set((state) => {
        const projects = state.projects.map((p) => (p.id === projectId ? next : p));
        return { projects: persist(projects, projectId, "already-invalidated") }; // persist() emits cloudSyncBus.emitSave(projectId)
      });
    }
    return results;
  },

  clearAiUndoFrame: (projectId) => {
    if (activeAiUndoFrame?.projectId === projectId) activeAiUndoFrame = null;
  },

  loadProjects: () => {
    // v0.93.0 (1c §3.2): signed in, the list comes from server reads only; nothing stored here is read.
    if (writesAreInert()) return;
    const ids = LOCAL_REPO.list();
    const projects: Project[] = [];
    const errors: LoadError[] = [];

    for (const id of ids) {
      const result = LOCAL_REPO.loadWithDiagnostics(id);
      if (result.success) {
        projects.push(result.data);
      } else {
        errors.push(result.error);
      }
    }

    // Replace only the local-sourced error subset. Cloud-sourced entries (set
    // by useCloudSync's loadAll/subscription paths) must survive this call:
    // ProjectsPage runs loadProjects() on every mount, in BOTH storage modes —
    // except while a cloud session's first load runs (WI-113) — and nothing
    // re-runs the cloud loadAll to restore a wiped entry. (v0.50.1)
    set((state) => {
      const cloudOnly = state.loadErrors.filter((e) => e.source === "cloud");
      const merged = [...cloudOnly, ...errors];
      return { projects, loadError: merged.length > 0, loadErrors: merged };
    });
  },

  addProject: (name, owner) => {
    const prefs = currentPreferences();
    const project = createProject(name, undefined, {
      trialCount: prefs.defaultTrialCount,
      defaultDistributionType: prefs.defaultDistributionType,
      defaultConfidenceLevel: prefs.defaultConfidenceLevel,
      probabilityTarget: prefs.defaultActivityTarget,
      projectProbabilityTarget: prefs.defaultProjectTarget,
      heuristicEnabled: prefs.defaultHeuristicEnabled,
      heuristicMinPercent: prefs.defaultHeuristicMinPercent,
      heuristicMaxPercent: prefs.defaultHeuristicMaxPercent,
      dependencyMode: prefs.defaultDependencyMode,
      parkinsonsLawEnabled: prefs.defaultParkinsonsLawEnabled ?? true,
    });
    project.owner = owner; // null in local mode, current uid in cloud mode (Lesson 38)
    storeRepo().save(project);
    set((state) => ({ projects: [...state.projects, project] }));
    cloudSyncBus.emitCreate(project.id);
    appendToOrder([project.id]);
    return project;
  },

  cloneProject: (sourceId, owner) => {
    const source = get().projects.find((p) => p.id === sourceId);
    if (!source) return undefined;
    const existingNames = get().projects.map((p) => p.name);
    const newName = nextCloneName(source.name, existingNames);
    const clone = cloneProjectFn(source, newName);
    clone.owner = owner; // never copy source.owner — caller decides (Lesson 38)
    storeRepo().save(clone);
    set((state) => ({ projects: [...state.projects, clone] }));
    cloudSyncBus.emitCreate(clone.id);
    appendToOrder([clone.id]);
    return clone;
  },

  loadSampleProject: async (owner, isRefused) => {
    // "Sample: Cloud ERP Solution", then "(2)", "(3)" … (v0.89.0, contract §7), against every project, archived ones included.
    const name = sampleProjectName(get().projects.map((p) => p.name));
    const project = await buildSampleProject(name);
    // WI-112: the first cloud load may have begun while the build ran.
    if (isRefused?.()) return null;
    project.owner = owner; // null in local mode, current uid in cloud mode (Lesson 38)
    storeRepo().save(project);
    set((state) => ({ projects: [...state.projects, project] }));
    cloudSyncBus.emitCreate(project.id);
    appendToOrder([project.id]);
    return project;
  },

  deleteProject: (id: string) => {
    storeRepo().remove(id);
    set((state) => ({
      projects: state.projects.filter((p) => p.id !== id),
    }));
    cloudSyncBus.emitDelete(id);
    if (writesAreInert()) projectOrderSink().remove(id);
  },

  reorderProjects: (fromIndex: number, toIndex: number) => {
    set((state) => {
      const projects = [...state.projects];
      const [moved] = projects.splice(fromIndex, 1);
      if (!moved) return state;
      projects.splice(toIndex, 0, moved);
      // WI-130: orders this tab's projects; each stored project it does not show keeps its place in the list.
      storeRepo().reorderIndex(projects.map((p) => p.id));
      // 1c §3.9: signed in, the account's order is written whole, only while its settings are `ready`.
      if (writesAreInert() && usePreferencesStore.getState().settingsState === "ready") {
        projectOrderSink().writeWhole(projects.map((p) => p.id));
      }
      return { projects };
    });
  },

  getProject: (id: string) => {
    return get().projects.find((p) => p.id === id);
  },

  addScenario: (projectId, name, startDate, settingsOverrides) => {
    pushUndo(projectId);
    const scenario = createScenario(name, startDate, settingsOverrides);
    set((state) => {
      const projects = state.projects.map((p) =>
        p.id === projectId ? addScenarioToProject(p, scenario) : p
      );
      return { projects: persist(projects, projectId, "results-unaffected") };
    });
  },

  deleteScenario: (projectId, scenarioId) => {
    pushUndo(projectId);
    set((state) => {
      const project = state.projects.find((p) => p.id === projectId);
      // Protect last remaining scenario from deletion
      if ((project?.scenarios.length ?? 0) <= 1) return state;

      const projects = state.projects.map((p) =>
        p.id === projectId ? removeScenarioFromProject(p, scenarioId) : p
      );
      return { projects: persist(projects, projectId, "results-unaffected") };
    });
  },

  reorderScenarios: (projectId, fromIndex, toIndex) => {
    pushUndo(projectId);
    set((state) => {
      const projects = state.projects.map((p) =>
        p.id === projectId ? reorderScenarios(p, fromIndex, toIndex) : p
      );
      return { projects: persist(projects, projectId, "results-unaffected") };
    });
  },

  duplicateScenario: (projectId, scenarioId, newName, options) => {
    // Invariant guard (before pushUndo so a rejected clone leaves no dead undo
    // entry): never grow a project past the schema's scenario cap, or the doc
    // would fail ProjectSchema.safeParse on its next load. UI paths toast first;
    // this is the belt-and-suspenders enforcement for any programmatic caller.
    const target = get().projects.find((p) => p.id === projectId);
    if (target && target.scenarios.length >= MAX_SCENARIOS_PER_PROJECT) {
      return undefined;
    }
    pushUndo(projectId);
    let newCloneId: string | undefined;
    set((state) => {
      const project = state.projects.find((p) => p.id === projectId);
      if (!project) return state;
      const scenario = project.scenarios.find((s) => s.id === scenarioId);
      if (!scenario) return state;

      const sourceIndex = project.scenarios.findIndex((s) => s.id === scenarioId);
      const clone = cloneScenario(scenario, newName, options);
      newCloneId = clone.id;
      const projects = state.projects.map((p) =>
        p.id === projectId ? addScenarioToProject(p, clone, sourceIndex + 1) : p
      );
      return { projects: persist(projects, projectId, "results-unaffected") };
    });
    return newCloneId;
  },

  updateScenarioStartDate: (projectId, scenarioId, startDate) =>
    mutateScenario(projectId, scenarioId, "already-invalidated", (s) => ({
      ...s,
      startDate,
      simulationResults: undefined,
    })),

  /**
   * One scenario's Finish Target date (WI-124; owner ruling, 2026-10-16). Not through
   * `mutateScenario`, which edits one scenario only: clearing the project's last date also turns
   * the project's "Show target on Gantt" off, in the same step and the same undo entry.
   */
  updateScenarioTargetFinishDate: (projectId, scenarioId, targetFinishDate) => {
    if (isLocked(get().projects, projectId, scenarioId)) return;
    pushUndo(projectId);
    set((state) => {
      const projects = updateProjectInList(state.projects, projectId, (p) =>
        setScenarioTargetFinishDateFn(p, scenarioId, targetFinishDate)
      );
      // NOTE: simulationResults NOT cleared — the target date is not a simulation input.
      return { projects: persist(projects, projectId, "results-unaffected") };
    });
  },

  updateScenarioSettings: (projectId, scenarioId, settings) =>
    mutateScenario(projectId, scenarioId, "already-invalidated", (s) => ({
      ...s,
      settings: { ...s.settings, ...settings },
      simulationResults: undefined,
    })),

  addActivity: (projectId, scenarioId, name) => {
    if (isLocked(get().projects, projectId, scenarioId)) return;
    pushUndo(projectId);
    set((state) => {
      const project = state.projects.find((p) => p.id === projectId);
      if (!project) return state;
      const scen = project.scenarios.find((s) => s.id === scenarioId);
      if (!scen) return state;

      const activity = createActivity(name, scen.settings);
      const projects = updateScenarioInList(state.projects, projectId, scenarioId, (s) =>
        addActivityToScenario(s, activity)
      );
      return { projects: persist(projects, projectId, "already-invalidated") };
    });
  },

  insertActivityAfterActivity: (projectId, scenarioId, afterActivityId) => {
    if (isLocked(get().projects, projectId, scenarioId)) return null;
    // Pre-check scenario existence: `isLocked` returns false for a missing
    // scenario (no `.locked` field), so without this guard mutateScenario would
    // push a phantom undo entry + persist + cloud emit for a no-op.
    if (!findScenario(get().projects, projectId, scenarioId)) return null;
    // `newActivityId` is assigned inside the updater and captured into outer
    // scope so the action can return it. Safe because Zustand invokes the
    // updater synchronously exactly once per `set` call. Reading settings from
    // inside the updater (against fresh `s`) avoids snapshot drift —
    // analogous to how `addActivity` above reads the scenario inside `set`.
    let newActivityId: string | null = null;
    mutateScenario(projectId, scenarioId, "already-invalidated", (s) => {
      const newActivity = createActivity("", s.settings);
      newActivityId = newActivity.id;
      return insertActivityAfterSvc(s, newActivity, afterActivityId);
    });
    return newActivityId;
  },

  insertActivityAfterBand: (projectId, scenarioId, bandId) => {
    if (isLocked(get().projects, projectId, scenarioId)) return null;
    // Pre-check scenario AND band existence on the current snapshot for an
    // early null return. The updater re-checks against fresh state `s` per the
    // v0.45.9 stale-emit lesson — always recompute inside the updater, not
    // against a captured snapshot.
    const snap = findScenario(get().projects, projectId, scenarioId);
    if (!snap) return null;
    if (!(snap.bands ?? []).some((b) => b.id === bandId)) return null;
    let newActivityId: string | null = null;
    let didInsert = false;
    mutateScenario(projectId, scenarioId, "already-invalidated", (s) => {
      const newActivity = createActivity("", s.settings);
      const result = insertActivityAfterBandSvc(s, newActivity, bandId);
      if (result === null) return s;
      // If bandId disappeared between the pre-check and this commit (vanishing
      // race), mutateScenario has already pushed an undo entry. The artifact
      // is a stale undo entry restoring identical state; one extra Cmd-Z is
      // required to undo into earlier history. The race window is tiny.
      newActivityId = newActivity.id;
      didInsert = true;
      return result;
    });
    return didInsert ? newActivityId : null;
  },

  duplicateActivity: (projectId, scenarioId, activityId) => {
    if (isLocked(get().projects, projectId, scenarioId)) return;
    pushUndo(projectId);
    set((state) => {
      const project = state.projects.find((p) => p.id === projectId);
      if (!project) return state;
      const scen = project.scenarios.find((s) => s.id === scenarioId);
      if (!scen) return state;
      const activity = scen.activities.find((a) => a.id === activityId);
      if (!activity) return state;

      // Clone the activity with a new ID and "(copy)" suffix.
      // ⚠️ NOT a display-helper site — this WRITES the name. An unnamed activity
      // duplicates to an unnamed activity, so the copy keeps the grid's
      // placeholder; suffixing would store `" (copy)"`, a real name with a
      // leading space that no trim-keyed placeholder could ever rescue.
      const clone: Activity = {
        ...activity,
        id: generateId(),
        name: activity.name.trim() ? `${activity.name} (copy)` : "",
        status: "planned",
        actualDuration: undefined,
        actualStartDate: undefined, // WI-137: a copy is new work — nothing recorded
        actualFinishDate: undefined,
        plannedStartDate: undefined, // WI-137 release 2: nor a plan kept from the original
        plannedFinishDate: undefined,
        checklist: activity.checklist?.map((item) => ({
          ...item,
          id: generateId(),
        })),
        deliverables: activity.deliverables?.map((item) => ({
          ...item,
          id: generateId(),
        })),
      };

      const projects = updateScenarioInList(state.projects, projectId, scenarioId, (s) =>
        addActivityToScenario(s, clone)
      );
      return { projects: persist(projects, projectId, "already-invalidated") };
    });
  },

  deleteActivity: (projectId, scenarioId, activityId) =>
    mutateScenario(projectId, scenarioId, "already-invalidated", (s) =>
      removeActivityFromScenario(s, activityId)
    ),

  // NOTE: Activity `description` rides this invalidating path on purpose — it is
  // NOT given a dedicated qualitative action like the checklist/deliverables/notes
  // ones below. Description is shared/exported scope text; editing it clears
  // simulationResults (same as rename), a deliberate trade (see the description
  // field plan). Do not add an `updateActivityDescription` non-invalidating action.
  updateActivityField: (projectId, scenarioId, activityId, updates) => {
    // WI-54: a write for an activity the scenario no longer holds changes nothing. See
    // `scenarioHasActivity`.
    if (!scenarioHasActivity(get().projects, projectId, scenarioId, activityId)) return;
    mutateScenario(projectId, scenarioId, "already-invalidated", (s) =>
      updateActivity(s, activityId, updates)
    );
  },

  updateActivityChecklist: (projectId, scenarioId, activityId, checklist) => {
    if (isLocked(get().projects, projectId, scenarioId)) return;
    pushUndo(projectId);
    set((state) => {
      const projects = updateScenarioInList(state.projects, projectId, scenarioId, (s) => ({
        ...s,
        activities: patchActivityInList(s.activities, activityId, { checklist }),
        // NOTE: simulationResults NOT cleared — checklist is qualitative only
      }));
      return { projects: persist(projects, projectId, "results-unaffected") };
    });
  },

  updateActivityDeliverables: (projectId, scenarioId, activityId, deliverables) => {
    if (isLocked(get().projects, projectId, scenarioId)) return;
    pushUndo(projectId);
    set((state) => {
      const projects = updateScenarioInList(state.projects, projectId, scenarioId, (s) => ({
        ...s,
        activities: patchActivityInList(s.activities, activityId, { deliverables }),
        // NOTE: simulationResults NOT cleared — deliverables are qualitative only
      }));
      return { projects: persist(projects, projectId, "results-unaffected") };
    });
  },

  updateActivityNotes: (projectId, scenarioId, activityId, notes) => {
    if (isLocked(get().projects, projectId, scenarioId)) return;
    pushUndo(projectId);
    set((state) => {
      const projects = updateScenarioInList(state.projects, projectId, scenarioId, (s) => ({
        ...s,
        activities: patchActivityInList(s.activities, activityId, { notes }),
        // NOTE: simulationResults NOT cleared — notes are qualitative only
      }));
      return { projects: persist(projects, projectId, "results-unaffected") };
    });
  },

  updateScenarioNotes: (projectId, scenarioId, notes) => {
    if (isLocked(get().projects, projectId, scenarioId)) return;
    pushUndo(projectId);
    set((state) => {
      const projects = updateScenarioInList(state.projects, projectId, scenarioId, (s) => ({
        ...s,
        notes,
        // NOTE: simulationResults NOT cleared — notes are qualitative only
      }));
      return { projects: persist(projects, projectId, "results-unaffected") };
    });
  },

  moveActivity: (projectId, scenarioId, fromIndex, toIndex) =>
    mutateScenario(projectId, scenarioId, "already-invalidated", (s) =>
      reorderActivities(s, fromIndex, toIndex)
    ),

  addBand: (projectId, scenarioId) => {
    // WI-164: "+ Section" is off at the cap; this holds for any other caller. Past the cap the
    // schema refuses every later save of the project until a Section is deleted.
    if (sectionsAtCap(get().projects, projectId, scenarioId)) return;
    mutateScenario(projectId, scenarioId, "results-unaffected", (s) => {
      const band: ActivityBand = {
        id: generateId(),
        name: "",
        insertBeforeActivityId: null,
        color: undefined,
      };
      // NOTE: simulationResults NOT cleared — bands are display only.
      return addBandSvc(s, band);
    });
  },

  deleteBand: (projectId, scenarioId, bandId) =>
    mutateScenario(projectId, scenarioId, "results-unaffected", (s) =>
      // NOTE: simulationResults NOT cleared — bands are display only.
      removeBandSvc(s, bandId)
    ),

  updateBand: (projectId, scenarioId, bandId, updates) =>
    mutateScenario(projectId, scenarioId, "results-unaffected", (s) =>
      // NOTE: simulationResults NOT cleared — bands are display only.
      updateBandSvc(s, bandId, updates)
    ),

  reorderWithBands: (projectId, scenarioId, activities, bands) =>
    mutateScenario(projectId, scenarioId, "already-invalidated", (s) => ({
      ...reorderBandsSvc(s, bands),
      activities,
      // Activity reorder changes schedule order in non-dependency mode.
      // Matches reorderActivities convention — invalidate stale results.
      simulationResults: undefined,
    })),

  setSimulationResults: (projectId, scenarioId, results) => {
    set((state) => {
      const projects = updateScenarioInList(state.projects, projectId, scenarioId, (s) => ({
        ...s,
        simulationResults: results,
      }));
      // Save to localStorage but DO NOT emit a cloud-sync save. Simulation
      // results are stripped on write (stripSimulationResultsForCloud) and
      // never round-trip through Firestore, so a cloud emit here would
      // produce a no-op delta on the server but still trigger an onSnapshot
      // echo that delivers a stripped-results project back to mergeProject
      // — the very race v0.46.4 closes. (mergeProject also defends against
      // this for echoes triggered by other mutations; suppressing the emit
      // here removes the most common trigger.)
      // v0.93.0 (W-S1): signed in, results live in memory only — the inert target writes nothing.
      let toCache = projects.find((p) => p.id === projectId);
      if (toCache) {
        const prefs = currentPreferences();
        if (!prefs.storeFullSimulationData) {
          toCache = stripSimulationSamples(toCache);
        }
        storeRepo().save(toCache);
      }
      return { projects };
    });
  },

  setProjectCalendar: (projectId, calendar) => {
    pushUndo(projectId);
    set((state) => {
      const projects = state.projects.map((p) =>
        p.id === projectId ? setGlobalCalendar(p, calendar) : p
      );
      return { projects: persist(projects, projectId, "invalidate-all-scenarios") };
    });
  },

  setConvertedWorkDays: (projectId, dates) => {
    pushUndo(projectId);
    set((state) => {
      const projects = state.projects.map((p) =>
        p.id === projectId ? { ...p, convertedWorkDays: dates } : p
      );
      return { projects: persist(projects, projectId, "invalidate-all-scenarios") };
    });
  },

  addConvertedWorkDay: (projectId, date) => {
    pushUndo(projectId);
    set((state) => {
      const projects = state.projects.map((p) => {
        if (p.id !== projectId) return p;
        const existing = p.convertedWorkDays ?? [];
        if (existing.includes(date)) return p;
        return { ...p, convertedWorkDays: [...existing, date].sort() };
      });
      return { projects: persist(projects, projectId, "invalidate-all-scenarios") };
    });
  },

  removeConvertedWorkDay: (projectId, date) => {
    pushUndo(projectId);
    set((state) => {
      const projects = updateProjectInList(state.projects, projectId, (p) => ({
        ...p,
        convertedWorkDays: filterOut(p.convertedWorkDays, date),
      }));
      return { projects: persist(projects, projectId, "invalidate-all-scenarios") };
    });
  },

  setForcedWorkDays: (projectId, dates) => {
    pushUndo(projectId);
    set((state) => {
      const projects = state.projects.map((p) =>
        p.id === projectId ? { ...p, forcedWorkDays: dates } : p
      );
      return { projects: persist(projects, projectId, "invalidate-all-scenarios") };
    });
  },

  addForcedWorkDay: (projectId, date) => {
    pushUndo(projectId);
    set((state) => {
      const projects = state.projects.map((p) => {
        if (p.id !== projectId) return p;
        const existing = p.forcedWorkDays ?? [];
        if (existing.includes(date)) return p;
        return { ...p, forcedWorkDays: [...existing, date].sort() };
      });
      return { projects: persist(projects, projectId, "invalidate-all-scenarios") };
    });
  },

  removeForcedWorkDay: (projectId, date) => {
    pushUndo(projectId);
    set((state) => {
      const projects = updateProjectInList(state.projects, projectId, (p) => ({
        ...p,
        forcedWorkDays: filterOut(p.forcedWorkDays, date),
      }));
      return { projects: persist(projects, projectId, "invalidate-all-scenarios") };
    });
  },

  /**
   * Removes a date from both convertedWorkDays and forcedWorkDays in one
   * operation. Used by the unified editor's chip-remove action, which doesn't
   * know or care which array a given chip's date lives in (and, rarely, a
   * hand-edited/imported project could have the same date in both).
   */
  removeWorkDayOverride: (projectId, date) => {
    pushUndo(projectId);
    set((state) => {
      const projects = updateProjectInList(state.projects, projectId, (p) => ({
        ...p,
        convertedWorkDays: filterOut(p.convertedWorkDays, date),
        forcedWorkDays: filterOut(p.forcedWorkDays, date),
      }));
      return { projects: persist(projects, projectId, "invalidate-all-scenarios") };
    });
  },

  /**
   * Moves a date from convertedWorkDays to forcedWorkDays in one operation
   * (one undo frame, one persist). Used only by the chip-level "Convert to
   * forced override" recovery action — the case where a date already in
   * convertedWorkDays later became a global holiday.
   */
  upgradeToForcedWorkDay: (projectId, date) => {
    pushUndo(projectId);
    set((state) => {
      const projects = state.projects.map((p) => {
        if (p.id !== projectId) return p;
        const forced = p.forcedWorkDays ?? [];
        return {
          ...p,
          convertedWorkDays: filterOut(p.convertedWorkDays, date),
          forcedWorkDays: forced.includes(date)
            ? forced
            : [...forced, date].sort(),
        };
      });
      return { projects: persist(projects, projectId, "invalidate-all-scenarios") };
    });
  },

  updateProjectField: (projectId, updates) => {
    pushUndo(projectId);
    set((state) => {
      // The Finish Target date is per scenario since WI-124: updateScenarioTargetFinishDate.
      const projects = state.projects.map((p) =>
        p.id === projectId ? updateProjectFieldsFn(p, updates) : p
      );
      return { projects: persist(projects, projectId, "results-unaffected") };
    });
  },

  updateGanttAppearance: (projectId, appearance) => {
    pushUndo(projectId);
    set((state) => {
      const projects = state.projects.map((p) =>
        p.id === projectId ? { ...p, ganttAppearance: appearance } : p
      );
      return { projects: persist(projects, projectId, "results-unaffected") };
    });
  },

  renameProject: (projectId, name) => {
    pushUndo(projectId);
    set((state) => {
      const projects = state.projects.map((p) =>
        p.id === projectId ? renameProjectFn(p, name) : p
      );
      return { projects: persist(projects, projectId, "results-unaffected") };
    });
  },

  renameScenario: (projectId, scenarioId, name) => {
    pushUndo(projectId);
    set((state) => {
      const projects = state.projects.map((p) =>
        p.id === projectId ? renameScenarioFn(p, scenarioId, name) : p
      );
      return { projects: persist(projects, projectId, "results-unaffected") };
    });
  },

  bulkUpdateActivities: (projectId, scenarioId, activityIds, updates) =>
    mutateScenario(projectId, scenarioId, "already-invalidated", (s) => ({
      ...s,
      activities: s.activities.map((a) =>
        activityIds.includes(a.id) ? { ...a, ...updates } : a
      ),
      simulationResults: undefined,
    })),

  bulkUpdateActivitiesEach: (projectId, scenarioId, updatesById) =>
    mutateScenario(projectId, scenarioId, "already-invalidated", (s) => ({
      ...s,
      activities: s.activities.map((a) => {
        const updates = updatesById.get(a.id);
        return updates ? { ...a, ...updates } : a;
      }),
      simulationResults: undefined,
    })),

  bulkDeleteActivities: (projectId, scenarioId, activityIds) =>
    mutateScenario(projectId, scenarioId, "already-invalidated", (s) => {
      const cleaned = removeActivitiesDeps(s, activityIds);
      const survivors = s.activities.filter((a) => !activityIds.includes(a.id));
      const newBands = reanchorBandsAfterRemovals(
        s.bands ?? [],
        new Set(activityIds),
        s.activities, // original list, before filter
        survivors,
      );
      return {
        ...cleaned,
        activities: survivors,
        bands: newBands,
        simulationResults: undefined,
      };
    }),

  importProjects: (params: ImportApplyParams): ImportOutcome => {
    const { importedProjects, decisions, skipConflictDetection = false } = params;

    // Collected inside set() for atomicity; consumed by post-set side effects.
    // Reset at updater entry — React StrictMode invokes the updater twice in dev,
    // so the reset is essential for the second pass to produce a clean outcome.
    let toAdd: Project[] = [];
    let toReplace: Array<{ oldId: string; replacement: Project }> = [];
    let toCopy: Project[] = [];
    const outcome: ImportOutcome = {
      added: 0,
      replaced: 0,
      copied: 0,
      skipped: 0,
      driftSkipped: [],
      errors: [],
    };

    set((state) => {
      // SD-1 CLOSED (v0.60.0). The drift/replace/copy ladder that used to be inlined
      // here — cognitive complexity 49, reachable only through the store — is now
      // planImportDecisions() in the service layer: a pure function of (current
      // projects, imported projects, decisions), unit-testable without Zustand.
      // What stays here is what genuinely needs store context: committing the
      // transition, and dropping undo/redo entries for replaced ids (G12).
      const plan = planImportDecisions({
        projects: state.projects,
        importedProjects,
        decisions,
        skipConflictDetection,
        // D92-1: signed out, an id stored here but not shown is imported as a copy, never over its key.
        storedIds: storedProjectIdsForImport(),
      });

      // Reset at updater entry — React StrictMode invokes the updater twice in dev.
      toAdd = plan.toAdd;
      toReplace = plan.toReplace;
      toCopy = plan.toCopy;
      outcome.added = 0;
      outcome.replaced = 0;
      outcome.copied = 0;
      outcome.skipped = plan.skipped;
      outcome.driftSkipped = plan.driftSkipped;
      outcome.errors = [];

      const replaceIdSet = new Set(toReplace.map((r) => r.oldId));
      const allNew = [
        ...toAdd,
        ...toReplace.map((r) => r.replacement),
        ...toCopy,
      ];

      return {
        projects: [
          ...state.projects.filter((p) => !replaceIdSet.has(p.id)),
          ...allNew,
        ],
        // Clear undo/redo entries that reference replaced ids — they snapshot stale
        // state that no longer corresponds to a live project (G12).
        undoStack: state.undoStack.filter((e) => !replaceIdSet.has(e.projectId)),
        redoStack: state.redoStack.filter((e) => !replaceIdSet.has(e.projectId)),
      };
    });

    // Clear an AI undo frame pointing at a replaced project — its stack entries
    // were just filtered out, so the next batch would take the extend branch and
    // push nothing (silently un-undoable). Scoped to the replaced ids like the
    // stack filtering above (toReplace is the outer-scope source of replaceIdSet).
    const aiFramePid = activeAiUndoFrame?.projectId;
    if (aiFramePid != null && toReplace.some((r) => r.oldId === aiFramePid)) {
      activeAiUndoFrame = null;
    }

    // Side effects (post-set).
    // Zombie session-data defense (pitfall #24): clear stale scenario-memory for ALL paths.
    // Guarded, because set() has ALREADY committed by the time these run: an unguarded
    // storage failure here escaped importProjects as an exception, leaving the caller
    // with a mutated store and no ImportOutcome at all. It belongs in outcome.errors
    // like every other storage failure. (The save loops below keep their inline
    // try/catch — SD-1's extraction replaces them with saveEach.)
    for (const { oldId, replacement } of toReplace) {
      recordStorageFailure(outcome.errors, replacement.name, () => {
        storeRepo().remove(oldId);
        removeLastScenarioId(oldId);
      });
    }
    for (const proj of toAdd) {
      recordStorageFailure(outcome.errors, proj.name, () => removeLastScenarioId(proj.id));
    }
    for (const proj of toCopy) {
      recordStorageFailure(outcome.errors, proj.name, () => removeLastScenarioId(proj.id));
    }

    // Save — success counters incremented on actual save, not on intent (pitfall #41).
    saveEach(toAdd, (p) => p, () => outcome.added++, outcome.errors);
    saveEach(toReplace, (r) => r.replacement, () => outcome.replaced++, outcome.errors);
    saveEach(toCopy, (p) => p, () => outcome.copied++, outcome.errors);

    // Cloud sync routing:
    //   add/copy → emitCreate (driver.create sets owner/members from uid).
    //   replace  → emitSave   (driver.save merge:true preserves Firestore owner/members — pitfall #7).
    // Fire-and-forget; driver.onSaveError surfaces failures via toast.
    for (const proj of toAdd) cloudSyncBus.emitCreate(proj.id);
    for (const { replacement } of toReplace) {
      cloudSyncBus.emitSave(replacement.id);
    }
    for (const proj of toCopy) cloudSyncBus.emitCreate(proj.id);
    // 1c §3.9: signed in, each project the import added (Add, Copy, the CSV import's new project) joins the order.
    appendToOrder([...toAdd, ...toCopy].map((p) => p.id));

    return outcome;
  },

  importScenarioToProject: (projectId, scenario) => {
    // Same scenario-cap invariant as duplicateScenario (ActivityImportSection
    // also guards + toasts before calling; this protects the store directly).
    const target = get().projects.find((p) => p.id === projectId);
    if (target && target.scenarios.length >= MAX_SCENARIOS_PER_PROJECT) {
      return;
    }
    pushUndo(projectId);
    set((state) => {
      const projects = state.projects.map((p) =>
        p.id === projectId ? addScenarioToProject(p, scenario) : p
      );
      return { projects: persist(projects, projectId, "results-unaffected") };
    });
  },

  archiveProject: (id: string) => {
    set((state) => {
      const projects = state.projects.map((p) =>
        p.id === id ? { ...p, archived: true } : p
      );
      return { projects: persist(projects, id, "results-unaffected") };
    });
  },

  unarchiveProject: (id: string) => {
    set((state) => {
      const projects = state.projects.map((p) =>
        p.id === id ? { ...p, archived: false } : p
      );
      return { projects: persist(projects, id, "results-unaffected") };
    });
  },

  setProjects: (projects: Project[]) => {
    activeUndoGroup = null;
    activeAiUndoFrame = null;
    // v0.93.0 (ACCT26; design 1c §3.2): the account's projects live in memory only. The browser mirror that wrote
    // each cloud project under the person's uid (`saveCloudMirror`, `replaceIndex`) is retired.
    // CI-4 (v0.79.x audit): never trust cloud-delivered simulation results. The
    // save-strip is a CLIENT invariant a collaborator writing Firestore directly
    // can violate, and a crafted percentiles map crashes render — so strip here,
    // at the cloud->store boundary, before results reach memory.
    const incoming = projects.map(dropCloudSimulationResults);
    set((state) => {
      // Preserve in-memory simulationResults for projects already in the store (v0.47.0 SC1-1).
      // Firestore delivers projects with simulationResults stripped; a spert:models-changed
      // re-fetch (invitation claim) would otherwise wipe a freshly-computed run the user is
      // actively viewing. Applies mergeWithLocalSimulationResults — the same helper used by
      // mergeProject since v0.46.4 — per project, falling back to the Firestore-delivered
      // version for projects not yet in memory.
      //
      // A session's first cloud load begins with the list empty (WI-113: it is cleared when
      // the session starts, and the pages do not load it while that load runs), so there is
      // nothing to preserve there unless an invitation re-fetch answered first. The
      // spert:models-changed re-fetch path is the one that benefits, as it can fire while
      // freshly-computed (in-session) results are live.
      const inMemoryById = new Map(state.projects.map((p) => [p.id, p]));
      const merged = incoming.map((p) => {
        const existing = inMemoryById.get(p.id);
        return existing ? mergeWithLocalSimulationResults(p, existing) : p;
      });
      return { projects: merged, loadError: false, loadErrors: [], undoStack: [], redoStack: [] };
    });
  },

  mergeProject: (project: Project) => {
    // CI-4 (v0.79.x audit): never trust cloud-delivered simulation results. The
    // save-strip is a CLIENT invariant a direct Firestore write can violate, and
    // a crafted percentiles map crashes render — so strip the incoming project
    // here rather than trusting it. Local in-memory values are then preserved by
    // the merge to avoid wiping a freshly-computed run.
    const incoming = dropCloudSimulationResults(project);
    set((state) => {
      const existing = state.projects.find((p) => p.id === incoming.id);
      const merged = existing
        ? mergeWithLocalSimulationResults(incoming, existing)
        : incoming;
      const projects = existing
        ? state.projects.map((p) => (p.id === incoming.id ? merged : p))
        : [...state.projects, merged];
      return { projects };
    });
    // v0.93.0 (1c §3.2): no browser mirror — the project lives in memory only.
  },

  // v0.45.3 — strictly analogous to deleteProject minus the
  // cloudSyncBus.emitDelete call. Called when a Firestore snapshot
  // listener fails with permission-denied (membership revoked server-side).
  // We must NOT emit a cloud delete: the user has already lost write
  // access, and the emit would surface as a noisy PERMISSION_DENIED toast.
  // v0.93.0 (1c §3.2): signed in, memory only (the inert target removes nothing). Leave's `projectOrder` removal is
  // the Leave flow's own (`leave-shared-project.ts`); a revocation or eviction writes no order (1c §3.9).
  removeProjectLocally: (id: string) => {
    storeRepo().remove(id);
    set((state) => ({
      projects: state.projects.filter((p) => p.id !== id),
    }));
  },

  clearAllData: () => {
    activeUndoGroup = null;
    activeAiUndoFrame = null;
    set({
      projects: [],
      loadError: false,
      loadErrors: [],
      undoStack: [],
      redoStack: [],
    });
  },

  // v0.93.0 (1c §3.2): signed in, there is no stored value to show (null) or remove (memory only).
  getCorruptedProjectRawData: (id: string) => {
    return storeRepo().getRawData(id);
  },

  removeCorruptedProject: (id: string) => {
    storeRepo().removeById(id);
    set((state) => ({
      loadErrors: state.loadErrors.filter((e) => e.projectId !== id),
      loadError: state.loadErrors.filter((e) => e.projectId !== id).length > 0,
    }));
  },

  setCloudLoadErrors: (errors: LoadError[]) => {
    set((state) => {
      const localOnly = state.loadErrors.filter((e) => e.source !== "cloud");
      const merged = [...localOnly, ...errors];
      return { loadErrors: merged, loadError: merged.length > 0 };
    });
  },

  upsertCloudLoadError: (error: LoadError) => {
    set((state) => ({
      loadErrors: [
        ...state.loadErrors.filter(
          (e) => !(e.projectId === error.projectId && e.source === "cloud")
        ),
        error,
      ],
      loadError: true,
    }));
  },

  addDependency: (projectId, scenarioId, fromActivityId, toActivityId, type, lagDays) =>
    mutateScenario(projectId, scenarioId, "already-invalidated", (s) =>
      addDependencyFn(s, fromActivityId, toActivityId, type, lagDays)
    ),

  removeDependency: (projectId, scenarioId, fromActivityId, toActivityId) =>
    mutateScenario(projectId, scenarioId, "already-invalidated", (s) =>
      removeDependencyFn(s, fromActivityId, toActivityId)
    ),

  updateDependencyLag: (projectId, scenarioId, fromActivityId, toActivityId, lagDays) =>
    mutateScenario(projectId, scenarioId, "already-invalidated", (s) =>
      updateDependencyLagFn(s, fromActivityId, toActivityId, lagDays)
    ),

  updateDependencyType: (projectId, scenarioId, fromActivityId, toActivityId, type) =>
    mutateScenario(projectId, scenarioId, "already-invalidated", (s) =>
      updateDependencyTypeFn(s, fromActivityId, toActivityId, type)
    ),

  addMilestone: (projectId, scenarioId, name, targetDate) =>
    mutateScenario(projectId, scenarioId, "already-invalidated", (s) =>
      addMilestoneFn(s, name, targetDate)
    ),

  removeMilestone: (projectId, scenarioId, milestoneId) =>
    mutateScenario(projectId, scenarioId, "already-invalidated", (s) =>
      removeMilestoneFn(s, milestoneId)
    ),

  updateMilestone: (projectId, scenarioId, milestoneId, updates) =>
    mutateScenario(projectId, scenarioId, "already-invalidated", (s) =>
      updateMilestoneFn(s, milestoneId, updates)
    ),

  assignActivityToMilestone: (projectId, scenarioId, activityId, milestoneId) =>
    mutateScenario(projectId, scenarioId, "already-invalidated", (s) =>
      assignActivityToMilestoneFn(s, activityId, milestoneId)
    ),

  setActivityStartsAtMilestone: (projectId, scenarioId, activityId, milestoneId) =>
    mutateScenario(projectId, scenarioId, "already-invalidated", (s) =>
      setActivityStartsAtMilestoneFn(s, activityId, milestoneId)
    ),

  toggleScenarioLock: (projectId, scenarioId) => {
    pushUndo(projectId);
    set((state) => {
      const projects = updateScenarioInList(state.projects, projectId, scenarioId, (s) => ({
        ...s,
        locked: !s.locked,
      }));
      return { projects: persist(projects, projectId, "results-unaffected") };
    });
  },

  isScenarioLocked: (projectId, scenarioId) => {
    return isLocked(get().projects, projectId, scenarioId);
  },
};});
