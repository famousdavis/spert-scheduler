// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * L-01 (fix round): `signedOutListedIds` is a NON-WRITING TWIN of `new LocalStorageRepository("local").list()`, the
 * signed-out list: the account phase's `local` candidates come from exactly this set (Step 1 §2.2, kept by 1b §11; I1).
 * Each case stores a `local` namespace, reads the twin (which must write nothing), then reads `list()` and compares.
 *
 * Falsifiers (each run once alone; see the fix-round report):
 * - F-L01a: the twin without WI-130's floor (every unlisted key, as a prefix scan reads them) → "an unlisted key below
 *   schema 21", "an index this version cannot read" red.
 * - F-L01b: the twin stores the index again, as `list()` does → "writes nothing" red in every case that changes it.
 * - F-FL01 (fix round 2, FL-01's mutant M1): with no index key the twin reads every key by prefix → "no `local` index
 *   key" red.
 */

import { beforeEach, describe, expect, it } from "vitest";
import { LocalStorageRepository } from "@infrastructure/persistence/local-storage-repository";
import { signedOutListedIds } from "../core/signed-out-list";

const INDEX = "spert:project-index:local";
const key = (id: string) => `spert:project:local:${id}`;
const at = (schemaVersion: number, id: string) => JSON.stringify({ id, name: id, schemaVersion });

function snapshot(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of Object.keys(localStorage)) out[k] = localStorage.getItem(k)!;
  return out;
}

/** The twin, then `list()`: equal, and the twin wrote nothing. */
function expectTwin(expected: string[]): void {
  const before = snapshot();
  const twin = signedOutListedIds(localStorage);
  expect(snapshot(), "the twin writes nothing").toEqual(before);
  expect(twin).toEqual(expected);
  expect(new LocalStorageRepository("local").list()).toEqual(twin);
}

beforeEach(() => localStorage.clear());

describe("signedOutListedIds: the signed-out list, read without writing (L-01)", () => {
  it("no index and no project: none", () => {
    expectTwin([]);
  });

  it("the index's ids, in its order, when every one is stored", () => {
    localStorage.setItem(key("b"), at(27, "b"));
    localStorage.setItem(key("a"), at(27, "a"));
    localStorage.setItem(INDEX, JSON.stringify(["b", "a"]));
    expectTwin(["b", "a"]);
  });

  it("an indexed id whose data is gone is not listed", () => {
    localStorage.setItem(key("a"), at(27, "a"));
    localStorage.setItem(INDEX, JSON.stringify(["a", "gone"]));
    expectTwin(["a"]);
  });

  it("an unlisted key at schema 21 or higher is listed after the index, ascending; below schema 21 it is not", () => {
    localStorage.setItem(key("a"), at(27, "a"));
    localStorage.setItem(key("z"), at(21, "z"));
    localStorage.setItem(key("m"), at(27, "m"));
    localStorage.setItem(key("old"), at(20, "old")); // a v0.12.0–v0.42.5 mirror copy the cloud stopped naming
    localStorage.setItem(key("nover"), JSON.stringify({ id: "nover", name: "no version" }));
    localStorage.setItem(key("broken"), "{");
    localStorage.setItem(INDEX, JSON.stringify(["a"]));
    expectTwin(["a", "m", "z"]);
  });

  it("no `local` index key at all (FL-01): only the stored keys the floor lets back", () => {
    localStorage.setItem(key("old"), at(20, "old")); // a v0.12.0–v0.42.5 mirror copy: unidentified
    localStorage.setItem(key("new"), at(27, "new"));
    expect(localStorage.getItem(INDEX)).toBeNull();
    expectTwin(["new"]);
  });

  it("an index this version cannot read: only the unlisted keys the floor lets back", () => {
    localStorage.setItem(key("a"), at(27, "a"));
    localStorage.setItem(key("old"), at(20, "old"));
    localStorage.setItem(INDEX, "{");
    expectTwin(["a"]);
    localStorage.setItem(INDEX, JSON.stringify({ not: "a list" }));
    expectTwin(["a"]);
  });

  it("an indexed key below the floor stays listed (the floor applies to unlisted keys only)", () => {
    localStorage.setItem(key("old"), at(20, "old"));
    localStorage.setItem(INDEX, JSON.stringify(["old"]));
    expectTwin(["old"]);
  });

  it("never another namespace's keys", () => {
    localStorage.setItem("spert:project:uid-u:x", at(27, "x"));
    localStorage.setItem("spert:project-index:uid-u", JSON.stringify(["x"]));
    expectTwin([]);
  });
});
