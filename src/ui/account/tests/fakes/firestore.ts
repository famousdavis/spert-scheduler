// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * A RULES-FAITHFUL `firebase/firestore` fake for the ACCT26 tests (v0.93.0; design 1d §7.1 "Every Firestore fake
 * refuses a `get` of a missing document"; ACCOUNT-CONTRACT §7.1 "never against a Firestore mock that accepts it").
 * Its inventory against the real SDK, with each behaviour's source, is `acct26-evidence/Pilot-ACCT-SCH4/wp2/
 * FAKES-firestore.md`; its control test is `firestore.control.test.ts` beside it.
 *
 * Use it as the module:
 *
 *   vi.mock("firebase/firestore", async () => (await import("@ui/account/tests/fakes/firestore")).fakeFirestore.module);
 *   import { fakeFirestore } from "@ui/account/tests/fakes/firestore";   // the same instance
 *
 * What it does, in the SDK's order (measured where the inventory says so):
 * - **Instances.** `initializeFirestore` makes a new instance; `terminate(i)` ends it at once (sync), resolves a
 *   microtask later, and only THEN, `ABORT_DELAY_MS` later, rejects every read in flight on it `aborted` and sends
 *   `aborted` to its listeners (contract T8: never at once). Every call on an ended instance throws
 *   `failed-precondition` synchronously (`doc()` excepted); its writes never settle. The SDK does the last two, the
 *   aborted reads and the unsettled writes, only while no transaction's answer is out: see the next item.
 * - **Transactions** (`runTransaction`: `get` and `update`). The commit goes to the server at once, and `commitAnswer`
 *   holds only its answer back. While an answer is out, `terminate()` does not resolve, and no read rejects. The answer
 *   is still given on an ended instance, a success and a refusal alike; a transaction still reading when its instance
 *   ends never settles. Measured in Chrome with firebase 12.13.0 on the emulator (2026-12-26 and 2026-12-29). NOT
 *   modelled: a retry, a lost connection, and what other calls do while an answer is out. In the SDK a read or a write
 *   answered meanwhile is given its answer, a success or a refusal, after the instance has ended; a test of that needs
 *   its own promise, which it settles by hand.
 * - **Writes.** A write is applied to this instance's local view at once; its listeners see it a task later with
 *   `hasPendingWrites: true`; then it settles a task after that: committed when the rules allow it (no second raise
 *   to its own listeners, as without `includeMetadataChanges`), rejected `permission-denied` and rolled back when not.
 *   `offline`, or `hang` matching the write, keeps it pending forever (an offline write never settles or rejects);
 *   `fail` matching it rejects it with the code given. `undefined` anywhere, or `deleteField()` outside a merge,
 *   throws `invalid-argument` synchronously.
 * - **Reads.** `getDocFromServer` / `getDoc` refuse a project document that is missing or not the person's with
 *   `permission-denied`, as the deployed `get` rule does, unless `allowMissingGets` (then a missing one reads as not
 *   existing); the person's own settings document may be absent. `getDocsFromServer` / `getDocs` need the list
 *   rule's membership filter, and return the server's rows with this instance's own unsettled writes applied, those
 *   rows marked `hasPendingWrites: true`. `offline` rejects reads `unavailable`; `hangReads` keeps them in flight.
 * - **Listeners** (`onSnapshot` on a document): a first raise a task later, then a raise for each own write
 *   (pending) and each other client's write (`serverWrite`, confirmed). A missing or unreadable project document
 *   errors `permission-denied`. They carry the metadata the SDK carries; the DRIVER drops the pending ones.
 * - **Rules**, as `firestore.rules`: projects (create names the creator as owner and only member, a positive integer
 *   schema version, the field list; update by owner or editor, the field list, owner fixed, no member added; delete
 *   by the owner; a member who is not the owner may remove their own entry and change nothing else); settings (the person's own document, the allowlist plus `projectOrder`, the landing release's
 *   addition, 1c §3.9). Every other collection is allowed: this fake does not model its rules.
 */

export type Doc = Record<string, unknown>;
export type WriteKind = "set" | "update" | "delete";

export interface FakeInstance {
  readonly __fakeFirestore: true;
  readonly n: number;
  ended: boolean;
  pending: Map<number, PendingWrite>;
  listeners: Set<Listener>;
  reads: Set<InFlightRead>;
  /** The transactions' commits whose answer is still out. */
  unanswered: Set<Promise<void>>;
}

interface PendingWrite {
  path: string;
  mutate: (before: Doc | undefined) => Doc | undefined;
}

interface Listener {
  inst: FakeInstance;
  path: string;
  next: (snap: FakeDocSnapshot) => void;
  error?: (e: unknown) => void;
  active: boolean;
}

interface InFlightRead {
  reject: (e: unknown) => void;
}

export interface FakeRef {
  readonly type: "document";
  readonly firestore: FakeInstance;
  readonly path: string;
  readonly id: string;
}

export interface FakeCollection {
  readonly type: "collection";
  readonly firestore: FakeInstance;
  readonly path: string;
}

interface WhereConstraint {
  readonly type: "where";
  readonly field: string;
  readonly op: string;
  readonly value: unknown;
}

export interface FakeQuery {
  readonly type: "query";
  readonly firestore: FakeInstance;
  readonly path: string;
  readonly constraints: readonly { type: string }[];
}

export interface FakeMetadata {
  hasPendingWrites: boolean;
  fromCache: boolean;
}

export interface FakeDocSnapshot {
  id: string;
  ref: FakeRef;
  exists: () => boolean;
  data: () => Doc | undefined;
  metadata: FakeMetadata;
}

/** One write as handed to the fake, and how it ended. */
export interface WriteRecord {
  instance: number;
  kind: WriteKind;
  path: string;
  data?: Doc;
  options?: { merge?: boolean; mergeFields?: string[] };
  outcome: "pending" | "committed" | "refused" | "failed";
  code?: string;
}

export type WriteMatcher = boolean | ((w: WriteRecord) => boolean);

export const PROJECTS = "spertscheduler_projects";
export const SETTINGS = "spertscheduler_settings";

/** `spertSchedulerProjectFields()` in `firestore.rules`. */
export const PROJECT_FIELDS: readonly string[] = [
  "name", "owner", "members", "schemaVersion", "createdAt", "updatedAt", "scenarios", "globalCalendarOverride",
  "convertedWorkDays", "forcedWorkDays", "targetFinishDate", "showTargetOnGantt", "showActivityIds",
  "ganttAppearance", "archived", "tileColor",
];

/** The `spertscheduler_settings` allowlist in `firestore.rules`, plus `projectOrder` (the landing release, 1c §3.9). */
export const SETTINGS_FIELDS: readonly string[] = [
  "defaultTrialCount", "defaultDistributionType", "defaultConfidenceLevel", "defaultActivityTarget",
  "defaultProjectTarget", "dateFormat", "autoRunSimulation", "theme", "storeFullSimulationData",
  "defaultHeuristicEnabled", "defaultHeuristicMinPercent", "defaultHeuristicMaxPercent", "defaultDependencyMode",
  "globalCalendar", "ganttViewMode", "ganttShowToday", "ganttShowCriticalPath", "ganttShowProjectName",
  "ganttShowArrows", "defaultHolidayCountry", "workDays", "defaultParkinsonsLawEnabled", "targetFinishGreenPct",
  "targetFinishAmberPct", "suppressLocalStorageWarning", "projectOrder",
];

/** How long after `terminate()` resolves a read in flight rejects `aborted` (measured: ~0.7 ms; never 0). */
export const ABORT_DELAY_MS = 2;

// ── Field values ──────────────────────────────────────────────────────────────────────────────────────────────────

export class FakeFieldValue {
  constructor(
    readonly kind: "delete" | "arrayUnion" | "arrayRemove" | "serverTimestamp",
    readonly elements: readonly unknown[] = [],
  ) {}
}

export const isDeleteField = (v: unknown): boolean => v instanceof FakeFieldValue && v.kind === "delete";

const refusal = (code: string, message = code): Error => Object.assign(new Error(message), { code });
/** A deep copy that keeps field values (`structuredClone` would turn them into plain objects). */
function clone<T>(v: T): T {
  if (v instanceof FakeFieldValue || v === null || typeof v !== "object") return v;
  if (Array.isArray(v)) return v.map((x: unknown) => clone(x)) as T;
  const out: Doc = {};
  for (const [k, x] of Object.entries(v as Doc)) out[k] = clone(x);
  return out as T;
}
const sameValue = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const isPlainObject = (v: unknown): v is Doc =>
  typeof v === "object" && v !== null && !Array.isArray(v) && !(v instanceof FakeFieldValue);
const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

/** The value a field value leaves where `before` was. */
function resolveFieldValue(value: FakeFieldValue, before: unknown): unknown {
  const current = Array.isArray(before) ? before : [];
  switch (value.kind) {
    case "arrayUnion":
      return [...current, ...value.elements.filter((e, i, all) =>
        !current.some((c) => sameValue(c, e)) && all.findIndex((x) => sameValue(x, e)) === i)];
    case "arrayRemove":
      return current.filter((c) => !value.elements.some((e) => sameValue(c, e)));
    case "serverTimestamp":
      return new Date().toISOString();
    default:
      return undefined;
  }
}

/** Resolves every field value inside `value`, against what it replaces. `deleteField()` yields `undefined`. */
function resolveValue(value: unknown, before: unknown): unknown {
  if (value instanceof FakeFieldValue) return value.kind === "delete" ? undefined : resolveFieldValue(value, before);
  if (Array.isArray(value)) return value.map((v) => resolveValue(v, undefined));
  if (isPlainObject(value)) {
    const out: Doc = {};
    for (const [k, v] of Object.entries(value)) {
      const r = resolveValue(v, undefined);
      if (r !== undefined) out[k] = r;
    }
    return out;
  }
  return clone(value);
}

/** `setDoc(…, { merge: true })`: maps merged key by key, all the way down. */
function deepMerge(before: Doc, data: Doc): Doc {
  const out: Doc = { ...before };
  for (const [k, v] of Object.entries(data)) {
    if (isPlainObject(v) && isPlainObject(before[k])) {
      out[k] = deepMerge(before[k] as Doc, v);
      continue;
    }
    const r = resolveValue(v, before[k]);
    if (r === undefined) delete out[k];
    else out[k] = r;
  }
  return out;
}

/** The SDK's synchronous refusals: `undefined` anywhere; `deleteField()` where no merge names its field. */
function checkWritable(value: unknown, allowDelete: boolean, where = "data"): void {
  if (value === undefined) throw refusal("invalid-argument", `Unsupported field value: undefined (${where})`);
  if (value instanceof FakeFieldValue) {
    if (value.kind === "delete" && !allowDelete) {
      throw refusal("invalid-argument", `deleteField() can only be used with update() and set() with merge (${where})`);
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((v, i) => checkWritable(v, false, `${where}[${i}]`));
    return;
  }
  if (isPlainObject(value)) {
    for (const [k, v] of Object.entries(value)) checkWritable(v, allowDelete, `${where}.${k}`);
  }
}

// ── Rules ─────────────────────────────────────────────────────────────────────────────────────────────────────────

const keysOf = (d: Doc | undefined): string[] => Object.keys(d ?? {});
const roleOf = (d: Doc | undefined, uid: string): unknown => (d?.members as Doc | undefined)?.[uid];
const positiveInt = (v: unknown): boolean => Number.isSafeInteger(v) && (v as number) >= 1;

function affectedKeys(before: Doc, after: Doc): string[] {
  const all = new Set([...keysOf(before), ...keysOf(after)]);
  return [...all].filter((k) => !sameValue(before[k], after[k]));
}

function projectCreateAllowed(after: Doc, uid: string): boolean {
  const members = (after.members ?? {}) as Doc;
  return after.owner === uid && members[uid] === "owner" && Object.keys(members).length === 1 &&
    positiveInt(after.schemaVersion) && keysOf(after).every((k) => PROJECT_FIELDS.includes(k));
}

function projectUpdateAllowed(before: Doc, after: Doc, uid: string): boolean {
  const role = roleOf(before, uid);
  if (role !== "owner" && role !== "editor") return false;
  const affected = affectedKeys(before, after);
  const addedMember = keysOf(after.members as Doc).some((k) => !keysOf(before.members as Doc).includes(k));
  return positiveInt(after.schemaVersion) && !affected.includes("owner") && !addedMember &&
    (role === "owner" || !affected.includes("members")) && affected.every((k) => PROJECT_FIELDS.includes(k));
}

/** The Leave rule: a member who is not the owner removes their own entry, and nothing else changes. */
function projectLeaveAllowed(before: Doc, after: Doc, uid: string): boolean {
  const was = before.members as Doc;
  const is = after.members as Doc;
  return roleOf(before, uid) !== undefined && roleOf(before, uid) !== "owner" && !keysOf(is).includes(uid) &&
    sameValue(affectedKeys(before, after), ["members"]) && sameValue(affectedKeys(was, is), [uid]);
}

function projectWriteAllowed(before: Doc | undefined, after: Doc | undefined, uid: string): boolean {
  if (after === undefined) return before !== undefined && roleOf(before, uid) === "owner";
  if (before === undefined) return projectCreateAllowed(after, uid);
  return projectUpdateAllowed(before, after, uid) || projectLeaveAllowed(before, after, uid);
}

function writeAllowed(path: string, before: Doc | undefined, after: Doc | undefined, uid: string): boolean {
  const [col, id] = path.split("/");
  if (col === PROJECTS) return projectWriteAllowed(before, after, uid);
  if (col === SETTINGS) return id === uid && keysOf(after).every((k) => SETTINGS_FIELDS.includes(k));
  return true;
}

// ── The fake ──────────────────────────────────────────────────────────────────────────────────────────────────────

export interface FakeControls {
  /** The signed-in person the rules see. */
  uid: string;
  /** Reads reject `unavailable`; writes stay pending forever (the SDK's offline behaviour). */
  offline: boolean;
  /** Reads stay in flight until the instance is ended (then they reject `aborted`). */
  hangReads: boolean;
  /** A write this matches never settles. */
  hang: WriteMatcher;
  /** A write this matches is rejected with `failCode`. */
  fail: WriteMatcher;
  failCode: string;
  /** A `get` of a missing project document reads as not existing instead of being refused (opt-out). */
  allowMissingGets: boolean;
  /** While set, a transaction's commit reaches the server but its answer waits for this. */
  commitAnswer: Promise<void> | null;
  /** WP4c: a read this names is refused with the code it returns (one read, e.g. only the list or only the settings). */
  failRead: ((kind: string, path: string) => string | null) | null;
}

const defaults = (): FakeControls => ({
  uid: "uid-alice",
  offline: false,
  hangReads: false,
  hang: false,
  fail: false,
  failCode: "unavailable",
  allowMissingGets: false,
  commitAnswer: null,
  failRead: null,
});

const matches = (m: WriteMatcher, w: WriteRecord): boolean => (typeof m === "function" ? m(w) : m);

export function createFirestoreFake() {
  const server = new Map<string, Doc>();
  const ctl: FakeControls = defaults();
  const writes: WriteRecord[] = [];
  const reads: { instance: number; kind: string; path: string }[] = [];
  const instances: FakeInstance[] = [];
  let pendingSeq = 0;

  function newInstance(): FakeInstance {
    const inst: FakeInstance = {
      __fakeFirestore: true,
      n: instances.length + 1,
      ended: false,
      pending: new Map(),
      listeners: new Set(),
      reads: new Set(),
      unanswered: new Set(),
    };
    instances.push(inst);
    return inst;
  }

  const live = (inst: FakeInstance): void => {
    if (inst.ended) throw refusal("failed-precondition", "The client has already been terminated.");
  };

  /** The document as this instance sees it: the server's, with its own unsettled writes applied in order. */
  function localView(inst: FakeInstance, path: string): { doc: Doc | undefined; pending: boolean } {
    let doc = clone(server.get(path));
    let pending = false;
    for (const w of inst.pending.values()) {
      if (w.path !== path) continue;
      doc = w.mutate(doc);
      pending = true;
    }
    return { doc, pending };
  }

  const docRef = (inst: FakeInstance, path: string): FakeRef =>
    ({ type: "document", firestore: inst, path, id: path.split("/").at(-1)! });

  function snapshotOf(inst: FakeInstance, path: string): FakeDocSnapshot {
    const { doc, pending } = localView(inst, path);
    return {
      id: path.split("/").at(-1)!,
      ref: docRef(inst, path),
      exists: () => doc !== undefined,
      data: () => clone(doc),
      metadata: { hasPendingWrites: pending, fromCache: false },
    };
  }

  /** Whether the deployed rules let this person `get` the document as the server holds it. */
  function readable(path: string): "yes" | "missing" | "refused" {
    const [col, id] = path.split("/");
    const doc = server.get(path);
    if (col === SETTINGS) return id === ctl.uid ? "yes" : "refused";
    if (col !== PROJECTS) return "yes";
    if (doc === undefined) return "missing";
    return roleOf(doc, ctl.uid) === undefined ? "refused" : "yes";
  }

  function raise(listener: Listener): void {
    if (!listener.active || listener.inst.ended) return;
    listener.next(snapshotOf(listener.inst, listener.path));
  }

  function raiseLater(inst: FakeInstance, path: string): void {
    setTimeout(() => {
      for (const l of inst.listeners) if (l.path === path) raise(l);
    }, 0);
  }

  // ── writes ──

  function settle(inst: FakeInstance, token: number, record: WriteRecord, w: PendingWrite): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      setTimeout(() => {
        if (inst.ended) return; // an ended instance's write never settles
        inst.pending.delete(token);
        if (matches(ctl.fail, record)) {
          Object.assign(record, { outcome: "failed", code: ctl.failCode });
          raiseLater(inst, w.path);
          reject(refusal(ctl.failCode));
          return;
        }
        const before = clone(server.get(w.path));
        if (record.kind === "update" && before === undefined) {
          Object.assign(record, { outcome: "failed", code: "not-found" });
          raiseLater(inst, w.path);
          reject(refusal("not-found", `No document to update: ${w.path}`));
          return;
        }
        const after = w.mutate(clone(before));
        if (!writeAllowed(w.path, before, after, ctl.uid)) {
          Object.assign(record, { outcome: "refused", code: "permission-denied" });
          raiseLater(inst, w.path);
          reject(refusal("permission-denied", "Missing or insufficient permissions."));
          return;
        }
        if (after === undefined) server.delete(w.path);
        else server.set(w.path, after);
        record.outcome = "committed";
        notifyOthers(inst, w.path);
        resolve();
      }, 0);
    });
  }

  function submit(ref: FakeRef, record: Omit<WriteRecord, "instance" | "outcome">, mutate: PendingWrite["mutate"]): Promise<void> {
    const inst = ref.firestore;
    live(inst);
    const full: WriteRecord = { ...record, instance: inst.n, outcome: "pending" };
    writes.push(full);
    const token = ++pendingSeq;
    const w: PendingWrite = { path: ref.path, mutate };
    inst.pending.set(token, w);
    raiseLater(inst, ref.path);
    if (ctl.offline || matches(ctl.hang, full)) return new Promise<void>(() => {});
    return settle(inst, token, full, w);
  }

  /** Other live instances' listeners see a committed write as confirmed. */
  function notifyOthers(origin: FakeInstance | null, path: string): void {
    for (const inst of instances) {
      if (inst === origin || inst.ended) continue;
      raiseLater(inst, path);
    }
  }

  type SetOptions = { merge?: boolean; mergeFields?: string[] };

  function setDoc(ref: FakeRef, data: Doc, options?: SetOptions): Promise<void> {
    live(ref.firestore);
    const merging = options?.merge === true || Array.isArray(options?.mergeFields);
    checkWritable(data, merging);
    for (const f of options?.mergeFields ?? []) {
      if (!(f in data)) throw refusal("invalid-argument", `Field '${f}' is specified in your field mask but missing from your input data.`);
    }
    const snapshot = clone(data);
    const mutate = (before: Doc | undefined): Doc | undefined => {
      if (options?.merge) return deepMerge(before ?? {}, snapshot);
      if (options?.mergeFields) {
        const out: Doc = { ...(before ?? {}) };
        for (const f of options.mergeFields) {
          const r = resolveValue(snapshot[f], out[f]);
          if (r === undefined) delete out[f];
          else out[f] = r;
        }
        return out;
      }
      return resolveValue(snapshot, undefined) as Doc;
    };
    return submit(ref, { kind: "set", path: ref.path, data: snapshot, options: clone(options) }, mutate);
  }

  function setPath(target: Doc, dotted: string, value: unknown): void {
    const parts = dotted.split(".");
    let node = target;
    for (const p of parts.slice(0, -1)) {
      if (!isPlainObject(node[p])) node[p] = {};
      node = node[p] as Doc;
    }
    const last = parts.at(-1)!;
    const r = resolveValue(value, node[last]);
    if (r === undefined) delete node[last];
    else node[last] = r;
  }

  function updateDoc(ref: FakeRef, data: Doc): Promise<void> {
    live(ref.firestore);
    checkWritable(data, true);
    const snapshot = clone(data);
    const mutate = (before: Doc | undefined): Doc | undefined => {
      if (before === undefined) return undefined;
      const out = clone(before);
      for (const [k, v] of Object.entries(snapshot)) setPath(out, k, v);
      return out;
    };
    return submit(ref, { kind: "update", path: ref.path, data: snapshot }, mutate);
  }

  function deleteDoc(ref: FakeRef): Promise<void> {
    return submit(ref, { kind: "delete", path: ref.path }, () => undefined);
  }

  // ── reads ──

  /** A read on `inst`: answered a task later, or held, or refused; rejected `aborted` if the instance ends first. */
  function read<T>(inst: FakeInstance, kind: string, path: string, answer: () => T): Promise<T> {
    live(inst);
    reads.push({ instance: inst.n, kind, path });
    return new Promise<T>((resolve, reject) => {
      const entry: InFlightRead = { reject };
      inst.reads.add(entry);
      if (ctl.hangReads) return;
      setTimeout(() => {
        if (!inst.reads.delete(entry)) return;
        const failCode = ctl.failRead?.(kind, path) ?? null;
        if (failCode) {
          reject(refusal(failCode));
          return;
        }
        if (ctl.offline) {
          reject(refusal("unavailable", "Failed to get document because the client is offline."));
          return;
        }
        try {
          resolve(answer());
        } catch (e) {
          reject(e);
        }
      }, 0);
    });
  }

  function getDocFromServer(ref: FakeRef): Promise<FakeDocSnapshot> {
    return read(ref.firestore, "getDocFromServer", ref.path, () => {
      const r = readable(ref.path);
      if (r === "refused" || (r === "missing" && !ctl.allowMissingGets)) {
        throw refusal("permission-denied", "Missing or insufficient permissions.");
      }
      return snapshotOf(ref.firestore, ref.path);
    });
  }

  function membershipFilter(q: FakeQuery): WhereConstraint | undefined {
    return q.constraints.find((c): c is WhereConstraint =>
      c.type === "where" && (c as WhereConstraint).field === `members.${ctl.uid}` && (c as WhereConstraint).op === "in");
  }

  function fieldOf(doc: Doc, dotted: string): unknown {
    return dotted.split(".").reduce<unknown>((node, p) => (isPlainObject(node) ? node[p] : undefined), doc);
  }

  function passes(doc: Doc, c: WhereConstraint): boolean {
    const v = fieldOf(doc, c.field);
    if (c.op === "in") return (c.value as unknown[]).includes(v);
    if (c.op === "==") return sameValue(v, c.value);
    if (c.op === ">") return typeof v === "number" && v > (c.value as number);
    throw new Error(`fake firestore: where op "${c.op}" is not supported`);
  }

  function rowsOf(q: FakeQuery | FakeCollection): FakeDocSnapshot[] {
    const inst = q.firestore;
    const prefix = `${q.path}/`;
    const paths = new Set([...server.keys()].filter((p) => p.startsWith(prefix) && !p.slice(prefix.length).includes("/")));
    for (const w of inst.pending.values()) if (w.path.startsWith(prefix)) paths.add(w.path);
    const constraints = q.type === "query" ? q.constraints.filter((c): c is WhereConstraint => c.type === "where") : [];
    return [...paths].sort().map((p) => snapshotOf(inst, p))
      .filter((s) => s.exists() && constraints.every((c) => passes(s.data()!, c)));
  }

  function getDocsFromServer(q: FakeQuery | FakeCollection) {
    return read(q.firestore, "getDocsFromServer", q.path, () => {
      if (q.path === PROJECTS && (q.type !== "query" || !membershipFilter(q))) {
        throw refusal("permission-denied", "Missing or insufficient permissions.");
      }
      const docs = rowsOf(q);
      return { docs, size: docs.length, empty: docs.length === 0, forEach: (f: (d: FakeDocSnapshot) => void) => docs.forEach(f) };
    });
  }

  // ── listeners ──

  function onSnapshot(target: FakeRef | FakeQuery, next: (s: FakeDocSnapshot) => void, error?: (e: unknown) => void) {
    if (target.type !== "document") throw new Error("fake firestore: query listeners are not supported");
    const inst = target.firestore;
    live(inst);
    const listener: Listener = { inst, path: target.path, next, error, active: true };
    inst.listeners.add(listener);
    setTimeout(() => {
      if (!listener.active || inst.ended) return;
      const r = readable(target.path);
      const local = localView(inst, target.path);
      if (r === "refused" || (r === "missing" && !local.pending)) {
        listener.active = false;
        inst.listeners.delete(listener);
        error?.(refusal("permission-denied", "Missing or insufficient permissions."));
        return;
      }
      raise(listener);
    }, 0);
    return () => {
      listener.active = false;
      inst.listeners.delete(listener);
    };
  }

  // ── instances ──

  // ── transactions ──

  interface FakeTransaction {
    get: (ref: FakeRef) => Promise<FakeDocSnapshot>;
    update: (ref: FakeRef, data: Doc) => void;
  }

  /** The server's part of a commit: every update made, or the code it refuses them all with. */
  function commit(inst: FakeInstance, updates: readonly { ref: FakeRef; data: Doc }[]): string | null {
    const next = new Map<string, Doc>();
    for (const { ref, data } of updates) {
      const before = next.get(ref.path) ?? server.get(ref.path);
      if (before === undefined) return "not-found";
      const after = clone(before);
      for (const [k, v] of Object.entries(data)) setPath(after, k, v);
      if (!writeAllowed(ref.path, before, after, ctl.uid)) return "permission-denied";
      next.set(ref.path, after);
    }
    for (const [path, after] of next) {
      server.set(path, after);
      notifyOthers(inst, path);
    }
    return null;
  }

  async function runTransaction<T>(inst: FakeInstance, update: (tx: FakeTransaction) => Promise<T>): Promise<T> {
    live(inst);
    const updates: { ref: FakeRef; data: Doc }[] = [];
    const never = new Promise<never>(() => {});
    const out = await update({
      get: async (ref) => {
        reads.push({ instance: inst.n, kind: "transaction", path: ref.path });
        await tick();
        if (inst.ended) return never;
        if (readable(ref.path) === "refused") throw refusal("permission-denied", "Missing or insufficient permissions.");
        return snapshotOf(inst, ref.path);
      },
      update: (ref, data) => {
        checkWritable(data, true);
        updates.push({ ref, data: clone(data) });
      },
    });
    if (inst.ended) return never;
    const refused = commit(inst, updates);
    const answer = ctl.commitAnswer;
    if (answer) {
      inst.unanswered.add(answer);
      await answer;
      inst.unanswered.delete(answer);
    }
    if (refused) throw refusal(refused, "Missing or insufficient permissions.");
    return out;
  }

  function terminate(inst: FakeInstance): Promise<void> {
    inst.ended = true;
    const inFlight = [...inst.reads];
    inst.reads.clear();
    const listening = [...inst.listeners];
    inst.listeners.clear();
    const answered: Promise<unknown> = inst.unanswered.size > 0 ? Promise.all(inst.unanswered) : Promise.resolve();
    return answered.then(() => {
      setTimeout(() => {
        for (const r of inFlight) r.reject(refusal("aborted", "Firestore shutting down"));
        for (const l of listening) if (l.active) l.error?.(refusal("aborted", "Firestore shutting down"));
      }, ABORT_DELAY_MS);
    });
  }

  function doc(parent: FakeInstance | FakeCollection, ...segments: string[]): FakeRef {
    const inst = "__fakeFirestore" in parent ? parent : parent.firestore;
    const base = "__fakeFirestore" in parent ? [] : [parent.path];
    return docRef(inst, [...base, ...segments].join("/"));
  }

  const unsupported = (name: string) => () => {
    throw new Error(`fake firestore: ${name} is not supported`);
  };

  const module = {
    initializeFirestore: (_app: unknown, _opts?: unknown) => newInstance(),
    getFirestore: (_app?: unknown) => instances.find((i) => !i.ended) ?? newInstance(),
    memoryLocalCache: () => ({ kind: "memory" }),
    terminate,
    doc,
    collection: (inst: FakeInstance, ...segments: string[]): FakeCollection =>
      ({ type: "collection", firestore: inst, path: segments.join("/") }),
    query: (c: FakeCollection, ...constraints: { type: string }[]): FakeQuery =>
      ({ type: "query", firestore: c.firestore, path: c.path, constraints }),
    where: (field: string, op: string, value: unknown): WhereConstraint => ({ type: "where", field, op, value }),
    orderBy: (field: string, dir?: string) => ({ type: "orderBy", field, dir }),
    setDoc,
    updateDoc,
    deleteDoc,
    getDoc: getDocFromServer,
    getDocFromServer,
    getDocs: getDocsFromServer,
    getDocsFromServer,
    onSnapshot,
    deleteField: () => new FakeFieldValue("delete"),
    arrayUnion: (...elements: unknown[]) => new FakeFieldValue("arrayUnion", elements),
    arrayRemove: (...elements: unknown[]) => new FakeFieldValue("arrayRemove", elements),
    serverTimestamp: () => new FakeFieldValue("serverTimestamp"),
    runTransaction,
    writeBatch: unsupported("writeBatch"),
  };

  return {
    module,
    server,
    ctl,
    writes,
    reads,
    instances,
    newInstance,
    /** The server's document, as stored. */
    stored: (path: string): Doc | undefined => clone(server.get(path)),
    /** Puts a document on the server directly: no listener is told. */
    seed(path: string, data: Doc): void {
      server.set(path, clone(data));
    },
    /** Another client's committed write (`null` deletes): every live listener on it gets a confirmed raise. */
    serverWrite(path: string, data: Doc | null): void {
      if (data === null) server.delete(path);
      else server.set(path, clone(data));
      notifyOthers(null, path);
    },
    /** Back to an empty server, default controls, and no instances. */
    reset(): void {
      server.clear();
      Object.assign(ctl, defaults());
      writes.length = 0;
      reads.length = 0;
      for (const i of instances) {
        i.ended = true;
        i.listeners.clear();
        i.reads.clear();
      }
      instances.length = 0;
    },
  };
}

export type FirestoreFake = ReturnType<typeof createFirestoreFake>;

/** The one fake every test file shares through `vi.mock("firebase/firestore", …)`. */
export const fakeFirestore = createFirestoreFake();

/** Lets every timer the fake queued run: `n` tasks. */
export async function flushTasks(n = 4): Promise<void> {
  for (let i = 0; i < n; i++) await tick();
}

/** A project path in the fake. */
export const projectPath = (id: string): string => `${PROJECTS}/${id}`;
/** A settings path in the fake. */
export const settingsPath = (uid: string): string => `${SETTINGS}/${uid}`;
