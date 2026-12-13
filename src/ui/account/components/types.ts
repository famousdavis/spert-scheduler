// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { UploadSource } from "../core/keys";

/** Who is signed in, as the surfaces show them: the provider's display name and email, nothing else. */
export interface AccountUser {
  displayName: string | null;
  email: string | null;
}

/** §8.1's question, as the sign-out flow reports it (K8, C6). */
export interface UnsentQuestion {
  /** At least one unsettled write can be held: "Keep them in this browser and sign out" is offered. */
  canKeep: boolean;
  /** At least one unsettled write cannot be held: the lost-changes line is shown. */
  lost: boolean;
}

export type UnsentChoice = "stay" | "keep" | "anyway";

/** One item's outcome after a move (§7.4; D15's three reasons). */
export type MoveOutcome = "moved" | "unreachable" | "unreadable" | "failed";

/** A row of the result screen. `source` decides "Keep a copy" (`local` rows only, BUILD-PLAN §1.6) and #15. */
export interface UploadResultRow {
  key: string;
  name: string;
  source: UploadSource;
  outcome: MoveOutcome;
}
