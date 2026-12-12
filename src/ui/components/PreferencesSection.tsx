// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useId, useState, useEffect } from "react";
import { ToggleSwitch } from "./ToggleSwitch";
import { confirmDialog } from "@ui/hooks/use-confirm-store";
import {
  RSM_LEVELS,
  RSM_LABELS,
  DISTRIBUTION_TYPES,
  DATE_FORMATS,
  THEME_OPTIONS,
  WEEKDAY_LABELS,
} from "@domain/models/types";
import type {
  RSMLevel,
  DistributionType,
  DateFormatPreference,
  ThemePreference,
} from "@domain/models/types";
import {
  ACTIVITY_PERCENTILE_OPTIONS,
  PROJECT_PERCENTILE_OPTIONS,
} from "@ui/helpers/percentile-options";
import { distributionLabel } from "@domain/helpers/format-labels";
import { useShallow } from "zustand/react/shallow";
import { usePreferencesStore } from "@ui/hooks/use-preferences-store";
import HeuristicSuggester from "./HeuristicSuggester";
import { ScheduleHealthSection } from "./ScheduleHealthSection";
import { describedByWhile } from "@ui/helpers/cloud-create-gate";
import { ACCOUNT_SETTINGS_WAIT_LINE } from "@ui/account/words";

/** The wait line's look: the amber note the import sections use for theirs. */
const WAIT_LINE_CLASS =
  "mt-3 rounded-md bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 p-3 text-sm " +
  "text-amber-700 dark:text-amber-300";

const THEME_LABELS: Record<ThemePreference, string> = {
  light: "Light",
  dark: "Dark",
  system: "System",
};

/**
 * Settings' Preferences. Since v0.93.0 (ACCT26 #10) every ACCOUNT-held control here, and Reset, is greyed out while a
 * signed-in user's settings are not ready (`pending` until the account's first load answers, or `unreachable`), with
 * one line at the top saying why; the store refuses those writes then, and this shows it. Theme is per-device
 * (`PER_DEVICE_KEYS`) and stays editable. Signed out, or ready, nothing is greyed.
 */
