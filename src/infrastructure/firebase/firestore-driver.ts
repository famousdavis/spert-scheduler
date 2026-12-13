// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * Firestore-backed project storage driver.
 *
 * Collections:
 *   spertscheduler_projects/{projectId}  — full project doc + owner/members
 *   spertscheduler_settings/{uid}        — per-user preferences
 *   spertscheduler_profiles/{uid}        — user profile
 */

import {
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  deleteDoc,
  deleteField,
  getDocs,
  getDocsFromServer,
  collection,
  query,
  where,
  onSnapshot,
  runTransaction,
} from "firebase/firestore";
import type { Firestore, Unsubscribe, QueryDocumentSnapshot } from "firebase/firestore";
import {
  db,
  getResendInvite,
  getRevokeInvite,
} from "./firebase";
import { InFlightRegistry, within } from "./in-flight-registry";
import type { HoldCandidate, InFlightEntry } from "./in-flight-registry";
import {
  appendProjectOrder,
  mergeSettings,
  readSettings,
  removeFromProjectOrder,
  resetSettings,
  writeProjectOrder,
} from "./firestore-settings";
import type { AccountSettingsValues, SettingsRead } from "./firestore-settings";
import {
  sanitizeForFirestore,
  stripFirestoreFields,
  stripSimulationResultsForCloud,
} from "./firestore-sanitize";
import type {
  PendingInvite,
  ResendInviteResult,
  RevokeInviteResult,
} from "./invitation-types";
import { SCHEMA_VERSION } from "@domain/models/types";
import type { Project, UserPreferences } from "@domain/models/types";
import { ProjectSchema } from "@domain/schemas/project.schema";
import { applyMigrations } from "@infrastructure/persistence/migrations";
import type { LoadError } from "@infrastructure/persistence/local-storage-repository";
import { LEAVE_REASONS } from "./leave-reasons";
import type { LeaveOutcome } from "./leave-reasons";

const PROJECTS_COL = "spertscheduler_projects";

export type ProjectRole = "owner" | "editor" | "viewer";

/** A Leave refused on the transaction's fresh read; its message is a LEAVE_REASONS value. */
class LeaveRefusal extends Error {}

export interface FirestoreProjectMeta {
  owner: string;
  members: Record<string, ProjectRole>;
}

/** A project as a list load returns it: the document's `owner` and `members` attached as `_owner` and `_members`. */
export type CloudProject = Project & { _owner: string; _members: Record<string, ProjectRole> };

/**
 * A row the driver received from the account, and whether it is SERVER-CONFIRMED: read with
 * `metadata.hasPendingWrites === false` (ACCOUNT-CONTRACT §7.1; design §1.3: only a confirmed row counts as evidence
 * that the account holds it). A listener delivers confirmed rows only; a list load marks each.
 */
export interface ReceivedRow {
  project: CloudProject;
  confirmed: boolean;
}

/** What a list load returns. `confirmed` maps each loaded project's id to whether its row was confirmed (K7). */
export interface LoadAllResult {
  projects: CloudProject[];
  errors: LoadError[];
  confirmed: ReadonlyMap<string, boolean>;
}

/** The upload's own fields for its create (design 1d §3.5 step 3). */
export interface UploadIdentity {
  /** The id this account minted for the item (the upload record's `accountId`). */
  accountId: string;
  /** The item's own `createdAt` and `name`: rung (c) of the recogniser depends on both (§3.4). */
  createdAt: string;
  name: string;
}

/** Whether a document exists on the server, as an id THIS account minted can tell (ACCOUNT-CONTRACT §7.1). */
export type ServerPresence = "found" | "absent" | "other-error";

/** Maximum document size warning threshold (bytes). */
const DOC_SIZE_WARNING_BYTES = 800_000;

/**
 * Outcome of processing one Firestore project document (v0.50.1).
 * - "ok": valid project (possibly migrated forward)
 * - "future_version": written by a newer app build (schemaVersion >
 *   SCHEMA_VERSION) — must not be loaded, migrated, or resaved; Zod would
 *   silently strip the unknown fields and a later save would write the
 *   stripped object back over the newer document
 * - "invalid": corrupted/unreadable (bad schema version, failed migration, or
 *   failed Zod parse). CI-3 (v0.79.8 audit): previously "skip" — silently
 *   excluded. Now surfaced as a LoadError so the owner gets a recovery/export
 *   and delete path for a project that would otherwise vanish without a trace.
 */
type ProcessDocResult =
  | { kind: "ok"; project: CloudProject }
  | { kind: "future_version"; error: LoadError }
  | { kind: "invalid"; error: LoadError };

/**
 * CI-3: build the "invalid" result for a cloud document the load path rejects.
 * Re-derives id/name from the snapshot so each call site stays a one-liner.
 */
function invalidDocResult(
  id: string,
  raw: Record<string, unknown>,
  type: LoadError["type"],
  message: string,
  details: string,
): ParsedDoc {
  const stripped = stripFirestoreFields(raw);
  return {
    kind: "invalid",
    error: {
      projectId: id,
      projectName: typeof stripped.name === "string" ? stripped.name : undefined,
      type,
      source: "cloud",
      message,
      details,
    },
  };
}

/**
 * Whether the signed-in user may update this stored project: the rules' update statement admits only its owner and its
 * editors (`members[uid]`). A load's upgrade save is tried only then (WI-128, option A): a viewer's would be refused,
 * and so would a role this build does not know, or none.
 */
function mayUpdateProject(raw: Record<string, unknown>, uid: string): boolean {
  const members = raw.members as Record<string, unknown> | null | undefined;
  const role = members?.[uid];
  return role === "owner" || role === "editor";
}

