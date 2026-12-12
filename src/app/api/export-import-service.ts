// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { Project, UserPreferences } from "@domain/models/types";
import { SCHEMA_VERSION, DEFAULT_USER_PREFERENCES } from "@domain/models/types";
import { ProjectSchema } from "@domain/schemas/project.schema";
import { UserPreferencesSchema } from "@domain/schemas/preferences.schema";
import { applyMigrations } from "@infrastructure/persistence/migrations";
import { APP_VERSION } from "@app/constants";
import { validateDependencies } from "@core/schedule/dependency-graph";
import type { ValidationError } from "@core/schedule/dependency-graph";
import { cloneProject, nextCloneName } from "./project-service";

// -- Normalization -----------------------------------------------------------

/**
 * Normalize a project name for conflict detection. Used by both
 * detectNameConflicts and the Layer 2 guard inside the store action.
 */
export function normalizeProjectName(name: string): string {
  return name.trim().toLowerCase();
}

// -- Types -------------------------------------------------------------------

export interface SpertExportEnvelope {
  format: "spert-scheduler-export";
  appVersion: string;
  exportedAt: string;
  schemaVersion: number;
  projects: Project[];
  /** Optional user preferences. Added in v0.5.0. */
  preferences?: UserPreferences;
}

export interface ConflictInfo {
  importedProject: Project;
  existingProject: Project;
}

export type ConflictAction = "skip" | "replace" | "copy";

export interface ConflictDecision {
  importedProjectId: string;
  /** 'id' = UUID collision; 'name' = same normalized name, different UUID */
  kind: "id" | "name";
  /**
   * ID of the existing project that matched at Layer 1 detection time.
   * 'id' conflicts: === importedProjectId.
   * 'name' conflicts: ID of the project holding the conflicting name at detection time.
   * Used in Layer 2 re-validation (pitfall #77) and mergeDecisions.
   */
  originalExistingId: string;
  action: ConflictAction;
}

export interface ImportOutcome {
  /** Incremented only on successful repo.save() — not on intent. (pitfall #41) */
  added: number;
  replaced: number;
  copied: number;
  /** User explicitly chose 'skip'. */
  skipped: number;
  /** Layer 2 auto-skips (drift between preview and apply). (pitfall #85) */
  driftSkipped: Array<{ projectName: string; reason: string }>;
  /** repo.save() failures. In-memory but may not persist. */
  errors: Array<{ projectName: string; reason: string }>;
}

export interface MergeDecisionsDiff {
  /** Prior conflicts absent from fresh; projects will now be added as new. */
  vanished: number;
  /** New conflicts in fresh; fresh default applied. */
  newConflicts: number;
  /** Conflict kind changed (id ↔ name); fresh default applied. */
  kindChanged: number;
  /** originalExistingId changed; fresh default applied (pitfall #77). */
  targetChanged: number;
}

export interface MergeDecisionsResult {
  decisions: ConflictDecision[];
  diff: MergeDecisionsDiff;
}

/** Dependency problems found in one scenario of an imported project. */
export interface ScenarioDependencyIssues {
  scenarioId: string;
  scenarioName: string;
  errors: ValidationError[];
}

/** Every scenario of one imported project that carries dependency problems. */
export interface ProjectDependencyIssues {
  projectId: string;
  projectName: string;
  scenarios: ScenarioDependencyIssues[];
}

