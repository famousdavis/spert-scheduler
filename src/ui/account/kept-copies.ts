// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useEffect } from "react";
import { create } from "zustand";
import type { Project } from "@domain/models/types";
import { keptCopyIds } from "./core/records";
import { useSessionStore } from "./session/session-store";

/**
 * C-01 (fix round; contract §7.4, as Story Map, Forecaster and AHP show it): signed out, the project list marks each kept
 * copy with the module's `KEPT_COPY_MARKER`. Which projects are kept copies is `keptCopyIds` (`core/records.ts`): a
 * `kept` record whose fingerprint the stored content still matches, so an edit takes the marker away as it makes the
 * project a candidate again.
 *
 * The fingerprint is a digest (asynchronous), so the set is held in a small store and read again after each change to
 * the project list; only the latest read is published. Nothing here sets React state from an effect.
 */

const NONE: ReadonlySet<string> = new Set();

const useKeptCopyStore = create<{ ids: ReadonlySet<string> }>(() => ({ ids: NONE }));

let latest = 0;

/** Reads this browser's kept copies again; a read overtaken by a later one is dropped. */
export function refreshKeptCopies(storage: Storage = localStorage): Promise<void> {
  const mine = ++latest;
  return keptCopyIds(storage).then(
    (ids) => {
      if (mine === latest) useKeptCopyStore.setState({ ids });
    },
    () => {
      if (mine === latest) useKeptCopyStore.setState({ ids: NONE });
    },
  );
}

/** The ids of the kept copies among `projects`' browser, while signed out; none while signed in or restoring. */
export function useKeptCopyIds(projects: readonly Project[]): ReadonlySet<string> {
  const signedOut = useSessionStore((s) => s.status === "signedOut");
  useEffect(() => {
    if (signedOut) void refreshKeptCopies();
  }, [projects, signedOut]);
  const ids = useKeptCopyStore((s) => s.ids);
  return signedOut ? ids : NONE;
}

/** Tests only. */
export function _resetKeptCopiesForTests(): void {
  latest++;
  useKeptCopyStore.setState({ ids: NONE });
}
