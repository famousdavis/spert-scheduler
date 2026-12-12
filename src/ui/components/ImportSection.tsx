// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { Project } from "@domain/models/types";
import type { ConflictInfo } from "@app/api/export-import-service";
import { useImportState, type UseImportStateResult } from "@ui/hooks/use-import-state";
import { importDoneBanner } from "@ui/helpers/import-banner";
import { CLOUD_PROJECT_IMPORT_WAIT_NOTE } from "@ui/helpers/cloud-create-gate";
import { importAsCopiesLine } from "@ui/account/words";

interface ImportSectionProps {
  projects: Project[];
}

interface ImportPanelProps {
  /** One `useImportState` — the panel shows it; the file input that feeds it may sit elsewhere. */
  flow: UseImportStateResult;
  /**
   * The Dashboard: its toolbar's Import holds the file input, and the note under the toolbar says why
   * Import is greyed, so the panel shows only the import itself — its error, preview and result. It is
   * rendered only while an import is under way (`ProjectsPage`).
   */
  pickedFromToolbar?: boolean;
}

const RADIO_LABEL: Record<"skip" | "replace" | "copy", string> = {
  skip: "Skip",
  replace: "Replace existing",
  copy: "Import as copy",
};

/** Settings' Import Projects: Choose File and the whole import, from its own `useImportState`. */
export function ImportSection({ projects }: ImportSectionProps) {
  const flow = useImportState({ currentProjects: projects });
  return <ImportPanel flow={flow} />;
}

/**
 * The project file input — hidden, and clicked by Settings' Choose File or by the Dashboard toolbar's
 * Import. One definition, so the two pages give it the same name and label.
 */
export function ImportFileInput({ flow }: { flow: UseImportStateResult }) {
  const { fileInputRef, handleFileChange } = flow;
  return (
    <input
      ref={fileInputRef}
      type="file"
      id="projectImportFile"
      name="projectImportFile"
      aria-label="Project import JSON file"
      accept=".json"
      onChange={handleFileChange}
      className="hidden"
    />
  );
}

