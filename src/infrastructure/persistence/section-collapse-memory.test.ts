// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  isSectionCollapsed,
  setSectionCollapsed,
} from "./section-collapse-memory";
import { setStoreWriteTarget } from "./write-target";
import { clearSessionViewState } from "./session-view-state";

const KEY = "spert-scheduler:collapsed-sections:local";
const stored = () => localStorage.getItem(KEY);

beforeEach(() => {
  localStorage.clear();
  setStoreWriteTarget("local");
  clearSessionViewState();
});

afterEach(() => {
  vi.restoreAllMocks();
  setStoreWriteTarget("local");
});

describe("section collapse memory", () => {
  it("remembers nothing until something is collapsed: every section starts expanded", () => {
    expect(isSectionCollapsed("p1", "grid")).toBe(false);
    expect(isSectionCollapsed("p1", "milestones")).toBe(false);
    expect(isSectionCollapsed("p1", "dependencies")).toBe(false);
    expect(stored()).toBeNull();
  });

  it("remembers a collapse per project and per section", () => {
    setSectionCollapsed("p1", "grid", true);
    setSectionCollapsed("p2", "milestones", true);
    expect(isSectionCollapsed("p1", "grid")).toBe(true);
    expect(isSectionCollapsed("p1", "milestones")).toBe(false);
    expect(isSectionCollapsed("p2", "milestones")).toBe(true);
    expect(isSectionCollapsed("p2", "grid")).toBe(false);
  });

  it("stores only COLLAPSED sections, and forgets one on expand", () => {
    setSectionCollapsed("p1", "grid", true);
    setSectionCollapsed("p1", "dependencies", true);
    expect(JSON.parse(stored()!)).toEqual({ p1: ["grid", "dependencies"] });

    setSectionCollapsed("p1", "grid", false);
    expect(JSON.parse(stored()!)).toEqual({ p1: ["dependencies"] });
  });

  it("drops a project with nothing collapsed, and the key once no project has anything", () => {
    setSectionCollapsed("p1", "grid", true);
    setSectionCollapsed("p2", "grid", true);
    setSectionCollapsed("p1", "grid", false);
    expect(JSON.parse(stored()!)).toEqual({ p2: ["grid"] });

    setSectionCollapsed("p2", "grid", false);
    expect(stored()).toBeNull();
  });

  it("collapsing twice stores the section once", () => {
    setSectionCollapsed("p1", "grid", true);
    setSectionCollapsed("p1", "grid", true);
    expect(JSON.parse(stored()!)).toEqual({ p1: ["grid"] });
  });

  // v0.93.0 (ruling 14): signed in, the session's memory, never a key; a sign-out reset forgets it. Replaces v0.71.0's
  // per-uid keys and `clearAllCollapsedSections`, both retired. Falsifier: `setSectionCollapsed` ignores the target.
  it("signed in, keeps the session's memory apart from :local, writes no key, and a reset forgets it", () => {
    setSectionCollapsed("p1", "dependencies", true);
    const before = stored();
    setStoreWriteTarget("signedIn");
    expect(isSectionCollapsed("p1", "dependencies")).toBe(false);
    setSectionCollapsed("p1", "grid", true);
    expect(isSectionCollapsed("p1", "grid")).toBe(true);
    setSectionCollapsed("p1", "grid", false);
    setSectionCollapsed("p1", "milestones", true);
    expect(stored()).toBe(before);
    expect(Object.keys(localStorage)).toEqual([KEY]);

    clearSessionViewState();
    expect(isSectionCollapsed("p1", "milestones")).toBe(false);
    setStoreWriteTarget("local");
    expect(isSectionCollapsed("p1", "dependencies")).toBe(true);
  });

  it.each([
    ["corrupt JSON", "not-json{"],
    ["an array", '["grid"]'],
    ["a string", '"grid"'],
    ["null", "null"],
  ])("reads %s as nothing collapsed", (_label, raw) => {
    localStorage.setItem(KEY, raw);
    expect(isSectionCollapsed("p1", "grid")).toBe(false);
  });

  it("ignores entries it does not recognise, and keeps the ones it does", () => {
    localStorage.setItem(KEY, JSON.stringify({ p1: ["grid", "gantt", 7], p2: "grid", p3: [] }));
    expect(isSectionCollapsed("p1", "grid")).toBe(true);
    expect(isSectionCollapsed("p2", "grid")).toBe(false);

    setSectionCollapsed("p1", "milestones", true);
    expect(JSON.parse(stored()!)).toEqual({ p1: ["grid", "milestones"] });
  });
});

/**
 * ⚠️ PINNED HERE, AT THE MODULE, AND NOT THROUGH A CLICK. A toggle whose storage write throws fails
 * no test when it is driven through the page: the state is set before the write, so the section
 * still collapses, and the throw surfaces only as vitest's run-level "unhandled error" — exit 1 with
 * 0 failed tests (measured). Asserting `not.toThrow()` on the write itself is
 * what makes a missing catch a failing TEST.
 */
describe("section collapse memory — storage that refuses", () => {
  it("a write that throws does not throw (a full or refused store)", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    });
    expect(() => setSectionCollapsed("p1", "grid", true)).not.toThrow();
    expect(isSectionCollapsed("p1", "grid")).toBe(false);
  });

  it("a removal that throws does not throw, on expand", () => {
    setSectionCollapsed("p1", "grid", true);
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new DOMException("The operation is insecure.", "SecurityError");
    });
    expect(() => setSectionCollapsed("p1", "grid", false)).not.toThrow();
  });

  it("a read that throws reads as expanded", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("The operation is insecure.", "SecurityError");
    });
    expect(isSectionCollapsed("p1", "grid")).toBe(false);
    expect(() => setSectionCollapsed("p1", "grid", true)).not.toThrow();
  });
});

describe("BR-4: a project id that is an inherited Object property name", () => {
  // Pre-fix `loadMap()` returned a plain `{}`, so `isSectionCollapsed("constructor", …)` reached
  // `Object.prototype.constructor` (a function) and threw `.includes is not a function` during
  // render, crashing the project page — so a project with such an id could never be opened.
  const HAZARDS = ["constructor", "toString", "__proto__", "hasOwnProperty", "valueOf"];

  it("does not throw and starts expanded, for each such id", () => {
    for (const id of HAZARDS) {
      expect(() => isSectionCollapsed(id, "grid")).not.toThrow();
      expect(isSectionCollapsed(id, "grid")).toBe(false);
    }
  });

  it("remembers and forgets a collapse for such an id, like any other", () => {
    setSectionCollapsed("constructor", "grid", true);
    expect(isSectionCollapsed("constructor", "grid")).toBe(true);
    expect(isSectionCollapsed("constructor", "milestones")).toBe(false);
    setSectionCollapsed("constructor", "grid", false);
    expect(isSectionCollapsed("constructor", "grid")).toBe(false);
  });
});
