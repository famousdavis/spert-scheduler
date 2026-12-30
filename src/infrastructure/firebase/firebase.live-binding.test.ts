// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * v0.93.0 (ACCT26 WP2): `db` is a live binding and `replaceFirestore()` swaps it (ACCOUNT-CONTRACT §8 step 2; design
 * 1d §3.7 row 6). The REAL `firebase.ts` runs here, configured (a stubbed API key), over the Firestore fake; the app,
 * auth and functions modules are stand-ins. Every case names its falsifier (E9); the runs are in `wp2/REPORT.md`.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  vi.stubEnv("VITE_FIREBASE_API_KEY", "test-key-not-a-secret");
});

vi.mock("firebase/app", () => ({ initializeApp: () => ({ name: "app" }), getApps: () => [] }));
vi.mock("firebase/auth", () => ({ getAuth: () => ({}) }));
vi.mock("firebase/functions", () => ({
  getFunctions: () => ({}),
  httpsCallable: () => async () => ({ data: { success: true } }),
}));
vi.mock("firebase/firestore", async () => (await import("@ui/account/tests/fakes/firestore")).fakeFirestore.module);

import { fakeFirestore, flushTasks, ABORT_DELAY_MS } from "@ui/account/tests/fakes/firestore";
import type { FakeInstance } from "@ui/account/tests/fakes/firestore";
import * as firebase from "./firebase";
import { FirestoreDriver } from "./firestore-driver";
import { getProjectMembers } from "./firestore-sharing";
import { buildOpsQuery } from "@ui/hooks/ai-connectivity-utils";
import { endEarlierAiSession } from "@app/ai-session-teardown";
import { AI_SESSIONS_COL } from "@app/ai-connectivity-constants";

const UID = "uid-alice";
const fake = fakeFirestore;
const current = () => firebase.db as unknown as FakeInstance;

beforeAll(() => {
  fake.ctl.uid = UID;
});

describe("replaceFirestore (contract §8 step 2)", () => {
  // Falsifier: `replaceFirestore` terminates without assigning `db` → the binding still reads the ended instance.
  it("ends the current instance and installs a working new one; the old one refuses", () => {
    const before = current();
    expect(before.__fakeFirestore).toBe(true);
    firebase.replaceFirestore();
    const after = current();
    expect(after).not.toBe(before);
    expect(before.ended).toBe(true);
    expect(after.ended).toBe(false);
    expect(() => fake.module.getDocFromServer(fake.module.doc(before, "spertscheduler_settings", UID))).toThrow(
      expect.objectContaining({ code: "failed-precondition" }),
    );
    expect(firebase.requireDb()).toBe(after);
  });

  // Falsifier: reject in-flight reads at once in the fake's `terminate` → the read answers before the first timer runs.
  // (Contract T8: a read in flight rejects `aborted` a few ms AFTER terminate.) The swap waits for nothing, so the test
  // lets every promise step already due run before it says "not yet".
  it("a settings read in flight at the swap answers unreachable (aborted), a moment after it and not at once", async () => {
    const driver = new FirestoreDriver(UID);
    fake.ctl.hangReads = true;
    let answeredAt = 0;
    const reading = driver.readSettings().then((r) => {
      answeredAt = performance.now();
      return r;
    });
    await flushTasks(2);
    firebase.replaceFirestore();
    const swappedAt = performance.now();
    fake.ctl.hangReads = false;
    for (let i = 0; i < 50; i++) await Promise.resolve();
    expect(answeredAt, "not yet").toBe(0);
    await new Promise((r) => setTimeout(r, ABORT_DELAY_MS + 5));
    const result = await reading;
    expect(result).toMatchObject({ state: "unreachable", error: { code: "aborted" } });
    expect(answeredAt).toBeGreaterThan(swappedAt);
  });
});

describe("every caller reads the current instance at the moment of use", () => {
  // Falsifier: give the driver a constructor-time copy (`this.db = db`) → its reads go to the ended instance and throw.
  it("the driver, a driver made BEFORE the swap included", async () => {
    const early = new FirestoreDriver(UID);
    firebase.replaceFirestore();
    const n = current().n;
    fake.reads.length = 0;
    await early.loadAll();
    await early.readSettings();
    expect(fake.reads.map((r) => r.instance)).toEqual([n, n]);
  });

  // Falsifier: hoist `const database = db` to module scope in `firestore-sharing.ts` → the read hits the old one.
  // v0.93.0 (WP4c): the switch-time migration (`firestore-migration.ts`, `migrateLocalToCloud`) is retired with the
  // storage mode; its live-binding case went with it (the upload's create is the driver's `createForUpload`, above).
  it("sharing, the AI ops query and the AI teardown", async () => {
    firebase.replaceFirestore();
    const n = current().n;
    fake.reads.length = 0;
    fake.writes.length = 0;
    fake.ctl.allowMissingGets = true;
    await getProjectMembers("p-none");
    expect((buildOpsQuery("s1", 0) as unknown as { firestore: FakeInstance }).firestore.n).toBe(n);
    await endEarlierAiSession("s1");
    fake.ctl.allowMissingGets = false;
    expect(fake.reads.map((r) => r.instance)).toEqual([n]);
    expect(fake.writes.map((w) => [w.instance, w.kind, w.path])).toEqual([
      [n, "delete", `${AI_SESSIONS_COL}/s1/snapshot/current`],
    ]);
  });
});

describe("no caller keeps a copy of the instance (static guard)", () => {
  const FILES = [
    "src/infrastructure/firebase/firestore-driver.ts",
    "src/infrastructure/firebase/firestore-settings.ts",
    "src/infrastructure/firebase/firestore-sharing.ts",
    "src/app/ai-session-teardown.ts",
    "src/app/ai-session-record.ts",
    "src/app/ai-open-sessions.ts",
    "src/ui/hooks/use-ai-connectivity.ts",
    "src/ui/hooks/ai-connectivity-utils.ts",
  ];
  /** `x = db;` or `x = db,` (a copy), and a `: Firestore` PARAMETER (an instance handed in and held across awaits). */
  const CAPTURE = /(?<![=!<>])=\s*db\s*[;,)]/;
  const PARAMETER = /[(,]\s*\w+\??\s*:\s*Firestore\b/;

  // Falsifier: restore `const database = db;` in `ai-session-teardown.ts` (as at 7e7de54 `:122`) → red.
  it.each(FILES)("%s", (file) => {
    const source = readFileSync(resolve(process.cwd(), file), "utf8");
    const lines = source.split("\n");
    const captures = lines.filter((l) => CAPTURE.test(l) || PARAMETER.test(l)).map((l) => l.trim());
    expect(captures).toEqual([]);
  });

  it("control: the guard finds the 7e7de54 captures", () => {
    for (const line of ["  const database = db;", "async function resolveSessionId(database: Firestore, id: string) {"]) {
      expect(CAPTURE.test(line) || PARAMETER.test(line), line).toBe(true);
    }
    expect(CAPTURE.test("  if (db === null) return;")).toBe(false);
  });
});
