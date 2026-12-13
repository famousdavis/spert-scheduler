// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * T12's harness (contract §14 T12; Step 1d §7.3, 1e §7.3, 1f §2; BUILD-PLAN §1.2–§1.5). It drives the real account
 * core over a captured fixture (`fixtures/F*.json`, WP3) as the release-day page load would:
 *
 * 1. a fresh `Storage` holding the fixture's `localStorage` exactly;
 * 2. the boot phase (`runBootPhase`), whose `oldMode` comes from the fixture's own `spert:storage-mode`;
 * 3. auth's first report (`writeFirstReport`) from the fixture's `firstReport` (absent: never written);
 * 4. at a settle of U: the fixture's account rows read as the driver reads them (`processProjectDoc`:
 *    `stripFirestoreFields` → version check → `applyMigrations` → `ProjectSchema`, `_owner` / `_members` attached,
 *    `confirmed` from the row), then `runAccountPhase`;
 * 5. at a settle whose user is not L: `runEndStep`, with `captured` (the rows) or without;
 * 6. a later load (`runBootPhase` again, then a first report that must not be written).
 *
 * Nothing here decides an outcome: every expected value is written in the test files, from the governing table.
 */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect } from "vitest";
import type { Project } from "@domain/models/types";
import { SCHEMA_VERSION } from "@domain/models/types";
import { ProjectSchema } from "@domain/schemas/project.schema";
import { stripFirestoreFields } from "@infrastructure/firebase/firestore-sanitize";
import { applyMigrations } from "@infrastructure/persistence/migrations";
import { _resetBootLoadForTests, liveUid, readBoot, readFirstReport, runBootPhase, writeFirstReport } from "../core/boot";
import { d10Decision, lineCount, type Candidate, type D10Decision } from "../core/candidates";
import { readStoredProject, type AccountRow } from "../core/content-form";
import { runEndStep, type EndStepResult } from "../core/end-step";
import { runAccountPhase, type PhaseResult } from "../core/phase";
import { QuotaStorage } from "./fakes/quota-storage";
import { fakeLock, idSource } from "./support";

// ── Fixtures ─────────────────────────────────────────────────────────────────────────────────────────────────────

export interface FixtureRow {
  id: string;
  owner: string;
  members: Record<string, string>;
  confirmed: boolean;
  doc: Record<string, unknown>;
}

export interface Fixture {
  name: string;
  meta: { fixture: string; expected: string; uids: Record<string, string> };
  localStorage: Record<string, string>;
  sessionStorage: Record<string, string>;
  account: { rows: FixtureRow[]; settings: Record<string, unknown> | null };
  /** Absent: the first report is never written. */
  firstReport?: string | null;
  oldMode: "cloud" | "local";
}

export const FIXTURE_DIR = join(process.cwd(), "src/ui/account/tests/fixtures");

/** Every fixture file's name, without `.json`. */
export function fixtureFiles(): string[] {
  return readdirSync(FIXTURE_DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.slice(0, -".json".length))
    .sort();
}

/** A fresh parse of `fixtures/{name}.json` (never shared between tests). */
export function loadFixture(name: string): Fixture {
  const parsed = JSON.parse(readFileSync(join(FIXTURE_DIR, `${name}.json`), "utf8")) as Omit<Fixture, "name">;
  return { name, ...parsed };
}

export const INVITE_TOKEN_KEY = "spert:scheduler:invite-token";

// ── Rows, as the driver reads them ───────────────────────────────────────────────────────────────────────────────

/**
 * One account row as `FirestoreDriver.processProjectDoc` delivers it (`firestore-driver.ts` `parseProjectDoc` and
 * `asCloudProject`): Firestore's fields stripped, `{ id, ...stripped }` migrated from its version, parsed by
 * `ProjectSchema`, with `_owner` and `_members` from the document. Throws for a row the driver would refuse: no fixture
 * holds one, so a throw is a broken fixture, never an outcome.
 */
export function rowOf(r: FixtureRow): AccountRow {
  const raw = structuredClone(r.doc);
  const stripped = stripFirestoreFields(raw);
  const version = typeof stripped.schemaVersion === "number" ? stripped.schemaVersion : 1;
  if (version > SCHEMA_VERSION || !Number.isSafeInteger(version) || version < 1) {
    throw new Error(`row ${r.id}: a version the driver refuses (${String(version)})`);
  }
  let data: unknown = { id: r.id, ...stripped };
  if (version < SCHEMA_VERSION) data = applyMigrations(data, version, SCHEMA_VERSION);
  const parsed = ProjectSchema.parse(data) as Project;
  const owner = typeof raw.owner === "string" ? raw.owner : null;
  return {
    id: r.id,
    owner,
    confirmed: r.confirmed,
    project: { ...parsed, _owner: raw.owner, _members: raw.members } as unknown as Project,
  };
}

export const rowsOf = (f: Fixture): AccountRow[] => f.account.rows.map(rowOf);

// ── Keys ─────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The fixture's `spert:project:{ns}:*` key whose stored value is named `name` (read as raw JSON) and, when `owner` is
 * given, whose stored `owner` is that (`null` matches a null or absent `owner`).
 */
