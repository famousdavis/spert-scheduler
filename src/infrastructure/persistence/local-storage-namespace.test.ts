// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { describe, it, expect, beforeEach } from "vitest";
import type { Project } from "@domain/models/types";
import { SCHEMA_VERSION } from "@domain/models/types";
import {
  LocalStorageRepository,
  migrateLegacyKeysToLocal,
  _resetLegacyMigrationForTests,
} from "./local-storage-repository";

function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    id: "p1",
    name: "Test Project",
    createdAt: "2025-01-01T00:00:00.000Z",
    schemaVersion: SCHEMA_VERSION,
    owner: null,
    scenarios: [
      {
        id: "s1",
        name: "Baseline",
        startDate: "2025-02-01",
        activities: [
          {
            id: "a1",
            name: "Task 1",
            min: 2,
            mostLikely: 4,
            max: 8,
            confidenceLevel: "mediumConfidence",
            distributionType: "normal",
            status: "planned",
          },
        ],
        dependencies: [],
        milestones: [],
        settings: {
          defaultConfidenceLevel: "mediumConfidence",
          defaultDistributionType: "normal",
          trialCount: 50000,
          rngSeed: "test-seed",
          probabilityTarget: 0.85,
          projectProbabilityTarget: 0.95,
          heuristicEnabled: false,
          heuristicMinPercent: 50,
          heuristicMaxPercent: 200,
          dependencyMode: false,
          parkinsonsLawEnabled: true,
        },
      },
    ],
    ...overrides,
  };
}

