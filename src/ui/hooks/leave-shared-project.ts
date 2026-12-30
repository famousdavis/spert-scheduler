// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { getCloudSyncDriver } from "@ui/hooks/use-cloud-sync";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { toast } from "@ui/hooks/use-notification-store";
import { cloudSyncBus } from "@infrastructure/persistence/sync-bus";
import { LEAVE_REASONS } from "@infrastructure/firebase/leave-reasons";
import { clearLeaving, markLeaving } from "@ui/hooks/leaving-projects";
import { leaveRefusedMessage, leftNotice } from "@ui/helpers/leave-words";
import { projectOrderSink } from "@ui/account/sinks";
import { SESSION_ENDED, currentSessionEnd, sessionGeneration, untilSessionEnds } from "@ui/account/session/session-end";

export type LeaveResult = { ok: true } | { ok: false; message: string };

/**
 * Leave a project someone else shared with you: the ONE Leave flow, from the Dashboard tile and from the
 * project's Sharing section (v0.92.1, A-01).
 *
 * In order: the leaving mark → the transaction (`FirestoreDriver.leaveProject`) → on success, the pending
 * save cancelled, the project taken off the list and the account's order, its listener stopped and the notice shown;
 * on refusal, nothing removed and nothing cancelled (a pending save still lands, since the user is still a member).
 * The mark is cleared when the write settles, either way.
 *
 * The answer is for the account session it was asked in. When that session ends first, `null` comes back at once and
 * nothing else happens, whatever the server answers later; the caller does nothing either. The marks are the session
 * end's to clear then (`leaving-projects.ts`).
 *
 * Without a driver it is refused with "something went wrong": it used to call `driver?.leaveProject`,
 * which did nothing, and then remove the project as if the user had left.
 *
 * The caller shows a refusal (the tile as a toast, the Sharing section in its own error line) and moves
 * focus; on success the notice is shown here.
 */
export async function leaveSharedProject(project: { id: string; name: string }): Promise<LeaveResult | null> {
  const driver = getCloudSyncDriver();
  if (!driver) return { ok: false, message: leaveRefusedMessage(project.name, LEAVE_REASONS.other) };

  const session = sessionGeneration();
  markLeaving(project.id);
  try {
    const outcome = await untilSessionEnds(driver.leaveProject(project.id), currentSessionEnd());
    if (outcome === SESSION_ENDED || sessionGeneration() !== session) return null;
    if (!outcome.ok) return { ok: false, message: leaveRefusedMessage(project.name, outcome.reason) };
    driver.cancelPendingSave(project.id);
    useProjectStore.getState().removeProjectLocally(project.id);
    // v0.93.0 (1c §3.9): the project leaves the account's `projectOrder` too.
    projectOrderSink().remove(project.id);
    cloudSyncBus.emitLeft(project.id);
    toast.success(leftNotice(project.name));
    return { ok: true };
  } finally {
    if (sessionGeneration() === session) clearLeaving(project.id);
  }
}
