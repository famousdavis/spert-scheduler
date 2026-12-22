// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { useProjectActions } from "@ui/hooks/use-project-actions";
import { useSimulation } from "@ui/hooks/use-simulation";
import { useCompareRuns } from "@ui/hooks/use-compare-runs";
import {
  useSchedule,
  computeScenarioSchedule,
  scenarioScheduleInputs,
  type ScheduleError,
  type ScenarioScheduleInputs,
  type ScenarioScheduleResult,
} from "@ui/hooks/use-schedule";
import { getScheduleErrorBanner } from "@ui/helpers/schedule-error-banner";
import { ScheduleErrorBanner } from "@ui/components/ScheduleErrorBanner";
import { runBlockedMessage } from "@ui/helpers/run-blocked-message";
import { undoRedoForKey } from "@ui/helpers/undo-keys";
import { useEstimateValidity } from "@ui/hooks/use-estimate-validity";
import { useHeldWhilePointerDown } from "@ui/hooks/use-held-while-pointer-down";
import { useScheduleBuffer } from "@ui/hooks/use-schedule-buffer";
import { useToday } from "@ui/hooks/use-today";
import { useMilestoneBuffers } from "@ui/hooks/use-milestone-buffers";
import { usePreferencesStore } from "@ui/hooks/use-preferences-store";
import { useAutoRunSimulation } from "@ui/hooks/use-auto-run-simulation";
import { getLastScenarioId, setLastScenarioId } from "@infrastructure/persistence/scenario-memory";
import type { Activity, Project, Scenario, ScenarioSettings, DeterministicSchedule, ScheduledActivity } from "@domain/models/types";
import { BASELINE_SCENARIO_NAME, DEFAULT_GANTT_APPEARANCE, MAX_SCENARIOS_PER_PROJECT } from "@domain/models/types";
import { formatDateISO, parseDateISO, countWorkingDays, durationToFinishDateISO } from "@core/calendar/calendar";
import { useDateFormat } from "@ui/hooks/use-date-format";
import { nameOrUnnamed } from "@domain/helpers/display-name";
import { useWorkCalendar } from "@ui/hooks/use-work-calendar";
import { computeTargetRAGColor } from "@core/schedule/target-rag";
import { computeDependencyDurations } from "@core/schedule/deterministic";
import { buildDependencyGraph, computeCriticalPathActivities } from "@core/schedule/dependency-graph";
import { hasAnyRecord, zeroFloatIds } from "@core/schedule/recorded-progress";
import { useDataDateView } from "@ui/hooks/use-data-date-view";
import { buildSimulationParams, type SimulationParams } from "@ui/helpers/build-simulation-params";
import { currentSimulationGeneration } from "@infrastructure/simulation/simulation-cancellation";
import { toast } from "@ui/hooks/use-notification-store";
import { ScenarioTabs } from "@ui/components/ScenarioTabs";
import { confirmDialog } from "@ui/hooks/use-confirm-store";
import { DependencyPanel } from "@ui/components/DependencyPanel";
import { MilestonePanel } from "@ui/components/MilestonePanel";
import { GanttSection } from "@ui/components/GanttSection";
import { UnifiedActivityGrid } from "@ui/components/UnifiedActivityGrid";
import { ScenarioSummaryCard } from "@ui/components/ScenarioSummaryCard";
import { SimulationPanel } from "@ui/components/SimulationPanel";
import { NewScenarioDialog } from "@ui/components/NewScenarioDialog";
import { CloneScenarioDialog } from "@ui/components/CloneScenarioDialog";
import { InlineEdit } from "@ui/components/InlineEdit";
import { HeadingRow } from "@ui/components/HeadingRow";

import { ValidationSummary } from "@ui/components/ValidationSummary";
import { ActivityGridBar } from "@ui/components/ActivityGridBar";
import { useSectionCollapse } from "@ui/hooks/use-section-collapse";
import { ScenarioComparisonTable } from "@ui/components/ScenarioComparison";
import type { CompareRunGate } from "@ui/helpers/comparison-model";
import { useScenarioComparison } from "@ui/hooks/use-scenario-comparison";
import { PrintableReport } from "@ui/components/PrintableReport";
import { SensitivityPanel } from "@ui/components/SensitivityPanel";
import { SharingSection } from "@ui/components/SharingSection";
import { ActivityEditModal } from "@ui/components/ActivityEditModal";
import { DependencyEditModal } from "@ui/components/DependencyEditModal";
import { WarningsPanel } from "@ui/components/WarningsPanel";
import { ProgressNotesPanel } from "@ui/components/ProgressNotesPanel";
import { isFirebaseAvailable } from "@infrastructure/firebase/firebase";
import { useAiConnectivity } from "@ui/hooks/use-ai-connectivity";
import { ConnectAiConsentModal } from "@ui/components/ConnectAI/ConnectAiConsentModal";
import { ConnectAiPanel } from "@ui/components/ConnectAI/ConnectAiPanel";
import type { AiFeedItem } from "@ui/components/ConnectAI/AiActivityFeed";
import { AI_CONSENT_KEY, AI_SESSION_ID_KEY, AI_CONSENT_VERSION } from "@app/ai-connectivity-constants";
import type { AiOpResult } from "@app/api/ai-batch-service";
import { isCloudCreateBlocked } from "@ui/hooks/use-cloud-create-blocked";
import { useAuth } from "@ui/providers/AuthProvider";
import { useStorage } from "@ui/providers/StorageProvider";
import { CLOUD_LOADING_LINE, PROJECT_SIGNED_OUT_LINE } from "@ui/helpers/cloud-load-words";
import { AccountUnreachableBody } from "@ui/account/AccountSurfaces";

/**
 * ⚠️ ONE empty array for "no schedule", shared across renders. `milestoneBuffers` is held while a
 * pointer is down, and a held value must be reference-stable — but `schedule?.activities ?? []`
 * made a NEW array on every render whenever the schedule was null, so the milestone memo made a
 * new Map every render and the hold re-set it forever: "Too many re-renders", the whole page
 * gone, after an out-of-order commit in a project with milestones (measured, v0.70.4).
 */
const NO_SCHEDULED_ACTIVITIES: ScheduledActivity[] = [];

/**
 * ⚠️ ONE empty scenario list, for the same reason (WI-58): the Compare table's input is held while a
 * pointer is down, and `project?.scenarios ?? []` made a new array every render while the project was
 * missing — measured: holding it turned "This project is no longer available." into "Too many
 * re-renders", and signing out while a project was open crashed the same way.
 */
const NO_SCENARIOS: Scenario[] = [];

/** The region the activity grid's bar shows and hides (v0.71.0). */
const ACTIVITY_GRID_BODY_ID = "activity-grid-body";

/**
 * Does the Gantt show the Finish Target in this scenario? The project's one choice, AND a date in
 * this scenario (WI-124). In a scenario with no date the toolbar's checkbox is disabled, and it
 * shows unchecked there rather than the project's choice; the line needs the date either way.
 */
function showsTargetHere(project: Project, scenario: Scenario): boolean {
  return (project.showTargetOnGantt ?? false) && !!scenario.targetFinishDate;
}

/**
 * WI-113: what the page says when its project is not in the list, in this order (owner rulings, 2026-10-16 and
 * 2026-10-17). While a cloud load is pending — the Dashboard's own condition for its loading line — the Dashboard's
 * loading line, in place of both lines. After a failed cloud load of the session, with none pending — the Dashboard's
 * own condition for its failure line — that the load failed, in place of both. While no one is signed in, that it is
 * no longer available, with advice that holds for any project. Otherwise, as before, that it may have been deleted or
 * is no longer shared.
 */