/** One document read and checked, before the driver attaches anything or writes. */
type ParsedDoc =
  | { kind: "ok"; parsed: Project; wasMigrated: boolean }
  | { kind: "future_version"; error: LoadError; schemaVersion: number }
  | { kind: "invalid"; error: LoadError };

/**
 * Reads one stored project document into a typed Project: the future-version guard, the version backstop, the
 * migrations, then Zod. Pure: it writes nothing. Every read path shares it (a list load, `load`, the listener), so
 * they cannot disagree about what a document holds.
 */
function parseProjectDoc(id: string, raw: Record<string, unknown>): ParsedDoc {
  const stripped = stripFirestoreFields(raw);
  const schemaVersion = typeof stripped.schemaVersion === "number" ? stripped.schemaVersion : 1;

  // Future-version guard BEFORE migrate/parse: there is nothing to migrate
  // backward to, and Zod would "succeed" by silently dropping the fields
  // this build doesn't know about.
  if (schemaVersion > SCHEMA_VERSION) {
    return {
      kind: "future_version",
      schemaVersion,
      error: {
        projectId: id,
        projectName: typeof stripped.name === "string" ? stripped.name : undefined,
        type: "future_version",
        source: "cloud",
        message: "Project was created with a newer version of SPERT Scheduler",
        details: `Project schema version: ${schemaVersion}, App schema version: ${SCHEMA_VERSION}. Please update the app.`,
      },
    };
  }

  // CI-1 backstop (v0.79.x audit): reject a non-positive-integer version
  // (e.g. -1e20) before applyMigrations, which would otherwise loop forever
  // and freeze the browser on load. Mirrors validateSchemaVersion in the
  // local repo; an invalid cloud doc is skipped like any other.
  if (!Number.isSafeInteger(schemaVersion) || schemaVersion < 1) {
    return invalidDocResult(id, raw, "validation", "Project data is invalid and could not be loaded",
      "The project's version number is not valid.");
  }

  let data: unknown = { id, ...stripped };
  const wasMigrated = schemaVersion < SCHEMA_VERSION;
  if (wasMigrated) {
    try {
      data = applyMigrations(data, schemaVersion, SCHEMA_VERSION);
    } catch {
      return invalidDocResult(id, raw, "migration", "Project could not be upgraded and was not loaded",
        "An error occurred while updating the project to the current version.");
    }
  }

  const result = ProjectSchema.safeParse(data);
  if (!result.success) {
    return invalidDocResult(id, raw, "validation", "Project data is invalid and could not be loaded",
      "The project's data did not match the expected format.");
  }
  return { kind: "ok", parsed: result.data as Project, wasMigrated };
}

/** The parsed project with the document's `owner` and `members` attached as the app reads them from a list load. */
function asCloudProject(parsed: Project, raw: Record<string, unknown>): CloudProject {
  return {
    ...parsed,
    _owner: raw.owner as string,
    _members: raw.members as Record<string, ProjectRole>,
  };
}

/** The current instance, read at this moment (the live binding); throws when Firebase is not configured. */
function requireDbNow(): Firestore {
  if (!db) throw new Error("Firestore not initialized");
  return db;
}

/**
 * A browser item brought to this build's schema for the upload, then checked by Zod. Throws for an item this build
 * cannot read: a future version, an invalid version, a failed migration or a failed parse. The upload never writes
 * one (nothing is lost: the item stays in this browser).
 */
function migrateForUpload(project: Project): Project {
  const version = typeof project.schemaVersion === "number" ? project.schemaVersion : 1;
  if (!Number.isSafeInteger(version) || version < 1 || version > SCHEMA_VERSION) {
    throw new Error(`The project's version (${String(project.schemaVersion)}) cannot be uploaded by this build.`);
  }
  const data = version < SCHEMA_VERSION ? applyMigrations(project, version, SCHEMA_VERSION) : project;
  const result = ProjectSchema.safeParse(data);
  if (!result.success) throw new Error("The project's data did not match the expected format.");
  return result.data as Project;
}

/**
 * K5's strip for a project the upload writes to the account (design §1.1 "K5-stripped"): no `_owner`, no `_members`,
 * no scenario's `simulationResults`.
 */
function stripForUpload(project: Project): Project {
  const { _owner, _members, ...rest } = project as Project & { _owner?: unknown; _members?: unknown }; // NOSONAR — intentional destructuring discard
  return stripSimulationResultsForCloud(rest as Project);
}

/**
 * Firestore project storage driver.
 * All methods require an active Firestore connection (db !== null), and each reads `db` at the moment of use: after
 * `replaceFirestore()` every call goes to the new instance (ACCOUNT-CONTRACT §8 step 2).
 */
export class FirestoreDriver {
  readonly uid: string;
  private saveTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private pendingSaves = new Map<string, Project>();
  private onSaveErrorCb: ((error: unknown) => void) | null = null;
  /** The in-flight registry (1d §3.7): every save, create and forward, with the project as written. */
  private registry = new InFlightRegistry();
  /** Set by `dropRegistry()`: this session's driver starts no more upgrade saves. */
  private sessionEnded = false;

  constructor(uid: string) {
    this.uid = uid;
  }

  // -- Project CRUD -----------------------------------------------------------