export function PreferencesSection() {
  const waiting = usePreferencesStore((s) => s.settingsState === "pending" || s.settingsState === "unreachable");
  const { preferences, updatePreferences, resetPreferences } = usePreferencesStore(
    useShallow((s) => ({
      preferences: s.preferences,
      updatePreferences: s.updatePreferences,
      resetPreferences: s.resetPreferences,
    }))
  );

  // Local string state for heuristic % inputs — allows free typing, validates on blur
  const [localMinPct, setLocalMinPct] = useState(String(preferences.defaultHeuristicMinPercent));
  const [localMaxPct, setLocalMaxPct] = useState(String(preferences.defaultHeuristicMaxPercent));
  useEffect(() => { setLocalMinPct(String(preferences.defaultHeuristicMinPercent)); }, [preferences.defaultHeuristicMinPercent]); // eslint-disable-line react-hooks/set-state-in-effect
  useEffect(() => { setLocalMaxPct(String(preferences.defaultHeuristicMaxPercent)); }, [preferences.defaultHeuristicMaxPercent]); // eslint-disable-line react-hooks/set-state-in-effect

  const baseId = useId();
  const themeId = `${baseId}-theme`;
  const trialsId = `${baseId}-trials`;
  const distributionId = `${baseId}-distribution`;
  const confidenceId = `${baseId}-confidence`;
  const activityTargetId = `${baseId}-activity`;
  const projectTargetId = `${baseId}-project`;
  const dateFormatId = `${baseId}-dateformat`;
  const heuristicMinId = `${baseId}-hmin`;
  const heuristicMaxId = `${baseId}-hmax`;
  const waitLineId = `${baseId}-wait`;
  // Spread onto every account-held control: greyed out, and described by the wait line, while settings are not ready.
  const held = { disabled: waiting, ...describedByWhile(waiting, waitLineId) };

  const handleHeuristicApply = (minPct: number, maxPct: number) => {
    setLocalMinPct(String(minPct));
    setLocalMaxPct(String(maxPct));
    updatePreferences({
      defaultHeuristicMinPercent: minPct,
      defaultHeuristicMaxPercent: maxPct,
    });
  };

  // WI-6b — the ONLY one of the five abort sites whose opener SURVIVES: resetting preferences
  // does not unmount this section, so the Reset button is still there to return focus to and
  // `ConfirmDialog`'s own captured-`activeElement` restore handles it. Deliberately NO focus
  // tail here; adding one would duplicate the component's job and hide whether it works.
  const handleReset = async () => {
    const ok = await confirmDialog.ask({
      title: "Reset all preferences to defaults?",
      description:
        "Every setting on this page returns to its default value. Your projects and scenarios are not affected. This cannot be undone.",
      confirmLabel: "Reset",
      destructive: true,
    });
    if (!ok) return;
    resetPreferences();
  };

  return (
    <section className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-6">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-lg font-semibold text-blue-600 dark:text-blue-400">Preferences</h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Set defaults for new scenarios and display options.
          </p>
        </div>
        <button
          onClick={handleReset}
          {...held}
          className="text-sm text-gray-500 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:text-gray-500"
        >
          Reset to defaults
        </button>
      </div>
      {waiting && (
        <p id={waitLineId} className={WAIT_LINE_CLASS}>
          {ACCOUNT_SETTINGS_WAIT_LINE}
        </p>
      )}

      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Theme */}
        <div>
          <label htmlFor={themeId} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Theme
          </label>
          <select
            id={themeId}
            name="theme"
            value={preferences.theme ?? "system"}
            onChange={(e) =>
              updatePreferences({
                theme: e.target.value as ThemePreference,
              })
            }
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-sm focus:border-blue-400 focus:outline-none bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
          >
            {THEME_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {THEME_LABELS[t]}
              </option>
            ))}
          </select>
        </div>
        {/* Default Trial Count */}
        <div>
          <label htmlFor={trialsId} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Default Trial Count
          </label>
          <select
            id={trialsId}
            name="defaultTrialCount"
            {...held}
            value={preferences.defaultTrialCount}
            onChange={(e) =>
              updatePreferences({
                defaultTrialCount: parseInt(e.target.value, 10),
              })
            }
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-sm focus:border-blue-400 focus:outline-none bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {[1000, 5000, 10000, 25000, 50000, 100000].map(
              (n) => (
                <option key={n} value={n}>
                  {n.toLocaleString()}
                </option>
              )
            )}
          </select>
        </div>

        {/* Default Distribution Type */}
        <div>
          <label htmlFor={distributionId} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Default Distribution Type
          </label>
          <select
            id={distributionId}
            name="defaultDistributionType"
            {...held}
            value={preferences.defaultDistributionType}
            onChange={(e) =>
              updatePreferences({
                defaultDistributionType: e.target.value as DistributionType,
              })
            }
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-sm focus:border-blue-400 focus:outline-none bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {DISTRIBUTION_TYPES.map((dt) => (
              <option key={dt} value={dt}>
                {distributionLabel(dt)}
              </option>
            ))}
          </select>
        </div>

        {/* Default Confidence Level */}
        <div>
          <label htmlFor={confidenceId} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Default Confidence Level
          </label>
          <select
            id={confidenceId}
            name="defaultConfidenceLevel"
            {...held}
            value={preferences.defaultConfidenceLevel}
            onChange={(e) =>
              updatePreferences({
                defaultConfidenceLevel: e.target.value as RSMLevel,
              })
            }
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-sm focus:border-blue-400 focus:outline-none bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {RSM_LEVELS.map((level) => (
              <option key={level} value={level}>
                {RSM_LABELS[level]}
              </option>
            ))}
          </select>
        </div>

        {/* Default Activity Target */}
        <div>
          <label htmlFor={activityTargetId} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Default Activity Target
          </label>
          <select
            id={activityTargetId}
            name="defaultActivityTarget"
            {...held}
            value={preferences.defaultActivityTarget}
            onChange={(e) =>
              updatePreferences({
                defaultActivityTarget: parseFloat(e.target.value),
              })
            }
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-sm focus:border-blue-400 focus:outline-none bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {ACTIVITY_PERCENTILE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Default Project Target */}
        <div>
          <label htmlFor={projectTargetId} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Default Project Target
          </label>
          <select
            id={projectTargetId}
            name="defaultProjectTarget"
            {...held}
            value={preferences.defaultProjectTarget}
            onChange={(e) =>
              updatePreferences({
                defaultProjectTarget: parseFloat(e.target.value),
              })
            }
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-sm focus:border-blue-400 focus:outline-none bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {PROJECT_PERCENTILE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Date Format */}
        <div>
          <label htmlFor={dateFormatId} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Date Format
          </label>
          <select
            id={dateFormatId}
            name="dateFormat"
            {...held}
            value={preferences.dateFormat}
            onChange={(e) =>
              updatePreferences({
                dateFormat: e.target.value as DateFormatPreference,
              })
            }
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-sm focus:border-blue-400 focus:outline-none bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {DATE_FORMATS.map((fmt) => (
              <option key={fmt} value={fmt}>
                {fmt}
              </option>
            ))}
          </select>
        </div>

        {/* Work Days */}
        {(() => {
          const workDays = preferences.workDays ?? [1, 2, 3, 4, 5];
          const workDaySet = new Set(workDays);
          const toggleDay = (day: number) => {
            if (workDaySet.has(day)) {
              if (workDaySet.size <= 1) return; // prevent empty
              updatePreferences({ workDays: workDays.filter((d) => d !== day) });
            } else {
              updatePreferences({ workDays: [...workDays, day].sort((a, b) => a - b) });
            }
          };
          return (
            <div className="sm:col-span-2">
              <div className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Work Days
              </div>
              <div className="flex items-center gap-1.5">
                {WEEKDAY_LABELS.map((label, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => toggleDay(i)}
                    {...held}
                    className={`px-2.5 py-1 text-xs font-medium rounded-full transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                      workDaySet.has(i)
                        ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 hover:bg-blue-200 dark:hover:bg-blue-900/60"
                        : "bg-gray-100 text-gray-400 dark:bg-gray-700 dark:text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-600"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {workDays.length === 1 && (
                <p className="mt-1.5 text-xs text-amber-700 dark:text-amber-400">
                  This creates a one-day work week.
                </p>
              )}
            </div>
          );
        })()}

        {/* Dependencies Enabled */}
        <div className="flex items-center gap-3 sm:col-span-2">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Enable Dependencies by Default
          </span>
          <ToggleSwitch
            ariaLabel="Enable dependencies by default"
            disabled={waiting}
            checked={preferences.defaultDependencyMode}
            onChange={(val) => updatePreferences({ defaultDependencyMode: val })}
          />
          <span className="text-xs text-gray-500 dark:text-gray-400">
            Use dependency-aware scheduling for new scenarios
          </span>
        </div>

        {/* Heuristic Enabled + Min/Max % */}
        <div className="flex items-center gap-3 flex-wrap sm:col-span-2">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Enable Heuristic by Default
          </span>
          <ToggleSwitch
            ariaLabel="Enable heuristic by default"
            disabled={waiting}
            checked={preferences.defaultHeuristicEnabled}
            onChange={(val) => updatePreferences({ defaultHeuristicEnabled: val })}
          />
          <span className="text-xs text-gray-500 dark:text-gray-400">
            Auto-calculate min/max from Most Likely for new scenarios
          </span>
          <div className="flex items-center gap-2 ml-2">
            <label htmlFor={heuristicMinId} className="text-xs text-gray-500 dark:text-gray-400">Min %</label>
            <input
              id={heuristicMinId}
              name="defaultHeuristicMinPercent"
              {...held}
              type="number"
              value={localMinPct}
              onChange={(e) => setLocalMinPct(e.target.value)}
              onBlur={() => {
                const val = parseInt(localMinPct, 10);
                if (!isNaN(val) && val >= 1 && val <= 99) {
                  updatePreferences({ defaultHeuristicMinPercent: val });
                } else {
                  setLocalMinPct(String(preferences.defaultHeuristicMinPercent));
                }
              }}
              className="w-16 px-2 py-1 border border-gray-300 dark:border-gray-600 rounded-md text-sm text-right tabular-nums focus:border-blue-400 focus:outline-none bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
              min={1}
              max={99}
              step={1}
            />
            <label htmlFor={heuristicMaxId} className="text-xs text-gray-500 dark:text-gray-400">Max %</label>
            <input
              id={heuristicMaxId}
              name="defaultHeuristicMaxPercent"
              {...held}
              type="number"
              value={localMaxPct}
              onChange={(e) => setLocalMaxPct(e.target.value)}
              onBlur={() => {
                const val = parseInt(localMaxPct, 10);
                if (!isNaN(val) && val >= 101 && val <= 1000) {
                  updatePreferences({ defaultHeuristicMaxPercent: val });
                } else {
                  setLocalMaxPct(String(preferences.defaultHeuristicMaxPercent));
                }
              }}
              className="w-20 px-2 py-1 border border-gray-300 dark:border-gray-600 rounded-md text-sm text-right tabular-nums focus:border-blue-400 focus:outline-none bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
              min={101}
              max={1000}
              step={1}
            />
          </div>
          <HeuristicSuggester onApply={handleHeuristicApply} held={held} />
        </div>

        {/* Parkinson's Law Enabled */}
        <div className="flex items-center gap-3 sm:col-span-2">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Enable Parkinson&apos;s Law by Default
          </span>
          <ToggleSwitch
            ariaLabel="Enable Parkinson's Law by default"
            disabled={waiting}
            checked={preferences.defaultParkinsonsLawEnabled ?? true}
            onChange={(val) => updatePreferences({ defaultParkinsonsLawEnabled: val })}
          />
          <span className="text-xs text-gray-500 dark:text-gray-400">
            Clamp simulated activity durations to at least the deterministic duration — set by the Default Activity Target — for new scenarios
          </span>
        </div>

        {/* Finish Target — Schedule Health Thresholds */}
        <ScheduleHealthSection
          greenPct={preferences.targetFinishGreenPct ?? 80}
          amberPct={preferences.targetFinishAmberPct ?? 50}
          onUpdate={updatePreferences}
          held={held}
        />

        {/* Auto-Run Simulation */}
        <div className="sm:col-span-2">
          <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
            <input
              type="checkbox"
              name="autoRunSimulation"
              {...held}
              checked={preferences.autoRunSimulation}
              onChange={(e) =>
                updatePreferences({ autoRunSimulation: e.target.checked })
              }
              className="rounded border-gray-300 dark:border-gray-600 disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <span className="font-medium">Auto-run simulation</span>
            <span className="text-gray-500 dark:text-gray-400">
              — automatically re-run after activity changes (500ms debounce)
            </span>
          </label>
        </div>
      </div>
    </section>
  );
}
