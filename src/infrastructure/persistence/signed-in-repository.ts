// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { Project } from "@domain/models/types";
import type { ProjectRepository } from "./project-repository";
import type { LoadResult } from "./local-storage-repository";

/**
 * What the project store writes through and reads from (v0.93.0, ACCT26; design 1c §3.2): `LocalStorageRepository`
 * signed out, `SignedInRepository` signed in. The store picks one per call (`use-project-store.ts`, `storeRepo`).
 */
export interface StoreRepository extends ProjectRepository {
  loadWithDiagnostics(id: string): LoadResult<Project>;
  getRawData(id: string): string | null;
  removeById(id: string): void;
  /** D92-1: every id stored here, listed or not. */
  storedIds(): Set<string>;
}

/**
 * The store's write target while signed in (1c §3.2): every write does nothing and every read returns nothing, so no
 * project, simulation result or index is written to this browser for the person, and nothing stored here is shown
 * to them. Their projects live in memory, from server reads; the account reaches them through the sync bus.
 */
export class SignedInRepository implements StoreRepository {
  list(): string[] {
    return [];
  }

  load(): Project | null {
    return null;
  }

  loadWithDiagnostics(id: string): LoadResult<Project> {
    return { success: false, error: { projectId: id, type: "unknown", message: "Not stored in this browser" } };
  }

  save(): void {
    // Signed in, nothing is written to this browser (W-S1).
  }

  remove(): void {
    // Memory only: the store drops the project from its list.
  }

  reorderIndex(): void {
    // The account's order is `projectOrder`, written whole through the order sink.
  }

  getRawData(): string | null {
    return null;
  }

  removeById(): void {
    // Memory only.
  }

  storedIds(): Set<string> {
    return new Set();
  }
}