function UnavailableLines() {
  const { user } = useAuth();
  const { mode, storageReady } = useStorage();
  const cloudDataLoaded = useProjectStore((s) => s.cloudDataLoaded);
  const cloudLoadFailed = useProjectStore((s) => s.cloudLoadFailed);
  // v0.93.0 (1d §3.6, contract §9.4): signed in, the account `unreachable` shows the framed error (#14) with "Try
  // again"; while it is pending, the loading line (#8).
  const accountUnreachable = mode === "cloud" && cloudLoadFailed;
  if (accountUnreachable) return <AccountUnreachableBody />;
  const cloudLoadPending = !storageReady || (mode === "cloud" && !cloudDataLoaded);
  if (cloudLoadPending) {
    return (
      <p role="status" className="text-lg font-medium text-gray-900 dark:text-gray-100">
        {CLOUD_LOADING_LINE}
      </p>
    );
  }
  return (
    <>
      <p className="text-lg font-medium text-gray-900 dark:text-gray-100">
        This project is no longer available.
      </p>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
        {user ? "It may have been deleted or is no longer shared with you." : PROJECT_SIGNED_OUT_LINE}
      </p>
    </>
  );
}

/**
 * The page while its project is not here: loading, failed, or no longer available. The frame's heading row stays
 * (contract §7, "Loading": only the body shows the state), with a neutral "Project", because the project's name is not
 * known; the lines below it are unchanged.
 */
function UnavailableProject({ onBack }: { onBack: () => void }) {
  return (
    <div className="space-y-6">
      <HeadingRow>Project</HeadingRow>
      <div className="text-center py-12">
        <UnavailableLines />
        <button
          onClick={onBack}
          className="mt-4 text-blue-600 hover:underline text-sm"
        >
          Back to projects
        </button>
      </div>
    </div>
  );
}

/**
 * Banner copy for a schedule-computation error. isCalendarError (set via the
 * shared, two-shape work-calendar.ts predicate) picks the calendar-specific
 * heading/advice; every other error gets the generic estimate-oriented copy.
 * Module-level early-null-return helper so the branch stays out of ProjectPage's
 * render body (keeps the component's cognitive complexity down).
 */
