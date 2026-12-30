// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useState, useEffect, useMemo, useCallback, useRef, useId } from "react";
import { useNavigate } from "react-router-dom";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import {
  SortableContext,
  rectSortingStrategy,
} from "@dnd-kit/sortable";
import { useShallow } from "zustand/react/shallow";
import type { Project } from "@domain/models/types";
import { useAuth } from "@ui/providers/AuthProvider";
import { useStorage } from "@ui/providers/StorageProvider";
import { useProjectStore, type LoadError } from "@ui/hooks/use-project-store";
import { confirmDialog } from "@ui/hooks/use-confirm-store";
import { NewProjectDialog } from "@ui/components/NewProjectDialog";
import { ProjectTile } from "@ui/components/ProjectTile";
import { ShareProjectModal } from "@ui/components/ShareProjectModal";
import { ImportFileInput, ImportPanel } from "@ui/components/ImportSection";
import { ToolbarIcon } from "@ui/components/ToolbarIcon";
import { HeadingRow } from "@ui/components/HeadingRow";
import { TOOLBAR_ICON_PATHS } from "@ui/components/toolbar-icon-paths";
import { useImportState } from "@ui/hooks/use-import-state";
import { downloadFile } from "@ui/helpers/download";
import { buildProjectExportFilename } from "@ui/helpers/export-filename";
import { canShareProject } from "@ui/helpers/canShareProject";
import { canLeaveProject } from "@ui/helpers/canLeaveProject";
import { leaveSharedProject } from "@ui/hooks/leave-shared-project";
import { formatExportTimestamp } from "@core/calendar/calendar";
import { serializeExport, serializeRecoveryExport } from "@app/api/export-import-service";
import { toast } from "@ui/hooks/use-notification-store";
import { announce } from "@ui/hooks/use-announcer";
import { sampleAddedSentence, SAMPLE_LOADED_TOAST } from "@ui/helpers/sample-words";
import { useCloudCreateBlocked, isCloudCreateBlocked } from "@ui/hooks/use-cloud-create-blocked";
import { getCloudSyncDriver } from "@ui/hooks/use-cloud-sync";
import { describeUnloadableDelete } from "@ui/helpers/unloadable-recovery";
import { CLOUD_LOADING_LINE } from "@ui/helpers/cloud-load-words";
import { AccountUnreachableBody } from "@ui/account/AccountSurfaces";
import { useKeptCopyIds } from "@ui/account/kept-copies";
import { sessionGeneration } from "@ui/account/session/session-end";
import {
  describedByWhile,
  CLOUD_CREATE_CONTROLS_NOTE,
  CLOUD_PROJECT_IMPORT_WAIT_NOTE,
  SAMPLE_NOT_ADDED_MESSAGE,
} from "@ui/helpers/cloud-create-gate";

function getErrorTypeLabel(type: LoadError["type"]): string {
  switch (type) {
    case "json_parse":
      return "Corrupted data";
    case "validation":
      return "Invalid data";
    case "migration":
      return "Migration failed";
    case "future_version":
      return "Newer version";
    default:
      return "Unknown error";
  }
}

/**
 * After a tile's Delete, focus the tile that takes its place — the next tile in display order — else
 * the tile before it, else `lastResort` (owner ruling, 2026-10-09; see `lastResortFocus`). A tile takes focus on its
 * keyboard open control, the name button, found by `data-tile-open` inside the grid once the deleted
 * tile has gone. When the grid is gone too (no tile left on display), `grid` is null and `lastResort`
 * is used.
 */
function focusAfterTileDelete(
  grid: HTMLElement | null,
  neighbourId: string | undefined,
  lastResort: HTMLElement | null
): void {
  const opens = grid ? Array.from(grid.querySelectorAll<HTMLElement>("[data-tile-open]")) : [];
  const neighbour = opens.find((el) => el.dataset.tileOpen === neighbourId);
  (neighbour ?? lastResort)?.focus();
}

/**
 * Where focus goes when no tile can take it: the header's New Project (owner ruling, 2026-10-09) — or, while New
 * Project is greyed out during the first cloud load (WI-112), the note under the header, which says why
 * (owner ruling, 2026-10-09). `focus()` on a disabled button does nothing, and focus fell to <body> (measured
 * in review). Asked inside the focus move's microtask, of the button as it is then.
 */
