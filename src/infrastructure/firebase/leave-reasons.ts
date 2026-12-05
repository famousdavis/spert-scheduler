// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * The reason shown in "You couldn’t leave “‹name›”: ‹reason›. Nothing was changed." One table for every SPERT® Suite
 * app (A-01, Orch-A01's ruling), copied verbatim from MyScrumBudget's `LEAVE_REASONS`.
 *
 * ⚠️ A missing document is "you are no longer a member of it" only when the transaction READS it as missing; a client
 * usually never gets that far, because the get rule reads `resource.data`, so a missing document reaches it as
 * permission-denied: "the server refused it". Never SDK text.
 */
export const LEAVE_REASONS = {
  notMember: "you are no longer a member of it",
  owner: "you are its owner",
  permissionDenied: "the server refused it",
  unavailable: "the server could not be reached",
  other: "something went wrong",
} as const;

export type LeaveOutcome = { ok: true } | { ok: false; reason: string };
