// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// v0.91.0: the Web Lock a tab holds on its live Connect AI session. jsdom has no navigator.locks, so a
// small in-memory LockManager stands in: enough to show a held lock is seen by query() and that the
// release function gives it back.

import { describe, it, expect, afterEach } from "vitest";
import { holdSessionLock, queryLockedNames, sessionLockName } from "./ai-session-lock";

type Granted = { name: string; done: Promise<unknown> };

function installFakeLocks(): void {
  const held: Granted[] = [];
  const locks = {
    request(name: string, _opts: unknown, cb: () => Promise<unknown>) {
      const done = cb();
      const entry = { name, done };
      held.push(entry);
      return done.then(() => { held.splice(held.indexOf(entry), 1); });
    },
    async query() {
      return { held: held.map((h) => ({ name: h.name })), pending: [] };
    },
  };
  Object.defineProperty(navigator, "locks", { configurable: true, value: locks });
}

afterEach(() => {
  Reflect.deleteProperty(navigator, "locks");
});

describe("ai-session-lock", () => {
  it("names the lock for the session, in Scheduler's own namespace", () => {
    expect(sessionLockName("abc")).toBe("spert-scheduler-ai:abc");
  });

  it("a held lock is visible to query(), and gone once released", async () => {
    installFakeLocks();
    const release = holdSessionLock("s1");
    expect((await queryLockedNames())?.has(sessionLockName("s1"))).toBe(true);
    release();
    await Promise.resolve();
    await Promise.resolve();
    expect((await queryLockedNames())?.has(sessionLockName("s1"))).toBe(false);
  });

  it("answers null where Web Locks are missing, and holding is a harmless no-op there", async () => {
    expect("locks" in navigator).toBe(false);
    expect(await queryLockedNames()).toBeNull();
    const release = holdSessionLock("s1");
    expect(() => release()).not.toThrow();
  });
});
