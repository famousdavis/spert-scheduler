// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { StorageMode } from "@ui/providers/StorageProvider";

/**
 * Whether a Dashboard tile offers Leave in Delete's place (v0.92.1, A-01): cloud mode, signed in, and the
 * signed-in user is NOT the project's `owner` field. Never a role.
 *
 * A null `owner` keeps Delete: it is a legacy cloud project, from before v0.42.0 seeded ownership, that may be
 * the user's own — the same reading `canShareProject` makes. Local mode and the owner keep Delete, unchanged.
 */
export function canLeaveProject(
  mode: StorageMode,
  userUid: string | null | undefined,
  ownerUid: string | null,
): boolean {
  return mode === "cloud" && !!userUid && ownerUid !== null && ownerUid !== userUid;
}
