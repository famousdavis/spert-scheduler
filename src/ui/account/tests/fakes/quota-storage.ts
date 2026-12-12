// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * A `Storage` that can refuse writes, for the account tests (Step 1d §7.1: "A quota fake refuses `setItem` by key
 * pattern"). A write is refused with a `QuotaExceededError`-shaped `DOMException`, as browsers throw it, when:
 * - `refuse` matches its key (a `RegExp`) or returns true for its key and value (a function); or
 * - the storage's total after it (every key and value, in UTF-16 code units) would exceed `limit`.
 * A refused write stores nothing. Every write and removal is logged with the `actor` set at that moment, so a test can
 * say which tab removed a key (X5m). With `recordSnapshots`, the whole storage is kept after every successful write,
 * so a test can start a new page from the state a page that died after that write left (`QuotaStorage.from`).
 */

export class QuotaStorage implements Storage {
  private readonly m = new Map<string, string>();
  limit = Infinity;
  refuse: RegExp | ((key: string, value: string) => boolean) | null = null;
  actor = "test";
  writes: { key: string; actor: string }[] = [];
  removals: { key: string; actor: string }[] = [];
  refusals: string[] = [];
  recordSnapshots = false;
  snapshots: Record<string, string>[] = [];

  /** A new storage holding exactly `contents`, unlimited, with empty logs. */
  static from(contents: Record<string, string>): QuotaStorage {
    const s = new QuotaStorage();
    for (const [k, v] of Object.entries(contents)) s.m.set(k, v);
    return s;
  }

  get length(): number {
    return this.m.size;
  }

  key(i: number): string | null {
    return [...this.m.keys()][i] ?? null;
  }

  getItem(k: string): string | null {
    return this.m.get(k) ?? null;
  }

  used(): number {
    let n = 0;
    for (const [k, v] of this.m) n += k.length + v.length;
    return n;
  }

  private refused(k: string, v: string): boolean {
    if (this.refuse instanceof RegExp) return this.refuse.test(k);
    return this.refuse ? this.refuse(k, v) : false;
  }

  setItem(k: string, v: string): void {
    const value = String(v);
    const old = this.m.get(k);
    const next = this.used() - (old === undefined ? 0 : k.length + old.length) + k.length + value.length;
    if (this.refused(k, value) || next > this.limit) {
      this.refusals.push(k);
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    }
    this.m.set(k, value);
    this.writes.push({ key: k, actor: this.actor });
    if (this.recordSnapshots) this.snapshots.push(this.snapshot());
  }

  removeItem(k: string): void {
    if (this.m.delete(k)) this.removals.push({ key: k, actor: this.actor });
  }

  clear(): void {
    this.m.clear();
  }

  /** Every key and value, as a plain object. */
  snapshot(): Record<string, string> {
    return Object.fromEntries(this.m);
  }

  keys(): string[] {
    return [...this.m.keys()];
  }

  /** Who removed `key`, or undefined when nobody did. */
  removedBy(key: string): string | undefined {
    return this.removals.find((r) => r.key === key)?.actor;
  }

  /** Runs `fn` with `actor` set for every write and removal it makes. */
  async asActor<T>(actor: string, fn: () => T | Promise<T>): Promise<T> {
    const prev = this.actor;
    this.actor = actor;
    try {
      return await fn();
    } finally {
      this.actor = prev;
    }
  }
}