/**
 * Find broken dependency graphs in projects about to be imported.
 *
 * ⚠️ THIS REPORTS. IT DOES NOT REJECT AND IT DOES NOT REPAIR. Decided 2026-08-02: rejecting
 * the file is harsher than anything else in a flow that offers per-project conflict
 * resolution, and silently repairing changes what the user's file said — the thing they would
 * least expect from an import. The project is imported unmodified either way; the user is
 * simply told before it happens. `import-cycle-characterisation.test.ts` pins "imports with
 * both edges intact", and that pin must keep passing.
 *
 * Project JSON import is the ONE write path with no dependency guard — the CSV parser,
 * `dependency-service`, `DependencyPanel`, `DependencyEditModal` and `ai-op-handlers` all call
 * `detectCycle` already. This closes it without inventing a new check: `validateDependencies`
 * has existed in `/core` all along, reporting self-loops, missing references, duplicates and
 * cycles, and is already used by `DependencyPanel` and `ai-snapshot-service`.
 *
 * ⚠️ CYCLES AND MISSING REFERENCES ARE DIFFERENT DETECTIONS and one check would not have
 * done. `populateAdjacency` skips an edge whose endpoints do not resolve, exactly as it skips
 * a self-edge, so a dangling reference is structurally invisible to `detectCycle`.
 * `validateDependencies` covers both — but note its own precedence: it reports a cycle ONLY
 * when there are no structural errors, so a scenario with both shows the structural one first.
 * That is pre-existing core behaviour, left alone.
 *
 * ⚠️ Scenarios are checked REGARDLESS of `dependencyMode`. A cycle in a mode-off scenario is
 * inert today and breaks the moment someone turns the mode on; the file is what is being
 * reported on, not the current render.
 */
export function findDependencyIssues(projects: Project[]): ProjectDependencyIssues[] {
  const result: ProjectDependencyIssues[] = [];
  for (const project of projects) {
    const scenarios: ScenarioDependencyIssues[] = [];
    for (const scenario of project.scenarios) {
      if (scenario.dependencies.length === 0) continue;
      const errors = validateDependencies(
        scenario.activities.map((a) => a.id),
        scenario.dependencies
      );
      if (errors.length > 0) {
        scenarios.push({ scenarioId: scenario.id, scenarioName: scenario.name, errors });
      }
    }
    if (scenarios.length > 0) {
      result.push({ projectId: project.id, projectName: project.name, scenarios });
    }
  }
  return result;
}

export interface ImportValidationResult {
  success: true;
  projects: Project[];
  /** ID conflicts (existing → same id). */
  conflicts: ConflictInfo[];
  /** Name conflicts (different id, same normalized name). Added in v0.43.0. */
  nameConflicts: ConflictInfo[];
  /**
   * D92-1 (v0.93.0, ruling 12): the file's projects whose id is stored in this browser but not shown — a `hidden` id.
   * Each is imported as a copy with a fresh id, with no question and no Replace (the stored value is unidentified).
   */
  hiddenIds: string[];
  /** Preferences from the import file, if present and valid. */
  preferences?: UserPreferences;
  /**
   * Projects whose dependency graphs are broken. Reported, never acted on — the projects
   * are imported unmodified. Empty array when everything is well-formed.
   */
  dependencyIssues: ProjectDependencyIssues[];
}

export interface ImportValidationError {
  success: false;
  error: string;
  details?: string;
}

export type ImportResult = ImportValidationResult | ImportValidationError;

/**
 * Merge user decisions from a prior preview into a fresh set of decisions.
 * Called after cloud-hydration rebuilds the preview.
 *
 * SD-2 limitation: vanished prior decisions (the conflicting peer was deleted
 * or renamed away) are dropped. At apply time, the no-decision branch fires
 * and adds the project as new — overriding a prior 'skip'/'replace' intent.
 * The diff.vanished count must be surfaced in the cloud-refresh banner
 * (aria-live="assertive") so the user can review before confirming.
 */
export function mergeDecisions(
  prev: ConflictDecision[],
  fresh: ConflictDecision[]
): MergeDecisionsResult {
  const prevById = new Map(prev.map((d) => [d.importedProjectId, d]));
  const diff: MergeDecisionsDiff = {
    vanished: 0,
    newConflicts: 0,
    kindChanged: 0,
    targetChanged: 0,
  };
  for (const p of prev) {
    if (!fresh.some((f) => f.importedProjectId === p.importedProjectId)) {
      diff.vanished++;
    }
  }
  const decisions = fresh.map<ConflictDecision>((f) => {
    const p = prevById.get(f.importedProjectId);
    if (!p) {
      diff.newConflicts++;
      return f;
    }
    if (p.kind !== f.kind) {
      diff.kindChanged++;
      return f;
    }
    if (p.originalExistingId !== f.originalExistingId) {
      diff.targetChanged++;
      return f;
    }
    return { ...f, action: p.action };
  });
  return { decisions, diff };
}

