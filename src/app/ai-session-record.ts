// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { AI_SESSION_CREATED_KEY } from "@app/ai-connectivity-constants";

/**
 * The Connect AI session this browser created, recognised by the `createdAt` the server gave its document. Connect AI
 * carries on only with a session this record names. The value is stored once, from a server read made straight after
 * the acknowledged create (`recordCreatedSession` in `use-ai-connectivity.ts`), and never filled in later.
 */
export interface AiSessionRecord {
  id: string;
  seconds: number;
  nanoseconds: number;
}

function toRecord(id: unknown, createdAt: unknown): AiSessionRecord | null {
  const { seconds, nanoseconds } = (createdAt ?? {}) as { seconds?: unknown; nanoseconds?: unknown };
  if (typeof id !== "string" || typeof seconds !== "number" || typeof nanoseconds !== "number") return null;
  return { id, seconds, nanoseconds };
}

/** The record for this session id, or null: none stored, one for another id, or one that cannot be read. */
export function readAiSessionRecord(sessionId: string): AiSessionRecord | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(AI_SESSION_CREATED_KEY) ?? "null") as { id?: unknown } | null;
    const record = toRecord(parsed?.id, parsed);
    return record?.id === sessionId ? record : null;
  } catch {
    return null;
  }
}

/** Store the record. A `createdAt` that is not a server timestamp stores nothing. */
export function storeAiSessionRecord(sessionId: string, createdAt: unknown): void {
  const record = toRecord(sessionId, createdAt);
  if (!record) return;
  try {
    localStorage.setItem(AI_SESSION_CREATED_KEY, JSON.stringify(record));
  } catch {
    // no localStorage: the session works now and is not resumed later
  }
}

/** Forget the record when it names this session. */
export function dropAiSessionRecord(sessionId: string): void {
  if (!readAiSessionRecord(sessionId)) return;
  try {
    localStorage.removeItem(AI_SESSION_CREATED_KEY);
  } catch {
    // no localStorage
  }
}

/** Is this `createdAt` the recorded one, to the nanosecond? */
export function isRecordedCreation(record: AiSessionRecord, createdAt: unknown): boolean {
  const found = toRecord(record.id, createdAt);
  return found !== null && found.seconds === record.seconds && found.nanoseconds === record.nanoseconds;
}