  /**
   * Load all projects the user has access to, FROM THE SERVER (`getDocsFromServer`, contract K7 / §9.4: a list that
   * may have come from the cache is never shown as the account's; offline it rejects instead of answering the last
   * list read). Returns projects with `_owner` and `_members` attached, a LoadError for each future-version or invalid
   * document, and for each loaded project whether its row was server-confirmed (`hasPendingWrites === false`; a
   * server read still includes this client's own in-flight writes, marked pending).
   *
   * A migrated document's upgrade save is STARTED, never awaited (design 1d §3.6, ruling 26): the load answers from
   * its read alone, whatever the write does. It is started only while `isCurrent()` says the load still belongs to
   * the running session (the load slot's check, after the read).
   */
  async loadAll(opts: { isCurrent?: () => boolean } = {}): Promise<LoadAllResult> {
    if (!db) throw new Error("Firestore not initialized");
    const isCurrent = opts.isCurrent ?? (() => true);

    // ⚠️ This filter's SHAPE is a security boundary, not a convenience.
    // firestore.rules constrains `list` on this collection to
    // members[request.auth.uid] in ['owner', 'editor', 'viewer'], and Firestore
    // permits a list query ONLY when its filter PROVES that constraint. Drop or
    // change this filter and you do not get more rows — you get
    // PERMISSION_DENIED, and no project loads at all.
    // Until 2026-08-19 the rule was `allow list: if isAuth()`, which let any
    // signed-in SPERT user read every project in this collection.
    // ⚠️ The rule and this query are pinned together by
    // rules-tests/project-collections-list.test.ts in the spert-landing-page
    // repo (`npm run test:rules`). That test encodes this query AS WRITTEN and
    // lives in a DIFFERENT repository, so it will NOT fail when you edit this
    // line. Change one, change the other.
    const q = query(
      collection(db, PROJECTS_COL),
      where(`members.${this.uid}`, "in", ["owner", "editor", "viewer"])
    );
    const snap = await getDocsFromServer(q);
    const projects: CloudProject[] = [];
    const errors: LoadError[] = [];
    const confirmed = new Map<string, boolean>();

    for (const docSnap of snap.docs) {
      const result = this.processProjectDoc(docSnap, isCurrent);
      // CI-3: both non-ok outcomes carry a LoadError now (future-version AND
      // invalid), so an un-loadable project always surfaces for recovery
      // instead of a schema-invalid one vanishing without a trace.
      if (result.kind === "ok") {
        projects.push(result.project);
        confirmed.set(result.project.id, docSnap.metadata?.hasPendingWrites === false);
      } else {
        errors.push(result.error);
      }
    }

    return { projects, errors, confirmed };
  }

  /**
   * Processes a single Firestore document snapshot into a typed Project. Synchronous since v0.93.0: when the
   * document was migrated, its upgrade save is started (registered `forward`) and NOT awaited (ruling 26).
   * Returns a discriminated ProcessDocResult: "invalid" for corrupted/unreadable
   * documents (CI-3: surfaced as a LoadError, was silently skipped),
   * "future_version" for documents written by a newer app build (v0.50.1 guard —
   * mirrors local storage's validateSchemaVersion).
   */
  private processProjectDoc(
    docSnap: QueryDocumentSnapshot,
    isCurrent: () => boolean,
  ): ProcessDocResult {
    const raw = docSnap.data();
    const result = parseProjectDoc(docSnap.id, raw);
    if (result.kind !== "ok") return { kind: result.kind, error: result.error } as ProcessDocResult;

    if (result.wasMigrated && mayUpdateProject(raw, this.uid)) {
      // The upgrade's own save, made BEFORE `_owner` and `_members` are attached below: the rules' field list names
      // neither, so a save carrying them was refused for every document (v0.91.4, WI-128 option A; until then each
      // list load retried it, refused, for every old project). Only an owner or an editor tries it. Logged if refused,
      // never reported (WI-128): it carries no change of the user's.
      // v0.93.0 (ruling 26): started, never awaited; only while the load is current.
      this.startForward(result.parsed, isCurrent);
    }

    // Callers read the aliases from what loadAll returns (useCloudSync takes `_owner` as `owner`), so they stay here.
    return { kind: "ok", project: asCloudProject(result.parsed, raw) };
  }

  /** Starts an upgrade save (`forward`), never awaited; not once this session's registry is dropped. */
  private startForward(project: Project, isCurrent: () => boolean): void {
    if (this.sessionEnded || !isCurrent()) return;
    // Not awaited: doSave catches its own errors, so the promise never rejects.
    this.doSave(project, "forward");
  }

  /**
   * Load a single project by ID.
   */
  async load(id: string): Promise<Project | null> {
    if (!db) throw new Error("Firestore not initialized");

    const snap = await getDoc(doc(db, PROJECTS_COL, id));
    if (!snap.exists()) return null;

    const raw = snap.data();
    const result = parseProjectDoc(snap.id, raw);
    // Future-version guard (v0.50.1): no richer error channel here — this method has no production callers today;
    // the guard keeps the public API safe for whenever it is called.
    if (result.kind === "future_version") {
      console.warn(
        `Project ${id} has schemaVersion ${result.schemaVersion}, newer than this app's ${SCHEMA_VERSION} — update the app to load it.`
      );
      return null;
    }
    if (result.kind !== "ok") return null;

    // Re-attach `owner` from the raw document. `stripFirestoreFields` removes
    // `owner` before Zod parse; ProjectSchema then applies .default(null), so
    // `result.data.owner` is always null after parse. Without this re-attach,
    // any caller of `driver.load()` receives a project with `owner: null`,
    // silently suppressing the SharingSection ownership gate.
    // Matches the identical re-attach pattern in `subscribeToProject`
    // and the `_owner` re-attachment in `processProjectDoc`.
    const project = { ...result.parsed, owner: (raw.owner as string | undefined) ?? null };

    // Write-forward: persist migrated schema immediately to prevent
    // multi-device race where a v0.19.x client overwrites patched fields.
    // It names neither `_owner` nor `_members` (this method never attaches them), and only an owner or an editor tries
    // it (v0.91.4, WI-128 option A). Logged if refused, never reported (WI-128): like loadAll's, this save carries no
    // change of the user's. v0.93.0: started and registered `forward`, never awaited, as loadAll's (ruling 26).
    if (result.wasMigrated && mayUpdateProject(raw, this.uid)) {
      this.startForward(project, () => true);
    }

    return project;
  }

