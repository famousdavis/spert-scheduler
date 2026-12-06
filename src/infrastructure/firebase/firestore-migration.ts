// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * Local-to-cloud data migration.
 * Uploads all local projects to Firestore with collision handling.
 * Local data is preserved as a backup.
 */

import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import {
  sanitizeForFirestore,
  stripSimulationResultsForCloud,
} from "./firestore-sanitize";
import { LocalStorageRepository } from "@infrastructure/persistence/local-storage-repository";
import {
  activePreferencesNamespace,
  loadPreferences,
  withRetainedPreferences,
} from "@infrastructure/persistence/preferences-repository";
import { SCHEMA_VERSION } from "@domain/models/types";
import type { Project } from "@domain/models/types";
import type { ProjectRole } from "./firestore-driver";

const PROJECTS_COL = "spertscheduler_projects";
const SETTINGS_COL = "spertscheduler_settings";

export interface MigrationItemResult {
  id: string;
  name: string;
  status: "migrated" | "skipped" | "migrated-new-id" | "failed";
  newId?: string;
  reason?: string;
}

export interface MigrationResult {
  items: MigrationItemResult[];
  uploaded: number;
  skipped: number;
  failed: number;
}

/**
 * ACCT26 (v0.92.2): what the switch to Cloud uploads — the projects the user saved in this browser while signed in
 * with local storage, kept under their uid, then this browser's signed-out ("local") projects, as before. Before
 * v0.92.2 only the "local" ones were uploaded, and the first cloud answer then swept the uid namespace's (SD-3's
 * `replaceIndex`), deleting work that existed nowhere else.
 *
 * The uid namespace may also hold copies from an earlier cloud session, told apart by `owner`, which every create in
 * local storage leaves null and the cloud copy carries: a copy of another person's project (shared with the user, or
 * no longer) is never uploaded, so it can never become the user's own; the cloud's answer keeps it while it is still
 * shared and removes it once it is not, as before. A copy of the user's own project goes through the collision ladder
 * below like any other. One id is uploaded once: the uid namespace's copy wins, since the signed-out namespace is
 * never swept and keeps its own copy in any case. A project that will not load is listed by id, as before.
 */
function projectsToUpload(uid: string): { id: string; project: Project | null }[] {
  const seen = new Set<string>();
  const out: { id: string; project: Project | null }[] = [];
  for (const namespace of [uid, "local"]) {
    // v0.42.6 (M4): explicit namespaces, whatever the active one is.
    const repo = new LocalStorageRepository(namespace);
    for (const id of repo.list()) {
      if (seen.has(id)) continue;
      const project = repo.load(id);
      if (project && project.owner !== null && project.owner !== uid) continue;
      seen.add(id);
      out.push({ id, project });
    }
  }
  return out;
}

/**
 * Upload all local projects to Firestore.
 *
 * Collision handling:
 * - If a doc with the same ID exists AND user is a member → skip
 * - If a doc exists but user is NOT a member → generate new ID
 * - If permission-denied → generate new ID (doc may or may not exist)
 * - If doc doesn't exist → proceed with original ID
 *
 * Local data is left in place as a backup.
 */
// B5, revised §3.8 (2026-08-02). Still true: the four-way collision ladder in the
// JSDoc directly above IS the contract, and the branching is that contract written
// out.
//
// The second half was FALSE and is removed. It read "effectively untestable in CI
// (it needs a live Firestore), so a refactor here would be unverifiable by
// construction." firestore-migration.test.ts now covers this function at 100% of
// lines and functions (97.61% statements) behind 15 falsified mutations
// (scripts/falsify-spec-firestore-migration.mjs), using the same
// vi.mock("firebase/firestore") pattern firestore-driver.test.ts and
// firestore-sharing.test.ts have used for months. No emulator, no live Firestore.
//
// ⚠️ THIS SUPPRESSION STAYS INTERIM, unlike migrateV5toV6's, which §3.8 made
// permanent in the same pass. The append-only argument that makes THAT one
// permanent does NOT hold here, and the difference was measured rather than
// assumed: `git log -L` over this body returns FOUR commits — 57714c3 (v0.12.0,
// introduction), 929419e (v0.15.2), ff9fe25 (v0.33.0) and ff7c5da (v0.42.6, a
// security fix). This code IS edited, so maintainability is a live concern here,
// not a theoretical one.
//
// Decomposition is DEFERRED, not declined, on one specific open question.
// firestore.rules gates `get` on membership, so the "exists but belongs to someone
// else" rung may be unreachable in production — that read is DENIED, not answered —
// and if a read of a MISSING doc is likewise denied (`resource` is null), the "no
// doc → keep the original id" rung never fires either, and every migrated project
// silently takes a new id. The ladder may need to CHANGE rather than be
// reorganised, and decomposing first would entrench a shape that is possibly wrong.
// The canonical ruleset lives in the Landing Page repo and deploys from it via
// CI; that question belongs to a session working there. Revisit this
// suppression once it is answered.
// eslint-disable-next-line sonarjs/cognitive-complexity
export async function migrateLocalToCloud(
  uid: string
): Promise<MigrationResult> {
  if (!db) throw new Error("Firestore not initialized");

  const items: MigrationItemResult[] = [];
  let uploaded = 0;
  let skipped = 0;
  let failed = 0;

  for (const { id, project } of projectsToUpload(uid)) {
    if (!project) {
      items.push({ id, name: id, status: "skipped", reason: "corrupt" });
      skipped++;
      continue;
    }

    let targetId = project.id;

    try {
      const existing = await getDoc(doc(db, PROJECTS_COL, targetId));
      if (existing.exists()) {
        const data = existing.data();
        if (data.members && data.members[uid]) {
          // User already has this project in cloud — skip
          items.push({
            id,
            name: project.name,
            status: "skipped",
            reason: "exists",
          });
          skipped++;
          continue;
        }
        // Belongs to someone else — generate new ID
        targetId = crypto.randomUUID();
      }
    } catch {
      // PERMISSION_DENIED or other error — generate new ID to be safe
      targetId = crypto.randomUUID();
    }

    try {
      const cleaned = stripSimulationResultsForCloud({
        ...project,
        id: targetId,
      });
      // eslint-disable-next-line sonarjs/no-unused-vars
      const { id: _id, ...rest } = cleaned; // NOSONAR — intentional destructuring discard

      await setDoc(doc(db, PROJECTS_COL, targetId), {
        ...sanitizeForFirestore(rest),
        schemaVersion: SCHEMA_VERSION,
        owner: uid,
        members: { [uid]: "owner" as ProjectRole },
        updatedAt: new Date().toISOString(),
      });

      if (targetId !== id) {
        items.push({
          id,
          name: project.name,
          status: "migrated-new-id",
          newId: targetId,
        });
      } else {
        items.push({ id, name: project.name, status: "migrated" });
      }
      uploaded++;
    } catch (e) {
      items.push({
        id,
        name: project.name,
        status: "failed",
        reason: e instanceof Error ? e.message : String(e),
      });
      failed++;
    }
  }

  // Migrate preferences
  try {
    // WI-68: carry the values this copy could not read across to the cloud
    // too, rather than replacing them with this version's defaults. They sit on
    // known keys, so `hasOnly` still passes.
    const prefs = loadPreferences();
    await setDoc(
      doc(db, SETTINGS_COL, uid),
      sanitizeForFirestore(
        withRetainedPreferences(activePreferencesNamespace(), prefs)
      ),
      { merge: true }
    );
  } catch (e) {
    console.error("Failed to migrate preferences:", e);
  }

  return { items, uploaded, skipped, failed };
}