// -- Export ------------------------------------------------------------------

export interface ExportOptions {
  includePreferences?: boolean;
  preferences?: UserPreferences;
  /** When false, strips simulationResults from all scenarios (default: false) */
  includeSimulationResults?: boolean;
}

/**
 * Strip simulation results from all scenarios in a project.
 */
function stripSimulationResults(project: Project): Project {
  return {
    ...project,
    scenarios: project.scenarios.map((scenario) => ({
      ...scenario,
      simulationResults: undefined,
    })),
  };
}

export function buildExportEnvelope(
  projects: Project[],
  options: ExportOptions = {}
): SpertExportEnvelope {
  // Strip simulation results unless explicitly included
  const processedProjects =
    options.includeSimulationResults === true
      ? projects
      : projects.map(stripSimulationResults);

  const envelope: SpertExportEnvelope = {
    format: "spert-scheduler-export",
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    schemaVersion: SCHEMA_VERSION,
    projects: processedProjects,
  };

  if (options.includePreferences && options.preferences) {
    envelope.preferences = options.preferences;
  }

  return envelope;
}

export function serializeExport(
  projects: Project[],
  options: ExportOptions = {}
): string {
  return JSON.stringify(buildExportEnvelope(projects, options), null, 2);
}

/**
 * The backup the dashboard's recovery card downloads for a project this app could not load.
 *
 * It wraps the project's stored data in the export file's envelope, so the backup is an export
 * file like any other: it imports once whatever broke the project is fixed — by hand in the
 * file, or by a later version of the app.
 *
 * The project goes in VERBATIM — no simulation results stripped, no defaults, no migration, no
 * validation. A recovery copy must keep what was stored, and the data is here precisely because
 * it is not a valid `Project`; the import migrates and validates each project itself, by the
 * project's own `schemaVersion`.
 *
 * Returns null when the stored text is not a JSON object (not JSON at all, or an array, a
 * number, `null`): there is nothing to wrap, and the caller downloads the text as it is.
 */
export function serializeRecoveryExport(raw: string): string | null {
  let stored: unknown;
  try {
    stored = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof stored !== "object" || stored === null || Array.isArray(stored)) return null;

  const envelope = {
    format: "spert-scheduler-export",
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    schemaVersion: SCHEMA_VERSION,
    projects: [stored],
  } satisfies Omit<SpertExportEnvelope, "projects" | "preferences"> & { projects: unknown[] };
  return JSON.stringify(envelope, null, 2);
}

// -- Import ------------------------------------------------------------------

/** Step 1: Parse raw JSON string. */
function parseJSON(
  jsonString: string
): ImportValidationError | { raw: unknown } {
  try {
    return { raw: JSON.parse(jsonString) };
  } catch {
    return { success: false, error: "Invalid JSON file." };
  }
}

/** Step 2: Validate the export envelope structure and extract raw projects + preferences. */
function validateEnvelope(
  raw: unknown
): ImportValidationError | { projects: unknown[]; rawPreferences?: unknown } {
  if (
    typeof raw !== "object" ||
    raw === null ||
    (raw as Record<string, unknown>).format !== "spert-scheduler-export"
  ) {
    return {
      success: false,
      error: "Not a SPERT Scheduler export file.",
      details:
        'File must contain a "format": "spert-scheduler-export" field.',
    };
  }

  const envelope = raw as Record<string, unknown>;
  const rawProjects = envelope.projects;
  if (!Array.isArray(rawProjects) || rawProjects.length === 0) {
    return { success: false, error: "Export file contains no projects." };
  }

  // Extract optional preferences
  const rawPreferences = envelope.preferences;

  return { projects: rawProjects, rawPreferences };
}

