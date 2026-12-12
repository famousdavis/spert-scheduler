// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { Project } from "@domain/models/types";

/**
 * The driver's in-flight registry (v0.93.0, ACCT26; design 1d §3.7 rulings 1 and 28, 1e §3.7 ruling 43;
 * ACCOUNT-CONTRACT §8.1 K8). Every project write the driver hands to the SDK is entered here with the project AS
 * WRITTEN by that call, so a sign-out can hold it from the page's memory, never from the SDK's cache (§8.1, M5).
 *
 * Kinds:
 * - `save`: a debounced or immediate save (`doSave`), entered before `setDoc`;
 * - `create`: a person's create (New Project, Clone, Sample, import Add and Copy, the CSV import);
 * - `forward`: the upgrade save a list load starts in `processProjectDoc`. Never awaited by the load (ruling 26) and
 *   never by `flush` (ruling 43); it carries no change of the person's, so it neither prompts nor holds.
 *
 * The upload's create (`createForUpload`) NEVER enters: its upload record covers it (I7, 1d §3.5 step 3).
 *
 * Lifetime: an entry leaves when its write settles. A failed write stays, marked `failed`, until a LATER `save` or
 * `create` of the same project settles (that write sent the whole project, so it carries the failed one's change too;
 * Forecaster's `writeRegistry` precedent) or the registry is dropped. A settled `forward` supersedes nothing: it wrote
 * the account's own content, migrated, not the person's change.
 *
 * ⚠️ `drop()` at every session boundary, AFTER any hold and BEFORE `replaceFirestore()`: an ended instance's write
 * never settles, so an entry from the old session would otherwise stay unsettled for good. Settles that arrive after a
 * drop are ignored (a generation counter).
 */

export type InFlightKind = "save" | "create" | "forward";

export interface InFlightEntry {
  readonly token: number;
  readonly kind: InFlightKind;
  readonly projectId: string;
  /** The project as that call wrote it (before the cloud strip). */
  readonly project: Project;
  /** Resolves when the write settles, either way. Never rejects. */
  readonly settled: Promise<void>;
  failed?: true;
}

/** What `unsettledForHold` returns: the newest project per id, `forward` excluded. */
export interface HoldCandidate {
  projectId: string;
  project: Project;
}

const supersedes = (kind: InFlightKind): boolean => kind === "save" || kind === "create";

export class InFlightRegistry {
  private entries = new Map<number, InFlightEntry>();
  private nextToken = 1;
  private generation = 0;

  /** Enters a write and returns the SAME promise: registering never changes what the caller sees. */
  track<T>(kind: InFlightKind, project: Project, write: Promise<T>): Promise<T> {
    const token = this.nextToken++;
    const gen = this.generation;
    const settled = write.then(
      () => this.onResolved(token, gen),
      () => this.onRejected(token, gen),
    );
    this.entries.set(token, { token, kind, projectId: project.id, project, settled });
    return write;
  }

  private onResolved(token: number, gen: number): void {
    if (gen !== this.generation) return;
    const entry = this.entries.get(token);
    this.entries.delete(token);
    if (!entry || !supersedes(entry.kind)) return;
    for (const [t, other] of this.entries) {
      if (t < token && other.failed && supersedes(other.kind) && other.projectId === entry.projectId) {
        this.entries.delete(t);
      }
    }
  }

  private onRejected(token: number, gen: number): void {
    if (gen !== this.generation) return;
    const entry = this.entries.get(token);
    if (entry) entry.failed = true;
  }

  /** Every entry still in the registry, in the order entered. */
  list(): InFlightEntry[] {
    return [...this.entries.values()];
  }

  /** The `save` and `create` entries not yet settled successfully: pending or failed. */
  unsettledChanges(): InFlightEntry[] {
    return this.list().filter((e) => e.kind !== "forward");
  }

  /** Forget every entry: a session boundary. Writes still in flight settle unseen. */
  drop(): void {
    this.generation++;
    this.entries.clear();
  }
}

/** Waits for `promise` or `ms`, whichever first. Never rejects. */
export async function within(promise: Promise<unknown>, ms: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, ms);
  });
  try {
    await Promise.race([promise.then(() => undefined, () => undefined), timeout]);
  } finally {
    clearTimeout(timer);
  }
}
