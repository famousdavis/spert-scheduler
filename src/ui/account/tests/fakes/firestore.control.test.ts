// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * The Firestore fake's control test (v0.93.0, ACCT26 WP2). Each case pins one behaviour of the fake that later tests
 * rely on, against what the real SDK and the deployed rules do (`acct26-evidence/Pilot-ACCT-SCH4/wp2/
 * FAKES-firestore.md`, rows F1–F14). Every case names its falsifier: a mutation of `firestore.ts` that turns it red.
 */

import { beforeEach, describe, expect, it } from "vitest";
import {
  ABORT_DELAY_MS,
  createFirestoreFake,
  flushTasks,
  projectPath,
  settingsPath,
  PROJECTS,
  SETTINGS,
} from "./firestore";
import type { FakeInstance, FirestoreFake } from "./firestore";

const UID = "uid-alice";
let fake: FirestoreFake;
let fs: FirestoreFake["module"];
let db: FakeInstance;

const ownProject = (extra: Record<string, unknown> = {}) => ({
  name: "P", createdAt: "2026-12-01T00:00:00.000Z", schemaVersion: 27, scenarios: [],
  owner: UID, members: { [UID]: "owner" }, ...extra,
});

/** How a promise has ended so far: "pending", "resolved" or the rejection's code. */
function watch(p: Promise<unknown>): { state: string; at: number } {
  const w = { state: "pending", at: 0 };
  p.then(
    () => Object.assign(w, { state: "resolved", at: performance.now() }),
    (e: { code?: string }) => Object.assign(w, { state: e.code ?? "rejected", at: performance.now() }),
  );
  return w;
}

const codeOf = (fn: () => unknown): string | null => {
  try {
    fn();
    return null;
  } catch (e) {
    return (e as { code?: string }).code ?? "threw";
  }
};

beforeEach(() => {
  fake = createFirestoreFake();
  fs = fake.module;
  db = fs.initializeFirestore({}, { localCache: fs.memoryLocalCache() });
});

describe("F1 reads refused as the deployed rules refuse them", () => {
  // Falsifier: `readable()` answers "yes" for a missing project document → the first expectation resolves.
  it("a get of a missing project document is refused permission-denied, unless a test opts out", async () => {
    await expect(fs.getDocFromServer(fs.doc(db, PROJECTS, "nope"))).rejects.toMatchObject({ code: "permission-denied" });
    await expect(fs.getDoc(fs.doc(db, PROJECTS, "nope"))).rejects.toMatchObject({ code: "permission-denied" });
    fake.ctl.allowMissingGets = true;
    const snap = await fs.getDocFromServer(fs.doc(db, PROJECTS, "nope"));
    expect(snap.exists()).toBe(false);
  });

  // Falsifier: `readable()` refuses a missing settings document → the own-settings read rejects.
  it("the person's own settings document may be absent; another person's is refused", async () => {
    expect((await fs.getDocFromServer(fs.doc(db, SETTINGS, UID))).exists()).toBe(false);
    await expect(fs.getDocFromServer(fs.doc(db, SETTINGS, "uid-bob"))).rejects.toMatchObject({ code: "permission-denied" });
  });

  // Falsifier: drop the role check in `readable()` → the stranger's read resolves.
  it("a project the person is not a member of is refused exactly as a missing one", async () => {
    fake.seed(projectPath("theirs"), ownProject({ owner: "uid-bob", members: { "uid-bob": "owner" } }));
    await expect(fs.getDocFromServer(fs.doc(db, PROJECTS, "theirs"))).rejects.toMatchObject({ code: "permission-denied" });
  });
});