/**
 * One validation issue in the load path's format (`local-storage-repository.ts`), so a hand
 * fix knows which field to look at: `scenarios.0.activities.0.name: <message>`. An issue at
 * the project's root has an empty path and prints the message alone, not `": <message>"`.
 */
function describeIssue(issue: { path: PropertyKey[]; message: string }): string {
  return issue.path.length > 0 ? `${issue.path.join(".")}: ${issue.message}` : issue.message;
}

/**
 * Refuses an entry of the file's `projects` that is not an object at all — `null`, a number, a
 * string, a boolean — by its position, before anything reads it. An ARRAY entry is not refused
 * here: it reaches the schema and is refused there.
 */
function refuseNonObjectEntry(entry: unknown, index: number): ImportValidationError | null {
  if (typeof entry !== "object" || entry === null) {
    return { success: false, error: `Project #${index + 1} in this file is not a project.` };
  }
  return null;
}

/**
 * Migrates one project to the current schema version; a project already current comes back
 * unchanged. A migration that throws on a malformed older project refuses the file, with the
 * thrown message as the details.
 */
function migrateToCurrent(
  projectData: Record<string, unknown>,
  projectVersion: number,
  projectLabel: unknown
): ImportValidationError | { projectData: Record<string, unknown> } {
  if (projectVersion >= SCHEMA_VERSION) return { projectData };
  try {
    return {
      projectData: applyMigrations(projectData, projectVersion, SCHEMA_VERSION) as Record<string, unknown>,
    };
  } catch (err) {
    return {
      success: false,
      error: `Project "${projectLabel}" could not be updated to this version of SPERT Scheduler.`,
      details: err instanceof Error ? err.message : String(err),
    };
  }
}

/** Step 3: Migrate each project to the current schema version and validate with Zod. */
function migrateAndValidateProjects(
  rawProjects: unknown[]
): ImportValidationError | { projects: Project[] } {
  const validated: Project[] = [];

  for (let i = 0; i < rawProjects.length; i++) {
    const notAProject = refuseNonObjectEntry(rawProjects[i], i);
    if (notAProject) return notAProject;

    const projectData = rawProjects[i] as Record<string, unknown>;

    const projectVersion =
      typeof projectData === "object" &&
      projectData !== null &&
      "schemaVersion" in projectData
        ? projectData.schemaVersion
        : 1;

    const projectLabel = projectData.name ?? `#${i + 1}`;

    if (typeof projectVersion !== "number" || projectVersion < 1) {
      return {
        success: false,
        error: `Project "${projectLabel}" has an invalid schema version.`,
      };
    }

    if (projectVersion > SCHEMA_VERSION) {
      return {
        success: false,
        error: `Project "${projectLabel}" was created with a newer version of SPERT Scheduler. Please update the app.`,
      };
    }

    const migrated = migrateToCurrent(projectData, projectVersion, projectLabel);
    if ("success" in migrated) return migrated;

    const result = ProjectSchema.safeParse(migrated.projectData);
    if (!result.success) {
      return {
        success: false,
        error: `Project "${projectLabel}" failed validation.`,
        details: result.error.issues.map(describeIssue).join("; "),
      };
    }

    validated.push(result.data as Project);
  }

  return { projects: validated };
}

/**
 * Step 4a: Detect ID conflicts between imported and existing projects. D92-1 (v0.93.0): an id in `storedIds` but not
 * in the store is a `hidden` id — returned apart, with no existing project (the stored value may not parse).
 */