export function ProjectPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    projects,
    loadProjects,
    addScenario,
    deleteScenario,
    duplicateScenario,
    addActivity,
    insertActivityAfterActivity,
    insertActivityAfterBand,
    deleteActivity,
    updateActivityField,
    addBand,
    deleteBand,
    updateBand,
    reorderWithBands,
    setSimulationResults,
    updateScenarioStartDate,
    updateScenarioSettings,
    renameProject,
    renameScenario,
    bulkUpdateActivities,
    bulkDeleteActivities,
    undo,
    redo,
    canUndo,
    canRedo,
    toggleScenarioLock,
    addDependency,
    removeDependency,
    updateDependencyLag,
    updateDependencyType,
    addMilestone,
    removeMilestone,
    updateMilestone,
    assignActivityToMilestone,
    setActivityStartsAtMilestone,
    updateProjectField,
    updateGanttAppearance,
    updateScenarioNotes,
    reorderScenarios,
    beginUndoGroup,
    endUndoGroup,
  } = useProjectActions();
  // The Finish Target date is per scenario (WI-124). Selected directly, as the AI actions below are.
  const updateScenarioTargetFinishDate = useProjectStore((s) => s.updateScenarioTargetFinishDate);
  // A bulk Apply as one write, one undo step (WI-137). Selected directly, like the one above, so the
  // pinned action bundle is unchanged.
  const bulkUpdateActivitiesEach = useProjectStore((s) => s.bulkUpdateActivitiesEach);

  const simulation = useSimulation();

  // The user's explicit tab choice, carrying the project it belongs to. Null means
  // "no choice yet — derive one". Scoping the choice to its project is what lets the
  // derivation below be a pure render-time computation: a selection left over from a
  // previously-viewed project simply fails to match and falls through, so nothing has
  // to be reset in an effect (or during render) when the route's :id changes.
  const [selection, setSelection] = useState<{ projectId: string; scenarioId: string } | null>(null);
  // Persist active scenario to localStorage whenever it changes
  const setActiveScenarioId = useCallback(
    (scenarioId: string | null) => {
      setSelection(id && scenarioId ? { projectId: id, scenarioId } : null);
      if (id && scenarioId) setLastScenarioId(id, scenarioId);
    },
    [id],
  );
  const [newScenarioOpen, setNewScenarioOpen] = useState(false);
  const [cloneDialogOpen, setCloneDialogOpen] = useState(false);
  const [cloneSourceId, setCloneSourceId] = useState<string | null>(null);
  const [sequentialScheduleError, setSequentialScheduleError] = useState<ScheduleError | null>(null);
  const [editingActivityId, setEditingActivityId] = useState<string | null>(null);
  const [editingDependency, setEditingDependency] = useState<{ fromActivityId: string; toActivityId: string } | null>(null);
  const [addingDependencyFromId, setAddingDependencyFromId] = useState<string | null>(null);

  useEffect(() => {
    // WI-113: not while a cloud session's first load runs (owner ruling, 2026-10-16).
    if (projects.length === 0 && !isCloudCreateBlocked()) {
      loadProjects();
    }
  }, [projects.length, loadProjects]);

  const project = projects.find((p) => p.id === id);
  const showActivityNumbers = project?.showActivityIds ?? false;

  // Backfill legacy projects that have no scenarios
  useEffect(() => {
    if (project && project.scenarios.length === 0) {
      addScenario(project.id, BASELINE_SCENARIO_NAME, formatDateISO(new Date()));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally fires only on project existence/count change, not full object
  }, [project?.id, project?.scenarios.length, addScenario]);

  // Derived, not stored. This used to be an effect that wrote the resolved id into
  // state, which meant every first render of a project painted with no active scenario
  // and then immediately re-rendered — the cascade react-hooks/set-state-in-effect
  // warns about. Deriving it removes the intermediate render as well as the warning.
  //
  // Precedence: the user's explicit choice for THIS project, if it still exists →
  // the last-active scenario remembered in localStorage, if it still exists → the
  // first scenario. Checking existence at each step also means a deleted scenario
  // heals on the next render instead of leaving a dangling id.
  const activeScenarioId = useMemo<string | null>(() => {
    if (!project || project.scenarios.length === 0) return null;
    const has = (sid: string) => project.scenarios.some((s) => s.id === sid);
    if (selection && selection.projectId === project.id && has(selection.scenarioId)) {
      return selection.scenarioId;
    }
    const stored = getLastScenarioId(project.id);
    return stored && has(stored) ? stored : project.scenarios[0]!.id;
  }, [project, selection]);

  const scenario = project?.scenarios.find((s) => s.id === activeScenarioId);

  // v0.69.0 (WI-49): estimate validity is DERIVED from the saved activities, plus what the rows
  // report that saved data cannot see. It replaces a `useState(true)` that only the grid could
  // move, so a project loaded with a bad row showed every signal as valid at mount. Run sites
  // read `runnable`; the summary, the banner and the red cells read the flagged sets.
  const validity = useEstimateValidity(scenario);
  // v0.71.0 — the grid's collapse, remembered per project in this browser. Starts expanded.
  const gridCollapse = useSectionCollapse(id, "grid");

  // Set document.title so "Save as PDF" defaults to a descriptive filename
  const projectName = project?.name;
  useEffect(() => {
    if (!projectName) return;
    const today = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    document.title = `SPERT Scheduler for ${projectName} - ${today}`;
    return () => {
      document.title = "SPERT Scheduler";
    };
  }, [projectName]);

  // Activity numbering map — session-only, built when toggle is on
  const activityNumberMap = useMemo(() => {
    if (!showActivityNumbers || !scenario) return null;
    const map = new Map<string, number>();
    scenario.activities.forEach((a, i) => map.set(a.id, i + 1));
    return map;
  }, [showActivityNumbers, scenario]);

  const formatActivityName = useCallback(
    (a: Activity) => {
      const num = activityNumberMap?.get(a.id);
      const label = nameOrUnnamed(a.name);
      return num ? `#${num} ${label}` : label;
    },
    [activityNumberMap]
  );

  // Assembled work calendar: work week + holidays + converted work days
  const workCalendar = useWorkCalendar(id ?? "");

  // ── AI Connectivity ──────────────────────────────────────────────────────
  // Mounted here (not a wrapping layout) because activeScenarioId and the
  // assembled workCalendar are both local to this component.
  const applyAiBatch = useProjectStore((s) => s.applyAiBatch);
  const clearAiUndoFrame = useProjectStore((s) => s.clearAiUndoFrame);
  const [aiFeed, setAiFeed] = useState<AiFeedItem[]>([]);
  const [showAiConsent, setShowAiConsent] = useState(false);
  const [showAiPanel, setShowAiPanel] = useState(false);
  // Page-lifetime-unique feed keys: op seqs restart per session, so keying feed
  // rows by seq collides after a disconnect/reconnect (duplicate React keys).
  const aiFeedIdRef = useRef(0);
  const handleAiResults = useCallback((results: AiOpResult[]) => {
    setAiFeed((prev) =>
      [...results.map((result) => ({ feedId: ++aiFeedIdRef.current, result })), ...prev].slice(0, 100)
    );
  }, []);
  // v0.91.0: names the earlier session's project in the Connect AI panel's one line.
  const aiProjectName = useCallback(
    (projectId: string) => projects.find((p) => p.id === projectId)?.name,
    [projects]
  );
  const { sessionState, startSession, stopSession, changePermissions, clearNotice } = useAiConnectivity({
    project: project ?? null,
    activeScenarioId,
    workCalendar,
    applyAiBatch,
    clearAiUndoFrame,
    onResults: handleAiResults,
    projectName: aiProjectName,
  });
  const handleConnectAiClick = useCallback(() => {
    if (sessionState.sessionActive) {
      setShowAiPanel(true);
      return;
    }
    const stored = (() => {
      try {
        return JSON.parse(localStorage.getItem(AI_CONSENT_KEY) ?? "null") as
          | { version?: number; read?: boolean }
          | null;
      } catch {
        return null;
      }
    })();
    const storedSessionId = localStorage.getItem(AI_SESSION_ID_KEY);
    if (stored?.version === AI_CONSENT_VERSION && storedSessionId) {
      startSession(stored.read ?? false)
        .then((ok) => { if (ok) setShowAiPanel(true); })
        .catch(console.error);
    } else {
      setShowAiConsent(true);
    }
  }, [sessionState.sessionActive, startSession]);
  const handleAiConsentConnect = useCallback(async (consentRead: boolean) => {
    const ok = await startSession(consentRead);
    if (ok) {
      setShowAiConsent(false);
      setShowAiPanel(true);
    }
    return ok;
  }, [startSession]);
  // The feed is session-scoped: an explicit disconnect ends this tab's session (a later connect starts a new one, or
  // carries on with one another tab started for this project), so drop the old session's rows.
  const handleAiDisconnect = useCallback(async () => {
    await stopSession();
    setAiFeed([]);
  }, [stopSession]);

  const depMode = scenario?.settings.dependencyMode;
  const activities = scenario?.activities;
  const dependencies = scenario?.dependencies;
  const startDate = scenario?.startDate;
  const probTarget = scenario?.settings.probabilityTarget;
  const milestones = scenario?.milestones;

  // WI-137 release 2: everything but the activities that this page's schedule is computed from,
  // gathered ONCE. Both modes below read it, and so does `planSchedule`, so the plan a row keeps
  // when it leaves Planned is this page's own computation, on this page's own inputs.
  // WI-154: today, local — the data date in a scenario that holds a record.
  const today = useToday();
  // WI-150 release C: by THE scenario → inputs mapping (`scenarioScheduleInputs`), the one the AI's
  // progress write and Settings' schedule export use, so no caller gathers a second set.
  const scheduleInputs = useMemo<Omit<ScenarioScheduleInputs, "activities">>(() => scenarioScheduleInputs({
    startDate: startDate ?? "2025-01-06",
    settings: { probabilityTarget: probTarget ?? 0.5, dependencyMode: depMode ?? false },
    dependencies: dependencies ?? [],
    milestones: milestones ?? [],
  }, workCalendar, today), [depMode, dependencies, milestones, startDate, probTarget, workCalendar, today]);

  // Deterministic schedule — uses sequential or dependency-aware engine
  const sequentialSchedule = useSchedule(
    depMode ? [] : (activities ?? []),
    scheduleInputs.startDate,
    scheduleInputs.probabilityTarget,
    scheduleInputs.calendar,
    setSequentialScheduleError,
    today,
  );

  // Compute the dependency schedule purely — no state-setting during render.
  // null = no error (including "not yet computed"/n/a); every thrown error has an
  // owner now, so this is a simple ScheduleError | null contract — no third,
  // "undefined" state. isCalendarError (via the shared work-calendar.ts predicate)
  // distinguishes a genuine calendar problem from every other schedule error, so
  // the banner (below) can show the right advice for each. The computation itself is
  // `computeScenarioSchedule` (use-schedule.ts), the one the sequential hook uses too.
  const dependencyScheduleResult = useMemo<ScenarioScheduleResult>(() => {
    if (!scheduleInputs.network || !activities) return { schedule: null, scheduleError: null };
    return computeScenarioSchedule({ ...scheduleInputs, activities });
  }, [scheduleInputs, activities]);

  /**
   * WI-137 release 2 (owner, R630 ruling 5a) — the PLAN schedule: this page's schedule, by the
   * same function from the same inputs, with only the given rows replaced — each still Planned,
   * with the edits made in the same step applied. A row leaving Planned keeps its start and finish
   * in it. `null` when it cannot be calculated (a cycle, a calendar error, a row whose distribution
   * cannot be built), and then no Planned date is kept.
   *
   * WI-154 (owner, R639, C′): computed with today's floor OFF — the plan before work that has not
   * started was moved to today — so a late start keeps the date it was late against, and Complete
   * judges "already due" by the same plan. The same inputs, `today` left out: no second copy.
   */
  const planSchedule = useCallback((changed: Activity[]): DeterministicSchedule | null => {
    if (!activities) return null;
    const byId = new Map(changed.map((a) => [a.id, a]));
    return computeScenarioSchedule({ ...scheduleInputs, today: undefined, activities: activities.map((a) => byId.get(a.id) ?? a) }).schedule;
  }, [scheduleInputs, activities]);

  const dependencySchedule = dependencyScheduleResult.schedule;

  // Unified schedule error for display. In dependency mode the schedule memo above
  // derives it (no state write); otherwise the sequential useSchedule drives
  // `sequentialScheduleError`. The two paths are mutually exclusive on depMode.
  const scheduleError = depMode ? dependencyScheduleResult.scheduleError : sequentialScheduleError;
  // ⚠️ v0.69.0 — the generic branch is gated on the FLAGGED THROWER: the first flagged activity
  // whose own distribution cannot be built. v0.69.0 needed that because a half-typed row was saved
  // and held back; since v0.70.0 nothing is saved while a row's estimate cells are still being
  // typed in, and nothing saved is held back, so it names the same activity as the engine's first
  // throw. ⚠️ v0.71.3 (WI-15) widened it from that activity's build MESSAGE to the activity
  // itself, so the banner can name the row in the validation summary's own words and link to it.
  // See the helper and `useEstimateValidity`.
  //
  // Both banner inputs are HELD while a pointer is down, with the summary's rows below: the
  // banner and the summary sit above the grid, and inserting, growing or removing either between
  // `pointerdown` and `click` moves the grid under the click (v0.69.0). Nothing that gates Run is
  // held.
  const paintedScheduleError = useHeldWhilePointerDown(scheduleError);
  const paintedFlaggedThrower = useHeldWhilePointerDown(validity.flaggedThrower);
  const paintedFlaggedRows = useHeldWhilePointerDown(validity.flaggedRows);
  // The number map is NOT held: it moves only with the activity list or the numbering toggle,
  // neither of which a press can change, and holding it would be a second thing to keep in step.
  const scheduleErrorBanner = getScheduleErrorBanner(
    paintedScheduleError,
    paintedFlaggedThrower,
    activityNumberMap
  );

  // Critical path activity IDs (only in dependency mode)
  const criticalPathIds = useMemo(() => {
    if (!depMode || !activities || activities.length === 0 || !dependencies || probTarget == null) return null;
    // WI-137: with a recorded start the highlight is the schedule's own zero-float rows — on screen
    // and in print — since the plan's durations alone would mark the chain the record moved off.
    // With none, as before.
    if (dependencySchedule && hasAnyRecord(activities)) return zeroFloatIds(dependencySchedule);
    try {
      const graph = buildDependencyGraph(
        activities.map((a) => a.id),
        dependencies
      );
      const durationMap = computeDependencyDurations(activities, probTarget);
      return computeCriticalPathActivities(graph, durationMap).criticalActivityIds;
    } catch {
      // Deliberately left as a bare, silent catch — not generalized like the memos
      // above (see ProjectPage.tsx's dependencyScheduleResult memo, and
      // use-schedule.ts). computeDependencyDurations (called here) and
      // computeDependencySchedule (called by dependencyScheduleResult, same
      // activities/dependencies) both route every activity through the same
      // createDistributionForActivity call — whatever throws here also throws
      // there, so the schedule-error banner is already showing the same
      // underlying message whenever this silently drops, for any well-formed
      // scenario (one with a non-empty startDate — the one guard this memo and
      // dependencyScheduleResult's don't share, practically unreachable
      // otherwise). The cost of a swallowed failure here is critical-path
      // highlighting on the Gantt not appearing — cosmetic, not the "app looks
      // broken" failure mode this release exists to fix. This is a deliberate
      // scope decision (see the v0.53.0 implementation plan, §2/§3/§5/§9), not
      // an oversight.
      return null;
    }
  }, [depMode, activities, dependencies, probTarget, dependencySchedule]);

  const schedule = scenario?.settings.dependencyMode ? dependencySchedule : sequentialSchedule;
  // WI-154 (owner, R639): the grid's rows with each Planned row's plan before today's floor (C′),
  // and results from an earlier data date shown as not run, with one sentence (decision 3).
  const dataDateView = useDataDateView({ scenario, today, workCalendar, schedule, planSchedule });
  const { simulationResults } = dataDateView;
  // The warnings panel also sits above the grid and reads `schedule`, which is null whenever
  // the engine throws — so a commit can remove it under a click, as it can the banner. Held for
  // that panel (v0.69.0), and for the Gantt (v0.70.4, below).
  const paintedSchedule = useHeldWhilePointerDown(schedule);

  // Schedule buffer = MC percentile at project target - deterministic span
  const buffer = useScheduleBuffer(
    schedule?.spanDays ?? null,
    simulationResults,
    scenario?.settings.probabilityTarget ?? 0.5,
    scenario?.settings.projectProbabilityTarget ?? 0.95
  );

  // Activity IDs with soft constraint warnings (for grid badge highlighting)
  const constraintWarningIds = useMemo(() => {
    const conflicts = schedule?.constraintConflicts;
    if (!conflicts || conflicts.length === 0) return undefined;
    const ids = new Set<string>();
    for (const c of conflicts) {
      if (c.constraintMode === "soft" && c.severity === "warning") {
        ids.add(c.activityId);
      }
    }
    return ids.size > 0 ? ids : undefined;
  }, [schedule?.constraintConflicts]);

  // Milestone buffers
  const milestoneBuffers = useMilestoneBuffers(
    scenario?.milestones ?? [],
    schedule?.activities ?? NO_SCHEDULED_ACTIVITIES,
    scenario?.activities ?? [],
    simulationResults,
    scenario?.startDate ?? "2025-01-06",
    scenario?.settings.projectProbabilityTarget ?? 0.95,
    scenario?.settings.dependencyMode ?? false,
    workCalendar,
    // Live, not held: it changes only a hover title and screen-reader text, which move nothing.
    !validity.runnable
  );

  // ⚠️ THE GANTT IS PAINTED FROM HELD COPIES while a pointer is down (v0.70.4), and so is the
  // Milestones panel above it. A press on a bar commits a half-typed estimate on its blur,
  // BEFORE the click: the schedule can go null, unmounting the Gantt under the pointer, or re-lay
  // every bar; after a run the results clear too, so `buffer` goes null and the timeline
  // shortens, and the panel loses its Buffer/Slack lines. Measured on the sample, the release
  // then landed on other text or on the svg, and nothing opened.
  // ⚠️ THE ACTIVITIES ARE HELD WITH THE SCHEDULE — NEVER ONE WITHOUT THE OTHER. GanttChart's
  // uncertainty memo runs every activity through the distribution factory, trusting that the
  // Gantt renders only when the schedule computed, i.e. when those same activities passed it.
  // A held schedule beside LIVE activities breaks that: an out-of-order commit makes the factory
  // throw during render, and nothing below the router catches it — React Router's error screen
  // replaced the whole page, measured.
  // ⚠️ `buffer` AND `milestoneBuffers` LOOK UNNECESSARY IN CHROME'S DEFAULT LAYOUT, AND ARE NOT.
  // With Fit to window the x-scale, and the header height, follow the timeline end that the
  // buffer sets: measured with the buffer read live, bar #5 moved and the click missed. And
  // without scroll anchoring, which not every browser has, the panel's lost lines move the
  // Gantt up 98 px: measured under `overflow-anchor: none`, the click missed. The summary card
  // takes the held buffer too: its buffer line is 2 px shorter once the results clear, which
  // moved everything below it — the grid as well as the Gantt — in that same browser setting.
  // All four are display inputs here. Each must be reference-stable across renders — a store
  // value, or a memo whose own inputs are (see NO_SCHEDULED_ACTIVITIES, which is what made
  // `milestoneBuffers` so). The grid, the Run gate and every Run input stay live.
  const paintedActivities = useHeldWhilePointerDown(scenario?.activities);
  const paintedBuffer = useHeldWhilePointerDown(buffer);
  const paintedMilestoneBuffers = useHeldWhilePointerDown(milestoneBuffers);

  const autoRunSimulation = usePreferencesStore(
    (s) => s.preferences.autoRunSimulation,
  );
  const targetFinishGreenPct = usePreferencesStore((s) => s.preferences.targetFinishGreenPct ?? 80);
  const targetFinishAmberPct = usePreferencesStore((s) => s.preferences.targetFinishAmberPct ?? 50);

  // Compute Finish Target RAG color — the active scenario's own date (WI-124)
  const targetRAGColor = useMemo(
    () =>
      computeTargetRAGColor({
        targetFinishDate: scenario?.targetFinishDate,
        percentiles: simulationResults?.percentiles,
        startDate: scenario?.startDate,
        greenPct: targetFinishGreenPct,
        amberPct: targetFinishAmberPct,
        calendar: workCalendar,
      }),
    [scenario?.targetFinishDate, simulationResults?.percentiles, scenario?.startDate, targetFinishGreenPct, targetFinishAmberPct, workCalendar],
  );

  // Format a simulation duration (days) as a projected finish date for CDF tooltips
  const formatDate = useDateFormat();
  const formatDurationAsDate = useCallback(
    (days: number): string => {
      const sd = scenario?.startDate;
      if (!sd) return "";
      const finish = durationToFinishDateISO(sd, days, workCalendar);
      return finish ? formatDate(finish) : "";
    },
    [scenario?.startDate, workCalendar, formatDate]
  );

  // Convert a target date to working days from scenario start (for CDF date lookup)
  const dateToWorkingDays = useCallback(
    (targetDateISO: string): number | null => {
      const sd = scenario?.startDate;
      if (!sd) return null;
      const days = countWorkingDays(parseDateISO(sd), parseDateISO(targetDateISO), workCalendar) + 1;
      return days > 0 ? days : null;
    },
    [scenario?.startDate, workCalendar]
  );

  // Auto-run simulation on activity/settings changes (debounced 500ms)
  useAutoRunSimulation({
    projectId: id,
    scenario,
    allActivitiesValid: validity.runnable,
    workCalendar,
    isRunning: simulation.isRunning,
    runSimulation: simulation.run,
    setSimulationResults,
    // WI-154: only where the data date applies, so a new day re-runs a scenario with a record alone.
    today: dataDateView.autoRunToday,
  });

  // Undo/Redo keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;

      // While the caret is in a text field, Cmd/Ctrl+Z belongs to the field. The
      // preventDefault() below is the hijack: without this guard it suppressed the
      // browser's own text undo, so a user correcting a typo in an activity name lost
      // an unrelated project action instead of the characters they had just typed.
      // Same shape as the '?' guard in Layout.tsx — matched deliberately, not reinvented.
      //
      // ⚠️ R2 — the scenario-notes textarea is the ONE deliberate exception, and it
      // INVERTS this guard: it is a TEXTAREA, so the check below would exempt it from
      // store undo, which is the opposite of what R2 requires. It opts back in with
      // data-undo-scope="store". Its blur handler syncs FROM the store precisely so a
      // mid-edit Ctrl+Z is visible; see ScenarioSummaryCard.tsx. Do not "tidy" either half.
      const target = e.target as HTMLElement;
      const inTextField =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;
      if (inTextField && target.dataset?.undoScope !== "store") return;
      // WI-158 (owner, R653, D5): never while a window is open. Ctrl/Cmd+Z on the Edit Activity
      // window's Status, a button or a section header undid the page's last change BEHIND it — even
      // a scenario's unlock (Review 38, R2). Not prevented, so a text box's own undo still works.
      if (target.closest?.('[role="dialog"], [role="alertdialog"]')) return;

      // v0.86.5: the letter is read without its case. A real Ctrl+Shift+Z arrives as "Z",
      // which the old `e.key === "z"` never matched, so the listed redo did nothing.
      const action = undoRedoForKey(e.key, e.shiftKey);
      if (action === null) return;
      e.preventDefault();
      if (action === "undo") undo();
      else redo();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [undo, redo]);

  const handleAddScenario = useCallback(
    (name: string, sourceScenarioId: string) => {
      if (!id || !project) return;
      if (project.scenarios.length >= MAX_SCENARIOS_PER_PROJECT) {
        toast.error(
          `This project already has the maximum of ${MAX_SCENARIOS_PER_PROJECT} scenarios. Remove one to add another.`
        );
        return;
      }
      const newId = duplicateScenario(id, sourceScenarioId, name);
      if (newId) setActiveScenarioId(newId);
    },
    [id, project, duplicateScenario, setActiveScenarioId]
  );

  // WI-6b — PARENT-HOSTED on purpose. The trigger lives in `SortableScenarioTab`, which is
  // ground-rule-9 protected at cc 15; the tab stays a caller and the scenario id arrives as a
  // parameter, not a closure. The `scenarios.length <= 1` guard stays ABOVE the ask, so the
  // last remaining scenario still produces no prompt at all.
  const handleDeleteScenario = useCallback(
    async (scenarioId: string) => {
      if (!id || !project) return;
      // Protect last remaining scenario from deletion
      if (project.scenarios.length <= 1) return;
      const ok = await confirmDialog.ask({
        title: "Delete this scenario?",
        description:
          "The scenario and everything in it — activities, dependencies and milestones — is removed from this project. Undo restores it.",
        confirmLabel: "Delete",
        destructive: true,
      });
      if (!ok) return;
      deleteScenario(id, scenarioId);
      if (scenarioId === activeScenarioId) {
        const updatedProject = useProjectStore.getState().getProject(id);
        setActiveScenarioId(updatedProject?.scenarios[0]?.id ?? null);
      }
      // The deleted tab took its own ✕ with it, so `ConfirmDialog`'s captured-`activeElement`
      // restore reaches a detached node and focus falls to <body>. Send it to the tab that is
      // active AFTER the delete — the same one whether the deleted scenario was active (the
      // list re-points above) or not. `aria-current="true"` is rendered in exactly one place
      // in the app (ScenarioTabs.tsx, only when isActive) and ScenarioTabs is mounted once,
      // so this selector is unambiguous; `ScenarioTabs` keeps its active-tab ref private, and
      // reaching into it would mean editing the cc-15 tab.
      // `queueMicrotask` (P7's measured mechanism) rather than rAF: the store write has
      // already committed by the time it runs, and Chromium runs no frame callbacks in a
      // non-painting tab — which made rAF untestable under automation.
      queueMicrotask(() => {
        document.querySelector<HTMLElement>('button[aria-current="true"]')?.focus();
      });
    },
    [id, project, activeScenarioId, deleteScenario, setActiveScenarioId]
  );

  const handleCloneStart = useCallback((scenarioId: string) => {
    setCloneSourceId(scenarioId);
    setCloneDialogOpen(true);
  }, []);

  const handleClone = useCallback(
    (newName: string, dropCompleted: boolean, reforecastFrom?: string) => {
      if (!id || !cloneSourceId) return;
      if (project && project.scenarios.length >= MAX_SCENARIOS_PER_PROJECT) {
        toast.error(
          `This project already has the maximum of ${MAX_SCENARIOS_PER_PROJECT} scenarios. Remove one to add another.`
        );
        return;
      }
      const newId = duplicateScenario(id, cloneSourceId, newName, { dropCompleted, reforecastFrom });
      if (newId) setActiveScenarioId(newId);
    },
    [id, project, cloneSourceId, duplicateScenario, setActiveScenarioId]
  );

  const handleRunSimulation = useCallback(() => {
    if (!id || !scenario) return;
    // v0.69.0 (WI-53) — the gate is HERE, in the handler, not only on the panel's button. The
    // summary card's two "Run simulation" links call this directly, and before this line they
    // ran a complete plan on a flagged row while the button beside the grid was disabled. The
    // panel's button stays natively disabled (a disabled button dispatches no click), so this
    // toast is what the links show.
    if (!validity.runnable) {
      toast.error(runBlockedMessage(validity.runBlockers, activityNumberMap));
      return;
    }

    let params: SimulationParams;
    try {
      params = buildSimulationParams(
        scenario.activities,
        scenario.settings.dependencyMode,
        scenario.settings.probabilityTarget,
        scenario.dependencies,
        scenario.milestones,
        scenario.startDate,
        workCalendar,
        scenario.settings.parkinsonsLawEnabled ?? true,
        today,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
      return;
    }
    // v0.42.6 (M2): see use-auto-run-simulation.ts for the full pattern.
    // Capture generation at dispatch; discard the result if sign-out has
    // bumped the counter while the worker was in flight.
    const startGen = currentSimulationGeneration();
    simulation.run(
      scenario.activities,
      scenario.settings.trialCount,
      scenario.settings.rngSeed,
      params.deterministicDurations,
      (result) => {
        if (currentSimulationGeneration() !== startGen) return;
        setSimulationResults(id, scenario.id, result);
      },
      params.dependencyParams,
      params.sequentialConstraints,
      params.sequentialRecords,
      params.dataDateOffset,
    );
  }, [id, scenario, simulation, setSimulationResults, workCalendar, validity.runnable, validity.runBlockers, activityNumberMap, today]);

  const handleSettingsChange = useCallback(
    (updates: Partial<ScenarioSettings>) => {
      if (!id || !scenario) return;
      updateScenarioSettings(id, scenario.id, updates);
    },
    [id, scenario, updateScenarioSettings]
  );

  const handleNewSeed = useCallback(() => {
    if (!id || !scenario) return;
    const newSeed = crypto.randomUUID();
    updateScenarioSettings(id, scenario.id, { rngSeed: newSeed });
  }, [id, scenario, updateScenarioSettings]);

  const {
    compareMode,
    selectedForCompare,
    handleToggleCompare,
    handleToggleCompareMode,
    compareScenarios,
  } = useScenarioComparison(project?.scenarios ?? NO_SCENARIOS);
  // ⚠️ THE COMPARE TABLE PAINTS FROM A HELD INPUT while a pointer is down (WI-58). It sits above the
  // grid, and a commit made by a press — an estimate committed on the blur of a click on a row's pencil
  // — changes it before the click lands: its flag lines and notes appear or go, and a run's results
  // clear, unmounting the CDF chart (measured: the box 948 → 563 px, and without scroll anchoring the
  // pencil moved 385 px and the click missed). Its scenarios, its MOUNT condition and the on-screen Run
  // gate below all come from the same pre-press snapshot, so a press cannot resize it. The calendar is
  // not held: nothing on this page can change it.
  const paintedCompareScenarios = useHeldWhilePointerDown(compareScenarios);
  // The on-screen scenario's id and its Run gate, built TOGETHER and held as one: a tab switch during a
  // press must not attach one scenario's gate to another's column.
  const compareRunGate = useMemo<CompareRunGate>(
    () => ({ scenarioId: activeScenarioId, runBlocked: !validity.runnable }),
    [activeScenarioId, validity.runnable]
  );
  const paintedCompareRunGate = useHeldWhilePointerDown(compareRunGate);
  // The Compare table's Run: each compared scenario runs where it is, the tab on screen unchanged.
  // Its running set is HELD like the table's other inputs, or a run finishing mid-press could add or
  // remove the Run row under the pointer.
  const compareRuns = useCompareRuns(setSimulationResults);
  const runCompare = compareRuns.run;
  const paintedCompareRunningIds = useHeldWhilePointerDown(compareRuns.runningIds);
  const handleCompareRun = useCallback(
    (scenarioId: string) => {
      if (!id) return;
      // The LIVE gate for the scenario on screen: the table is painted from the pre-press one, and a
      // press's blur can refuse a cell after the Run row was painted.
      if (scenarioId === activeScenarioId && !validity.runnable) {
        toast.error(runBlockedMessage(validity.runBlockers, activityNumberMap));
        return;
      }
      runCompare(id, scenarioId, workCalendar);
    },
    [id, activeScenarioId, validity.runnable, validity.runBlockers, activityNumberMap, runCompare, workCalendar]
  );

  if (!project) {
    return <UnavailableProject onBack={() => navigate("/projects")} />;
  }

  const cloneSource = project.scenarios.find((s) => s.id === cloneSourceId);

  return (
    <div className="space-y-6">
      {/* The frame's heading row (FRAME26, contract §7 "Inside a project", v0.88.0): the project's name is the page's
          h1, and its five actions sit flush right in the toolbar's geometry (`sf-btn`: 36 px, 14 px / 500, 18 px
          icons), each keeping its own colours. Connect AI stays here, in the project's toolbar. The row sits INSIDE
          this page's root `space-y-6`, not in `main` directly: the print stylesheet reaches the report through
          `#root > * > main > *` and hides every other `.space-y-6` child, this row included.
          `[overflow-anchor:none]` here and on everything else above the grid (v0.69.0): none of
          it may become the browser's scroll anchor, so that when the flag grows or shrinks above
          the grid, the browser keeps the GRID still on screen. A free layer under the hold, which
          is what actually protects a click; anchoring does not engage at scrollY 0. */}
      <HeadingRow
        className="[overflow-anchor:none]"
        title={project.name}
        toolbar={
          <>
          {isFirebaseAvailable && (
            <button
              onClick={handleConnectAiClick}
              title={sessionState.sessionActive ? "AI session active" : "Connect an AI assistant"}
              aria-label={sessionState.sessionActive ? "AI session active" : "Connect an AI assistant"}
              className={`sf-btn px-2 rounded-md no-print transition-colors ${
                sessionState.sessionActive
                  ? "text-blue-600 bg-blue-50 dark:text-blue-400 dark:bg-blue-900/20"
                  : "text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
              }`}
            >
              {sessionState.sessionActive && (
                <span className={`w-1.5 h-1.5 rounded-full ${
                  sessionState.aiConnected ? "bg-blue-500 animate-pulse" : "bg-gray-400"
                }`} />
              )}
              {sessionState.sessionActive ? "AI" : "Connect AI"}
            </button>
          )}
          {!project.archived && (
            <Link
              to={`/calendar?project=${encodeURIComponent(project.id)}`}
              className="sf-btn px-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 no-print"
              title="This project's holidays and converted work days"
              aria-label="Calendar for this project"
            >
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              Calendar
            </Link>
          )}
          <button
            onClick={() => window.print()}
            className="sf-btn px-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 no-print"
            title="Print Report"
            aria-label="Print project report"
          >
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            Print
          </button>
          <button
            onClick={undo}
            disabled={!canUndo()}
            className="sf-btn px-2 text-gray-500 hover:text-gray-700 disabled:text-gray-300 disabled:cursor-not-allowed dark:text-gray-400 dark:hover:text-gray-200 dark:disabled:text-gray-600"
            title="Undo (Ctrl+Z)"
          >
            Undo
          </button>
          <button
            onClick={redo}
            disabled={!canRedo()}
            className="sf-btn px-2 text-gray-500 hover:text-gray-700 disabled:text-gray-300 disabled:cursor-not-allowed dark:text-gray-400 dark:hover:text-gray-200 dark:disabled:text-gray-600"
            title="Redo (Ctrl+Shift+Z)"
          >
            Redo
          </button>
          </>
        }
      >
        {/* `-ml-1` (v0.89.0): the name's text starts at the column's edge, C, like every other heading; the hover pill's
            own 4 px of padding sits left of C, where the h1's overflow (it ellipsises) clips it. While renaming (H4,
            v0.90.0), `-ml-[9px]` does the same for the input's 1 px border and 8 px of padding, so the text stays at C,
            and `w-full` gives the input the heading's width, so a name that fits there shows whole while selected (the
            input was about 20 characters wide and scrolled to the name's end; a name longer than the heading still
            does, as any selected input does). */}
        <InlineEdit
          value={project.name}
          onSave={(name) => renameProject(id!, name)}
          name="projectName"
          ariaLabel="Project name"
          className="-ml-1"
          inputClassName="-ml-[9px] w-full text-2xl font-bold text-gray-900 dark:text-gray-100"
        />
      </HeadingRow>

      {/* Scenario tabs + compare toggle */}
      <div className="flex items-center justify-between min-w-0 [overflow-anchor:none]">
        <ScenarioTabs
          scenarios={project.scenarios}
          activeScenarioId={activeScenarioId}
          onSelect={setActiveScenarioId}
          onAdd={() => setNewScenarioOpen(true)}
          onClone={handleCloneStart}
          onDelete={handleDeleteScenario}
          onRename={(scenarioId, name) => renameScenario(id!, scenarioId, name)}
          onToggleLock={(scenarioId) => toggleScenarioLock(id!, scenarioId)}
          onReorder={(from, to) => reorderScenarios(id!, from, to)}
          compareMode={compareMode}
          selectedForCompare={selectedForCompare}
          onToggleCompare={handleToggleCompare}
        />
        {project.scenarios.length >= 2 && (
          <button
            onClick={handleToggleCompareMode}
            className={`px-3 py-1.5 text-sm rounded transition-colors shrink-0 ${
              compareMode
                ? "bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 font-medium"
                : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
            }`}
          >
            {compareMode ? "Exit Compare" : "Compare"}
          </button>
        )}
      </div>

      {/* Scenario comparison table */}
      {compareMode && paintedCompareScenarios.length >= 2 && (
        <ScenarioComparisonTable
          scenarios={paintedCompareScenarios}
          calendar={workCalendar}
          showActivityNumbers={showActivityNumbers}
          activeRunGate={paintedCompareRunGate}
          onRunScenario={handleCompareRun}
          runningIds={paintedCompareRunningIds}
          runStatus={compareRuns.runStatus}
          today={today}
        />
      )}
      {compareMode && paintedCompareScenarios.length < 2 && (
        <p className="text-sm text-gray-400 [overflow-anchor:none]">
          Select 2-3 scenarios above to compare.
        </p>
      )}

      {/* Schedule computation error banner (was calendar-specific; now general).
          Heading + advice come from getScheduleErrorBanner (now in
          @ui/helpers/schedule-error-banner, moved out unchanged for react-refresh
          hygiene), whose isCalendarError branch uses the shared, two-shape
          work-calendar.ts predicate — not a narrower reimplementation. */}
      {scheduleErrorBanner && (
        <ScheduleErrorBanner
          banner={scheduleErrorBanner}
          onRevealGrid={gridCollapse.expand}
        />
      )}

      {/* Constraint conflict / dependency violation warnings */}
      {((paintedSchedule?.constraintConflicts && paintedSchedule.constraintConflicts.length > 0) ||
        (paintedSchedule?.dependencyConflicts && paintedSchedule.dependencyConflicts.length > 0)) && (
        <WarningsPanel
          conflicts={paintedSchedule?.constraintConflicts ?? []}
          dependencyConflicts={paintedSchedule?.dependencyConflicts}
          activityNumberMap={activityNumberMap}
        />
      )}
      {/* WI-137: neutral notes — a recorded start earlier than a relationship allows */}
      <ProgressNotesPanel notes={paintedSchedule?.progressNotes} />

      {/* Active scenario content */}
      {scenario ? (
        <div className="space-y-6">
          {/* Scenario Summary Card — prominent dates, targets, buffer */}
          <ScenarioSummaryCard
            startDate={scenario.startDate}
            schedule={schedule}
            buffer={paintedBuffer}
            calendar={workCalendar}
            settings={scenario.settings}
            hasSimulationResults={!!simulationResults}
            planSchedule={planSchedule}
            runBlocked={paintedFlaggedRows.length > 0}
            onSettingsChange={handleSettingsChange}
            onStartDateChange={(startDate) =>
              updateScenarioStartDate(id!, scenario.id, startDate)
            }
            onNewSeed={handleNewSeed}
            isLocked={scenario.locked}
            onToggleLock={() => toggleScenarioLock(id!, scenario.id)}
            milestoneBuffers={milestoneBuffers}
            projectName={project.name}
            scenarioName={scenario.name}
            activities={scenario.activities}
            bands={scenario.bands ?? []}
            dependencies={scenario.dependencies}
            milestones={scenario.milestones}
            onRunSimulation={handleRunSimulation}
            targetFinishDate={scenario.targetFinishDate ?? null}
            onTargetFinishDateChange={(date) =>
              updateScenarioTargetFinishDate(id!, scenario.id, date)
            }
            targetRAGColor={targetRAGColor}
            scenarioNotes={scenario.notes}
            onScenarioNotesChange={(notes) => {
              // Defensive begin: idempotent during normal typing (group already
              // active from onFocus); the only time it does work is the keystroke
              // immediately after a mid-edit undo()/redo() cleared the group.
              beginUndoGroup(id!);
              updateScenarioNotes(id!, scenario.id, notes);
            }}
            onScenarioNotesFocus={() => beginUndoGroup(id!)}
            onScenarioNotesBlur={() => endUndoGroup()}
          />

          {/* Validation errors — the flagged rows, held while a pointer is down (see above). A click
              on a row's name expands a collapsed grid before it jumps (v0.71.0). */}
          <ValidationSummary
            rows={paintedFlaggedRows}
            onRevealGrid={gridCollapse.expand}
            activityNumberMap={activityNumberMap}
          />

          {/* Unified Activity Grid — input + schedule merged. Its header is the collapse bar
              (v0.71.0), whose flagged count is the summary's HELD rows, so the two agree through a
              press. */}
          <UnifiedActivityGrid
            activities={scenario.activities}
            bands={scenario.bands ?? []}
            scheduledActivities={dataDateView.gridScheduledActivities}
            activityProbabilityTarget={scenario.settings.probabilityTarget}
            onUpdate={(activityId, updates) =>
              updateActivityField(id!, scenario.id, activityId, updates)
            }
            onDelete={(activityId) =>
              deleteActivity(id!, scenario.id, activityId)
            }
            onAdd={(name) => addActivity(id!, scenario.id, name)}
            onInsertAfterActivity={(afterId) =>
              insertActivityAfterActivity(id!, scenario.id, afterId)
            }
            onInsertAfterBand={(bandId) =>
              insertActivityAfterBand(id!, scenario.id, bandId)
            }
            onAddBand={() => addBand(id!, scenario.id)}
            onDeleteBand={(bandId) => deleteBand(id!, scenario.id, bandId)}
            onUpdateBand={(bandId, updates) =>
              updateBand(id!, scenario.id, bandId, updates)
            }
            onReorderWithBands={(activities, bands) =>
              reorderWithBands(id!, scenario.id, activities, bands)
            }
            onValidityChange={validity.reportRow}
            cellIssues={validity.cellIssues}
            onBulkUpdate={(activityIds, updates) =>
              bulkUpdateActivities(id!, scenario.id, activityIds, updates)
            }
            onBulkUpdateEach={(updatesById) =>
              bulkUpdateActivitiesEach(id!, scenario.id, updatesById)
            }
            planSchedule={planSchedule}
            onBulkDelete={(activityIds) =>
              bulkDeleteActivities(id!, scenario.id, activityIds)
            }
            isScenarioLocked={scenario.locked}
            heuristicEnabled={scenario.settings.heuristicEnabled}
            heuristicMinPercent={scenario.settings.heuristicMinPercent}
            heuristicMaxPercent={scenario.settings.heuristicMaxPercent}
            calendar={workCalendar}
            dependencyMode={scenario.settings.dependencyMode}
            onEditActivity={setEditingActivityId}
            constraintWarningIds={constraintWarningIds}
            activityNumberMap={activityNumberMap}
            header={
              <ActivityGridBar
                activityCount={scenario.activities.length}
                flaggedCount={paintedFlaggedRows.length}
                collapsed={gridCollapse.collapsed}
                controls={ACTIVITY_GRID_BODY_ID}
                onToggle={gridCollapse.toggle}
              />
            }
            collapsed={gridCollapse.collapsed}
            bodyId={ACTIVITY_GRID_BODY_ID}
          />

          {/* Milestone Panel — only shown when dependency mode is on */}
          {scenario.settings.dependencyMode && (
            <MilestonePanel
              milestones={scenario.milestones}
              activities={scenario.activities}
              milestoneBuffers={paintedMilestoneBuffers}
              onAddMilestone={(name, targetDate) =>
                addMilestone(id!, scenario.id, name, targetDate)
              }
              onRemoveMilestone={(milestoneId) =>
                removeMilestone(id!, scenario.id, milestoneId)
              }
              onUpdateMilestone={(milestoneId, updates) =>
                updateMilestone(id!, scenario.id, milestoneId, updates)
              }
              onAssignActivity={(activityId, milestoneId) =>
                assignActivityToMilestone(id!, scenario.id, activityId, milestoneId)
              }
              onSetStartsAt={(activityId, milestoneId) =>
                setActivityStartsAtMilestone(id!, scenario.id, activityId, milestoneId)
              }
              isLocked={scenario.locked}
              formatActivityName={formatActivityName}
              projectId={project.id}
            />
          )}

          {/* Dependency Panel — only shown when dependency mode is on */}
          {scenario.settings.dependencyMode && (
            <DependencyPanel
              activities={scenario.activities}
              dependencies={scenario.dependencies}
              schedule={schedule ?? undefined}
              onAddDependency={(fromId, toId, type, lag) =>
                addDependency(id!, scenario.id, fromId, toId, type, lag)
              }
              onRemoveDependency={(fromId, toId) =>
                removeDependency(id!, scenario.id, fromId, toId)
              }
              onUpdateLag={(fromId, toId, lag) =>
                updateDependencyLag(id!, scenario.id, fromId, toId, lag)
              }
              onUpdateType={(fromId, toId, type) =>
                updateDependencyType(id!, scenario.id, fromId, toId, type)
              }
              onEditDependency={(fromId, toId) => setEditingDependency({ fromActivityId: fromId, toActivityId: toId })}
              isLocked={scenario.locked}
              formatActivityName={formatActivityName}
              projectId={project.id}
            />
          )}

          {/* Gantt Chart */}
          {paintedSchedule && paintedActivities && paintedActivities.length > 0 && (
            <GanttSection
              projectName={project.name}
              activities={paintedActivities}
              bands={scenario.bands ?? []}
              scheduledActivities={paintedSchedule.activities}
              projectStartDate={scenario.startDate}
              projectEndDate={paintedSchedule.projectEndDate}
              buffer={paintedBuffer}
              dependencies={scenario.dependencies}
              dependencyMode={scenario.settings.dependencyMode}
              activityTarget={scenario.settings.probabilityTarget}
              projectTarget={scenario.settings.projectProbabilityTarget}
              calendar={workCalendar}
              milestones={scenario.milestones}
              milestoneBuffers={paintedMilestoneBuffers}
              criticalPathIds={criticalPathIds}
              progressNotes={paintedSchedule.progressNotes}
              onEditActivity={setEditingActivityId}
              onRenameActivity={(activityId, newName) =>
                updateActivityField(id!, scenario.id, activityId, { name: newName })
              }
              onRenameBand={(bandId, newName) =>
                updateBand(id!, scenario.id, bandId, { name: newName })
              }
              onEditDependency={(fromId, toId) => setEditingDependency({ fromActivityId: fromId, toActivityId: toId })}
              isLocked={scenario.locked}
              showActivityNumbers={showActivityNumbers}
              onToggleActivityNumbers={(v) =>
                updateProjectField(id!, { showActivityIds: v })
              }
              showTargetOnGantt={showsTargetHere(project, scenario)}
              onToggleShowTarget={(v) =>
                updateProjectField(id!, { showTargetOnGantt: v })
              }
              hasTargetDate={!!scenario.targetFinishDate}
              targetFinishDate={scenario.targetFinishDate ?? null}
              targetRAGColor={targetRAGColor}
              ganttAppearance={project.ganttAppearance ?? DEFAULT_GANTT_APPEARANCE}
              onAppearanceChange={(a) => updateGanttAppearance(id!, a)}
            />
          )}

          {/* Monte Carlo Simulation */}
          <SimulationPanel
            simulationResults={simulationResults}
            staleNote={dataDateView.staleNote}
            probabilityTarget={scenario.settings.projectProbabilityTarget}
            activityProbabilityTarget={scenario.settings.probabilityTarget}
            isRunning={simulation.isRunning}
            progress={simulation.progress}
            error={simulation.error}
            elapsedMs={simulation.elapsedMs}
            allActivitiesValid={validity.runnable}
            runBlockers={validity.runBlockers}
            activityNumberMap={activityNumberMap}
            hasActivities={scenario.activities.length > 0}
            autoRunEnabled={autoRunSimulation}
            deterministicSpan={schedule?.spanDays}
            projectName={project.name}
            scenarioName={scenario.name}
            formatDurationAsDate={formatDurationAsDate}
            dateToWorkingDays={dateToWorkingDays}
            targetFinishGreenPct={targetFinishGreenPct}
            targetFinishAmberPct={targetFinishAmberPct}
            onRun={handleRunSimulation}
            onCancel={simulation.cancel}
          />

          {/* Sensitivity Analysis */}
          {scenario.activities.length >= 2 && (
            <SensitivityPanel
              activities={scenario.activities}
              dependencyMode={scenario.settings.dependencyMode}
              activityNumberMap={activityNumberMap}
            />
          )}
        </div>
      ) : (
        <div className="text-center py-12">
          <p className="text-gray-400">
            No scenarios yet. Create one to start estimating.
          </p>
        </div>
      )}

      {/* Project Sharing (cloud mode only) */}
      <SharingSection projectId={id!} />

      {/* Dialogs */}
      <NewScenarioDialog
        open={newScenarioOpen}
        onOpenChange={setNewScenarioOpen}
        scenarios={project.scenarios}
        onCreate={handleAddScenario}
      />
      {/* WI-108: mounted only while open, so each opening proposes a name from the scenarios as they
          are then. Mounted throughout, it kept the name it was first given: a second clone of the same
          scenario — or a clone of another one — was offered that stale name. */}
      {cloneSource && cloneDialogOpen && (
        <CloneScenarioDialog
          open={cloneDialogOpen}
          onOpenChange={setCloneDialogOpen}
          sourceName={cloneSource.name}
          existingNames={project.scenarios.map((s) => s.name)}
          onClone={handleClone}
          workCalendar={workCalendar}
        />
      )}

      {/* Activity Edit Modal (full editor) */}
      {editingActivityId && scenario && (
        <ActivityEditModal
          activityId={editingActivityId}
          scenarioId={scenario.id}
          projectId={id!}
          onClose={() => setEditingActivityId(null)}
          schedule={schedule ?? undefined}
          planSchedule={planSchedule}
          dependencyMode={scenario.settings.dependencyMode}
          heuristicEnabled={scenario.settings.heuristicEnabled}
          heuristicMinPercent={scenario.settings.heuristicMinPercent}
          heuristicMaxPercent={scenario.settings.heuristicMaxPercent}
          // No setEditingActivityId(null) in either handler: the dependency dialog stacks
          // ON TOP of this modal rather than replacing it. Closing it here unmounted the
          // modal and threw away its unsaved drafts without a prompt. See the note on
          // DependenciesDisplaySection.
          onEditDependency={(fromId, toId) => {
            setEditingDependency({ fromActivityId: fromId, toActivityId: toId });
          }}
          onAddDependency={(fromId) => {
            setAddingDependencyFromId(fromId);
          }}
          activityNumberMap={activityNumberMap}
        />
      )}

      {/* Dependency Edit Modal (edit mode — from arrow click or activity modal) */}
      {editingDependency && scenario && (
        <DependencyEditModal
          fromActivityId={editingDependency.fromActivityId}
          toActivityId={editingDependency.toActivityId}
          activities={scenario.activities}
          dependencies={scenario.dependencies}
          onSave={(fromId, toId, type, lagDays) => {
            const pairChanged = fromId !== editingDependency.fromActivityId || toId !== editingDependency.toActivityId;
            if (pairChanged) {
              // Predecessor/successor changed: delete old, add new
              removeDependency(id!, scenario.id, editingDependency.fromActivityId, editingDependency.toActivityId);
              addDependency(id!, scenario.id, fromId, toId, type, lagDays);
            } else {
              // Same pair: just update type and lag
              updateDependencyType(id!, scenario.id, fromId, toId, type);
              updateDependencyLag(id!, scenario.id, fromId, toId, lagDays);
            }
          }}
          onDelete={(fromId, toId) => {
            removeDependency(id!, scenario.id, fromId, toId);
          }}
          onClose={() => setEditingDependency(null)}
          formatActivityName={formatActivityName}
        />
      )}

      {/* Dependency Edit Modal (add mode — from activity modal) */}
      {addingDependencyFromId && scenario && (
        <DependencyEditModal
          fromActivityId={addingDependencyFromId}
          activities={scenario.activities}
          dependencies={scenario.dependencies}
          onSave={(fromId, toId, type, lagDays) => {
            addDependency(id!, scenario.id, fromId, toId, type, lagDays);
          }}
          onClose={() => setAddingDependencyFromId(null)}
          formatActivityName={formatActivityName}
        />
      )}

      {/* Printable Report (hidden on screen, visible when printing) */}
      {scenario && (
        <PrintableReport
          project={project}
          scenario={dataDateView.printScenario ?? scenario}
          staleNote={dataDateView.staleNote}
          today={today}
          schedule={schedule}
          scheduledActivities={schedule?.activities ?? []}
          buffer={buffer}
          milestoneBuffers={milestoneBuffers}
          calendar={workCalendar}
          criticalPathIds={criticalPathIds}
          targetRAGColor={targetRAGColor}
          scheduleError={scheduleError}
          compareScenarios={compareScenarios}
          showActivityNumbers={showActivityNumbers}
        />
      )}

      <ConnectAiConsentModal
        open={showAiConsent}
        onClose={() => setShowAiConsent(false)}
        onConnect={handleAiConsentConnect}
        projectName={project.name}
      />
      <ConnectAiPanel
        open={showAiPanel}
        onClose={() => { setShowAiPanel(false); clearNotice(); }}
        sessionState={sessionState}
        onChangePermissions={changePermissions}
        onDisconnect={handleAiDisconnect}
        feedItems={aiFeed}
      />
    </div>
  );
}