  /**
   * Create a new project with ownership.
   * Sets owner and members fields — only used for new projects.
   * v0.93.0: registered `create` in the in-flight registry with the project as written (1d §3.7).
   */
  async create(project: Project): Promise<void> {
    if (!db) throw new Error("Firestore not initialized");
    await this.registry.track("create", project, this.writeCreate(project));
  }

  /** The create's write itself, with every synchronous refusal of the SDK turned into a rejection. */
  private async writeCreate(project: Project): Promise<void> {
    const ref = doc(requireDbNow(), PROJECTS_COL, project.id);
    const cleaned = stripSimulationResultsForCloud(project);
    // eslint-disable-next-line sonarjs/no-unused-vars
    const { id: _id, ...rest } = cleaned; // NOSONAR — intentional destructuring discard

    // ⚠️ Q#32 INCIDENT RECORD — kept because the rule it produced is STILL LIVE
    // in this repo, just not at this site any more.
    //
    // Until v0.64.9 this line read `updatedAt: serverTimestamp()`, and it had to
    // sit AFTER the sanitize spread. The Firestore client sentinel has an
    // ENUMERABLE `_methodName` property, so `Object.entries(sentinel)` returns
    // `[["_methodName","serverTimestamp"]]` and the recursive
    // `sanitizeForFirestore` rebuilds it as the plain map
    // `{ _methodName: 'serverTimestamp' }` — the exact shape that leaked into
    // production `spertscheduler_projects` docs — instead of resolving
    // server-side to a write timestamp.
    //
    // ⚠️ THIS REPO HOLDS TWO CONTRADICTORY ACCOUNTS OF Q#32 AND THIS IS THE
    // CORRECT ONE. `changelog-data.ts`'s v0.45.9 entry says
    // `Object.entries(sentinel)` returned `[]` and that production carried
    // `updatedAt: {}`. It did not: the suite census detected all six leaked
    // sentinels with a detector that REQUIRES `_methodName`, and the admin
    // tool's detector matches on the same key.
    //
    // ⚠️ AND THE `{}` SPELLING WAS NEVER PRODUCIBLE BY ANY SDK THIS REPO HAS
    // RUN. Until v0.64.10 this comment attributed the spelling to some earlier,
    // unnamed release of the client SDK whose sentinel carried no enumerable
    // properties. No such release exists. That was an invention — a charitable
    // explanation for the changelog's error, authored in the very release that
    // was correcting it. (The claim is described rather than quoted here on
    // purpose: quoting it verbatim would keep the retired wording alive in every
    // future grep for it.)
    //
    // Measured 2026-08-25: six modular firebase versions (9.0.0, 10.0.0,
    // 11.0.0, 12.10.0, 12.11.0, 12.13.0) installed and EXECUTED, all six
    // returning
    // `[["_methodName","serverTimestamp"]]`, browser bundle included. The
    // lockfile at `e228e85` — the v0.45.9 commit itself — resolved exactly
    // `firebase@12.11.0` / `@firebase/firestore@4.13.0`, and this repo's complete
    // pin history is `^12.10.0`, `^12.11.0`, `12.12.1`, `12.13.0`. There is no
    // earlier release for the spelling to have come from.
    //
    // ⚠️ IMPORT THE BUNDLE, DO NOT GREP IT, if you re-check this. `grep -c
    // '_methodName'` on firebase's browser build `dist/index.esm.js` returns 0
    // while EXECUTING that same file returns `_methodName` — the class lives in
    // a chunk the entry re-exports. A textual check there confirms the false
    // claim this comment retires.
    //
    // None of this is new: the v0.47.4 entry said it on 2026-06-02, against the
    // installed SDK, and corrected the comments and the test but not the v0.45.9
    // entry — which is why the two disagreed for three months. v0.64.10 adds a
    // pointer to v0.47.4 from all three changelog surfaces. Do not "reconcile"
    // this comment toward the v0.45.9 entry's version.
    //
    // ⚠️ The ORDERING rationale no longer applies here, because this site no
    // longer writes a sentinel. It still applies at `writeUserProfiles` in
    // `AuthProvider.tsx`, which keeps `{ ...payload, updatedAt: serverTimestamp() }`
    // — and that is where the mechanical guard for this property now lives.
    const data = {
      ...sanitizeForFirestore({
        ...rest,
        schemaVersion: SCHEMA_VERSION,
        owner: this.uid,
        members: { [this.uid]: "owner" as ProjectRole },
      }),
      updatedAt: new Date().toISOString(),
    };

    await setDoc(ref, data);
  }

  /**
   * The upload's create (design 1d §3.5 step 3): the item written to the account under the id the upload record
   * minted, `owner` this account, `members` `{ [uid]: "owner" }`, migrated to this build's schema, K5-stripped
   * (`_owner`, `_members`, every scenario's `simulationResults`), with the ITEM'S OWN `createdAt` and `name` (rung (c)
   * of the recogniser depends on both). It NEVER enters the in-flight registry (ruling 1): its upload record covers
   * it, and a hold of it would make a second account item (I7). Rejects when refused, and for an item this build
   * cannot read (a future version, a failed migration or a failed parse): nothing is written then.
   */
  async createForUpload(project: Project, identity: UploadIdentity): Promise<void> {
    const ref = doc(requireDbNow(), PROJECTS_COL, identity.accountId);
    const migrated = migrateForUpload(stripForUpload(project));
    // eslint-disable-next-line sonarjs/no-unused-vars
    const { id: _id, owner: _ownerField, ...rest } = migrated; // NOSONAR — intentional destructuring discard
    const data = {
      ...sanitizeForFirestore({
        ...rest,
        createdAt: identity.createdAt,
        name: identity.name,
        schemaVersion: SCHEMA_VERSION,
        owner: this.uid,
        members: { [this.uid]: "owner" as ProjectRole },
      }),
      updatedAt: new Date().toISOString(),
    };
    await setDoc(ref, data);
  }