describe("F2 setDoc, merge, deleteField and the array transforms", () => {
  // Falsifier: make `mutate` for `merge: true` return `snapshot` alone → `keep` and `projectOrder` are lost.
  it("merge names only what it sends; other keys stay; deleteField removes; arrays union and remove", async () => {
    const ref = fs.doc(db, SETTINGS, UID);
    await fs.setDoc(ref, { dateFormat: "DD/MM/YYYY", globalCalendar: { holidays: [] }, projectOrder: ["p0"] });
    await fs.setDoc(ref, { dateFormat: "YYYY/MM/DD" }, { merge: true });
    await fs.setDoc(ref, { projectOrder: fs.arrayUnion("p1", "p0") }, { merge: true });
    await fs.setDoc(ref, { projectOrder: fs.arrayRemove("p0") }, { merge: true });
    await fs.setDoc(ref, { globalCalendar: fs.deleteField() }, { merge: true });
    // The same sequence measured on the real SDK's local view (sdk-probe A2): {a:2, keep, projectOrder:["p1"]}.
    expect(fake.stored(settingsPath(UID))).toEqual({ dateFormat: "YYYY/MM/DD", projectOrder: ["p1"] });
  });

  // Falsifier: `resolveFieldValue` returns `value.elements` without the current array → a second union drops "a".
  it("arrayUnion onto an absent document creates it with that one key; a repeated id is not added twice", async () => {
    const ref = fs.doc(db, SETTINGS, UID);
    await fs.setDoc(ref, { projectOrder: fs.arrayUnion("a") }, { merge: true });
    await fs.setDoc(ref, { projectOrder: fs.arrayUnion("a", "b") }, { merge: true });
    expect(fake.stored(settingsPath(UID))).toEqual({ projectOrder: ["a", "b"] });
  });

  // Falsifier: `checkWritable(data, true)` in `setDoc` → deleteField without merge no longer throws.
  it("deleteField outside a merge and undefined anywhere throw invalid-argument synchronously (sdk-probe A7, A8)", () => {
    const ref = fs.doc(db, SETTINGS, UID);
    expect(codeOf(() => fs.setDoc(ref, { theme: fs.deleteField() }))).toBe("invalid-argument");
    expect(codeOf(() => fs.setDoc(ref, { theme: undefined }, { merge: true }))).toBe("invalid-argument");
    expect(fake.writes).toHaveLength(0);
  });

  // Falsifier: the plain `setDoc` branch merges with `before` → the stale key survives.
  it("a setDoc without merge replaces the whole document", async () => {
    const ref = fs.doc(db, SETTINGS, UID);
    await fs.setDoc(ref, { theme: "dark", dateFormat: "DD/MM/YYYY" });
    await fs.setDoc(ref, { theme: "light" });
    expect(fake.stored(settingsPath(UID))).toEqual({ theme: "light" });
  });
});

describe("F3 the rules on writes", () => {
  // Falsifier: `projectCreateAllowed` returns true → the create naming another owner commits.
  it("a project create must name the creator as owner and only member, with a positive integer version", async () => {
    await expect(fs.setDoc(fs.doc(db, PROJECTS, "a"), ownProject({ owner: "uid-bob" }))).rejects.toMatchObject({ code: "permission-denied" });
    await expect(fs.setDoc(fs.doc(db, PROJECTS, "b"), ownProject({ members: { [UID]: "owner", "uid-bob": "editor" } }))).rejects.toMatchObject({ code: "permission-denied" });
    await expect(fs.setDoc(fs.doc(db, PROJECTS, "c"), ownProject({ _owner: UID }))).rejects.toMatchObject({ code: "permission-denied" });
    await fs.setDoc(fs.doc(db, PROJECTS, "d"), ownProject());
    expect(fake.stored(projectPath("d"))?.owner).toBe(UID);
  });

  // Falsifier: drop the role check in `projectUpdateAllowed` → the viewer's save commits.
  it("an update needs an owner or an editor; a save onto a missing document is a refused create", async () => {
    fake.seed(projectPath("v"), ownProject({ owner: "uid-bob", members: { "uid-bob": "owner", [UID]: "viewer" } }));
    await expect(fs.setDoc(fs.doc(db, PROJECTS, "v"), { name: "x" }, { mergeFields: ["name"] })).rejects.toMatchObject({ code: "permission-denied" });
    await expect(fs.setDoc(fs.doc(db, PROJECTS, "gone"), { name: "x", schemaVersion: 27 }, { mergeFields: ["name", "schemaVersion"] })).rejects.toMatchObject({ code: "permission-denied" });
  });

  // Falsifier: remove "projectOrder" from SETTINGS_FIELDS → the order write is refused.
  it("settings: own document only, the allowlist plus projectOrder", async () => {
    await fs.setDoc(fs.doc(db, SETTINGS, UID), { projectOrder: ["p"] }, { merge: true });
    await expect(fs.setDoc(fs.doc(db, SETTINGS, UID), { defaultRiskAppetite: "high" }, { merge: true })).rejects.toMatchObject({ code: "permission-denied" });
    await expect(fs.setDoc(fs.doc(db, SETTINGS, "uid-bob"), { theme: "dark" })).rejects.toMatchObject({ code: "permission-denied" });
  });
});

