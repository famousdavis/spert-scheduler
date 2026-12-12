// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { LockManagerLike } from "../../core/locks";

/**
 * A `navigator.locks`-shaped fake (Step 1d §7.1: "A Web Locks fake (`navigator.locks`) supports `ifAvailable`"). One
 * exclusive lock per name. `holdElsewhere(name)` makes another tab hold it until `releaseElsewhere(name)`: a normal
 * request then waits, and an `ifAvailable` request gets `null` at once, as the Web Locks API gives it. Every request
 * is logged.
 */
export class FakeLocks implements LockManagerLike {
  requests: { name: string; ifAvailable: boolean }[] = [];
  private readonly elsewhere = new Map<string, { done: Promise<void>; release: () => void }>();
  private readonly tails = new Map<string, Promise<unknown>>();
  private readonly active = new Set<string>();

  holdElsewhere(name: string): void {
    let release = (): void => undefined;
    const done = new Promise<void>((r) => {
      release = r;
    });
    this.elsewhere.set(name, { done, release });
  }

  releaseElsewhere(name: string): void {
    this.elsewhere.get(name)?.release();
    this.elsewhere.delete(name);
  }

  isHeld(name: string): boolean {
    return this.elsewhere.has(name) || this.active.has(name);
  }

  request(name: string, options: { ifAvailable?: boolean }, callback: (lock: unknown) => unknown): Promise<unknown> {
    const ifAvailable = options.ifAvailable === true;
    this.requests.push({ name, ifAvailable });
    if (ifAvailable && this.isHeld(name)) return Promise.resolve().then(() => callback(null));
    const other = this.elsewhere.get(name)?.done ?? Promise.resolve();
    const prev = this.tails.get(name) ?? Promise.resolve();
    const run = Promise.all([other, prev]).then(async () => {
      this.active.add(name);
      try {
        return await callback({ name, mode: "exclusive" });
      } finally {
        this.active.delete(name);
      }
    });
    this.tails.set(name, run.catch(() => undefined));
    return run;
  }
}