  /**
   * Whether the document with an id THIS account minted is on the server (ACCOUNT-CONTRACT §7.1, design 1d §3.5
   * step 2), read from the server (`getDocFromServer`). The rules refuse a `get` of a missing document exactly as they
   * refuse another account's, so `permission-denied` means absent here, as does a document that does not exist; any
   * other error (offline, `unavailable`, an ended instance) is `other-error`: the record stays `pending`. Never throws.
   */
  async docExistsOnServer(id: string): Promise<ServerPresence> {
    try {
      const snap = await getDocFromServer(doc(requireDbNow(), PROJECTS_COL, id));
      return snap.exists() ? "found" : "absent";
    } catch (e) {
      const code = (e as { code?: unknown } | null | undefined)?.code;
      return code === "permission-denied" || code === "not-found" ? "absent" : "other-error";
    }
  }

  /**
   * Save a project (debounced). Never sets owner/members.
   * Strips simulation results before saving.
   *
   * The debounce window (200 ms) is chosen to balance two tensions:
   *   - Too long → click-driven changes (preset selection, color picker,
   *     toggle switches) can race a fast browser refresh: the `beforeunload`
   *     flush starts `setDoc` but the network request gets aborted before
   *     it commits, silently dropping the user's change. v0.45.6 originally
   *     used 500 ms and shipped with that race exposed.
   *   - Too short → rapid keystrokes (typing in a name field) fire one
   *     write per character instead of one per word. ~200 ms still batches
   *     normal typing (most users have >250 ms gaps between keystrokes).
   * Pair this with the `pagehide` flush in use-cloud-sync.ts for refresh
   * resilience.
   */
  save(project: Project): void {
    this.pendingSaves.set(project.id, project);

    const existing = this.saveTimers.get(project.id);
    if (existing) clearTimeout(existing);

    this.saveTimers.set(
      project.id,
      setTimeout(() => {
        this.saveTimers.delete(project.id);
        const p = this.pendingSaves.get(project.id);
        this.pendingSaves.delete(project.id);
        if (p) this.doSave(p, "save");
      }, 200)
    );
  }

  /**
   * Save immediately (bypasses debounce).
   */
  async saveImmediate(project: Project): Promise<void> {
    const existing = this.saveTimers.get(project.id);
    if (existing) {
      clearTimeout(existing);
      this.saveTimers.delete(project.id);
      this.pendingSaves.delete(project.id);
    }
    await this.doSave(project, "save");
  }

  /**
   * Write one project, registered in the in-flight registry under `kind` with the project as written (1d §3.7). It
   * catches its own errors: each is logged, and reported to `onSaveError` for a `save` but never for a `forward` — the
   * save a load makes to upgrade a project, which carries no change of the user's (WI-128).
   */
  private async doSave(project: Project, kind: "save" | "forward"): Promise<void> {
    if (!db) return;
    try {
      await this.registry.track(kind, project, this.writeSave(project));
    } catch (e) {
      console.error("Firestore write error:", e);
      if (kind === "save") this.onSaveErrorCb?.(e);
    }
  }

  /** A save's write itself, with every synchronous refusal of the SDK turned into a rejection. */
  private async writeSave(project: Project): Promise<void> {
    const cleaned = stripSimulationResultsForCloud(project);
    // eslint-disable-next-line sonarjs/no-unused-vars
    const { id: _docId, ...rest } = cleaned; // NOSONAR — intentional destructuring discard
    // ⚠️ Q#32 INCIDENT RECORD — see createProject above for the full account,
    // including which of this repo's two contradictory records is the true one.
    //
    // Until v0.64.9 this line wrote `serverTimestamp()` and had to be attached
    // AFTER the sanitize pass, because the client sentinel's enumerable
    // `_methodName` property survives `Object.entries` and the recursive
    // sanitizer rebuilt it as the plain map `{ _methodName: 'serverTimestamp' }`
    // — the shape that leaked into production `spertscheduler_projects` docs.
    //
    // ⚠️ The ordering rule is not obsolete, only inapplicable HERE. It is live
    // at `writeUserProfiles` in `AuthProvider.tsx`, where the sentinel is still
    // spread in after `sanitizeForFirestore`, and the guard that was pinned to
    // this site has been re-pointed there rather than deleted.
    const data = {
      ...sanitizeForFirestore({
        ...rest,
        schemaVersion: SCHEMA_VERSION,
      }),
      updatedAt: new Date().toISOString(),
    };

    // Check document size
    const jsonSize = new Blob([JSON.stringify(data)]).size;
    if (import.meta.env.DEV && jsonSize > DOC_SIZE_WARNING_BYTES) {
      console.warn(
        `Project "${project.name}" is ${(jsonSize / 1024).toFixed(0)} KB — approaching Firestore 1 MB limit.`
      );
    }

    // mergeFields (not merge:true). `merge: true` performs a *deep*
    // merge on map fields — so ganttAppearance was being merged with the
    // server-side map field-by-field, leaving keys that had transitioned
    // to undefined (e.g. cleared custom colors after a preset click)
    // alive on the server. v0.45.6 patched that by emitting deleteField()
    // sentinels for cleared keys, but mixing deleteField sentinels with
    // regular values in the same nested map proved unreliable in practice
    // (a freshly-set sibling like customCompletedColor would not survive).
    //
    // mergeFields explicitly lists the top-level keys to update; each
    // named field is wholesale REPLACED with the value in `data`. No deep
    // merge, no sentinels needed: the new ganttAppearance map simply
    // omits any cleared sub-field. Owner/members are excluded so they
    // stay under the control of create() and removeCollaborator().
    const mergeFields = Object.keys(data).filter(
      (k) => k !== "owner" && k !== "members"
    );
    const ref = doc(requireDbNow(), PROJECTS_COL, project.id);
    await setDoc(ref, data, { mergeFields });
  }