export function ImportPanel({ flow, pickedFromToolbar = false }: ImportPanelProps) {
  const {
    importState,
    mode,
    importWaitsForCloud,
    applyPreferences,
    toggleApplyPreferences,
    fileInputRef,
    previewHeadingRef,
    updateDecision,
    handleConfirmImport,
    cancelImport,
  } = flow;

  // WI-113: the confirm's own condition — greyed exactly while an import would be refused.
  const cloudPending = importWaitsForCloud;

  return (
    <section className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-6">
      <h2 className="text-lg font-semibold text-blue-600 dark:text-blue-400">
        Import Projects
      </h2>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
        Upload a previously exported JSON file to restore or add projects.
      </p>

      <div className="mt-4 space-y-4">
        {!pickedFromToolbar && (
          <>
            <ImportFileInput flow={flow} />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={cloudPending}
              className="px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 text-sm rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Choose File
            </button>

            {cloudPending && (
              <div
                role="note"
                className="rounded-md bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 p-3"
              >
                <p className="text-sm text-amber-700 dark:text-amber-300">
                  {CLOUD_PROJECT_IMPORT_WAIT_NOTE}
                </p>
              </div>
            )}
          </>
        )}

        {importState.step === "error" && (
          <div
            role="alert"
            aria-live="assertive"
            className="border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 rounded-md p-3"
          >
            <p className="text-sm font-medium text-red-800 dark:text-red-200">
              {importState.error}
            </p>
            {importState.details && (
              <p className="mt-1 text-xs text-red-700 dark:text-red-300">
                {importState.details}
              </p>
            )}
            <button
              type="button"
              onClick={cancelImport}
              className="mt-2 text-sm text-red-700 dark:text-red-300 hover:text-red-900 dark:hover:text-red-100 underline"
            >
              Try another file
            </button>
          </div>
        )}

        {importState.step === "applying" && (
          <div
            aria-busy="true"
            aria-label="Applying import…"
            className="flex items-center gap-2 p-3"
          >
            <span className="inline-block w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            <span className="text-sm text-gray-700 dark:text-gray-300">
              Applying import…
            </span>
          </div>
        )}

        {importState.step === "preview" && (
          <div
            role="region"
            aria-labelledby="import-preview-heading"
            onKeyDown={(e) => {
              if (e.key === "Escape") cancelImport();
            }}
            className="space-y-3"
          >
            <h3
              ref={previewHeadingRef}
              tabIndex={-1}
              id="import-preview-heading"
              className="text-sm font-semibold text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:outline-none"
            >
              Review Import
            </h3>

            {importState.cloudRefreshed &&
              (() => {
                const diff = importState.cloudRefreshDiff;
                const parts: string[] = [];
                if (diff?.vanished)
                  parts.push(
                    `${diff.vanished} conflict${diff.vanished !== 1 ? "s" : ""} no longer apply — those projects will be imported as new`
                  );
                if (diff?.newConflicts)
                  parts.push(
                    `${diff.newConflicts} new conflict${diff.newConflicts !== 1 ? "s" : ""} detected`
                  );
                if (diff?.kindChanged)
                  parts.push(
                    `${diff.kindChanged} conflict${diff.kindChanged !== 1 ? "s" : ""} changed type`
                  );
                const urgent = (diff?.vanished ?? 0) > 0;
                return (
                  <div
                    role="note"
                    aria-live={urgent ? "assertive" : "polite"}
                    className="rounded-md bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 p-3"
                  >
                    <p className="text-sm text-amber-700 dark:text-amber-300">
                      Your cloud projects finished loading.
                      {parts.length > 0 && ` ${parts.join("; ")}.`}{" "}
                      Your "Replace preferences" setting was reset — re-check
                      if intended. Cancel and review, or confirm if the
                      conflict list looks correct.
                    </p>
                  </div>
                );
              })()}

            {importState.preferences !== undefined && (
              <div
                role="note"
                className="rounded-md bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 p-3"
              >
                <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                  Preferences included
                </p>
                <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">
                  This file includes user preferences (date format, default
                  percentiles, trial count, and other settings). By default,
                  your current preferences are kept. Checking the box below
                  will overwrite all your preference settings and cannot be
                  undone.
                </p>
                <label
                  htmlFor="applyPreferences"
                  className="flex items-center gap-2 mt-2 text-sm text-amber-700 dark:text-amber-300 cursor-pointer"
                >
                  <input
                    id="applyPreferences"
                    name="applyPreferences"
                    type="checkbox"
                    checked={applyPreferences}
                    onChange={toggleApplyPreferences}
                  />
                  Replace my preferences with values from this file
                </label>
              </div>
            )}

            {importState.projects.filter(
              (p) =>
                !importState.decisions.some(
                  (d) => d.importedProjectId === p.id
                )
            ).length > 0 && (
              <div className="border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-900/20 rounded-md p-4">
                <p className="text-sm font-medium text-green-800 dark:text-green-200">
                  Ready to import:
                </p>
                <ul className="mt-1 space-y-0.5">
                  {importState.projects
                    .filter(
                      (p) =>
                        !importState.decisions.some(
                          (d) => d.importedProjectId === p.id
                        )
                    )
                    .map((p) => (
                      <li
                        key={p.id}
                        className="text-sm text-green-700 dark:text-green-300"
                      >
                        {p.name}{" "}
                        <span className="text-green-700 text-xs">
                          ({p.scenarios.length} scenario
                          {p.scenarios.length !== 1 ? "s" : ""})
                        </span>
                      </li>
                    ))}
                </ul>
                {/* D92-1 (v0.93.0, ruling 12): one line for every file project whose id is stored here but not shown. */}
                {importState.hiddenIds.length > 0 && (
                  <p role="note" className="mt-2 text-sm text-green-800 dark:text-green-200">
                    {importAsCopiesLine(importState.hiddenIds.length)}
                  </p>
                )}
              </div>
            )}

            {importState.dependencyIssues.length > 0 && (
              /* Reported, never acted on: these projects import unmodified. The preview is
                 the one place the user can still respond — by skipping the project — which
                 is why the warning belongs here as well as in the done banner. */
              <div
                className="border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20 rounded-md p-4"
                role="status"
              >
                <p className="text-sm font-medium text-amber-900 dark:text-amber-200">
                  {importState.dependencyIssues.length} project
                  {importState.dependencyIssues.length !== 1 ? "s have" : " has"} dependency
                  problems
                </p>
                <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
                  These projects will still be imported, exactly as they are in the file. The
                  affected scenarios cannot compute a schedule until the problems are fixed.
                </p>
                <ul className="mt-2 space-y-1">
                  {importState.dependencyIssues.map((issue) => (
                    <li
                      key={issue.projectId}
                      className="text-sm text-amber-800 dark:text-amber-300"
                    >
                      {issue.projectName}
                      <ul className="ml-4 mt-0.5 space-y-0.5">
                        {issue.scenarios.map((sc) => (
                          <li key={sc.scenarioId} className="text-xs">
                            {sc.scenarioName}:{" "}
                            {sc.errors.map((e) => e.message).join("; ")}
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {importState.decisions.length > 0 && (
              <div className="border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 rounded-md p-4 space-y-3">
                <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                  {importState.decisions.length} conflict
                  {importState.decisions.length !== 1 ? "s" : ""} to resolve:
                </p>
                {importState.decisions.map((decision) => {
                  const sourceConflict: ConflictInfo | undefined =
                    decision.kind === "id"
                      ? importState.conflicts.find(
                          (c) =>
                            c.importedProject.id === decision.importedProjectId
                        )
                      : importState.nameConflicts.find(
                          (c) =>
                            c.importedProject.id === decision.importedProjectId
                        );
                  if (!sourceConflict) return null;
                  const labelId = `conflict-label-${decision.importedProjectId}`;
                  return (
                    <div
                      key={decision.importedProjectId}
                      className="bg-white dark:bg-gray-800 rounded p-3 border border-amber-100 dark:border-amber-900"
                    >
                      <p
                        id={labelId}
                        className="text-sm font-medium text-gray-900 dark:text-gray-100"
                      >
                        {sourceConflict.importedProject.name}{" "}
                        <span className="text-xs text-amber-700 dark:text-amber-400">
                          (
                          {decision.kind === "id" ? "ID match" : "Name match"}:
                          "{sourceConflict.existingProject.name}")
                        </span>
                      </p>
                      <div
                        role="radiogroup"
                        aria-labelledby={labelId}
                        className="mt-2 flex flex-wrap gap-4"
                      >
                        {(["skip", "replace", "copy"] as const).map((opt) => (
                          <label
                            key={opt}
                            className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300 cursor-pointer"
                          >
                            <input
                              type="radio"
                              name={`conflict-${decision.importedProjectId}`}
                              checked={decision.action === opt}
                              onChange={() =>
                                updateDecision(
                                  decision.importedProjectId,
                                  opt
                                )
                              }
                              className="text-blue-600"
                            />
                            {RADIO_LABEL[opt]}
                          </label>
                        ))}
                      </div>
                      {decision.action === "replace" && (
                        <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                          ⚠ Existing project content (scenarios, activities)
                          will be replaced. Sharing settings, creation date,
                          and archived status are preserved. Consider "Import
                          as copy" to keep both.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleConfirmImport}
                className="px-4 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700"
              >
                Confirm Import
              </button>
              <button
                type="button"
                onClick={cancelImport}
                className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:text-gray-800 dark:hover:text-gray-100"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {importState.step === "done" &&
          (() => {
            const { text, hasErrors, cloudSyncActive } = importDoneBanner(
              importState.outcome,
              importState.total,
              mode,
              importState.dependencyIssueCount
            );
            return (
              <div
                role={hasErrors ? "alert" : "status"}
                aria-live={hasErrors ? "assertive" : "polite"}
                className={`border rounded-md p-3 ${hasErrors ? "border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-900/20" : "border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-900/20"}`}
              >
                <p
                  className={`text-sm font-medium ${hasErrors ? "text-amber-800 dark:text-amber-200" : "text-green-800 dark:text-green-200"}`}
                >
                  {text}
                </p>
                {cloudSyncActive && (
                  <p className="mt-1 text-xs text-green-700 dark:text-green-300">
                    Cloud sync running in background.
                  </p>
                )}
                {importState.outcome.errors.length > 0 && (
                  <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                    {importState.outcome.errors.length} project
                    {importState.outcome.errors.length !== 1 ? "s" : ""} could
                    not be saved to local storage. Your data is in memory but
                    may not persist after reload
                    {mode === "cloud"
                      ? " (cloud sync may recover this)"
                      : ""}
                    .
                  </p>
                )}
                {importState.outcome.driftSkipped.length > 0 && (
                  <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                    {/* "s were" / " was" — the same construction as importDoneBanner,
                        which pluralises the noun and inflects the verb together. */}
                    {importState.outcome.driftSkipped.length} project
                    {importState.outcome.driftSkipped.length !== 1
                      ? "s were"
                      : " was"}{" "}
                    skipped because conflicts emerged after the preview opened.
                  </p>
                )}
                <button
                  type="button"
                  onClick={cancelImport}
                  className="mt-2 text-sm underline text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100"
                >
                  Import another file
                </button>
              </div>
            );
          })()}
      </div>
    </section>
  );
}