export function keyNamed(f: Fixture, ns: string, name: string, owner?: string | null): string {
  const prefix = `spert:project:${ns}:`;
  const hits = Object.entries(f.localStorage).filter(([k, v]) => {
    if (!k.startsWith(prefix)) return false;
    try {
      const p = JSON.parse(v) as { name?: unknown; owner?: unknown };
      return p.name === name && (owner === undefined || (p.owner ?? null) === owner);
    } catch {
      return false;
    }
  });
  if (hits.length !== 1) throw new Error(`${f.name}: ${hits.length} keys in ${ns} named ${name}`);
  return hits[0]![0];
}

/** Keys of `snap` starting with `prefix`, sorted. */
export const keysUnder = (snap: Record<string, string>, prefix: string): string[] =>
  Object.keys(snap).filter((k) => k.startsWith(prefix)).sort();

export interface Delta {
  added: string[];
  removed: string[];
  changed: string[];
}

/** What changed from `a` to `b`, key by key (bytes). */
export function delta(a: Record<string, string>, b: Record<string, string>): Delta {
  const added = Object.keys(b).filter((k) => !(k in a)).sort();
  const removed = Object.keys(a).filter((k) => !(k in b)).sort();
  const changed = Object.keys(a).filter((k) => k in b && a[k] !== b[k]).sort();
  return { added, removed, changed };
}

/** The uid a per-uid key belongs to, or null for a key no uid owns. */
export function namespaceOf(key: string): string | null {
  const m =
    /^spert:project:([^:]+):/.exec(key) ??
    /^spert:(?:project-index|user-preferences):(.+)$/.exec(key) ??
    /^spert-scheduler:(?:active-scenarios|collapsed-sections):(.+)$/.exec(key) ??
    /^spert-scheduler:acct:(?:hold|upload):([^:]+):/.exec(key) ??
    /^spert-scheduler:acct:(?:judged|dismissed):(.+)$/.exec(key);
  return m ? m[1]! : null;
}

// ── Candidates ───────────────────────────────────────────────────────────────────────────────────────────────────

export interface CandidateLine {
  source: Candidate["source"];
  name: string;
  label: Candidate["label"];
  counted: boolean;
  sharedAlso?: true;
}

/** The candidates as the dialog lists them: source, name, label and counted (E9), sorted by name. */
export function lines(cs: readonly Candidate[]): CandidateLine[] {
  return cs
    .map((c) => {
      const l: CandidateLine = { source: c.source, name: c.name, label: c.label, counted: c.counted };
      if (c.sharedAlso) l.sharedAlso = true;
      return l;
    })
    .sort((a, b) => (a.name < b.name ? -1 : 1));
}

// ── The page ─────────────────────────────────────────────────────────────────────────────────────────────────────

export const NOW = 1_765_500_000_000;

/** One browser, from the release-day load on. */
export class Page {
  readonly f: Fixture;
  readonly s: QuotaStorage;
  /** The fixture's storage, exactly. */
  readonly before: Record<string, string>;
  /** The storage after the release load's boot phase and first report. */
  readonly afterBoot: Record<string, string>;
  readonly lock = fakeLock().lock;
  readonly ids = idSource("h");

  private constructor(f: Fixture, s: QuotaStorage) {
    this.f = f;
    this.s = s;
    this.before = { ...f.localStorage };
    _resetBootLoadForTests();
    runBootPhase(s, { token: () => "release-load" });
    if (f.firstReport !== undefined) writeFirstReport(s, f.firstReport);
    this.afterBoot = s.snapshot();
  }

  /** The release-day load over `f` (or over `storage`, a fixture's browser edited by the test). */
  static releaseLoad(f: Fixture, storage: Record<string, string> = f.localStorage): Page {
    return new Page(f, QuotaStorage.from(storage));
  }

  /** L, as the boot recorded it. */
  get L(): string | null {
    return liveUid(this.s);
  }

  get inviteToken(): boolean {
    return INVITE_TOKEN_KEY in this.f.sessionStorage;
  }

  /** A settle of `uid` once its first load is `ready`, with `rows` (default: the fixture's). */
  settle(uid: string, rows: readonly AccountRow[] = rowsOf(this.f)): Promise<PhaseResult> {
    return runAccountPhase({ storage: this.s, uid, liveUid: this.L, rows, lock: this.lock, newId: this.ids, now: () => NOW });
  }

  /** The end step at a settle whose user is not L; `captured` absent: this page never had L's rows. */
  endStep(captured?: readonly AccountRow[]): Promise<EndStepResult> {
    return runEndStep({ storage: this.s, liveUid: this.L, captured, lock: this.lock, newId: this.ids, now: () => NOW });
  }

  d10(candidates: readonly Candidate[]): D10Decision {
    return d10Decision(this.s, candidates, { inviteToken: this.inviteToken });
  }

