// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * Leave's words (A-01), the same in every SPERT® Suite app and from both of Scheduler's entry points: the
 * Dashboard tile (v0.91.6) and the project's Sharing section.
 */

/** The confirmation's title. */
export const LEAVE_TITLE = "Leave this project?";

/** The confirmation's button: the six other apps' wording (Orch-A01, R2). */
export const LEAVE_CONFIRM_LABEL = "Leave project";

/** The confirmation's sentence (v0.91.5). */
export function leaveDescription(projectName: string): string {
  return `You will no longer see “${projectName}” or be able to open it. Its owner can add you back at any time, without asking you.`;
}

/** The notice after a Leave. */
export function leftNotice(projectName: string): string {
  return `You left “${projectName}”.`;
}

/** A refused Leave, with a reason from LEAVE_REASONS. */
export function leaveRefusedMessage(projectName: string, reason: string): string {
  return `You couldn’t leave “${projectName}”: ${reason}. Nothing was changed.`;
}
