// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { readBoot } from "./boot";
import { D10_CONSUMED, D10_KEY, sGet, sSetReadBack, type UploadSource } from "./keys";

/**
 * The candidate model, its counts, and the two "opens by itself" decisions (Step 1e §3.3 step 8 with 1f ruling 50;
 * ACCOUNT-CONTRACT §7.2; BUILD-PLAN §1.4 "Opening by itself").
 *
 * **Counted** rows: a `local` `owner`-null entry with no row; a held `owner`-null entry with no row; an unsent hold; a
 * rescued hold of an `owner`-null entry with no row. **Uncounted rows never open the dialog alone** (ruling 39), held
 * for this account or not. A dismissed candidate is listed in "Review…" and left out of the count, the line and both
 * openings (contract §7.1).
 */

/** The row's label, rendered by `labelText` (`words.ts`). */
export type CandidateLabel = "mayAlready" | "shared" | "savedWhileSignedIn" | "unsent" | null;

export interface Candidate {
  source: UploadSource;
  /** `{source}:{srcKey}`: the dismissed list's key. */
  key: string;
  /** The project id (`local`, `held`) or the hold id (`hold`): the upload record's `srcKey`. */
  srcKey: string;
  /** The project's id. */
  id: string;
  name: string;
  createdAt: string;
  label: CandidateLabel;
  /** An unsent hold of a project shared with this person: the row adds "From a project shared with you". */
  sharedAlso?: boolean;
  /** Counted by the design's tables, before dismissal. */
  counted: boolean;
  /** "Don't show again for these". */
  dismissed: boolean;
}

export const candidateKey = (source: UploadSource, srcKey: string): string => `${source}:${srcKey}`;

/** Counted and not dismissed: what the line counts and what may open the dialog. */
export const countsForLine = (c: Candidate): boolean => c.counted && !c.dismissed;

/** N for "This browser has ‹N› ‹projects› that aren't in your account." */
export function lineCount(candidates: readonly Candidate[]): number {
  return candidates.filter(countsForLine).length;
}

const heldForAccount = (c: Candidate): boolean => c.source === "held" || c.source === "hold";

/**
 * After an interactive sign-in (contract §7.2; 1f ruling 50): opens only for a counted row held for this account, or
 * a counted `local` row this page created or edited while signed out.
 */
export function shouldOpenAfterInteractiveSignIn(
  candidates: readonly Candidate[],
  pageTouchedIds: ReadonlySet<string> | readonly string[],
): boolean {
  const touched = pageTouchedIds instanceof Set ? pageTouchedIds : new Set(pageTouchedIds as readonly string[]);
  return candidates.some(
    (c) => countsForLine(c) && (heldForAccount(c) || (c.source === "local" && touched.has(c.id))),
  );
}

export interface D10Decision {
  /** Open the upload dialog by itself, with the first-visit line. */
  open: boolean;
  /** Write the consumed marker (`consumeD10`) at this settle. */
  consume: boolean;
}

/**
 * D10 (contract §7.2, K2, R5; 1f ruling 50; E4). At the first signed-in settle after the boot record exists (`d10`
 * absent) and with no invitation token, the record is consumed whether or not the dialog opens. It opens when the boot
 * recorded `oldMode = local` and a live-session signal, and at least one counted row exists, held for this account or
 * `local`. A settle with an invitation token neither opens nor consumes. Pure: the caller writes the marker.
 */
export function d10Decision(
  storage: Storage,
  candidates: readonly Candidate[],
  opts: { inviteToken: boolean },
): D10Decision {
  const boot = readBoot(storage);
  if (!boot || sGet(storage, D10_KEY) !== null || opts.inviteToken) return { open: false, consume: false };
  const open = boot.oldMode === "local" && boot.liveSignal && candidates.some(countsForLine);
  return { open, consume: true };
}

/** The once-per-browser marker. False when storage refused it. */
export function consumeD10(storage: Storage): boolean {
  return sSetReadBack(storage, D10_KEY, D10_CONSUMED);
}
