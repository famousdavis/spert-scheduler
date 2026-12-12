// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { accountLockName } from "./keys";

/**
 * The per-account lock (ACCOUNT-CONTRACT §7.1 K3; Step 1d §3.3 "When", §3.3b "Lock"): Web Lock
 * `spert-scheduler:account:{uid}`. The phase and each move request it normally; the end step requests it with
 * `ifAvailable: true` and skips when it is not granted (ruling 30, R18).
 *
 * `makeAccountLock(locks)` takes any `navigator.locks`-shaped object, so tests pass a fake. Where the browser has no
 * Web Locks (none this app supports: no browser from 2022 or earlier is accommodated), a lock local to this page stands
 * in: it serialises this page's own steps and cannot see other tabs.
 */

export type LockMode = "normal" | "ifAvailable";

/** What a lock request with `ifAvailable` resolves with when another holder has the lock. */
export const NOT_GRANTED: unique symbol = Symbol("account lock not granted");

/** The part of `LockManager` this module uses. The callback gets `null` when `ifAvailable` found the lock held. */
export interface LockManagerLike {
  request(name: string, options: { ifAvailable?: boolean }, callback: (lock: unknown) => unknown): Promise<unknown>;
}

/** Runs `fn` holding `uid`'s account lock; `NOT_GRANTED` when `mode` is `ifAvailable` and another holder has it. */
export type AccountLock = <T>(uid: string, mode: LockMode, fn: () => Promise<T>) => Promise<T | typeof NOT_GRANTED>;

/** A lock local to this page, by name: a chain of the steps that asked for it. */
function pageLocks(): LockManagerLike {
  const tails = new Map<string, Promise<unknown>>();
  const held = new Set<string>();
  return {
    request(name, options, callback) {
      if (options.ifAvailable && held.has(name)) return Promise.resolve(callback(null));
      const prev = tails.get(name) ?? Promise.resolve();
      const run = prev.then(async () => {
        held.add(name);
        try {
          return await callback({ name });
        } finally {
          held.delete(name);
        }
      });
      tails.set(name, run.catch(() => undefined));
      return run;
    },
  };
}

/** `navigator.locks` when the browser has it. */
export function browserLocks(): LockManagerLike | null {
  const nav = typeof navigator === "undefined" ? undefined : (navigator as Navigator & { locks?: LockManagerLike });
  return nav?.locks && typeof nav.locks.request === "function" ? nav.locks : null;
}

/** An `AccountLock` over `locks` (default: the browser's Web Locks, else a lock local to this page). */
export function makeAccountLock(locks: LockManagerLike | null = browserLocks()): AccountLock {
  const manager = locks ?? pageLocks();
  return async <T>(uid: string, mode: LockMode, fn: () => Promise<T>): Promise<T | typeof NOT_GRANTED> => {
    const result = await manager.request(accountLockName(uid), mode === "ifAvailable" ? { ifAvailable: true } : {}, (lock) =>
      lock === null ? NOT_GRANTED : fn(),
    );
    return result as T | typeof NOT_GRANTED;
  };
}

/** This page's fallback, ONE for the page, so two steps of this page still exclude each other without Web Locks. */
let pageFallback: LockManagerLike | null = null;

/** The app's account lock, over the browser's Web Locks (else the page's one fallback). */
export const withAccountLock: AccountLock = (uid, mode, fn) => {
  const locks = browserLocks() ?? (pageFallback ??= pageLocks());
  return makeAccountLock(locks)(uid, mode, fn);
};