function detectIdConflicts(
  imported: Project[],
  existing: Project[],
  storedIds: ReadonlySet<string>
): { conflicts: ConflictInfo[]; hidden: string[] } {
  const existingById = new Map(existing.map((p) => [p.id, p]));
  const conflicts: ConflictInfo[] = [];
  const hidden: string[] = [];
  for (const proj of imported) {
    const match = existingById.get(proj.id);
    if (match) {
      conflicts.push({ importedProject: proj, existingProject: match });
    } else if (storedIds.has(proj.id)) {
      hidden.push(proj.id);
    }
  }
  return { conflicts, hidden };
}

/**
 * Step 4b: Detect name conflicts (different ID, same normalized name).
 * ID conflicts take precedence — an imported project already flagged via
 * detectIdConflicts is excluded from the name-conflict pass.
 *
 * First-insert-wins for duplicate existing names: if two existing projects
 * share a normalized name, only the first is recorded as a conflict target.
 *
 * Empty/whitespace-only names are excluded from name matching to avoid false
 * conflicts across untitled drafts.
 *
 * Limitation: two INCOMING projects sharing a name with each other (but not
 * with any existing project) are not flagged — both are added as-is.
 */
function detectNameConflicts(
  imported: Project[],
  existing: Project[],
  idConflicts: ConflictInfo[],
  hiddenIds: readonly string[]
): ConflictInfo[] {
  const existingByNorm = new Map<string, Project>();
  for (const p of existing) {
    const norm = normalizeProjectName(p.name);
    if (norm === "") continue;
    if (!existingByNorm.has(norm)) existingByNorm.set(norm, p);
  }
  // A hidden id is imported as a copy whatever its name (D92-1): no name question either.
  const idConflictIds = new Set([...idConflicts.map((c) => c.importedProject.id), ...hiddenIds]);
  const result: ConflictInfo[] = [];
  for (const proj of imported) {
    if (idConflictIds.has(proj.id)) continue;
    const norm = normalizeProjectName(proj.name);
    if (norm === "") continue;
    const match = existingByNorm.get(norm);
    if (match) {
      result.push({ importedProject: proj, existingProject: match });
    }
  }
  return result;
}

/**
 * Step 5: Validate preferences if present.
 * Returns undefined if not present or invalid (non-fatal).
 */
function validatePreferences(raw: unknown): UserPreferences | undefined {
  if (!raw || typeof raw !== "object") return undefined;

  // Merge with defaults to handle missing fields from older exports
  const merged = { ...DEFAULT_USER_PREFERENCES, ...(raw as Record<string, unknown>) };
  const result = UserPreferencesSchema.safeParse(merged);
  if (!result.success) return undefined;

  // Ensure all required fields are present by spreading defaults again
  return { ...DEFAULT_USER_PREFERENCES, ...result.data };
}

/** Single source of truth for the import size cap, shared with the hook. */
export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * Parse, migrate, validate, and detect conflicts for an imported JSON string. `storedIds` (D92-1): signed out, every
 * id with a key under `spert:project:local:`, listed or not; signed in, none.
 */
export function validateImport(
  jsonString: string,
  existingProjects: Project[],
  storedIds: ReadonlySet<string> = new Set()
): ImportResult {
  if (jsonString.length > MAX_FILE_SIZE_BYTES) {
    return { success: false, error: "Import file is too large (maximum 10 MB)." };
  }

  const parsed = parseJSON(jsonString);
  if ("success" in parsed) return parsed;

  const envelope = validateEnvelope(parsed.raw);
  if ("success" in envelope) return envelope;

  const migrated = migrateAndValidateProjects(envelope.projects);
  if ("success" in migrated) return migrated;

  const { conflicts, hidden } = detectIdConflicts(migrated.projects, existingProjects, storedIds);
  const nameConflicts = detectNameConflicts(
    migrated.projects,
    existingProjects,
    conflicts,
    hidden
  );

  // Validate preferences (non-fatal if invalid)
  const preferences = validatePreferences(envelope.rawPreferences);

  return {
    success: true,
    projects: migrated.projects,
    conflicts,
    nameConflicts,
    hiddenIds: hidden,
    preferences,
    dependencyIssues: findDependencyIssues(migrated.projects),
  };
}

