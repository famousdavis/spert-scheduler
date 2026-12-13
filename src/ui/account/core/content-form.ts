// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { Project } from "@domain/models/types";
import { SCHEMA_VERSION } from "@domain/models/types";
import { ProjectSchema } from "@domain/schemas/project.schema";
import { applyMigrations } from "@infrastructure/persistence/migrations";
import { isPlainObject } from "./keys";

/**
 * The content form, the fingerprint, and the recogniser (Step 1d §3.4, 1e §3.4 "Counterpart", 1f §2; BUILD-PLAN §1.3).
 *
 * - **Migrate** a stored value as `LocalStorageRepository.load` does (`local-storage-repository.ts`): JSON, then its
 *   version check (`acceptedSchemaVersion`, the same rule as `validateSchemaVersion`), then `applyMigrations`, then
 *   `ProjectSchema`. A value that fails any of these is unreadable (I1). A row is already in this form: it is the
 *   driver's `processProjectDoc` output.
 * - **Form:** strip `owner`, `schemaVersion`, `_owner`, `_members` and every scenario's `simulationResults`; rung (c)
 *   also strips the top-level `id`; then canonical JSON (keys sorted, `undefined` dropped).
 * - **Fingerprint:** SHA-256 (hex) of the form with `id` kept.
 * - **Owned counterpart:** a confirmed row owned by `uid` with the entry's `id`, or with its `createdAt` and `name`,
 *   whatever its content. **Recognised:** an owned counterpart whose form is equal (rung (a): with id; rung (c): id
 *   stripped). Only server-confirmed rows count (K7).
 */

/** A row of the account, as the driver delivers it after `processProjectDoc` (`_owner` / `_members` may be present). */
export interface AccountRow {
  id: string;
  /** The document's `owner`; null when the driver could not read one. */
  owner: string | null;
  /** Read with `metadata.hasPendingWrites === false` (K7). Only confirmed rows are evidence. */
  confirmed: boolean;
  project: Project;
}

/** The subset of WebCrypto the fingerprint needs, so a test can pass its own. */
export interface CryptoLike {
  subtle: { digest(algorithm: string, data: BufferSource): Promise<ArrayBuffer> };
}

// ── Migration (the repository's load, against any parsed value) ─────────────────────────────────────────────────

/**
 * The stored schema version `LocalStorageRepository` accepts (its `validateSchemaVersion`): a missing one reads as 1;
 * a non-number, one above `SCHEMA_VERSION`, and one that is not a safe positive integer are refused (null).
 */
export function acceptedSchemaVersion(parsed: unknown): number | null {
  const v = isPlainObject(parsed) && "schemaVersion" in parsed ? parsed.schemaVersion : 1;
  if (typeof v !== "number" || v > SCHEMA_VERSION) return null;
  if (!Number.isSafeInteger(v) || v < 1) return null;
  return v;
}

/** A parsed stored value, migrated and validated as the repository loads it; null when unreadable (I1). */
export function migrateStored(parsed: unknown): Project | null {
  const from = acceptedSchemaVersion(parsed);
  if (from === null) return null;
  let data: unknown = parsed;
  if (from < SCHEMA_VERSION) {
    try {
      data = applyMigrations(structuredClone(parsed), from, SCHEMA_VERSION);
    } catch {
      return null;
    }
  }
  const result = ProjectSchema.safeParse(data);
  return result.success ? (result.data as Project) : null;
}

/** A raw stored string (a browser key), read as the repository reads it; null when absent or unreadable. */
export function readStoredProject(raw: string | null): Project | null {
  if (raw === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  return migrateStored(parsed);
}

// ── The form ─────────────────────────────────────────────────────────────────────────────────────────────────────

const TOP_LEVEL_STRIPPED = new Set(["owner", "schemaVersion", "_owner", "_members"]);

function byCodeUnit(a: string, b: string): number {
  if (a < b) return -1;
  return a > b ? 1 : 0;
}

function canonicalValue(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(canonicalValue);
  if (!isPlainObject(v)) return v;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(v).sort(byCodeUnit)) {
    const x = v[k];
    if (x !== undefined) out[k] = canonicalValue(x);
  }
  return out;
}

/** Canonical JSON: keys sorted at every depth, `undefined` dropped. */
export function canonicalJSON(value: unknown): string {
  return JSON.stringify(canonicalValue(value));
}