describe("F4 list reads from the server", () => {
  const listQuery = () => fs.query(fs.collection(db, PROJECTS), fs.where(`members.${UID}`, "in", ["owner", "editor", "viewer"]));

  // Falsifier: skip `membershipFilter` → the unfiltered list resolves.
  it("a project list needs the membership filter the list rule proves", async () => {
    await expect(fs.getDocsFromServer(fs.collection(db, PROJECTS))).rejects.toMatchObject({ code: "permission-denied" });
    fake.seed(projectPath("mine"), ownProject());
    fake.seed(projectPath("theirs"), ownProject({ owner: "uid-bob", members: { "uid-bob": "owner" } }));
    const snap = await fs.getDocsFromServer(listQuery());
    expect(snap.docs.map((d) => d.id)).toEqual(["mine"]);
  });

  // Falsifier: `snapshotOf` reports `hasPendingWrites: false` always → the first expectation fails.
  it("rows carrying this client's unsettled write are marked hasPendingWrites; confirmed rows are not", async () => {
    fake.seed(projectPath("old"), ownProject());
    fake.ctl.hang = (w) => w.path === projectPath("new");
    fs.setDoc(fs.doc(db, PROJECTS, "new"), ownProject({ name: "New" }));
    const snap = await fs.getDocsFromServer(listQuery());
    expect(snap.docs.map((d) => [d.id, d.metadata.hasPendingWrites])).toEqual([["new", true], ["old", false]]);
  });

  // Falsifier: `read()` ignores `ctl.offline` → the offline list resolves.
  it("offline: a server read rejects unavailable (sdk-probe A5, A6), and a write never settles (A1)", async () => {
    fake.ctl.offline = true;
    await expect(fs.getDocsFromServer(listQuery())).rejects.toMatchObject({ code: "unavailable" });
    const w = watch(fs.setDoc(fs.doc(db, SETTINGS, UID), { theme: "dark" }));
    await flushTasks(10);
    expect(w.state).toBe("pending");
  });
});

describe("F5 a write made to hang or fail", () => {
  // Falsifier: `submit` ignores `ctl.hang` → the hung write resolves.
  it("hang: never settles; fail: rejects with the code given and is rolled back", async () => {
    fake.ctl.hang = (w) => w.path === settingsPath(UID);
    const hung = watch(fs.setDoc(fs.doc(db, SETTINGS, UID), { theme: "dark" }));
    fake.ctl.fail = (w) => w.path === projectPath("f");
    fake.ctl.failCode = "unavailable";
    await expect(fs.setDoc(fs.doc(db, PROJECTS, "f"), ownProject())).rejects.toMatchObject({ code: "unavailable" });
    await flushTasks(10);
    expect(hung.state).toBe("pending");
    expect(fake.stored(projectPath("f"))).toBeUndefined();
    expect(fake.writes.map((w) => w.outcome)).toEqual(["pending", "failed"]);
  });
});