// -- Import planning (SD-1) ---------------------------------------------------
//
// Closes SD-1. This ladder used to live inlined inside the store's `set()` updater,
// where it measured cognitive complexity 49 and could only be tested through the
// Zustand store. It is a pure function of (current projects, imported projects,
// decisions) — nothing here touches storage, the bus, or React.
//
// It decides only WHAT should happen. Committing the state transition, saving, and
// cloud-sync routing stay in the store action, which is the part that genuinely
// needs store context.

/** One planned outcome for a single imported project. */
type PlanItem =
  | { kind: "add"; project: Project }
  | { kind: "replace"; oldId: string; replacement: Project }
  | { kind: "copy"; project: Project }
  | { kind: "skip" }
  | { kind: "drift"; projectName: string; reason: string };

export interface ImportPlan {
  toAdd: Project[];
  toReplace: Array<{ oldId: string; replacement: Project }>;
  toCopy: Project[];
  /** User explicitly chose 'skip'. */
  skipped: number;
  /** Layer 2 auto-skips — drift between preview and apply. (pitfall #85) */
  driftSkipped: Array<{ projectName: string; reason: string }>;
}

interface PlanContext {
  /** CURRENT state, not preview-time state — this is the Layer 2 guard. (pitfall #39) */
  currentById: Map<string, Project>;
  /** normalized name → existing id */
  currentByNorm: Map<string, string>;
  /** Every name in use, EXTENDED as copies are minted. (v0.59.13) */
  takenNames: string[];
  skipConflictDetection: boolean;
  /** D92-1: every id stored in this browser, listed or not (signed in: none). */
  storedIds: ReadonlySet<string>;
}

function buildPlanContext(
  projects: Project[],
  skipConflictDetection: boolean,
  storedIds: ReadonlySet<string>
): PlanContext {
  const currentById = new Map(projects.map((p) => [p.id, p]));
  const currentByNorm = new Map<string, string>();
  for (const p of projects) {
    const norm = normalizeProjectName(p.name);
    if (norm !== "" && !currentByNorm.has(norm)) currentByNorm.set(norm, p.id);
  }
  return {
    currentById,
    currentByNorm,
    takenNames: projects.map((p) => p.name),
    skipConflictDetection,
    storedIds,
  };
}

/**
 * D92-1 (ruling 12): an id stored in this browser but not in the store is never written over — the project is planned
 * as a copy with a fresh id, never `add` (whose save would replace the stored key) and never `drift`.
 */
function addUnlessHidden(proj: Project, ctx: PlanContext): PlanItem {
  if (ctx.storedIds.has(proj.id) && !ctx.currentById.has(proj.id)) return planCopy(proj, ctx);
  return { kind: "add", project: proj };
}

/** A replacement keeps the EXISTING project's identity. (pitfalls #7, #65) */
function withExistingIdentity(proj: Project, existing: Project): Project {
  return {
    ...proj,
    id: existing.id,
    owner: existing.owner,
    createdAt: existing.createdAt,
    archived: existing.archived ?? false,
  };
}

/** No conflict at preview time — so re-check for one that appeared since. */
function planNoDecision(proj: Project, ctx: PlanContext): PlanItem {
  if (ctx.skipConflictDetection) return { kind: "add", project: proj };
  if (ctx.currentById.has(proj.id)) {
    return { kind: "drift", projectName: proj.name, reason: "ID conflict appeared after preview opened." };
  }
  if (ctx.storedIds.has(proj.id)) return planCopy(proj, ctx);
  if (ctx.currentByNorm.get(normalizeProjectName(proj.name))) {
    return { kind: "drift", projectName: proj.name, reason: "Name conflict appeared after preview opened." };
  }
  return { kind: "add", project: proj };
}