  /**
   * Cancel a pending debounced save for a project without writing.
   * Call before create() or remove() to prevent stale data from overwriting.
   */
  cancelPendingSave(id: string): void {
    const timer = this.saveTimers.get(id);
    if (timer) {
      clearTimeout(timer);
      this.saveTimers.delete(id);
      this.pendingSaves.delete(id);
    }
  }

  /**
   * Cancel all pending debounced saves without writing. Idempotent.
   * Used on sign-out and mode-switch teardown so queued writes do not
   * fire against revoked credentials or into the wrong storage mode.
   */
  cancelPendingSaves(): void {
    const ids = Array.from(this.saveTimers.keys());
    for (const id of ids) {
      const timer = this.saveTimers.get(id);
      if (timer) clearTimeout(timer);
      this.saveTimers.delete(id);
      this.pendingSaves.delete(id);
    }
  }

  /**
   * Delete a project.
   */
  async remove(id: string): Promise<void> {
    if (!db) throw new Error("Firestore not initialized");
    await deleteDoc(doc(db, PROJECTS_COL, id));
  }

  /**
   * CI-3: read one project document's raw data by id, bypassing schema
   * validation, so the owner can EXPORT a project the normal load path rejects
   * (future-version or invalid). Owner/member read is rule-permitted regardless
   * of schemaVersion. Firestore-internal fields are stripped and the id is
   * included so the export round-trips. Returns null if absent or on error.
   */
  async loadRawProjectDoc(id: string): Promise<string | null> {
    if (!db) return null;
    try {
      const snap = await getDoc(doc(db, PROJECTS_COL, id));
      if (!snap.exists()) return null;
      const stripped = stripFirestoreFields(snap.data());
      return JSON.stringify({ id: snap.id, ...stripped });
    } catch (e) {
      console.error("[cloud] loadRawProjectDoc failed:", e);
      return null;
    }
  }

  // -- Real-time subscriptions ------------------------------------------------

  /**
   * Subscribe to real-time changes for a single project.
   * Uses hasPendingWrites for echo prevention.
   *
   * `onFutureVersion` (v0.50.1) fires — instead of `callback` — when a
   * snapshot's schemaVersion is newer than this build's SCHEMA_VERSION.
   * That is valid data this client must not consume (Zod would silently
   * strip the unknown fields), which is semantically distinct from
   * `onError`'s SDK failures (permission-denied, connection loss); reusing
   * `onError` would misroute the permission-denied eviction logic.
   */
  subscribeToProject(
    id: string,
    callback: (project: Project, row: ReceivedRow) => void,
    onError?: (error: unknown) => void,
    onFutureVersion?: (info: {
      schemaVersion: number;
      appSchemaVersion: number;
    }) => void
  ): Unsubscribe {
    if (!db) return () => {};

    const ref = doc(db, PROJECTS_COL, id);
    return onSnapshot(
      ref,
      (snap) => {
        // A snapshot carrying this page's own unsent write is no evidence the account holds it (contract §7.1):
        // dropped, as at 7e7de54. So every row passed up is server-confirmed (ruling 42).
        if (snap.metadata.hasPendingWrites) return;
        if (!snap.exists()) return;

        const raw = snap.data();
        const result = parseProjectDoc(snap.id, raw);
        if (result.kind === "future_version") {
          onFutureVersion?.({ schemaVersion: result.schemaVersion, appSchemaVersion: SCHEMA_VERSION });
          return;
        }
        if (result.kind !== "ok") return;

        // LU1 fix (Lesson 38): re-attach `owner` from the raw doc.
        // `stripFirestoreFields` strips `owner` before Zod parse, so without
        // this re-attach every snapshot would clobber the in-memory `owner`
        // back to the schema default (null), suppressing the SharingSection
        // owner gate ~1s after Add Project / Clone Project.
        const project = {
          ...result.parsed,
          owner: (raw.owner as string | undefined) ?? null,
        };
        // v0.93.0 (ruling 42): the confirmed row, as a list load returns it, so a caller can keep the last confirmed
        // row this page received for each project.
        callback(project, { project: asCloudProject(result.parsed, raw), confirmed: true });
      },
      (error) => {
        console.error(`Snapshot listener failed for project ${id}:`, error);
        onError?.(error);
      }
    );
  }

  // -- Bulk-sharing collaborator management -----------------------------------

