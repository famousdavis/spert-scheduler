// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  LocalStorageRepository,
  STORAGE_FULL_MESSAGE,
  StorageQuotaError,
  isCloudCopy,
  stripSimulationSamples,
} from "./local-storage-repository";
import { STORAGE_FULL_WITH_HOLDS } from "@ui/account/words";
import { setHeldStorageFullWords } from "./local-storage-repository";
import type { Project, SimulationRun } from "@domain/models/types";
import { SCHEMA_VERSION } from "@domain/models/types";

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

describe("LocalStorageRepository", () => {
  let repo: LocalStorageRepository;

  beforeEach(() => {
    localStorage.clear();
    repo = new LocalStorageRepository();
  });

  it("returns empty list initially", () => {
    expect(repo.list()).toEqual([]);
  });

  it("saves and loads a project", () => {
    const project = makeProject();
    repo.save(project);

    const loaded = repo.load("p1");
    expect(loaded).not.toBeNull();
    expect(loaded!.id).toBe("p1");
    expect(loaded!.name).toBe("Test Project");
    expect(loaded!.scenarios).toHaveLength(1);
  });

  it("lists saved project IDs", () => {
    repo.save(makeProject({ id: "p1" }));
    repo.save(makeProject({ id: "p2", name: "Second" }));

    const ids = repo.list();
    expect(ids).toContain("p1");
    expect(ids).toContain("p2");
  });

  it("removes a project", () => {
    repo.save(makeProject());
    repo.remove("p1");

    expect(repo.load("p1")).toBeNull();
    expect(repo.list()).not.toContain("p1");
  });

  it("returns null for non-existent project", () => {
    expect(repo.load("nonexistent")).toBeNull();
  });

  it("returns null for corrupted JSON", () => {
    localStorage.setItem("spert:project:local:bad", "not json{");
    expect(repo.load("bad")).toBeNull();
  });

  it("returns null for incompatible future schema version", () => {
    const project = makeProject({ schemaVersion: SCHEMA_VERSION + 1 });
    localStorage.setItem("spert:project:local:future", JSON.stringify(project));
    expect(repo.load("future")).toBeNull();
  });

  it("returns null for invalid project data", () => {
    const bad = { id: "bad", schemaVersion: SCHEMA_VERSION }; // missing required fields
    localStorage.setItem("spert:project:local:bad", JSON.stringify(bad));
    expect(repo.load("bad")).toBeNull();
  });

  it("does not duplicate IDs on repeated saves", () => {
    const project = makeProject();
    repo.save(project);
    repo.save(project);
    repo.save(project);

    const ids = repo.list();
    expect(ids.filter((id) => id === "p1")).toHaveLength(1);
  });

  it("preserves other projects when removing one", () => {
    repo.save(makeProject({ id: "p1" }));
    repo.save(makeProject({ id: "p2", name: "Keep" }));
    repo.remove("p1");

    expect(repo.list()).toEqual(["p2"]);
    expect(repo.load("p2")).not.toBeNull();
  });

  it("reorders the project index", () => {
    repo.save(makeProject({ id: "p1" }));
    repo.save(makeProject({ id: "p2", name: "Second" }));
    repo.save(makeProject({ id: "p3", name: "Third" }));

    repo.reorderIndex(["p3", "p1", "p2"]);
    expect(repo.list()).toEqual(["p3", "p1", "p2"]);
  });

  it("preserves reordered index after fresh repo instance", () => {
    repo.save(makeProject({ id: "p1" }));
    repo.save(makeProject({ id: "p2", name: "Second" }));
    repo.reorderIndex(["p2", "p1"]);

    const freshRepo = new LocalStorageRepository();
    expect(freshRepo.list()).toEqual(["p2", "p1"]);
  });
});

/**
 * v0.93.0 (ACCT26; design 1c §10 #13, BUILD-PLAN brief item 5): the storage-full line is APPROVED-WORDS #13 only while
 * projects are held for an account — a project key under a namespace other than `local`, or a hold — and today's line
 * otherwise. Falsifier: `storageFullMessage` returns #13 always → the "no holds" case goes red; returns today's line
 * always → both held cases go red.
 */