describe("local-storage-repository namespaces (v0.42.6 M4; v0.93.0 fixed at 'local')", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  // v0.93.0 (ACCT26; design 1c §3.2): `setStorageNamespace` is retired. The repository is fixed at this browser's
  // signed-out namespace; signed in, the store writes through an inert repository instead, so nothing is written under
  // a uid again. These replace v0.42.6's namespace-switching and `clearAll` cases, whose subject is retired.
  // Falsifiers (WP4a report): the default namespace a uid → the first two go red; `storedIds` scans every namespace →
  // the last goes red.
  describe("fixed at 'local'", () => {
    it("save and load round-trip under 'local' only", () => {
      const repo = new LocalStorageRepository();
      repo.save(makeProject({ id: "p1", name: "local project" }));

      expect(localStorage.getItem("spert:project:local:p1")).not.toBeNull();
      expect(localStorage.getItem("spert:project-index:local")).not.toBeNull();
      expect(Object.keys(localStorage).filter((k) => k.startsWith("spert:project:") && !k.startsWith("spert:project:local:"))).toEqual([]);
      expect(repo.load("p1")?.name).toBe("local project");
    });

    it("an earlier release's uid keys are never read by the default repository", () => {
      new LocalStorageRepository("uid-A").save(makeProject({ id: "p1", name: "A's secret" }));
      const repo = new LocalStorageRepository();
      expect(repo.load("p1")).toBeNull();
      expect(repo.list()).toEqual([]);
      // Still where the earlier release wrote it: nothing here removes it (D92-5).
      expect(new LocalStorageRepository("uid-A").load("p1")?.name).toBe("A's secret");
    });

    it("the uid-namespace removers and the cloud mirror are retired (D92-5)", () => {
      const repo = new LocalStorageRepository() as unknown as Record<string, unknown>;
      expect(repo.clearAll).toBeUndefined();
      expect(repo.replaceIndex).toBeUndefined();
      expect(repo.saveCloudMirror).toBeUndefined();
    });

    it("storedIds names every id stored under 'local', listed or not, and no other namespace's (D92-1)", () => {
      new LocalStorageRepository().save(makeProject({ id: "listed" }));
      localStorage.setItem("spert:project:local:hidden", "not json");
      new LocalStorageRepository("uid-A").save(makeProject({ id: "theirs" }));
      expect([...new LocalStorageRepository().storedIds()].sort()).toEqual(["hidden", "listed"]);
    });
  });

  describe("legacy-key migration", () => {
    beforeEach(() => {
      localStorage.clear();
      _resetLegacyMigrationForTests();
    });

    it("migrates pre-v0.42.6 unprefixed keys to 'local' namespace", () => {
      const proj = makeProject({ id: "legacy-1", name: "from before" });
      localStorage.setItem("spert:project:legacy-1", JSON.stringify(proj));
      localStorage.setItem("spert:project-index", JSON.stringify(["legacy-1"]));

      migrateLegacyKeysToLocal();

      // New keys present
      expect(localStorage.getItem("spert:project:local:legacy-1")).not.toBeNull();
      expect(localStorage.getItem("spert:project-index:local")).not.toBeNull();
      // Old keys gone
      expect(localStorage.getItem("spert:project:legacy-1")).toBeNull();
      expect(localStorage.getItem("spert:project-index")).toBeNull();
    });

    it("preserves data integrity through migration (round-trip)", () => {
      const proj = makeProject({ id: "legacy-1", name: "preserved" });
      const json = JSON.stringify(proj);
      localStorage.setItem("spert:project:legacy-1", json);
      localStorage.setItem("spert:project-index", JSON.stringify(["legacy-1"]));

      migrateLegacyKeysToLocal();

      const repo = new LocalStorageRepository();
      const loaded = repo.load("legacy-1");
      expect(loaded?.name).toBe("preserved");
      expect(repo.list()).toEqual(["legacy-1"]);
    });

    it("idempotent: re-running does not corrupt or duplicate", () => {
      const proj = makeProject({ id: "legacy-1" });
      localStorage.setItem("spert:project:legacy-1", JSON.stringify(proj));
      localStorage.setItem("spert:project-index", JSON.stringify(["legacy-1"]));

      migrateLegacyKeysToLocal();
      _resetLegacyMigrationForTests();
      migrateLegacyKeysToLocal();
      _resetLegacyMigrationForTests();
      migrateLegacyKeysToLocal();

      // Single source of truth in the new namespace
      expect(localStorage.getItem("spert:project:local:legacy-1")).not.toBeNull();
      expect(localStorage.getItem("spert:project:legacy-1")).toBeNull();
    });

    it("does not touch already-namespaced keys", () => {
      // Already-migrated state
      localStorage.setItem(
        "spert:project:uid-A:p1",
        JSON.stringify(makeProject({ id: "p1" })),
      );
      localStorage.setItem("spert:project-index:uid-A", JSON.stringify(["p1"]));

      migrateLegacyKeysToLocal();

      expect(localStorage.getItem("spert:project:uid-A:p1")).not.toBeNull();
      expect(localStorage.getItem("spert:project-index:uid-A")).not.toBeNull();
      // No spurious local-namespace entries created
      expect(localStorage.getItem("spert:project-index:local")).toBeNull();
    });

    it("ordering: writes new key before deleting old (recoverable on partial failure)", () => {
      // Behavioral verification: at any single point in time, the data is
      // never under neither key. We simulate by intercepting setItem to
      // throw — old key MUST still be present.
      const proj = makeProject({ id: "legacy-1" });
      localStorage.setItem("spert:project:legacy-1", JSON.stringify(proj));
      localStorage.setItem("spert:project-index", JSON.stringify(["legacy-1"]));

      const realSetItem = Storage.prototype.setItem;
      // Throw on the write to the new key — exact "mid-migration crash" sim
      Storage.prototype.setItem = function (k: string, v: string) {
        if (k === "spert:project:local:legacy-1") {
          throw new DOMException("simulated quota", "QuotaExceededError");
        }
        realSetItem.call(this, k, v);
      };

      try {
        migrateLegacyKeysToLocal();
      } catch {
        // Migration swallows quota errors and leaves legacy key in place.
      } finally {
        Storage.prototype.setItem = realSetItem;
      }

      // Old key is still there because the new write failed
      expect(localStorage.getItem("spert:project:legacy-1")).not.toBeNull();
      // Worst case = duplicate, never lost
      // (Can't easily assert "duplicate" here because the new write threw,
      // but the safety property is: old key present → data is recoverable.)
    });
  });
});
