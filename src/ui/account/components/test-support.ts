// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { candidateKey, type Candidate } from "../core/candidates";
import type { UploadSource } from "../core/keys";
import type { MoveOutcome, UploadResultRow } from "./types";

/**
 * Typed fixtures for the account surfaces' tests: WP1's `Candidate` and the result rows, every field set, never cast.
 * Imported by tests only.
 */
export function candidate(
  name: string,
  over: Partial<Omit<Candidate, "name">> & { source?: UploadSource } = {},
): Candidate {
  const source = over.source ?? "local";
  const id = over.id ?? `id-${name.toLowerCase()}`;
  const srcKey = over.srcKey ?? id;
  return {
    source,
    key: over.key ?? candidateKey(source, srcKey),
    srcKey,
    id,
    name,
    createdAt: over.createdAt ?? "2026-03-01T12:00:00.000Z",
    label: over.label ?? null,
    sharedAlso: over.sharedAlso,
    counted: over.counted ?? true,
    dismissed: over.dismissed ?? false,
  };
}

export function resultRow(name: string, source: UploadSource, outcome: MoveOutcome): UploadResultRow {
  return { key: `${source}:${name}`, name, source, outcome };
}