describe("the storage-full words (v0.93.0, #13)", () => {
  // The store module installs #13 at load (the repository cannot import the UI layer); install it here as it does.
  beforeEach(() => setHeldStorageFullWords(STORAGE_FULL_WITH_HOLDS));
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  function saveRefused(): unknown {
    const realSet = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === "spert:project:local:full") throw new DOMException("full", "QuotaExceededError");
      realSet.call(this, key, value);
    });
    try {
      new LocalStorageRepository().save(makeProject({ id: "full" }));
    } catch (e) {
      return e;
    }
    return null;
  }

  it("no projects held for an account: today's line", () => {
    localStorage.setItem("spert:project:local:mine", JSON.stringify(makeProject({ id: "mine" })));
    const e = saveRefused();
    expect(e).toBeInstanceOf(StorageQuotaError);
    expect((e as Error).message).toBe(STORAGE_FULL_MESSAGE);
  });

  it("a project key an earlier release wrote under a uid: #13", () => {
    localStorage.setItem("spert:project:uid-A:p", "{}");
    expect((saveRefused() as Error).message).toBe(STORAGE_FULL_WITH_HOLDS);
  });

  it("a hold the account layer wrote: #13", () => {
    localStorage.setItem("spert-scheduler:acct:hold:uid-A:h1", "{}");
    expect((saveRefused() as Error).message).toBe(STORAGE_FULL_WITH_HOLDS);
  });
});

/**
 * ACCT26 hotfix 2 (v0.92.3) named a value with a non-empty string `owner` a cloud copy (`isCloudCopy`). v0.93.0
 * deletes the two removers that used it (the cloud answer's sweep and `clearAll` of a uid namespace, D92-5); the
 * predicate stays, as the owner-string rule the account phase reads. These rows are v0.92.3's own, asked of the
 * predicate instead of the removers: "removed" there is "a cloud copy" here. Falsifiers (WP4a report): v0.92.3's own
 * K5 (`return false`) and K3 (`owner !== null`) → the owner rows go red.
 */
describe("ACCT26 v0.92.3 — isCloudCopy, the owner-string predicate", () => {
  const STORED: [string, boolean, string][] = [
    ["owner null (made in local storage)", false, JSON.stringify(makeProject({ id: "k", owner: null }))],
    ["owner absent", false, JSON.stringify({ ...makeProject({ id: "k" }), owner: undefined })],
    ["owner an empty string", false, JSON.stringify({ ...makeProject({ id: "k" }), owner: "" })],
    ["a value that is not an object", false, "42"],
    ["a value that will not parse", false, "{not json"],
    ["owner this user (their cloud copy)", true, JSON.stringify(makeProject({ id: "k", owner: "uid-X" }))],
    ["owner another user (a shared copy)", true, JSON.stringify(makeProject({ id: "k", owner: "uid-Y" }))],
  ];

  it.each(STORED)("%s: a cloud copy is %s", (_label, expected, raw) => {
    expect(isCloudCopy(raw)).toBe(expected);
  });

  it("an absent key is not a cloud copy", () => {
    expect(isCloudCopy(null)).toBe(false);
  });
});

describe("stripSimulationSamples", () => {
  function makeSimulationRun(): SimulationRun {
    return {
      id: "sim1",
      timestamp: "2025-01-01T00:00:00.000Z",
      trialCount: 50000,
      seed: "test-seed",
      engineVersion: "1.0.0",
      percentiles: { 5: 10, 50: 20, 95: 30 },
      histogramBins: [{ binStart: 0, binEnd: 5, count: 100 }],
      mean: 20,
      standardDeviation: 5,
      minSample: 5,
      maxSample: 40,
      samples: Array(1000).fill(20), // Large samples array
    };
  }

  it("empties samples array but preserves other fields", () => {
    const project = makeProject();
    project.scenarios[0]!.simulationResults = makeSimulationRun();

    const stripped = stripSimulationSamples(project);

    expect(stripped.scenarios[0]!.simulationResults).toBeDefined();
    expect(stripped.scenarios[0]!.simulationResults!.samples).toEqual([]);
    expect(stripped.scenarios[0]!.simulationResults!.percentiles).toEqual({
      5: 10,
      50: 20,
      95: 30,
    });
    expect(stripped.scenarios[0]!.simulationResults!.mean).toBe(20);
    expect(stripped.scenarios[0]!.simulationResults!.histogramBins).toHaveLength(1);
  });

  it("handles scenarios without simulation results", () => {
    const project = makeProject();
    project.scenarios[0]!.simulationResults = undefined;

    const stripped = stripSimulationSamples(project);

    expect(stripped.scenarios[0]!.simulationResults).toBeUndefined();
  });

  it("does not mutate the original project", () => {
    const project = makeProject();
    project.scenarios[0]!.simulationResults = makeSimulationRun();
    const originalLength = project.scenarios[0]!.simulationResults.samples.length;

    stripSimulationSamples(project);

    expect(project.scenarios[0]!.simulationResults!.samples).toHaveLength(
      originalLength
    );
  });
});