  /**
   * Remove a collaborator from a project. Atomic via runTransaction so that
   * concurrent member additions on other keys land cleanly (`deleteField()`
   * targets only the one member entry, not the full members map).
   *
   * Three app-side guards mirror the deleted `removeProjectMember` helper.
   * The Firestore update rule does NOT prevent an owner from removing
   * themselves: if the owner removes their own uid from `members`, the write
   * passes (caller is owner), but afterwards `members` no longer contains the
   * owner's uid → `get` and `list` rules fail → project locked. Guard 1
   * prevents that lockout. Guard 2 is belt-and-suspenders against caller
   * impersonation. Guard 3 protects the project owner from removal by any
   * other caller.
   */
  async removeCollaborator(projectId: string, userId: string): Promise<void> {
    if (!db) return;
    // Guard 1: cannot remove yourself (prevents owner-self-removal lockout)
    if (userId === this.uid) {
      throw new Error("Cannot remove yourself from a project.");
    }
    const ref = doc(db, PROJECTS_COL, projectId);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error("Project not found.");
      const data = snap.data();
      // Guard 2: caller must be owner (Firestore rule enforces; redundant by design)
      if (data.owner !== this.uid) {
        throw new Error("Only the project owner can remove members.");
      }
      // Guard 3: cannot remove the project owner via this code path
      if (data.owner === userId) {
        throw new Error("Cannot remove the project owner.");
      }
      tx.update(ref, { [`members.${userId}`]: deleteField() });
    });
  }

  /**
   * CI-2 (v0.79.x audit): the current user LEAVES a project they are a member
   * but NOT the owner of — deletes only their own `members` entry. This is the
   * exact write the canonical "Leave" update rule expects (set-equality on the
   * single members key): nothing else in the payload, no updatedAt. The owner
   * must never call this — it would orphan the project.
   *
   * v0.92.1 (A-01, the suite's ruling): a TRANSACTION, not a bare updateDoc.
   * The rules see the same one-field update; the transaction adds a fresh read,
   * so "not a member" and "the owner" are refused on current data, and offline
   * it fails at once instead of queueing a write that lands on reconnect. The
   * owner is the `owner` FIELD, never a role.
   *
   * Never throws: the caller shows `reason` (LEAVE_REASONS), never SDK text.
   * Without a database it is refused, never a silent success (it used to
   * return, and the caller then removed the project as if it had left).
   */
  async leaveProject(projectId: string): Promise<LeaveOutcome> {
    if (!db) return { ok: false, reason: LEAVE_REASONS.other };
    const uid = this.uid;
    const ref = doc(db, PROJECTS_COL, projectId);
    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        const data = snap.exists() ? snap.data() : undefined;
        const members = (data?.members ?? {}) as Record<string, unknown>;
        if (!data || !Object.prototype.hasOwnProperty.call(members, uid)) {
          throw new LeaveRefusal(LEAVE_REASONS.notMember);
        }
        if (data.owner === uid) throw new LeaveRefusal(LEAVE_REASONS.owner);
        tx.update(ref, { [`members.${uid}`]: deleteField() });
      });
      return { ok: true };
    } catch (err) {
      if (err instanceof LeaveRefusal) return { ok: false, reason: err.message };
      const code = (err as { code?: string } | undefined)?.code;
      // The code only, never the error object.
      console.warn("[cloud] leaveProject refused:", code ?? "unknown");
      if (code === "permission-denied") return { ok: false, reason: LEAVE_REASONS.permissionDenied };
      if (code === "unavailable") return { ok: false, reason: LEAVE_REASONS.unavailable };
      return { ok: false, reason: LEAVE_REASONS.other };
    }
  }

  /**
   * List pending invitations for a given project, scoped to the current user
   * as inviter. Backed by the `(inviterUid, modelId)` composite index — do NOT
   * try to query by `(appId, modelId)` (no such index exists in the suite-wide
   * schema). Results are filtered to `status === "pending"` only and sorted
   * newest-first for the UI list.
   */
  async listPendingInvites(projectId: string): Promise<PendingInvite[]> {
    if (!db) return [];
    const q = query(
      collection(db, "spertsuite_invitations"),
      where("inviterUid", "==", this.uid),
      where("modelId", "==", projectId)
    );
    const snap = await getDocs(q);
    const invites: PendingInvite[] = [];
    for (const d of snap.docs) {
      const data = d.data();
      if (data.status !== "pending") continue;
      invites.push({
        tokenId: d.id,
        inviteeEmail: data.inviteeEmail as string,
        role: data.role as "editor" | "viewer",
        status: "pending",
        createdAt: data.createdAt?.toMillis?.() ?? 0,
        expiresAt: data.expiresAt?.toMillis?.() ?? 0,
        lastEmailSentAt: data.lastEmailSentAt?.toMillis?.() ?? 0,
        emailSendCount: (data.emailSendCount as number) ?? 0,
        modelId: data.modelId as string,
        modelName: data.modelName as string,
        isVoting: false,
      });
    }
    return invites.sort((a, b) => b.createdAt - a.createdAt);
  }

  /** Revoke a pending invitation via the suite Cloud Function. */
  async revokeInvite(tokenId: string): Promise<RevokeInviteResult> {
    const callable = getRevokeInvite();
    if (!callable) return { success: false };
    const res = await callable({ tokenId });
    return res.data;
  }

  /** Resend the email for a pending invitation (max 5× per invite). */
  async resendInvite(tokenId: string): Promise<ResendInviteResult> {
    const callable = getResendInvite();
    if (!callable) return { success: false };
    const res = await callable({ tokenId });
    return res.data;
  }

  // -- Settings (v0.93.0, ACCT26; 1d §3.6, 1f ruling 49, E7; `projectOrder` 1c §3.9) ---------------------

  /** The account's settings, from the server: absent → `ready({})`; any error → `unreachable` (never `{}`). */
  readSettings(): Promise<SettingsRead> {
    return readSettings(this.uid);
  }

  /** A merge of the changed account keys only. Rejects when refused. */
  mergeSettings(changed: Partial<UserPreferences>): Promise<void> {
    return mergeSettings(this.uid, changed);
  }

  /** Reset: defaults for account keys, `deleteField()` for the four optional ones; never per-device or the order. */
  resetSettings(defaults: UserPreferences): Promise<void> {
    return resetSettings(this.uid, defaults);
  }

  appendProjectOrder(id: string): Promise<void> {
    return appendProjectOrder(this.uid, id);
  }

  removeFromProjectOrder(id: string): Promise<void> {
    return removeFromProjectOrder(this.uid, id);
  }

  writeProjectOrder(ids: readonly string[]): Promise<void> {
    return writeProjectOrder(this.uid, ids);
  }

  // The whole-document `savePreferences` and the old `loadPreferences` are RETIRED (1d §3.6): the account's settings
  // are read by `readSettings` (three states) and written by `mergeSettings` / `resetSettings`, never as a whole
  // document, and the account side keeps no retained map. The two below are thin deprecated wrappers kept only for
  // `use-cloud-sync.ts`, which the integration package (WP4) rewires; neither writes the whole document.

  /** @deprecated WP4 replaces the caller with `readSettings()`. An unreachable read answers `{}` here, as before. */
  async loadPreferences(): Promise<AccountSettingsValues> {
    const read = await this.readSettings();
    if (read.state === "unreachable") {
      console.error("Failed to load cloud preferences:", read.error);
      return {};
    }
    // eslint-disable-next-line sonarjs/no-unused-vars
    const { projectOrder: _order, ...values } = read.values; // NOSONAR — intentional destructuring discard
    return values;
  }

  /** @deprecated WP4 replaces the caller with explicit `mergeSettings` writes. A MERGE of every account key now. */
  async savePreferences(prefs: UserPreferences): Promise<void> {
    try {
      await this.mergeSettings(prefs);
    } catch (e) {
      console.error("Failed to save cloud preferences:", e);
      this.onSaveErrorCb?.(e);
    }
  }

  // -- Lifecycle --------------------------------------------------------------

  onSaveError(cb: (error: unknown) => void): void {
    this.onSaveErrorCb = cb;
  }

  /**
   * Flush all pending debounce timers. Called on beforeunload.
   */
  flushPendingSaves(): void {
    for (const [id, timer] of this.saveTimers) {
      clearTimeout(timer);
      this.saveTimers.delete(id);
      const p = this.pendingSaves.get(id);
      this.pendingSaves.delete(id);
      if (p) this.doSave(p, "save");
    }
  }

  // -- The in-flight registry (v0.93.0, ACCT26; 1d §3.7, 1e §3.7) --------------

  /**
   * The bounded flush of a sign-out by choice (ACCOUNT-CONTRACT §8.1; ruling 43): fires every debounce timer now,
   * then waits for every `save` and `create` entry to settle, for at most `timeoutMs`. It never waits for a `forward`
   * (offline one never settles, and it carries no change of the person's). Returns the `save` and `create` entries
   * still unsettled or failed. Never rejects.
   */
  async flush(timeoutMs = 5000): Promise<{ unsettled: InFlightEntry[] }> {
    this.flushPendingSaves();
    const waiting = this.registry.unsettledChanges().filter((e) => !e.failed);
    await within(Promise.all(waiting.map((e) => e.settled)), timeoutMs);
    return { unsettled: this.registry.unsettledChanges() };
  }

  /**
   * What a hold takes when the store no longer has the project (1d §3.7 "Hold content"; ruling 28): for each project
   * with an unsettled or failed `save` or `create`, or a debounce timer not yet fired, the NEWEST project as written.
   * A `forward` alone is never a candidate.
   */
  unsettledForHold(): HoldCandidate[] {
    const newest = new Map<string, Project>();
    for (const entry of this.registry.unsettledChanges()) newest.set(entry.projectId, entry.project);
    for (const [id, project] of this.pendingSaves) newest.set(id, project);
    return [...newest].map(([projectId, project]) => ({ projectId, project }));
  }

  /**
   * v0.93.1: the projects with a change of the person's that this page has not yet seen land: a debounce timer not
   * yet fired, or a `save` or `create` in flight and not failed. A list load keeps this page's copy of each (a read
   * never includes an edit still in the debounce, and the save's own confirmation raises no snapshot). A failed write
   * is not counted: the account's copy is then the true one to show.
   */
  unsentChangeIds(): Set<string> {
    const ids = new Set(this.pendingSaves.keys());
    for (const entry of this.registry.unsettledChanges()) if (!entry.failed) ids.add(entry.projectId);
    return ids;
  }

  /** v0.93.1: the projects whose `create` is in flight and not failed. A list load attaches no listener to them. */
  creatingIds(): Set<string> {
    const ids = new Set<string>();
    for (const entry of this.registry.unsettledChanges()) {
      if (entry.kind === "create" && !entry.failed) ids.add(entry.projectId);
    }
    return ids;
  }

  /** Every registry entry, in the order entered (read-only use: tests and the sign-out's census). */
  inFlightEntries(): InFlightEntry[] {
    return this.registry.list();
  }

  /**
   * The session boundary (1d §3.7 row 6, after any hold, before `replaceFirestore()`): debounce timers cancelled
   * unsent, every entry forgotten (a write still in flight settles unseen), and no further upgrade save started.
   */
  dropRegistry(): void {
    this.cancelPendingSaves();
    this.registry.drop();
    this.sessionEnded = true;
  }

  /**
   * Clean up all timers and subscriptions.
   */
  dispose(): void {
    for (const timer of this.saveTimers.values()) {
      clearTimeout(timer);
    }
    this.saveTimers.clear();
    this.pendingSaves.clear();
  }
}
