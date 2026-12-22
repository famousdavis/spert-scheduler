// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { endStoredAiSession } from "@app/ai-session-teardown";
import type { LoadAllResult } from "@infrastructure/firebase/firestore-driver";
import { listHolds } from "@ui/account/core/holds";
import { LOCAL_NS, projectKey, sGet } from "@ui/account/core/keys";
import { goToCollection, urlProjectId } from "./navigation";

/**
 * ACCOUNT-CONTRACT §6.2 (and §14 T13), v0.93.0 WP9: a URL naming an item the account refuses, while this browser holds
 * that id. A restore with the hint keeps the URL; but when the URL names a project the account's first load did not
 * list (the deployed `get` rule refuses a project the person is not a member of, and a missing one alike: there is no
 * read of it to make) and `spert:project:local:{id}` or one of this person's holds has that id (release day, for
 * example), steps 2–4 run with NO notice: the stored Connect AI session ends, the app goes to the collection screen, and
 * the list becomes the account's (the caller shows it next). Otherwise nothing changes here: an account project the
 * person lost access to keeps its "no longer available" lines.
 *
 * The Connect AI session: at the first load of a session no Connect AI session is live in this page (its panel needs a
 * project on screen), and the one it could carry on with is the one whose id this browser stored; that one could be
 * bound to a browser item, so it is ended, with its key (`endStoredAiSession`). Nobody signs out here: the other
 * recorded sessions stay as they are, and a sign-out still ends them; the stored one ends even if another tab has it
 * live.
 */

/** Does this browser hold `id`: a `spert:project:local:` key, or the project of a hold of `uid`? */
export function browserHolds(storage: Storage, uid: string, id: string): boolean {
  if (sGet(storage, projectKey(LOCAL_NS, id)) !== null) return true;
  return listHolds(storage, uid).holds.some((h) => h.hold.project.id === id);
}

/** The ids the account's load answered for: listed, or listed and not shown (a load error names it). */
function answeredIds(result: LoadAllResult): Set<string> {
  return new Set([...result.projects.map((p) => p.id), ...result.errors.map((e) => e.projectId)]);
}

/**
 * At the first load's `ready` answer, before its list is shown. Returns true when it left a refused browser item's URL.
 */
export function leaveRefusedBrowserItem(uid: string, result: LoadAllResult): boolean {
  const id = urlProjectId();
  if (id === null || answeredIds(result).has(id) || !browserHolds(localStorage, uid, id)) return false;
  endStoredAiSession().catch((e: unknown) =>
    console.error("[account] ending the Connect AI session failed:", e instanceof Error ? e.message : "unknown"),
  );
  goToCollection();
  return true;
}
