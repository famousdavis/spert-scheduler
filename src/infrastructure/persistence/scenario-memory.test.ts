// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { describe, it, expect, beforeEach } from "vitest";
import {
  getLastScenarioId,
  setLastScenarioId,
  removeLastScenarioId,
  migrateLegacyScenarioMemoryToLocal,
  _resetLegacyScenarioMemoryMigrationForTests,
} from "./scenario-memory";
import { setStoreWriteTarget } from "./write-target";
import { clearSessionViewState } from "./session-view-state";

// v0.45.3 — scenario memory is now UID-namespaced. Default namespace is "local".
const STORAGE_KEY = "spert-scheduler:active-scenarios:local";
const LEGACY_STORAGE_KEY = "spert-scheduler:active-scenarios";

beforeEach(() => {
  localStorage.clear();
  setStoreWriteTarget("local");
  clearSessionViewState();
});

describe("scenario memory", () => {
  it("returns null for unknown project", () => {
    expect(getLastScenarioId("nope")).toBeNull();
  });

  it("persists and retrieves an active scenario id", () => {
    setLastScenarioId("p1", "s1");
    expect(getLastScenarioId("p1")).toBe("s1");
  });

  it("overwrites an existing entry", () => {
    setLastScenarioId("p1", "s1");
    setLastScenarioId("p1", "s2");
    expect(getLastScenarioId("p1")).toBe("s2");
  });

  it("removes a single entry", () => {
    setLastScenarioId("p1", "s1");
    setLastScenarioId("p2", "s2");
    removeLastScenarioId("p1");
    expect(getLastScenarioId("p1")).toBeNull();
    expect(getLastScenarioId("p2")).toBe("s2");
  });

  it("tolerates corrupted JSON", () => {
    localStorage.setItem(STORAGE_KEY, "not-json{");
    expect(getLastScenarioId("p1")).toBeNull();
  });
});

// `clearAllLastScenarios` is retired in v0.93.0: its callers cleared a signed-in user's `:{uid}` map at a cloud-mode
// sign-out and at Discard, and nothing is written under a uid any more (design 1c §3.2, ruling 14).

describe("namespacing (v0.45.3; v0.93.0 'local' signed out, memory signed in)", () => {
  it("signed out, writes to the :local key", () => {
    setLastScenarioId("p1", "s1");
    expect(localStorage.getItem("spert-scheduler:active-scenarios:local")).not.toBeNull();
    // Unscoped legacy key is NOT written
    expect(localStorage.getItem("spert-scheduler:active-scenarios")).toBeNull();
  });

  // Falsifier: `setLastScenarioId` ignores the target → the :local key changes.
  it("signed in, the session's map: no key is written, and :local is not read", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ p1: "s-local" }));
    const before = localStorage.getItem(STORAGE_KEY);
    setStoreWriteTarget("signedIn");

    expect(getLastScenarioId("p1")).toBeNull();
    setLastScenarioId("p1", "s-session");
    expect(getLastScenarioId("p1")).toBe("s-session");
    removeLastScenarioId("p1");
    expect(getLastScenarioId("p1")).toBeNull();
    setLastScenarioId("p2", "s2");

    expect(localStorage.getItem(STORAGE_KEY)).toBe(before);
    expect(Object.keys(localStorage)).toEqual([STORAGE_KEY]);
  });

  it("a sign-out reset forgets the session's map; signed out again, :local is read as before", () => {
    setLastScenarioId("p1", "s-local");
    setStoreWriteTarget("signedIn");
    setLastScenarioId("p1", "s-A");
    clearSessionViewState();
    expect(getLastScenarioId("p1")).toBeNull();
    setStoreWriteTarget("local");
    expect(getLastScenarioId("p1")).toBe("s-local");
  });
});

describe("legacy-key migration (v0.45.3)", () => {
  beforeEach(() => {
    localStorage.clear();
    _resetLegacyScenarioMemoryMigrationForTests();
  });

  it("migrates pre-v0.45.3 unprefixed key to :local namespace", () => {
    localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify({ p1: "s1", p2: "s2" }));

    migrateLegacyScenarioMemoryToLocal();

    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull();
    expect(localStorage.getItem(LEGACY_STORAGE_KEY)).toBeNull();

    expect(getLastScenarioId("p1")).toBe("s1");
    expect(getLastScenarioId("p2")).toBe("s2");
  });

  it("idempotent: re-running does not corrupt or duplicate", () => {
    localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify({ p1: "s1" }));

    migrateLegacyScenarioMemoryToLocal();
    _resetLegacyScenarioMemoryMigrationForTests();
    migrateLegacyScenarioMemoryToLocal();
    _resetLegacyScenarioMemoryMigrationForTests();
    migrateLegacyScenarioMemoryToLocal();

    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull();
    expect(localStorage.getItem(LEGACY_STORAGE_KEY)).toBeNull();
  });

  it("does nothing when legacy key is absent", () => {
    migrateLegacyScenarioMemoryToLocal();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem(LEGACY_STORAGE_KEY)).toBeNull();
  });

  it("recoverable on partial failure: leaves legacy key in place if write fails", () => {
    localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify({ p1: "s1" }));

    const realSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k === STORAGE_KEY) {
        throw new DOMException("simulated quota", "QuotaExceededError");
      }
      realSetItem.call(this, k, v);
    };

    try {
      migrateLegacyScenarioMemoryToLocal();
    } finally {
      Storage.prototype.setItem = realSetItem;
    }

    // Legacy key still present — data is recoverable
    expect(localStorage.getItem(LEGACY_STORAGE_KEY)).not.toBeNull();
  });
});
