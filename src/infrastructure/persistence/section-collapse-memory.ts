// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * Per-project memory of which sections of the project page the user collapsed (v0.71.0): the
 * activity grid, and the Milestones and Dependencies panels.
 *
 * The same shape as `scenario-memory.ts`: a JSON map `{ [projectId]: CollapsibleSection[] }`. Signed out, under this
 * browser's `spert-scheduler:collapsed-sections:local` key; signed in (v0.93.0, ACCT26; ruling 14), in memory for the
 * session (`session-view-state.ts`), with no key written. Only COLLAPSED sections are stored, and expanding one deletes
 * it, so a project nobody has touched starts expanded. It is view state for this browser: it never syncs to another
 * device or to a collaborator.
 *
 * ⚠️ UNLIKE `scenario-memory`'s `saveMap`, EVERY STORAGE ACCESS HERE CATCHES. A toggle must never
 * throw: storage can be full, or refused outright (a private window), and the section still has to
 * open and close — it just will not be remembered.
 */

import { writesAreInert } from "./write-target";
import { sessionCollapsedSections } from "./session-view-state";

export type CollapsibleSection = "grid" | "milestones" | "dependencies";

const SECTIONS: readonly CollapsibleSection[] = ["grid", "milestones", "dependencies"];

// v0.71.0 named this key per namespace, a uid's while signed in. v0.93.0 fixes it at "local" (design 1c §3.2).
const LOCAL_KEY = "spert-scheduler:collapsed-sections:local";

function isSection(value: unknown): value is CollapsibleSection {
  return SECTIONS.includes(value as CollapsibleSection);
}

function loadMap(): Record<string, CollapsibleSection[]> {
  // BR-4 (v0.79.x audit): a NULL-PROTOTYPE map, returned on every path. A project id that is an
  // inherited Object property name — "constructor", "toString", "__proto__", "hasOwnProperty" —
  // then reads as undefined here, not as a function. With a plain `{}`, `isSectionCollapsed(
  // "constructor", …)` reached `Object.prototype.constructor` and threw `.includes is not a function`
  // during render, crashing the project page — so a project whose id was such a word could never be
  // opened. The empty/invalid returns are covered too, which is the common case (a project nobody has
  // collapsed has no stored map at all).
  const map: Record<string, CollapsibleSection[]> = Object.create(null);
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return map;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return map;
    for (const [projectId, sections] of Object.entries(parsed)) {
      if (!Array.isArray(sections)) continue;
      const known = sections.filter(isSection);
      if (known.length > 0) map[projectId] = known;
    }
    return map;
  } catch {
    return map;
  }
}

/** True when the user collapsed this section of this project, in this browser. */
export function isSectionCollapsed(projectId: string, section: CollapsibleSection): boolean {
  if (writesAreInert()) return sessionCollapsedSections().get(projectId)?.includes(section) ?? false;
  return loadMap()[projectId]?.includes(section) ?? false;
}

/** Signed in: the session's map, never a key (ruling 14). */
function setSessionCollapsed(projectId: string, section: CollapsibleSection, collapsed: boolean): void {
  const map = sessionCollapsedSections();
  const others = (map.get(projectId) ?? []).filter((s) => s !== section);
  const next = collapsed ? [...others, section] : others;
  if (next.length > 0) map.set(projectId, next);
  else map.delete(projectId);
}

/** Remembers a collapse, or forgets it on expand. Never throws. */
export function setSectionCollapsed(
  projectId: string,
  section: CollapsibleSection,
  collapsed: boolean,
): void {
  if (writesAreInert()) {
    setSessionCollapsed(projectId, section, collapsed);
    return;
  }
  try {
    const map = loadMap();
    const others = (map[projectId] ?? []).filter((s) => s !== section);
    const next = collapsed ? [...others, section] : others;
    if (next.length > 0) map[projectId] = next;
    else delete map[projectId];
    if (Object.keys(map).length > 0) localStorage.setItem(LOCAL_KEY, JSON.stringify(map));
    else localStorage.removeItem(LOCAL_KEY);
  } catch {
    // Not remembered. The section still toggles: the hook holds the choice in memory.
  }
}
