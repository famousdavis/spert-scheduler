// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { REASON_FAILED, REASON_UNREACHABLE, REASON_UNREADABLE } from "@ui/helpers/spert-account";
import type { MoveOutcome, UploadResultRow } from "./types";

/** D15's three reasons, the module's words. */
export const REASON_TEXT: Readonly<Record<Exclude<MoveOutcome, "moved">, string>> = {
  unreachable: REASON_UNREACHABLE,
  unreadable: REASON_UNREADABLE,
  failed: REASON_FAILED,
};

export interface UploadSummary {
  moved: number;
  /** Moved `local` rows: the only ones "Keep a copy" keeps (BUILD-PLAN §1.6). */
  movedLocal: number;
  /** Moved held rows and holds: they always leave at Close. */
  movedHeld: number;
  failed: { key: string; name: string; reason: string }[];
}

/** The result screen's figures (§7.4). */
export function summariseUpload(rows: readonly UploadResultRow[]): UploadSummary {
  const out: UploadSummary = { moved: 0, movedLocal: 0, movedHeld: 0, failed: [] };
  for (const r of rows) {
    if (r.outcome !== "moved") {
      out.failed.push({ key: r.key, name: r.name, reason: REASON_TEXT[r.outcome] });
      continue;
    }
    out.moved++;
    if (r.source === "local") out.movedLocal++;
    else out.movedHeld++;
  }
  return out;
}