describe("F6 terminate()", () => {
  // Falsifier: reject in-flight reads inside `terminate` itself, before it resolves → `rejectedBeforeResolve` true.
  it("a read in flight rejects aborted a few ms AFTER terminate resolves, never at once (contract T8)", async () => {
    fake.ctl.hangReads = true;
    const read = watch(fs.getDocFromServer(fs.doc(db, SETTINGS, UID)));
    await flushTasks(2);
    const t = fs.terminate(db);
    await t;
    const resolvedAt = performance.now();
    const rejectedBeforeResolve = read.state !== "pending";
    await new Promise((r) => setTimeout(r, ABORT_DELAY_MS + 5));
    expect(rejectedBeforeResolve).toBe(false);
    expect(read.state).toBe("aborted");
    expect(read.at - resolvedAt).toBeGreaterThanOrEqual(1);
  });

  // Falsifier: make `live()` a no-op → a call on the ended instance does not throw.
  it("every call on an ended instance throws failed-precondition synchronously; doc() does not (sdk-probe A11–A13)", async () => {
    await fs.terminate(db);
    expect(codeOf(() => fs.doc(db, SETTINGS, UID))).toBeNull();
    const ref = fs.doc(db, SETTINGS, UID);
    expect(codeOf(() => fs.getDocFromServer(ref))).toBe("failed-precondition");
    expect(codeOf(() => fs.setDoc(ref, { theme: "dark" }))).toBe("failed-precondition");
    expect(codeOf(() => fs.onSnapshot(ref, () => {}))).toBe("failed-precondition");
  });

  // Falsifier: let `settle` commit on an ended instance → the old write resolves and reaches the server.
  it("a write pending at terminate never settles, and a new instance does not hold it (sdk-probe A10, A15)", async () => {
    fake.ctl.hang = true;
    const w = watch(fs.setDoc(fs.doc(db, SETTINGS, UID), { theme: "dark" }));
    await fs.terminate(db);
    fake.ctl.hang = false;
    const db2 = fs.initializeFirestore({}, {});
    expect(db2).not.toBe(db);
    const snap = await fs.getDocFromServer(fs.doc(db2, SETTINGS, UID));
    expect(snap.exists()).toBe(false);
    await flushTasks(10);
    expect(w.state).toBe("pending");
    expect(fake.stored(settingsPath(UID))).toBeUndefined();
  });

  // Falsifier: skip the listener loop in `terminate` → no aborted error reaches the listener.
  it("a listener on the ended instance gets aborted (sdk-probe B4)", async () => {
    fake.seed(projectPath("p"), ownProject());
    const errors: string[] = [];
    fs.onSnapshot(fs.doc(db, PROJECTS, "p"), () => {}, (e) => errors.push((e as { code: string }).code));
    await flushTasks(2);
    await fs.terminate(db);
    await new Promise((r) => setTimeout(r, ABORT_DELAY_MS + 5));
    expect(errors).toEqual(["aborted"]);
  });
});

