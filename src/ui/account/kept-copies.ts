// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useMemo } from "react";
import type { Project } from "@domain/models/types";
import { keptCopyIds } from "./core/records";
import { useSessionStore } from "./session/session-store";

/**
 * C-01 and F2-1 (fix rounds; contract §7.4, as Story Map, Forecaster and AHP show it): signed out, the project list
 * marks each kept copy with the module's `KEPT_COPY_MARKER`. Which projects are kept copies is `keptCopyIds`
 * (`core/records.ts`): a `local` item with a `kept` record of any account, edited or not. Never while a session
 * restores or is signed in.
 *
 * Read from this browser's storage during render, as the moved line is, again whenever the project list changes. No
 * listener for another tab's change (a v0.93.1 follow-up, FC-04).
 */

const NONE: ReadonlySet<string> = new Set();

/** The kept copies among `projects`, while signed out; none while restoring or signed in. */
export function useKeptCopyIds(projects: readonly Project[]): ReadonlySet<string> {
  const signedOut = useSessionStore((s) => s.status === "signedOut");
  return useMemo(() => {
    if (!signedOut) return NONE;
    const kept = keptCopyIds(localStorage);
    return new Set(projects.filter((p) => kept.has(p.id)).map((p) => p.id));
  }, [projects, signedOut]);
}