function withoutResults(scenario: unknown): unknown {
  if (!isPlainObject(scenario)) return scenario;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(scenario)) if (k !== "simulationResults") out[k] = scenario[k];
  return out;
}

/** The project's content form (BUILD-PLAN §1.3): `stripId` for rung (c). */
export function contentForm(project: Project, opts: { stripId: boolean }): string {
  const source = project as unknown as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(source)) {
    if (TOP_LEVEL_STRIPPED.has(k) || (opts.stripId && k === "id")) continue;
    out[k] = k === "scenarios" && Array.isArray(source[k]) ? (source[k] as unknown[]).map(withoutResults) : source[k];
  }
  return canonicalJSON(out);
}

function hex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let s = "";
  for (const b of bytes) s += b.toString(16).padStart(2, "0");
  return s;
}

/** SHA-256 (hex) of the content form with `id` kept. */
export async function fingerprint(project: Project, cryptoImpl: CryptoLike = globalThis.crypto): Promise<string> {
  const data = new TextEncoder().encode(contentForm(project, { stripId: false }));
  return hex(await cryptoImpl.subtle.digest("SHA-256", data));
}

/** K5: the item's own content, without `_owner`, `_members` or any scenario's `simulationResults`. */
export function k5Strip(project: Project): Project {
  const source = project as unknown as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(source)) {
    if (k === "_owner" || k === "_members") continue;
    out[k] = k === "scenarios" && Array.isArray(source[k]) ? (source[k] as unknown[]).map(withoutResults) : source[k];
  }
  return out as unknown as Project;
}

// ── Rows ─────────────────────────────────────────────────────────────────────────────────────────────────────────

const isOwned = (row: AccountRow, uid: string): boolean => row.confirmed && row.owner === uid;
const sameCreatedAndName = (row: AccountRow, entry: Project): boolean =>
  row.project.createdAt === entry.createdAt && row.project.name === entry.name;

/** A confirmed row owned by `uid` with the entry's id (rung (a)'s key) or its `createdAt` and `name` (rung (c)'s). */
export function ownedCounterpart(entry: Project, rows: readonly AccountRow[], uid: string): AccountRow | undefined {
  return rows.find((r) => isOwned(r, uid) && (r.id === entry.id || sameCreatedAndName(r, entry)));
}

/** Rung (a) or rung (c) against a confirmed owned row, whatever the entry's own `owner` (ruling 23). */
export function recognised(entry: Project, rows: readonly AccountRow[], uid: string): boolean {
  let withId: string | undefined;
  let noId: string | undefined;
  return rows.some((r) => {
    if (!isOwned(r, uid)) return false;
    if (r.id === entry.id) {
      withId ??= contentForm(entry, { stripId: false });
      if (contentForm(r.project, { stripId: false }) === withId) return true;
    }
    if (!sameCreatedAndName(r, entry)) return false;
    noId ??= contentForm(entry, { stripId: true });
    return contentForm(r.project, { stripId: true }) === noId;
  });
}

/** A confirmed row with the entry's id, of any owner (the "readable row with its id"). */
export function rowWithId(entry: Project, rows: readonly AccountRow[]): AccountRow | undefined {
  return rows.find((r) => r.confirmed && r.id === entry.id);
}

/** A confirmed row with the entry's id that `uid` does not own: a project shared with `uid` (ruling 4). */
export function memberRow(entry: Project, rows: readonly AccountRow[], uid: string): AccountRow | undefined {
  return rows.find((r) => r.confirmed && r.id === entry.id && r.owner !== uid);
}

/** A confirmed row with the entry's id whose form, with id, equals the entry's (an unsent hold's change arrived). */
export function equalsRowWithId(entry: Project, rows: readonly AccountRow[]): boolean {
  const row = rowWithId(entry, rows);
  return row !== undefined && contentForm(row.project, { stripId: false }) === contentForm(entry, { stripId: false });
}

/**
 * How an entry stands against the rows, in the order every table asks: `recognised` (an owned counterpart, equal);
 * `counterpart` (an owned counterpart that differs); `member` (no owned counterpart, a row with its id that another
 * person owns); `none` (no owned counterpart and no row with its id).
 */
export type RowRelation = "recognised" | "counterpart" | "member" | "none";

export function rowRelation(entry: Project, rows: readonly AccountRow[], uid: string): RowRelation {
  if (recognised(entry, rows, uid)) return "recognised";
  if (ownedCounterpart(entry, rows, uid)) return "counterpart";
  return memberRow(entry, rows, uid) ? "member" : "none";
}