describe("F6b transactions", () => {
  const shared = () => ownProject({ owner: "uid-bob", members: { "uid-bob": "owner", [UID]: "editor" } });
  const members = () => Object.keys(fake.stored(projectPath("p"))!.members as object);
  const leave = () =>
    fs.runTransaction(db, async (tx) => {
      const ref = fs.doc(db, PROJECTS, "p");
      await tx.get(ref);
      tx.update(ref, { [`members.${UID}`]: fs.deleteField() });
    });
  function holdAnswer(): () => void {
    let give = () => {};
    fake.ctl.commitAnswer = new Promise<void>((r) => {
      give = r;
    });
    return give;
  }

  // Falsifier: drop `projectLeaveAllowed` from `projectWriteAllowed` → the first Leave is refused.
  it("a member may remove their own entry; the owner's entry is refused to them", async () => {
    fake.seed(projectPath("p"), shared());
    await leave();
    expect(members()).toEqual(["uid-bob"]);
    fake.seed(projectPath("p"), shared());
    const removeOwner = fs.runTransaction(db, async (tx) => {
      tx.update(fs.doc(db, PROJECTS, "p"), { "members.uid-bob": fs.deleteField() });
    });
    await expect(removeOwner).rejects.toMatchObject({ code: "permission-denied" });
    expect(members()).toEqual(["uid-bob", UID]);
  });

  // Falsifier: `terminate` ignores `unanswered` → it resolves while the answer is out.
  // Falsifier: `if (inst.ended) return never;` after the awaited answer → the late answer is never given.
  it.each([["a success", "resolved"], ["a refusal", "permission-denied"]])(
    "terminate waits for a commit's answer, and %s is still given after it",
    async (_what, state) => {
      if (state === "resolved") fake.seed(projectPath("p"), shared());
      else fake.seed(projectPath("p"), { ...shared(), schemaVersion: "not a number" });
      const give = holdAnswer();
      const left = watch(state === "resolved" ? leave() : fs.runTransaction(db, async (tx) => {
        tx.update(fs.doc(db, PROJECTS, "p"), { name: "refused: the schema version is not a number" });
      }));
      await flushTasks(3);
      const ended = watch(fs.terminate(db));
      await flushTasks(5);
      expect([left.state, ended.state]).toEqual(["pending", "pending"]);
      give();
      await flushTasks(3);
      expect([left.state, ended.state]).toEqual([state, "resolved"]);
    },
  );

  // Falsifier: drop `if (inst.ended) return never;` from the transaction's `get` and after `update` → it commits.
  it("one still reading when its instance ends never settles, and never commits", async () => {
    fake.seed(projectPath("p"), shared());
    const left = watch(leave());
    await fs.terminate(db);
    await flushTasks(5);
    expect(left.state).toBe("pending");
    expect(members()).toEqual(["uid-bob", UID]);
  });
});

describe("F7 document listeners", () => {
  // Falsifier: `raiseLater` after commit for the writing instance too → a third, confirmed raise appears.
  it("an own write raises once with hasPendingWrites, and its acknowledgement raises nothing more", async () => {
    fake.seed(projectPath("p"), ownProject());
    const seen: [string, boolean][] = [];
    fs.onSnapshot(fs.doc(db, PROJECTS, "p"), (s) => seen.push([String(s.data()?.name), s.metadata.hasPendingWrites]));
    await flushTasks(2);
    await fs.setDoc(fs.doc(db, PROJECTS, "p"), { name: "Q", schemaVersion: 27 }, { mergeFields: ["name", "schemaVersion"] });
    await flushTasks(4);
    expect(seen).toEqual([["P", false], ["Q", true]]);
    expect(fake.stored(projectPath("p"))?.name).toBe("Q");
  });

  // Falsifier: `serverWrite` skips `notifyOthers` → no raise for the other client's write.
  it("another client's write raises a confirmed snapshot", async () => {
    fake.seed(projectPath("p"), ownProject());
    const seen: [string, boolean][] = [];
    fs.onSnapshot(fs.doc(db, PROJECTS, "p"), (s) => seen.push([String(s.data()?.name), s.metadata.hasPendingWrites]));
    await flushTasks(2);
    fake.serverWrite(projectPath("p"), ownProject({ name: "R" }));
    await flushTasks(2);
    expect(seen).toEqual([["P", false], ["R", false]]);
  });

  // Falsifier: the first raise ignores `readable()` → a snapshot of nothing instead of the error.
  it("a listener on a missing project document errors permission-denied", async () => {
    const errors: string[] = [];
    fs.onSnapshot(fs.doc(db, PROJECTS, "none"), () => {}, (e) => errors.push((e as { code: string }).code));
    await flushTasks(2);
    expect(errors).toEqual(["permission-denied"]);
  });
});