  /**
   * A later page load: the boot phase again, then the auth callback's first call reporting someone else. Returns what
   * that load wrote and removed.
   */
  laterLoad(): { writes: string[]; removals: string[] } {
    this.s.writes = [];
    this.s.removals = [];
    _resetBootLoadForTests();
    runBootPhase(this.s, { token: () => "later-load" });
    writeFirstReport(this.s, "uid-somebody-else");
    return { writes: this.s.writes.map((w) => w.key), removals: this.s.removals.map((r) => r.key) };
  }

  snap(): Record<string, string> {
    return this.s.snapshot();
  }
}

export const count = (r: { candidates: readonly Candidate[] }): number => lineCount(r.candidates);

/**
 * The project keys the repository cannot read (I1) in `snap`, by its own read. Read after the boot phase: a value
 * whose only fault is its results (WP3's captured runs carry a results `id` of "") is readable once the strip has run.
 */
export function unreadableKeys(snap: Record<string, string>): string[] {
  return Object.keys(snap)
    .filter((k) => k.startsWith("spert:project:") && readStoredProject(snap[k]!) === null)
    .sort();
}

// ── Invariants every fixture is held to ──────────────────────────────────────────────────────────────────────────

/**
 * I1, I2 and the other namespaces, after whatever the test ran:
 * - **I2:** every `spert:project:local:*` key, the `local` index and `local` settings are byte-identical to the fixture
 *   (the core moves nothing out of `local`: only an upload's Close does);
 * - **other uids:** every key of a uid not in `own` is byte-identical to what the boot phase left (the strip is the
 *   boot's), and no key of such a uid was added;
 * - **I1:** every project key the repository cannot read after the boot phase is byte-identical to what the boot left.
 */
export function expectInvariants(page: Page, own: readonly string[]): void {
  const now = page.snap();
  const localKeys = (snap: Record<string, string>) =>
    Object.keys(snap).filter((k) => namespaceOf(k) === "local").sort();
  expect(localKeys(now), "I2: the local keys").toEqual(localKeys(page.before));
  for (const k of localKeys(page.before)) expect(now[k], `I2: ${k}`).toBe(page.before[k]);
  const others = (snap: Record<string, string>) =>
    Object.keys(snap).filter((k) => {
      const ns = namespaceOf(k);
      return ns !== null && ns !== "local" && !own.includes(ns);
    }).sort();
  expect(others(now), "other uids' keys").toEqual(others(page.afterBoot));
  for (const k of others(page.afterBoot)) expect(now[k], `other uid: ${k}`).toBe(page.afterBoot[k]);
  for (const k of unreadableKeys(page.afterBoot)) expect(now[k], `I1: ${k}`).toBe(page.afterBoot[k]);
}

/**
 * A later load does nothing more: no write, no removal (apart from `removals`, which the design makes on a LATER load:
 * P8's retired flag), the strip marker set, and the first report and L unchanged.
 */
export function expectLaterLoadInert(page: Page, removals: readonly string[] = []): void {
  const before = page.snap();
  const L = page.L;
  const first = readFirstReport(page.s);
  const done = page.laterLoad();
  expect(done.writes, "a later load writes nothing").toEqual([]);
  expect(done.removals.sort(), "a later load removes nothing more").toEqual([...removals].sort());
  const after = page.snap();
  for (const k of removals) delete before[k];
  expect(after).toEqual(before);
  expect(readBoot(page.s)?.resultsStripped, "the strip marker").toBe(true);
  expect(readFirstReport(page.s)).toBe(first);
  expect(page.L).toBe(L);
}

/**
 * The release load's boot phase, against the table (1d §3.1, 1e "Auth's first report"; BUILD-PLAN §1.2): the boot
 * record with the fixture's `oldMode` and the given `liveSignal`; the first report as the fixture gives it; the hint
 * exactly when `liveSignal`; `extraAdded` (e.g. F12's pending acceptance); and exactly the keys in `stripped` changed.
 */
export function expectBoot(
  page: Page,
  want: { liveSignal: boolean; stripped: readonly string[]; extraAdded?: readonly string[] },
): void {
  const boot = readBoot(page.s);
  expect(boot?.oldMode, "boot: oldMode as the fixture's").toBe(page.f.oldMode);
  expect(boot?.liveSignal, "boot: liveSignal").toBe(want.liveSignal);
  expect(boot?.resultsStripped, "boot: the strip marker").toBe(true);
  const added = ["spert-scheduler:acct:boot", ...(want.extraAdded ?? [])];
  if (page.f.firstReport !== undefined) added.push("spert-scheduler:acct:first-report");
  if (want.liveSignal) added.push("spert-scheduler:acct:hint");
  const d = delta(page.before, page.afterBoot);
  expect(d.added, "boot: keys added").toEqual(added.sort());
  expect(d.removed, "boot: nothing removed").toEqual([]);
  expect(d.changed, "boot: exactly the stripped keys changed").toEqual([...want.stripped].sort());
  if (page.f.firstReport !== undefined) expect(readFirstReport(page.s)).toBe(page.f.firstReport);
  for (const k of want.stripped) {
    expect(page.before[k]!.includes('"simulationResults"'), `${k} had results`).toBe(true);
    expect(page.afterBoot[k]!.includes('"simulationResults"'), `${k} stripped`).toBe(false);
  }
}
