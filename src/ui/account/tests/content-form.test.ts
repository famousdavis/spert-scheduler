// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * The content form, fingerprint and recogniser (Step 1d §3.4, 1e §3.4, 1f §2), on projects made by the app's own create
 * code and rows shaped by the driver's own sanitise and parse steps.
 *
 * Falsifiers (each run once, see the WP1 report):
 * - F-CF1: `contentForm` keeps `simulationResults` → "results do not change the form" goes red.
 * - F-CF2: `recognised` drops rung (c) → "a new-id upload is recognised by rung (c)" goes red.
 * - F-CF3: `ownedCounterpart` counts unconfirmed rows → "an unconfirmed row is no evidence" goes red.
 * - F-CF4: `acceptedSchemaVersion` drops the safe-integer check → the parity row for `-1` goes red.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { SCHEMA_VERSION } from "@domain/models/types";
import { LocalStorageRepository } from "@infrastructure/persistence/local-storage-repository";
import {
  acceptedSchemaVersion, canonicalJSON, contentForm, fingerprint, k5Strip, memberRow, ownedCounterpart,
  readStoredProject, recognised, rowRelation,
} from "../core/content-form";
import { asRow, cloned, edited, makeProject, renamed, stored, withResults } from "./support";

const U = "uid-u";
const V = "uid-v";

describe("migration: the repository's own reading", () => {
  beforeEach(() => localStorage.clear());

  it("reads every value exactly as LocalStorageRepository.load does (parity over refused and accepted values)", () => {
    const p = makeProject("Parity");
    const values: Record<string, string> = {
      current: stored(p),
      older: JSON.stringify({ ...p, schemaVersion: SCHEMA_VERSION - 1 }),
      future: JSON.stringify({ ...p, schemaVersion: 99 }),
      negative: JSON.stringify({ ...p, schemaVersion: -1 }),
      fraction: JSON.stringify({ ...p, schemaVersion: 2.5 }),
      text: JSON.stringify({ ...p, schemaVersion: "27" }),
      notJson: "{not json",
      noScenarios: JSON.stringify({ id: "x", name: "x", createdAt: "x", schemaVersion: SCHEMA_VERSION }),
    };
    const repo = new LocalStorageRepository("parity");
    for (const [id, raw] of Object.entries(values)) {
      localStorage.setItem(`spert:project:parity:${id}`, raw);
      const theirs = repo.load(id);
      const ours = readStoredProject(raw);
      expect(ours === null, id).toBe(theirs === null);
      if (theirs && ours) expect(canonicalJSON(ours)).toBe(canonicalJSON(theirs));
    }
  });

  it("acceptedSchemaVersion: missing reads as 1; refuses a non-number, a future, and a non-positive-integer version", () => {
    expect(acceptedSchemaVersion({})).toBe(1);
    expect(acceptedSchemaVersion({ schemaVersion: SCHEMA_VERSION })).toBe(SCHEMA_VERSION);
    for (const v of ["1", 99, -1, 0, 1.5, -1e20, null]) expect(acceptedSchemaVersion({ schemaVersion: v })).toBeNull();
  });
});

describe("the form and the fingerprint", () => {
  it("results, owner, schemaVersion and the transient aliases do not change the form", async () => {
    const p = makeProject("Form");
    const variants = [withResults(p), { ...p, owner: U }, { ...p, schemaVersion: 3 }, asRow(p, U).project];
    for (const v of variants) {
      expect(contentForm(v, { stripId: false })).toBe(contentForm(p, { stripId: false }));
      expect(await fingerprint(v)).toBe(await fingerprint(p));
    }
  });

  it("one real edit changes it; rung (c)'s form drops only the id", async () => {
    const p = makeProject("Edit");
    expect(contentForm(edited(p), { stripId: false })).not.toBe(contentForm(p, { stripId: false }));
    expect(await fingerprint(edited(p))).not.toBe(await fingerprint(p));
    expect(contentForm({ ...p, id: "other" }, { stripId: true })).toBe(contentForm(p, { stripId: true }));
    expect(contentForm({ ...p, id: "other" }, { stripId: false })).not.toBe(contentForm(p, { stripId: false }));
  });

  it("is a SHA-256 hex digest of the form, independent of key order", async () => {
    const p = makeProject("Hex");
    const fp = await fingerprint(p);
    expect(fp).toMatch(/^[0-9a-f]{64}$/);
    const reordered = Object.fromEntries(Object.entries(p).reverse()) as typeof p;
    expect(await fingerprint(reordered)).toBe(fp);
  });

  it("K5 strips the aliases and every scenario's results, and keeps the fingerprint", async () => {
    const p = withResults(makeProject("K5"));
    const row = asRow(p, U).project;
    const s = k5Strip({ ...p, ...(row as object) } as typeof p);
    expect("_owner" in s || "_members" in s).toBe(false);
    expect(s.scenarios.every((sc) => !("simulationResults" in sc))).toBe(true);
    expect(await fingerprint(s)).toBe(await fingerprint(p));
  });
});

describe("the recogniser and the counterpart", () => {
  it("rung (a): the browser copy of an owned row is recognised; an edited one is a counterpart, not recognised", () => {
    const p = makeProject("A");
    const rows = [asRow(p, U)];
    expect(recognised(p, rows, U)).toBe(true);
    expect(recognised(edited(p), rows, U)).toBe(false);
    expect(ownedCounterpart(edited(p), rows, U)?.id).toBe(p.id);
    expect(rowRelation(edited(p), rows, U)).toBe("counterpart");
  });

  it("a new-id upload is recognised by rung (c) (same createdAt and name, equal content)", () => {
    const p = makeProject("C");
    const rows = [asRow(p, U, { id: "account-id" })];
    expect(recognised(p, rows, U)).toBe(true);
    expect(recognised(renamed(p, "C renamed"), rows, U)).toBe(false);
  });

  it("a clone (new createdAt) is neither recognised nor a counterpart", () => {
    const p = makeProject("Clone");
    vi.useFakeTimers({ now: Date.parse(p.createdAt) + 60_000 });
    const c = cloned(p, "Clone");
    vi.useRealTimers();
    const rows = [asRow(p, U)];
    expect(recognised(c, rows, U)).toBe(false);
    expect(ownedCounterpart(c, rows, U)).toBeUndefined();
  });

  it("another person's row is never an owned counterpart: it is a member row", () => {
    const p = makeProject("Shared");
    const rows = [asRow(p, V)];
    expect(recognised(p, rows, U)).toBe(false);
    expect(ownedCounterpart(p, rows, U)).toBeUndefined();
    expect(memberRow(p, rows, U)?.id).toBe(p.id);
    expect(rowRelation(p, rows, U)).toBe("member");
    expect(rowRelation(p, [], U)).toBe("none");
  });

  it("an unconfirmed row is no evidence (K7)", () => {
    const p = makeProject("Pending");
    const rows = [asRow(p, U, { confirmed: false })];
    expect(recognised(p, rows, U)).toBe(false);
    expect(ownedCounterpart(p, rows, U)).toBeUndefined();
    expect(memberRow(p, rows, U)).toBeUndefined();
  });
});