/** Replace-by-id. If the target vanished, guard against a NEW name collision. (pitfall #85) */
function planReplaceById(proj: Project, ctx: PlanContext): PlanItem {
  const existing = ctx.currentById.get(proj.id);
  if (existing) {
    return { kind: "replace", oldId: existing.id, replacement: withExistingIdentity(proj, existing) };
  }
  const nameMatchId = ctx.currentByNorm.get(normalizeProjectName(proj.name));
  if (nameMatchId && !ctx.skipConflictDetection) {
    return {
      kind: "drift",
      projectName: proj.name,
      reason: "ID target deleted and name collision appeared — skipped to avoid clobber.",
    };
  }
  return addUnlessHidden(proj, ctx);
}

/**
 * Replace-by-name. The name must still resolve to the SAME project the decision
 * recorded (pitfall #77) — if it now resolves elsewhere, replacing would clobber a
 * project the user never chose. Symmetric guard against a new id collision (#85).
 */
function planReplaceByName(proj: Project, decision: ConflictDecision, ctx: PlanContext): PlanItem {
  const nameMatchId = ctx.currentByNorm.get(normalizeProjectName(proj.name));
  if (nameMatchId && nameMatchId === decision.originalExistingId) {
    const existing = ctx.currentById.get(nameMatchId)!;
    return { kind: "replace", oldId: existing.id, replacement: withExistingIdentity(proj, existing) };
  }
  if (ctx.currentById.has(proj.id) && !ctx.skipConflictDetection) {
    return {
      kind: "drift",
      projectName: proj.name,
      reason: "Name target gone and ID collision appeared — skipped to avoid duplicate.",
    };
  }
  return addUnlessHidden(proj, ctx);
}

/** cloneProject regenerates every nested id and drops simulation results. (pitfall #83) */
function planCopy(proj: Project, ctx: PlanContext): PlanItem {
  const copyName = nextCloneName(proj.name, ctx.takenNames);
  const copy = cloneProject(proj, copyName);
  copy.owner = proj.owner; // the copy carries the importer-stamped owner
  ctx.takenNames.push(copyName);
  return { kind: "copy", project: copy };
}

function planOne(proj: Project, decision: ConflictDecision | undefined, ctx: PlanContext): PlanItem {
  if (!decision) return planNoDecision(proj, ctx);
  if (decision.action === "skip") return { kind: "skip" };
  if (decision.action === "copy") return planCopy(proj, ctx);
  if (decision.kind === "id") return planReplaceById(proj, ctx);
  return planReplaceByName(proj, decision, ctx);
}

function collect(plan: ImportPlan, item: PlanItem): void {
  if (item.kind === "add") plan.toAdd.push(item.project);
  else if (item.kind === "replace") plan.toReplace.push({ oldId: item.oldId, replacement: item.replacement });
  else if (item.kind === "copy") plan.toCopy.push(item.project);
  else if (item.kind === "skip") plan.skipped++;
  else plan.driftSkipped.push({ projectName: item.projectName, reason: item.reason });
}

/**
 * Decide what an import should do, against the CURRENT project list.
 *
 * Pure: no storage, no bus, no React. `projects` must be the live list at apply
 * time, not the list the preview was built from — that difference is the entire
 * point of the Layer 2 drift guards.
 */
export function planImportDecisions(args: {
  projects: Project[];
  importedProjects: Project[];
  decisions: ConflictDecision[];
  skipConflictDetection: boolean;
  /** D92-1: every id stored in this browser, listed or not (signed in: none). */
  storedIds?: ReadonlySet<string>;
}): ImportPlan {
  const { projects, importedProjects, decisions, skipConflictDetection } = args;
  const decisionsById = new Map(decisions.map((d) => [d.importedProjectId, d]));
  const ctx = buildPlanContext(projects, skipConflictDetection, args.storedIds ?? new Set());
  const plan: ImportPlan = { toAdd: [], toReplace: [], toCopy: [], skipped: 0, driftSkipped: [] };

  for (const proj of importedProjects) {
    collect(plan, planOne(proj, decisionsById.get(proj.id), ctx));
  }
  return plan;
}