function lastResortFocus(
  newProject: HTMLButtonElement | null,
  note: HTMLElement | null
): HTMLElement | null {
  return newProject?.disabled && note ? note : newProject;
}

/**
 * Where focus goes when the import panel closes — its Cancel, Escape, "Try another file" or "Import another
 * file" goes with it: the toolbar's Import, or, while Import is greyed out, the note under the toolbar that
 * says why (the same choice `lastResortFocus` makes for New Project). Moved before the panel goes, so it
 * never falls to <body>.
 */
function focusImportOrItsNote(importButton: HTMLButtonElement | null, note: HTMLElement | null): void {
  (importButton?.disabled && note ? note : importButton)?.focus();
}

export function ProjectsPage() {
  const { user } = useAuth();
  const { mode, storageReady } = useStorage();
  // Owner uid for new and cloned projects: the current user's uid in cloud
  // mode, null in local mode. Lesson 38 — explicit at the call site so that
  // mode-switching mid-session doesn't trail stale ownership behind it.
  const newProjectOwner = mode === "cloud" && user ? user.uid : null;
  const {
    projects,
    loadError,
    loadErrors,
    loadProjects,
    addProject,
    cloneProject,
    loadSampleProject,
    deleteProject,
    reorderProjects,
    archiveProject,
    unarchiveProject,
    updateProjectField,
    getCorruptedProjectRawData,
    removeCorruptedProject,
    cloudDataLoaded,
    cloudLoadFailed,
  } = useProjectStore(
    useShallow((s) => ({
      projects: s.projects,
      loadError: s.loadError,
      loadErrors: s.loadErrors,
      loadProjects: s.loadProjects,
      addProject: s.addProject,
      cloneProject: s.cloneProject,
      loadSampleProject: s.loadSampleProject,
      deleteProject: s.deleteProject,
      reorderProjects: s.reorderProjects,
      archiveProject: s.archiveProject,
      unarchiveProject: s.unarchiveProject,
      updateProjectField: s.updateProjectField,
      getCorruptedProjectRawData: s.getCorruptedProjectRawData,
      removeCorruptedProject: s.removeCorruptedProject,
      cloudDataLoaded: s.cloudDataLoaded,
      cloudLoadFailed: s.cloudLoadFailed,
    }))
  );

  // WI-109: while the user's cloud projects are still on their way, an empty list means "not here
  // yet", not "none". Two existing signals, no new state: `storageReady` is false while a remembered
  // cloud sign-in is being restored (StorageProvider), and `cloudDataLoaded` is false from the start
  // of a cloud load until it ends — on success AND on failure, so a failed load ends this too
  // (use-cloud-sync). WI-113: it waits for EVERY cloud load of the session — the first load and the
  // re-fetch after invitations are claimed, counted together — so an empty Dashboard says "No projects
  // yet." only once all of them have ended, in either order. Never true
  // when LOCAL storage is the stored choice: `storageReady` is false only when cloud storage was
  // chosen, and `mode` is "cloud" only when signed in to it. It replaces only the EMPTY list below —
  // and since WI-113 the list IS empty from the moment a cloud session starts until its first load
  // ends (use-cloud-sync), so in cloud storage the user sees this line, not this browser's projects.
  // ⚠️ One window it cannot see: AuthProvider marks auth resolved BEFORE it publishes the user (the
  // profile writes and the ToS check sit between), and in that window a cloud user is
  // indistinguishable from a signed-out one. That window is left as it is (owner ruling, 2026-10-16).
  // v0.93.0 (contract §9.4; 1d §3.6): signed in, the account's first load `unreachable` — the framed error (#14) with
  // "Try again" in place of the list, which stays empty; the create controls stay greyed by the gate.
  const accountUnreachable = mode === "cloud" && cloudLoadFailed;
  // v0.93.0 (contract §7.4): signed out, the kept copies among this browser's projects, for each tile's marker.
  const keptCopies = useKeptCopyIds(projects);
  const cloudLoadPending = !accountUnreachable && (!storageReady || (mode === "cloud" && !cloudDataLoaded));

  // WI-112: while the first cloud load runs, a project created here would never reach the cloud, so
  // every control that creates one is greyed out and described by one note under the header.
  const createBlocked = useCloudCreateBlocked();
  const createNoteId = useId();
  // The note itself, where focus goes after a Delete while New Project is greyed out (owner ruling, 2026-10-09).
  const createNoteRef = useRef<HTMLParagraphElement>(null);

  // The toolbar's Import opens the file picker directly, and the import itself — its error, preview and
  // result — shows in the panel below the toolbar while it is under way. One `useImportState` for both.
  // WI-113: Import is greyed out, with a note under the toolbar saying why, for exactly as long as an import
  // would be refused — the value the confirm itself checks.
  const importFlow = useImportState({ currentProjects: projects });
  const importWaits = importFlow.importWaitsForCloud;
  const importNoteId = useId();
  const importButtonRef = useRef<HTMLButtonElement>(null);
  const importNoteRef = useRef<HTMLParagraphElement | null>(null);
  const { cancelImport } = importFlow;
  const closeImport = useCallback(() => {
    focusImportOrItsNote(importButtonRef.current, importNoteRef.current);
    cancelImport();
  }, [cancelImport]);
  // The import note's ref. As with the create note below: if focus was sent to the note and the note leaves
  // when the wait ends, Import takes the focus, once the same commit has enabled it.
  const attachImportNote = useCallback((note: HTMLParagraphElement) => {
    importNoteRef.current = note;
    return () => {
      importNoteRef.current = null;
      if (document.activeElement === note) {
        queueMicrotask(() => importButtonRef.current?.focus());
      }
    };
  }, []);

  const handleChangeTileColor = useCallback(
    (id: string, color: string | undefined) => {
      updateProjectField(id, { tileColor: color });
    },
    [updateProjectField]
  );

  const handleClone = useCallback(
    (id: string) => {
      // WI-112: the commit's own check — the tile's Clone is greyed out while this is true.
      if (createBlocked) return;
      const clone = cloneProject(id, newProjectOwner);
      if (clone) {
        toast.success(`Cloned to "${clone.name}"`);
      }
    },
    [cloneProject, newProjectOwner, createBlocked]
  );
  const navigate = useNavigate();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedErrors, setExpandedErrors] = useState<Set<string>>(new Set());
  const [showArchived, setShowArchived] = useState(false);
  const [sharingProject, setSharingProject] = useState<Project | null>(null);

  // WI-113: not while a cloud session's first load runs — the list stays empty until that load fills it, and
  // this browser's signed-out projects (or another user's) are not shown in the meantime (owner ruling, 2026-10-16).
  useEffect(() => {
    if (isCloudCreateBlocked()) return;
    loadProjects();
  }, [loadProjects]);

  // Mouse-only drag (D4): the whole tile is the drag surface, so a KeyboardSensor
  // would conflict with Enter/Space-to-open on the focusable name button.
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = projects.findIndex((p) => p.id === active.id);
      const newIndex = projects.findIndex((p) => p.id === over.id);
      if (oldIndex !== -1 && newIndex !== -1) {
        reorderProjects(oldIndex, newIndex);
      }
    }
  };

  const handleCreate = (name: string) => {
    const project = addProject(name, newProjectOwner);
    navigate(`/project/${project.id}`);
  };

  // H3 (v0.90.0): one Load Sample per visit to this page. A second press while the first was still loading did a second
  // load against the same list, so two samples with the same name and two toasts; and a press after the first load but
  // before the page has left (React Router renders the project page as a transition, about 235 ms in a production
  // build, with this page still on screen) added "(2)" and a second toast. Now a press does nothing from the first
  // press until this page leaves, and the guard is released only when no sample was added, so the user can try again.
  // A ref, not state, so it holds within the same tick.
  const sampleLoading = useRef(false);
  const handleLoadSample = async () => {
    if (sampleLoading.current) return;
    sampleLoading.current = true;
    try {
      // WI-112: a press before the first cloud load began can land inside it — on this page, or by then
      // on another. The build asks the gate when it lands, from the store, and adds nothing then; the
      // toast says why on whatever page the user is on (the note is on the Dashboard only).
      const project = await loadSampleProject(newProjectOwner, isCloudCreateBlocked);
      if (!project) {
        sampleLoading.current = false;
        toast.error(SAMPLE_NOT_ADDED_MESSAGE);
        return;
      }
      // v0.89.0 (contract §7, "Load Sample"): the suite's sentence in the app's polite line, which outlives this page,
      // then the sample opens on its project page. The toast carries the hint alone, so a screen reader, which reads
      // the toast too, does not hear the sentence twice (William, 2026-11-26).
      announce(sampleAddedSentence(project.name));
      // 8 s, not the 3 s default: this one is read by a room from a projector, and it
      // carries an instruction (audit L3). Every other toast keeps the default.
      toast.success(SAMPLE_LOADED_TOAST, 8000);
      navigate(`/project/${project.id}`);
    } catch {
      sampleLoading.current = false;
      toast.error("Couldn't load the sample project. Please try again.");
    }
  };

  // Separate active and archived projects
  const activeProjects = useMemo(
    () => projects.filter((p) => !p.archived),
    [projects]
  );

  const archivedProjects = useMemo(
    () => projects.filter((p) => p.archived),
    [projects]
  );

  // The recovery card lists only the projects that are STILL not loaded — every loaded project
  // counts, archived ones included — and its heading counts the same list. Importing a project's
  // recovery file saves the restored project under the same id, but `loadErrors` is refreshed
  // only when this page mounts (`loadProjects` above). So after an import from this page's own
  // Import, the card went on listing the restored project, and its Delete
  // (`removeCorruptedProject` → `repo.removeById`) removed the restored project's stored data:
  // measured in a production build, where the project was gone after a reload.
  const unloadedProjectErrors = useMemo(() => {
    const loaded = new Set(projects.map((p) => p.id));
    return loadErrors.filter((e) => !loaded.has(e.projectId));
  }, [projects, loadErrors]);

  const filteredProjects = useMemo(() => {
    const source = showArchived ? projects : activeProjects;
    if (!searchQuery.trim()) return source;
    const q = searchQuery.toLowerCase();
    return source.filter((p) => p.name.toLowerCase().includes(q));
  }, [projects, activeProjects, showArchived, searchQuery]);

  const toggleErrorExpanded = useCallback((projectId: string) => {
    setExpandedErrors((prev) => {
      const next = new Set(prev);
      if (next.has(projectId)) {
        next.delete(projectId);
      } else {
        next.add(projectId);
      }
      return next;
    });
  }, []);

  // Focus destination after a confirmed corrupted-project delete (see below).
  const newProjectRef = useRef<HTMLButtonElement>(null);
  // The tile grid, where a tile's Delete looks for the neighbour that takes the focus.
  const gridRef = useRef<HTMLDivElement>(null);
  // The note's ref. The note leaves when the gate opens, and if a Delete had sent the focus to it, the
  // focus left with it, to <body> (measured in review): New Project takes it instead. React
  // runs this cleanup before it removes the note, so the note can still be asked whether it has the
  // focus; the move waits for a microtask because the same commit enables New Project only after it.
  // Focus anywhere else stays where it is.
  const attachCreateNote = useCallback((note: HTMLParagraphElement) => {
    createNoteRef.current = note;
    return () => {
      createNoteRef.current = null;
      if (document.activeElement === note) {
        queueMicrotask(() => newProjectRef.current?.focus());
      }
    };
  }, []);

  // CI-3 (v0.79.8 audit): recovery/export for a project the loader could not
  // load. A cloud-sourced error reads its raw data back from Firestore (the
  // owner's rules permit the read regardless of schemaVersion); a local one
  // reads the stored copy. Either way the raw JSON is wrapped verbatim so the
  // owner can keep a copy before deleting.
  const handleExportCorrupted = useCallback(
    async (error: LoadError) => {
      const session = sessionGeneration();
      const raw =
        error.source === "cloud"
          ? (await getCloudSyncDriver()?.loadRawProjectDoc(error.projectId)) ?? null
          : getCorruptedProjectRawData(error.projectId);
      if (sessionGeneration() !== session) return; // answered after the session it was asked in
      if (!raw) {
        toast.error("Couldn't read the project data to export.");
        return;
      }
      const filename = `corrupted-project-${error.projectId}-${formatExportTimestamp(new Date())}.json`;
      downloadFile(serializeRecoveryExport(raw) ?? raw, filename, "application/json");
    },
    [getCorruptedProjectRawData]
  );

  const handleDeleteCorrupted = useCallback(
    async (error: LoadError) => {
      const { projectId, projectName, source } = error;
      const displayName = projectName || projectId;
      // A cloud delete removes the document for EVERY member, permanently; the
      // dialog body (describeUnloadableDelete) states that blast radius, and
      // flags a future-version project as newer-not-damaged before removal.
      const ok = await confirmDialog.ask({
        title: `Delete "${displayName}"?`,
        description: describeUnloadableDelete(error),
        confirmLabel: "Delete",
        destructive: true,
      });
      if (!ok) return;
      const session = sessionGeneration();
      if (source === "cloud") {
        try {
          await getCloudSyncDriver()?.remove(projectId);
        } catch (e) {
          console.error("[cloud] delete of unloadable project failed:", e);
          if (sessionGeneration() !== session) return;
          toast.error("Couldn't delete the project from the cloud. Please try again.");
          return;
        }
      }
      if (sessionGeneration() !== session) return; // answered after the session it was asked in
      removeCorruptedProject(projectId);
      // This card's Delete button goes with the card, and the whole recovery panel goes with
      // the last error, so `ConfirmDialog`'s captured-`activeElement` restore reaches a
      // detached node. The header's "New Project" is the destination (owner ruling, 2026-10-09): like
      // every toolbar button it is rendered unconditionally — the Welcome panel's "Create New Project" further
      // down sits inside the `projects.length === 0` empty state and goes with it. A ref, not a text lookup. While it is greyed out (WI-112), the note under the
      // header instead (`lastResortFocus`). `queueMicrotask` for the reason recorded in
      // `UnifiedActivityGrid.handleDeleteActivity`.
      queueMicrotask(() => {
        lastResortFocus(newProjectRef.current, createNoteRef.current)?.focus();
      });
    },
    [removeCorruptedProject]
  );

  // A tile's Delete removes the tile, and with it the trash button that opened the confirmation, so
  // the dialog's own focus restore reaches a detached node and focus fell to <body> (measured in
  // Chromium once WI-110 kept the Dashboard on screen). The destination is the neighbour in DISPLAY
  // order, chosen before the delete changes the list (`focusAfterTileDelete`); in a microtask, for the
  // reason the recovery card's Delete above gives. Focusing the neighbour rather than New Project also
  // keeps a long Dashboard where it was: a review measured New Project scrolling it to the top.
  const handleDeleteProject = useCallback(
    (id: string) => {
      const at = filteredProjects.findIndex((p) => p.id === id);
      const neighbourId = (filteredProjects[at + 1] ?? filteredProjects[at - 1])?.id;
      deleteProject(id);
      queueMicrotask(() => {
        focusAfterTileDelete(
          gridRef.current,
          neighbourId,
          lastResortFocus(newProjectRef.current, createNoteRef.current)
        );
      });
    },
    [deleteProject, filteredProjects]
  );

  // v0.92.1 (A-01): Leave from a member's tile, the same flow as the project's Sharing section
  // (`leaveSharedProject`). The neighbour is chosen at confirm time, as for a Delete, and takes focus once the
  // tile has gone. A refusal leaves the tile, and the confirmation has already returned focus to its Leave.
  const handleLeaveProject = useCallback(
    async (project: Project) => {
      const at = filteredProjects.findIndex((p) => p.id === project.id);
      const neighbourId = (filteredProjects[at + 1] ?? filteredProjects[at - 1])?.id;
      const result = await leaveSharedProject(project);
      if (!result) return; // the session has ended
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      queueMicrotask(() => {
        focusAfterTileDelete(
          gridRef.current,
          neighbourId,
          lastResortFocus(newProjectRef.current, createNoteRef.current)
        );
      });
    },
    [filteredProjects]
  );

  const handleExportAll = useCallback(() => {
    const json = serializeExport(activeProjects);
    const filename = `spert-scheduler-export-${formatExportTimestamp(new Date())}.json`;
    downloadFile(json, filename, "application/json");
  }, [activeProjects]);

  // One-click export of a single project from its dashboard tile. Simulation
  // results are excluded to keep the file small (the Settings export default);
  // global user preferences are never bundled into a single-project export.
  const handleExportProject = useCallback(
    (id: string) => {
      const project = projects.find((p) => p.id === id);
      if (!project) return;
      const json = serializeExport([project], { includeSimulationResults: false });
      const filename = buildProjectExportFilename(
        project.name,
        formatExportTimestamp(new Date())
      );
      downloadFile(json, filename, "application/json");
      toast.success(`Exported "${project.name}"`);
    },
    [projects]
  );

  return (
    <>
      {/* The SPERT® Suite dashboard toolbar: Export All · Import · Load Sample · New Project, every button
          always rendered, so none appears, goes or moves with the project count or a load. On a narrow
          screen the row wraps and the buttons keep their order. Not role="toolbar": that role promises
          arrow-key navigation, which this row does not have. Since v0.88.0 it is the frame's heading row
          (FRAME26): the h1 at the column's edge, the buttons 36 px (`sf-btn`) flush right, each keeping its
          own colours, border, corners, hover and disabled look. */}
      <HeadingRow
        toolbar={
          <>
          <button
            onClick={handleExportAll}
            disabled={activeProjects.length === 0}
            aria-label="Export all active projects as JSON"
            className="sf-btn px-4 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ToolbarIcon d={TOOLBAR_ICON_PATHS.export} />
            Export All
          </button>
          <button
            ref={importButtonRef}
            onClick={() => importFlow.fileInputRef.current?.click()}
            disabled={importWaits}
            {...describedByWhile(importWaits, importNoteId)}
            aria-label="Import projects from JSON"
            className="sf-btn px-4 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ToolbarIcon d={TOOLBAR_ICON_PATHS.import} />
            Import
          </button>
          <ImportFileInput flow={importFlow} />
          <button
            onClick={handleLoadSample}
            disabled={createBlocked}
            {...describedByWhile(createBlocked, createNoteId)}
            className="sf-btn px-4 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ToolbarIcon d={TOOLBAR_ICON_PATHS.sample} />
            Load Sample
          </button>
          <button
            ref={newProjectRef}
            onClick={() => setDialogOpen(true)}
            disabled={createBlocked}
            {...describedByWhile(createBlocked, createNoteId)}
            className="sf-btn px-4 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ToolbarIcon d={TOOLBAR_ICON_PATHS.plus} />
            New Project
          </button>
          </>
        }
      >
        Projects
      </HeadingRow>

      {createBlocked && (
        // tabIndex -1: not a Tab stop, but focus can be sent here — after a Delete leaves New Project
        // as the destination while it is greyed out — and a screen reader then reads why.
        <p
          ref={attachCreateNote}
          id={createNoteId}
          role="note"
          tabIndex={-1}
          className="sf-below text-sm text-right text-amber-700 dark:text-amber-300"
        >
          {CLOUD_CREATE_CONTROLS_NOTE}
        </p>
      )}

      {importWaits && (
        // WI-113's words (owner ruling, 2026-10-10), under the toolbar's greyed-out Import. tabIndex -1 for the
        // same reason as the note above: the import panel's close sends focus here while Import is greyed out.
        <p
          ref={attachImportNote}
          id={importNoteId}
          role="note"
          tabIndex={-1}
          className="sf-below text-sm text-right text-amber-700 dark:text-amber-300"
        >
          {CLOUD_PROJECT_IMPORT_WAIT_NOTE}
        </p>
      )}


      {importFlow.importState.step !== "idle" && (
        <div className="sf-below">
          <ImportPanel flow={{ ...importFlow, cancelImport: closeImport }} pickedFromToolbar />
        </div>
      )}

      {projects.length > 0 && (
        // The collection's one filter row (contract §3, "Filter row"): 16 px below the heading row, at the column's edge,
        // with the tile grid 16 px below it. frame-check measures the grid from here.
        <div className="sf-below flex items-center gap-4" data-sf="filters">
          <input
            type="text"
            name="searchProjects"
            aria-label="Search projects"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search projects..."
            autoComplete="off"
            className="w-full max-w-xs px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-sm focus:border-blue-400 focus:outline-none bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
          />
          {archivedProjects.length > 0 && (
            <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
              <input
                type="checkbox"
                name="showArchivedProjects"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="rounded border-gray-300 dark:border-gray-600"
              />
              Show archived ({archivedProjects.length})
            </label>
          )}
        </div>
      )}

      {loadError && unloadedProjectErrors.length > 0 && (
        <div className="sf-below bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-amber-200 dark:border-amber-800 bg-amber-100/50 dark:bg-amber-900/30">
            <h2 className="font-semibold text-amber-800 dark:text-amber-200">
              {unloadedProjectErrors.length === 1
                ? "1 project could not be loaded"
                : `${unloadedProjectErrors.length} projects could not be loaded`}
            </h2>
          </div>
          <div className="divide-y divide-amber-200 dark:divide-amber-800">
            {unloadedProjectErrors.map((error) => {
              const isExpanded = expandedErrors.has(error.projectId);
              return (
                <div key={error.projectId} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-amber-900 dark:text-amber-100 truncate">
                          {error.projectName || `Project ${error.projectId.slice(0, 8)}...`}
                        </span>
                        <span className="px-1.5 py-0.5 text-xs bg-amber-200 dark:bg-amber-800 text-amber-800 dark:text-amber-200 rounded">
                          {getErrorTypeLabel(error.type)}
                        </span>
                      </div>
                      <p className="text-sm text-amber-700 dark:text-amber-300 mt-0.5">
                        {error.message}
                      </p>
                      {isExpanded && error.details && (
                        <div className="mt-2 p-2 bg-amber-100 dark:bg-amber-900/50 rounded text-xs font-mono text-amber-800 dark:text-amber-200 whitespace-pre-wrap break-all">
                          {error.details}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {error.details && (
                        <button
                          onClick={() => toggleErrorExpanded(error.projectId)}
                          className="px-2 py-1 text-xs text-amber-700 dark:text-amber-300 hover:text-amber-900 dark:hover:text-amber-100 hover:bg-amber-200 dark:hover:bg-amber-800 rounded"
                        >
                          {isExpanded ? "Hide details" : "Show details"}
                        </button>
                      )}
                      {/* CI-3 (v0.79.8 audit): Export + Delete for EVERY
                          un-loadable project — future-version and cloud-sourced
                          included. Export reads the raw data back (locally or
                          from Firestore) so the owner keeps a copy; Delete clears
                          it — from the cloud for every member, when cloud-sourced
                          — behind a confirm whose wording states that blast
                          radius. Was suppressed for future_version while cloud
                          recovery did not exist (v0.50.1). */}
                      <button
                        onClick={() => handleExportCorrupted(error)}
                        className="px-2 py-1 text-xs bg-amber-200 dark:bg-amber-800 text-amber-800 dark:text-amber-200 hover:bg-amber-300 dark:hover:bg-amber-700 rounded"
                        title="Export raw data for recovery"
                      >
                        Export
                      </button>
                      <button
                        onClick={() => handleDeleteCorrupted(error)}
                        className="px-2 py-1 text-xs bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300 hover:bg-red-200 dark:hover:bg-red-800 rounded"
                        title="Delete corrupted project"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {(() => {
        if (projects.length === 0 && cloudLoadPending) {
          return (
            <div role="status" className="sf-below flex items-center justify-center gap-3 py-12">
              <span
                aria-hidden="true"
                className="inline-block w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"
              />
              <p className="text-gray-500 dark:text-gray-400 text-lg">
                {CLOUD_LOADING_LINE}
              </p>
            </div>
          );
        }
        if (accountUnreachable) {
          return (
            <div className="sf-below">
              <AccountUnreachableBody />
            </div>
          );
        }
        if (projects.length === 0) {
          return (
            // The Welcome panel (v0.89.0, contract §3 and §7; stylesheet v3's `.sf-empty`, 16 px below the heading row and
            // the column's full width): a first visit, or every project deleted. Its two buttons are the toolbar's New
            // Project and Load Sample, in the toolbar's own primary and secondary looks, greyed with them by the create gate.
            <div className="sf-empty" data-sf="empty">
              <h2 className="sf-empty-title">
                Welcome to SPERT<span className="sf-mark">®</span> Scheduler
              </h2>
              <p className="sf-empty-text">
                Estimate each activity with three points, then run a Monte Carlo simulation to see when your project is
                likely to finish and how much schedule buffer to hold.
              </p>
              <p className="sf-empty-text">
                Create a project to get started with probabilistic scheduling — or
                load the sample to explore a fully built schedule first.
              </p>
              <div className="sf-empty-actions">
                <button
                  onClick={() => setDialogOpen(true)}
                  disabled={createBlocked}
                  {...describedByWhile(createBlocked, createNoteId)}
                  className="sf-btn px-4 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Create New Project
                </button>
                <button
                  onClick={handleLoadSample}
                  disabled={createBlocked}
                  {...describedByWhile(createBlocked, createNoteId)}
                  className="sf-btn px-4 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Load Sample Project
                </button>
              </div>
              <p className="sf-empty-note">
                The sample project is a working example with 40 activities in eight sections, 68 dependencies and four
                milestones. You can explore it, edit it, or delete it at any time.
              </p>
            </div>
          );
        }
        if (activeProjects.length === 0 && !showArchived) {
          return (
            // Every project archived, Show archived off (v0.89.0, contract §7): the collection is not empty, so not the
            // Welcome panel, but one line in the tile grid's place, 16 px below the filter row, in the page's muted text
            // (4.84 / 6.82 : 1). The same sentence as the other SPERT® apps'. A search typed meanwhile finds nothing either.
            <p className="sf-below text-gray-500 dark:text-gray-400" data-sf="empty">
              {`All projects are archived. Select "Show archived (${archivedProjects.length})" to see them.`}
            </p>
          );
        }
        if (filteredProjects.length === 0) {
          return (
            // A search that matches nothing, in the tile grid's place (contract §7: the app's own line). Every project
            // archived has its own line, above.
            <div className="sf-below text-center py-12" data-sf="empty">
              <p className="text-gray-500 dark:text-gray-400 text-lg">No matching projects.</p>
              <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
                Try a different search term.
              </p>
            </div>
          );
        }
        return (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={filteredProjects.map((p) => p.id)}
            strategy={rectSortingStrategy}
          >
            {/* The frame's tile grid (contract §3): auto-fill columns of at least 340 px, 16 px apart, 16 px below
                the filter row. The tile itself is unchanged. */}
            <div ref={gridRef} className="sf-tiles" data-sf="tiles">
              {filteredProjects.map((project) => (
                <ProjectTile
                  key={project.id}
                  project={project}
                  onNavigate={(id) => navigate(`/project/${id}`)}
                  onDelete={handleDeleteProject}
                  onClone={handleClone}
                  cloneUnavailableNoteId={createBlocked ? createNoteId : undefined}
                  onArchive={archiveProject}
                  onUnarchive={unarchiveProject}
                  onChangeTileColor={handleChangeTileColor}
                  onExport={handleExportProject}
                  onShare={
                    canShareProject(mode, user?.uid, project.owner)
                      ? () => setSharingProject(project)
                      : undefined
                  }
                  onLeave={
                    canLeaveProject(mode, user?.uid, project.owner)
                      ? () => void handleLeaveProject(project)
                      : undefined
                  }
                  keptCopy={keptCopies.has(project.id)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
        );
      })()}

      <NewProjectDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onCreate={handleCreate}
        blocked={createBlocked}
      />

      <ShareProjectModal
        project={sharingProject}
        open={sharingProject !== null}
        onOpenChange={(o) => {
          if (!o) setSharingProject(null);
        }}
      />
    </>
  );
}
