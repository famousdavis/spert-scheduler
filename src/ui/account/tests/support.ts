// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { Project } from "@domain/models/types";
import { SCHEMA_VERSION } from "@domain/models/types";
import { ProjectSchema } from "@domain/schemas/project.schema";
import {
  addActivityToScenario, cloneProject, createActivity, createProject, renameProject, renameScenario,
} from "@app/api/project-service";
import { runSimulation } from "@app/api/simulation-service";
import type { SimulationRun } from "@domain/models/types";
import {
  sanitizeForFirestore, stripFirestoreFields, stripSimulationResultsForCloud,
} from "@infrastructure/firebase/firestore-sanitize";
import type { AccountRow } from "../core/content-form";
import { projectKey } from "../core/keys";
import { makeAccountLock, type AccountLock } from "../core/locks";
import { FakeLocks } from "./fakes/locks";

type ProjectRole = "owner" | "editor" | "viewer";

/**
 * Test support for the account core: projects made through the app's own create code (D92-7), stored as the
 * repository stores them, and rows shaped as the driver's `processProjectDoc` delivers them. Never a hand-written
 * project blob.
 */

/** A project made by `createProject`, with `activities` real activities (`createActivity`). */
export function makeProject(name: string, activities = 2, owner: string | null = null): Project {
  const base = createProject(name, "2026-01-05");
  const scenario = base.scenarios[0]!;
  let s = scenario;
  for (let i = 0; i < activities; i++) s = addActivityToScenario(s, createActivity(`${name} task ${i + 1}`, s.settings));
  return { ...base, owner, scenarios: [s] };
}

/**
 * Every scenario simulated by the app's own service (`runSimulation`, which stamps the run's id), as a run leaves it.
 * jsdom has no Worker, so the service takes its synchronous fallback and completes before it returns.
 */
export function withResults(project: Project, trials = 200): Project {
  const simulate = (activities: Project["scenarios"][number]["activities"], seed: string): SimulationRun => {
    let run: SimulationRun | undefined;
    runSimulation(activities, trials, seed, undefined, {
      onProgress: () => undefined,
      onComplete: (r) => {
        run = r;
      },
      onError: (e) => {
        throw new Error(e);
      },
    });
    if (!run) throw new Error("the simulation did not complete synchronously");
    return run;
  };
  return {
    ...project,
    scenarios: project.scenarios.map((s) => ({ ...s, simulationResults: simulate(s.activities, s.settings.rngSeed) })),
  };
}

/** A real edit (`renameScenario`): the content form changes, the id, name and `createdAt` do not. */
export function edited(project: Project, tag = "edited"): Project {
  return renameScenario(project, project.scenarios[0]!.id, `Baseline ${tag}`);
}

/** A real rename (`renameProject`). */
export const renamed = (project: Project, name: string): Project => renameProject(project, name);

/** A copy as `cloneProject` makes it (a new id and a new `createdAt`). */
export const cloned = (project: Project, name: string): Project => cloneProject(project, name);

/** The stored string, as `LocalStorageRepository.save` / `saveCloudMirror` write it. */
export function stored(project: Project): string {
  return JSON.stringify({ ...project, schemaVersion: SCHEMA_VERSION });
}

/** Stores `project` under `spert:project:{ns}:{id}`. */
export function put(storage: Storage, ns: string, project: Project): string {
  const key = projectKey(ns, project.id);
  storage.setItem(key, stored(project));
  return key;
}

/**
 * A row as the driver delivers it: the document a save writes (`stripSimulationResultsForCloud`,
 * `sanitizeForFirestore`, with `owner` and `members`), read back by `processProjectDoc` (`stripFirestoreFields`,
 * `{ id, ...stripped }`, `ProjectSchema`), with `_owner` and `_members` attached.
 */
export function asRow(project: Project, owner: string, opts: { confirmed?: boolean; id?: string } = {}): AccountRow {
  const id = opts.id ?? project.id;
  const members: Record<string, ProjectRole> = { [owner]: "owner" };
  const doc = sanitizeForFirestore({
    ...stripSimulationResultsForCloud({ ...project, id }),
    owner,
    members,
    schemaVersion: SCHEMA_VERSION,
  }) as unknown as Record<string, unknown>;
  const parsed = ProjectSchema.parse({ id, ...stripFirestoreFields(doc) }) as Project;
  return {
    id,
    owner,
    confirmed: opts.confirmed ?? true,
    project: { ...parsed, _owner: owner, _members: members } as unknown as Project,
  };
}

/** A fresh `AccountLock` over a fresh Web Locks fake. */
export function fakeLock(): { locks: FakeLocks; lock: AccountLock } {
  const locks = new FakeLocks();
  return { locks, lock: makeAccountLock(locks) };
}

/** Sequential ids, so a test can predict hold keys. */
export function idSource(prefix = "h"): () => string {
  let n = 0;
  return () => `${prefix}${++n}`;
}
