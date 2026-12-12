// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * Lightweight per-project persistence for the last-active scenario ID.
 *
 * Signed out, a JSON map { [projectId]: scenarioId } under this browser's
 * `spert-scheduler:active-scenarios:local` key. Signed in (v0.93.0, ACCT26;
 * ruling 14), the same map lives in memory for the session
 * (`session-view-state.ts`) and no key is written. Bounded by the number of
 * projects.
 */

import { writesAreInert } from "./write-target";
import { sessionLastScenarios } from "./session-view-state";

// v0.45.3 named this key per namespace, a uid's while signed in. v0.93.0 fixes
// it at "local": nothing is written under a uid again (design 1c §3.2).
const KEY_BASE = "spert-scheduler:active-scenarios";
const LEGACY_KEY = KEY_BASE; // pre-v0.45.3 unscoped key
const LOCAL_KEY = `${KEY_BASE}:local`;

/** Read → write-and-verify → delete migration of the pre-v0.45.3 legacy
 *  key into the `local` namespace. Read-before-delete ordering means a
 *  mid-migration crash leaves the data under BOTH keys (recoverable),
 *  never under neither. Idempotent. */
let legacyMigrationDone = false;
export function migrateLegacyScenarioMemoryToLocal(): void {
  if (legacyMigrationDone) return;
  legacyMigrationDone = true;

  const value = localStorage.getItem(LEGACY_KEY);
  if (value === null) return;

  const targetKey = `${KEY_BASE}:local`;
  try {
    localStorage.setItem(targetKey, value);
    if (localStorage.getItem(targetKey) === value) {
      localStorage.removeItem(LEGACY_KEY);
    }
  } catch {
    // Quota exceeded — leave the legacy key in place; the next boot retries.
  }
}

// Run the migration at module load. Tests that need a clean slate can call
// `_resetLegacyScenarioMemoryMigrationForTests()`.
if (typeof localStorage !== "undefined") {
  migrateLegacyScenarioMemoryToLocal();
}

export function _resetLegacyScenarioMemoryMigrationForTests(): void {
  legacyMigrationDone = false;
}

function loadMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      const map: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === "string") map[k] = v;
      }
      return map;
    }
    return {};
  } catch {
    return {};
  }
}

function saveMap(map: Record<string, string>): void {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(map));
}

/** Returns the last-active scenario ID for a project, or null if none stored. */
export function getLastScenarioId(projectId: string): string | null {
  if (writesAreInert()) return sessionLastScenarios().get(projectId) ?? null;
  const map = loadMap();
  return map[projectId] ?? null;
}

/** Remembers the last-active scenario ID for a project: signed in, for the session only. */
export function setLastScenarioId(projectId: string, scenarioId: string): void {
  if (writesAreInert()) {
    sessionLastScenarios().set(projectId, scenarioId);
    return;
  }
  const map = loadMap();
  map[projectId] = scenarioId;
  saveMap(map);
}

/** Removes the entry for a deleted project (optional cleanup): signed in, from the session's map only. */
export function removeLastScenarioId(projectId: string): void {
  if (writesAreInert()) {
    sessionLastScenarios().delete(projectId);
    return;
  }
  const map = loadMap();
  delete map[projectId];
  saveMap(map);
}
