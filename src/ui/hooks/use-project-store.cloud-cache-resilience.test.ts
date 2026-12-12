// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// CI-5 (v0.79.x security audit): a cloud load mirrored every project to localStorage, and one oversized or over-quota
// shared document must not throw out of `setProjects` and abort the whole load — that surfaced as a "load failed" with
// an empty Dashboard. v0.93.0 (ACCT26; design 1c §3.2) retires the mirror: signed in, the account's projects live in
// memory only. So the hazard CI-5 closed cannot arise, and these now pin that nothing reaches this browser at all — a
// mirror put back (`saveCloudMirror` in `setProjects` or `mergeProject`) fails them.

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { useProjectStore } from "./use-project-store";
import { setStoreWriteTarget } from "@infrastructure/persistence/write-target";
import { createProject } from "@app/api/project-service";

beforeEach(() => {
  localStorage.clear();
  setStoreWriteTarget("signedIn");
  useProjectStore.getState().setProjects([]);
});

afterEach(() => {
  vi.restoreAllMocks();
  setStoreWriteTarget("local");
});

describe("CI-5 — the account's answer never reaches this browser's storage (v0.93.0: no mirror)", () => {
  it("setProjects does not throw with storage refusing every write, and keeps all projects in memory", () => {
    const p1 = createProject("P1", "2026-11-02");
    const p2 = createProject("P2", "2026-11-02");
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });

    expect(() => useProjectStore.getState().setProjects([p1, p2])).not.toThrow();
    expect(useProjectStore.getState().projects.map((p) => p.name)).toEqual(["P1", "P2"]);
  });

  it("setProjects and mergeProject show every project, an oversized one included, and write no key", () => {
    const normal = createProject("Normal", "2026-11-02");
    const big = { ...createProject("Big", "2026-11-02"), name: "x".repeat(2_000_001) };

    expect(() => useProjectStore.getState().setProjects([normal, big])).not.toThrow();
    useProjectStore.getState().mergeProject({ ...normal, name: "Normal, edited elsewhere" });

    const inStore = useProjectStore.getState().projects;
    expect(inStore.map((p) => p.id).sort()).toEqual([normal.id, big.id].sort());
    expect(Object.keys(localStorage)).toEqual([]);
  });
});
